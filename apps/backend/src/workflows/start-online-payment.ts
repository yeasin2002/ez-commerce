import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { acquireLockStep, releaseLockStep } from "@medusajs/medusa/core-flows";
import { ONLINE_PAYMENT_MODULE } from "../modules/online_payment";
import OnlinePaymentModuleService from "../modules/online_payment/service";
import { formatAmount } from "../modules/sslcommerz/client";
import { createTransactionId } from "../modules/sslcommerz/transaction-id";
import { normalizePhone } from "../utils/phone";
import { confirmOnlinePaymentWorkflow } from "./confirm-online-payment";
import { checkPersonalisedLines } from "./steps/personalised-lines";

export const SSLCOMMERZ_PROVIDER = "pp_sslcommerz_sslcommerz";

export type StartOnlinePaymentInput = {
  cart_id: string;
  country_code: string;
  /** The customer knows that an earlier payment arrived and goes back */
  pay_again?: boolean;
};

type EarlierPayments = {
  order_id: string | null;
  earlier_payment: "needs_refund" | "refunded" | null;
};

/**
 * The customer may have paid already without us knowing. Then they must not pay again. When an
 * earlier payment arrived but goes back, they must know that before they pay again.
 */
const settleEarlierAttemptsStep = createStep(
  "settle-earlier-attempts",
  async (
    { cart_id, pay_again }: { cart_id: string; pay_again?: boolean },
    { container }
  ) => {
    const service = container.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);
    const attempts = await service.listOnlinePayments({
      cart_id,
      status: ["pending", "paid", "completed"],
    });

    const goingBack: string[] = [];
    for (const { tran_id } of attempts) {
      const { result } = await confirmOnlinePaymentWorkflow(container).run({ input: { tran_id } });
      if (result.status === "completed") {
        return new StepResponse<EarlierPayments>({ order_id: result.order_id, earlier_payment: null });
      }
      if (result.status === "paid") {
        throw new MedusaError(
          // Medusa hides the message of a CONFLICT
          MedusaError.Types.NOT_ALLOWED,
          "We received your payment and are still creating your order. Please don't pay again."
        );
      }
      if (result.status === "needs_refund" || result.status === "refunded") {
        goingBack.push(result.status);
      }
    }
    // One that only turned up just now is news, even to a customer who chose to pay again
    if (!pay_again) {
      const known = await service.listOnlinePayments({
        cart_id,
        status: ["needs_refund", "refunded"],
      });
      goingBack.push(...known.map(({ status }) => status));
    }
    return new StepResponse<EarlierPayments>({
      order_id: null,
      earlier_payment: goingBack.includes("needs_refund")
        ? "needs_refund"
        : goingBack.length
          ? "refunded"
          : null,
    });
  }
);

/** Opens a payment page for what the cart costs now, never for an amount sent by the browser. */
const openPaymentPageStep = createStep(
  "open-payment-page",
  async ({ cart_id, country_code }: StartOnlinePaymentInput, { container }) => {
    const {
      data: [cart],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "cart",
      fields: [
        "id",
        "email",
        "total",
        "completed_at",
        "items.product_title",
        "shipping_methods.id",
        "shipping_address.*",
        "payment_collection.payment_sessions.id",
        "payment_collection.payment_sessions.amount",
        "payment_collection.payment_sessions.provider_id",
        "payment_collection.payment_sessions.status",
      ],
      filters: { id: cart_id },
    });
    if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found");

    const address = cart.shipping_address;
    const session = cart.payment_collection?.payment_sessions?.find(
      (session) => session?.provider_id === SSLCOMMERZ_PROVIDER && session.status === "pending"
    );
    if (
      cart.completed_at ||
      !cart.email ||
      !address?.address_1 ||
      !cart.shipping_methods?.length ||
      !session ||
      Number(session.amount) !== Number(cart.total)
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Your checkout details changed. Please reload the page and review them again."
      );
    }
    await checkPersonalisedLines(container, cart_id);

    const service = container.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);
    const tran_id = createTransactionId(session.id);
    // Saved before the customer can pay, so no payment is ever unknown to us
    const record = await service.createOnlinePayments({
      tran_id,
      cart_id,
      payment_session_id: session.id,
      amount: Number(cart.total),
    });

    const backend = process.env.BACKEND_PUBLIC_URL!.replace(/\/+$/, "");
    const returnUrl = (result: string) =>
      `${backend}/hooks/sslcommerz/return/${country_code}/${result}/${tran_id}`;
    const cut = (value: string | null | undefined, length: number) =>
      value?.trim().slice(0, length) || "N/A";
    const name = cut(`${address.first_name ?? ""} ${address.last_name ?? ""}`, 50);
    const street = cut(address.address_1, 50);
    const city = cut(address.city, 50);
    const postcode = cut(address.postal_code, 30);

    try {
      const redirect_url = await service.gateway.createSession({
        tran_id,
        total_amount: formatAmount(Number(cart.total)),
        currency: "BDT",
        success_url: returnUrl("success"),
        fail_url: returnUrl("fail"),
        cancel_url: returnUrl("cancel"),
        ipn_url: `${backend}/hooks/sslcommerz/ipn`,
        emi_option: "0",
        cus_name: name,
        cus_email: cart.email.slice(0, 50),
        cus_phone: normalizePhone(address.phone ?? "") || "N/A",
        cus_add1: street,
        cus_city: city,
        cus_postcode: postcode,
        cus_country: "Bangladesh",
        shipping_method: "YES",
        num_of_item: String(cart.items?.length ?? 1),
        ship_name: name,
        ship_add1: street,
        ship_city: city,
        ship_postcode: postcode,
        ship_country: "Bangladesh",
        product_name: cut(cart.items?.map((item) => item?.product_title).join(", "), 255),
        product_category: "Online store order",
        product_profile: "physical-goods",
      });
      return new StepResponse(redirect_url, record.id);
    } catch (error) {
      // Nobody has seen the payment page
      await service.deleteOnlinePayments(record.id);
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Opening the payment page for cart ${cart_id} failed: ${(error as Error).message}`);
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The payment page is not available right now. Please try again or choose another payment method."
      );
    }
  },
  async (id, { container }) => {
    if (!id) return;
    await container
      .resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE)
      .deleteOnlinePayments(id);
  }
);

export const startOnlinePaymentWorkflow = createWorkflow(
  "start-online-payment",
  function (input: StartOnlinePaymentInput) {
    const earlier = settleEarlierAttemptsStep({
      cart_id: input.cart_id,
      pay_again: input.pay_again,
    });

    const redirect_url = when(
      "customer-can-pay",
      { earlier },
      ({ earlier }) => !earlier.order_id && !earlier.earlier_payment
    ).then(() => {
      const key = transform({ input }, ({ input }) => `online-payment:${input.cart_id}`);
      acquireLockStep({ key, timeout: 30, ttl: 120 });
      const url = openPaymentPageStep(input);
      releaseLockStep({ key });
      return url;
    });

    return new WorkflowResponse({
      order_id: earlier.order_id,
      earlier_payment: earlier.earlier_payment,
      redirect_url,
    });
  }
);
