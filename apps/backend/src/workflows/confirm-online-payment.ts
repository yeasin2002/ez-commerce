import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { acquireLockStep, completeCartWorkflowId, releaseLockStep } from "@medusajs/medusa/core-flows";
import { ONLINE_PAYMENT_MODULE } from "../modules/online_payment";
import OnlinePayment from "../modules/online_payment/models/online-payment";
import OnlinePaymentModuleService from "../modules/online_payment/service";
import { formatAmount } from "../modules/sslcommerz/client";
import { notifyStaffStep } from "./steps/notify-staff";

export type OnlinePaymentRecord = InferTypeOf<typeof OnlinePayment>;

/** With the job running every 10 minutes, this gives a temporary problem about an hour. */
const MAX_TRIES = 6;

/** Errors that trying again can't solve, such as an item that sold out */
const PERMANENT_ERRORS: string[] = [
  MedusaError.Types.NOT_ALLOWED,
  MedusaError.Types.INVALID_DATA,
  MedusaError.Types.NOT_FOUND,
];

export type ConfirmOnlinePaymentInput = {
  tran_id: string;
  /** Speeds up the check. It may come from the browser, so it proves nothing. */
  val_id?: string;
  /** Only the job's tries to create the order are counted */
  is_scheduled?: boolean;
};

const getRecords = (container: MedusaContainer) =>
  container.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);

export const findOnlinePaymentStep = createStep(
  "find-online-payment",
  async ({ tran_id }: { tran_id: string }, { container }) => {
    const [record] = await getRecords(container).listOnlinePayments({ tran_id });
    if (!record) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Payment not found");
    return new StepResponse(record);
  }
);

/** Asks the gateway, never the caller, whether the money arrived. The answer is a fact, so nothing is undone. */
const checkGatewayStep = createStep(
  "check-gateway",
  async ({ tran_id, val_id }: ConfirmOnlinePaymentInput, { container }) => {
    const service = getRecords(container);
    // Read again, now that this cart's payments are locked
    const [record] = await service.listOnlinePayments({ tran_id });
    if (record.status !== "pending" && record.status !== "expired") {
      return new StepResponse({ record, gateway_status: "paid" });
    }

    const lookup = await service.gateway.findPayment(tran_id, Number(record.amount), val_id);
    if (lookup.status !== "paid") {
      return new StepResponse({ record, gateway_status: lookup.status as string });
    }

    const { matches, is_risky: _, ...payment } = lookup.payment;
    const updated = await service.updateOnlinePayments({
      id: record.id,
      ...payment,
      ...(matches
        ? { status: "paid" as const }
        : {
            status: "needs_refund" as const,
            issue: `The gateway collected BDT ${formatAmount(payment.paid_amount)}, but we asked for BDT ${formatAmount(Number(record.amount))}.`,
          }),
    });
    return new StepResponse({ record: updated, gateway_status: "paid" });
  }
);

/**
 * Records what became of money we have: it paid for an order, or it has to go back. Then its payment
 * session is closed, so the cart can't be completed with it later. Every try to complete the cart
 * holds the same lock, so an order appears either before this or never.
 * Returns null when neither is the case yet, unless this is the `last` word.
 */
export const settlePayment = (
  record: OnlinePaymentRecord,
  container: MedusaContainer,
  issue: string | null,
  { last }: { last: boolean }
): Promise<OnlinePaymentRecord | null> =>
  container.resolve(Modules.LOCKING).execute(
    record.cart_id,
    async () => {
      const paymentModule = container.resolve(Modules.PAYMENT);
      const { tran_id, cart_id, payment_session_id } = record;
      const save = (update: Partial<OnlinePaymentRecord>) =>
        getRecords(container).updateOnlinePayments({ id: record.id, ...update });

      const {
        data: [link],
      } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order_cart",
        fields: ["order_id"],
        filters: { cart_id },
      });
      const order_id = link?.order_id as string | undefined;
      const payments = await paymentModule.listPayments({ payment_session_id } as object);
      const payment = payments.find(({ data }) => data?.tran_id === tran_id);

      if (order_id && payment && !payment.canceled_at) {
        return save({ status: "completed", order_id, issue: null });
      }
      // Medusa undoes a payment without an order, or at least tried to
      if (!order_id && !payment && !last) return null;

      const [session] = await paymentModule.listPaymentSessions({ id: [payment_session_id] });
      if (!order_id && session?.data?.tran_id === tran_id) {
        await paymentModule.updatePaymentSession({
          id: session.id,
          amount: session.amount,
          currency_code: session.currency_code,
          data: session.data,
          status: "canceled",
        });
      }
      const [refund_ref] = (payment?.data?.refund_refs as string[] | undefined) ?? [];
      if (refund_ref) return save({ status: "refunded", refund_ref, issue });
      return save({
        status: "needs_refund",
        issue: order_id
          ? "The customer's order was already placed with another payment."
          : (issue ?? "The order couldn't be created."),
      });
    },
    { timeout: 30 }
  );

/** Creates the order for money we have, or says why it has to go back. */
const placePaidOrder = async (
  record: OnlinePaymentRecord,
  is_scheduled: boolean,
  container: MedusaContainer
) => {
  const paymentModule = container.resolve(Modules.PAYMENT);
  const { tran_id, cart_id, payment_session_id } = record;
  const amount = Number(record.amount);

  // The order may exist already: from an earlier try, or paid in another way
  const settled = await settlePayment(record, container, record.issue, { last: false });
  if (settled) return settled;

  const [session] = await paymentModule.listPaymentSessions({ id: [payment_session_id] });
  const {
    data: [cart],
  } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "cart", fields: ["id", "total"], filters: { id: cart_id } });
  if (!session || Number(session.amount) !== amount || Number(cart?.total) !== amount) {
    const issue = "The customer changed the cart or payment method after opening the payment page.";
    return (await settlePayment(record, container, issue, { last: true }))!;
  }

  await paymentModule.updatePaymentSession({
    id: session.id,
    amount: session.amount,
    currency_code: session.currency_code,
    data: { ...session.data, tran_id, val_id: record.val_id },
  });
  const { errors } = await container
    .resolve(Modules.WORKFLOW_ENGINE)
    .run(completeCartWorkflowId, { input: { id: cart_id }, throwOnError: false });

  const error = errors?.[0]?.error as { type?: string; message?: string } | undefined;
  const issue = `The order couldn't be created: ${error?.message ?? "unknown error"}`;
  if (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Online payment ${tran_id} has no order yet. ${issue}`);
  }

  // A customer who keeps asking must not use up the tries
  const tries = record.tries + (is_scheduled ? 1 : 0);
  const last = PERMANENT_ERRORS.includes(error?.type ?? "") || tries >= MAX_TRIES;
  return (
    (await settlePayment(record, container, issue, { last })) ??
    (await getRecords(container).updateOnlinePayments({ id: record.id, tries, issue }))
  );
};

const placePaidOrderStep = createStep(
  "place-paid-order",
  async (
    { record, is_scheduled }: { record: OnlinePaymentRecord; is_scheduled?: boolean },
    { container }
  ) => new StepResponse(await placePaidOrder(record, !!is_scheduled, container))
);

/**
 * Turns a payment into exactly one order. The gateway's notification, the customer's return and the
 * job all run this, in any order and as often as they like.
 */
export const confirmOnlinePaymentWorkflow = createWorkflow(
  "confirm-online-payment",
  function (input: ConfirmOnlinePaymentInput) {
    const found = findOnlinePaymentStep({ tran_id: input.tran_id });
    // By cart, because a customer can pay for the same cart in two tabs
    const key = transform({ found }, ({ found }) => `online-payment:${found.cart_id}`);
    acquireLockStep({ key, timeout: 30, ttl: 120 });

    const checked = checkGatewayStep(input);
    const placed = when("payment-is-paid", { checked }, ({ checked }) => checked.record.status === "paid").then(() =>
      placePaidOrderStep({
        record: checked.record as unknown as OnlinePaymentRecord,
        is_scheduled: input.is_scheduled,
      })
    );
    const record = transform(
      { checked, placed },
      ({ checked, placed }) => (placed ?? checked.record) as unknown as OnlinePaymentRecord
    );

    when(
      { found, record },
      ({ found, record }) => record.status === "needs_refund" && found.status !== "needs_refund"
    ).then(() => {
      notifyStaffStep(
        transform({ record }, ({ record }) => ({
          title: "An online payment needs a refund",
          description: `Payment ${record.tran_id}. ${record.issue} See "Online payments".`,
        }))
      );
    });

    releaseLockStep({ key });

    return new WorkflowResponse(
      transform({ record, checked }, ({ record, checked }) => ({
        tran_id: record.tran_id,
        status: record.status,
        order_id: record.order_id,
        gateway_status: checked.gateway_status,
      }))
    );
  }
);
