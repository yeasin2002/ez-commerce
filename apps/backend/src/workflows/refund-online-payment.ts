import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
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
import { OnlinePaymentRecord, settlePayment } from "./confirm-online-payment";
import { notifyStaffStep } from "./steps/notify-staff";

const getService = (container: MedusaContainer) =>
  container.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);

/** The Medusa payment of an attempt, with what still has to go back when its order is cancelled */
const findMedusaPayment = async (
  container: MedusaContainer,
  { payment_session_id, tran_id }: { payment_session_id: string; tran_id: string }
) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment",
    fields: ["id", "data", "captures.amount", "refunds.amount"],
    filters: { payment_session_id } as object,
  });
  const payment = data.find((payment) => payment.data?.tran_id === tran_id);
  if (!payment) return null;

  const sum = (rows?: ({ amount: unknown } | null)[] | null) =>
    (rows ?? []).reduce((total, row) => total + Number(row?.amount ?? 0), 0);
  const refs = (payment.data?.refund_refs as string[] | undefined) ?? [];
  const isCaptured = !!payment.captures?.length;
  return {
    id: payment.id,
    ref: refs.at(-1) ?? null,
    isCaptured,
    // A payment held for review was never captured, and is always refunded as a whole
    due: isCaptured
      ? Math.round((sum(payment.captures) - sum(payment.refunds)) * 100) / 100
      : refs.length
        ? 0
        : Number(payment.data?.paid_amount),
  };
};

const findStep = createStep("find-payment-to-refund", async (id: string, { container }) => {
  const [record] = await getService(container).listOnlinePayments({ id });
  if (!record) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Payment not found");
  return new StepResponse(record.cart_id);
});

export type RefundOnlinePaymentInput = {
  id: string;
  refunded_by: string;
  /** Staff sent the money back in the SSLCommerz panel */
  already_refunded?: boolean;
};

/** Money that left can't be taken back, so this step has no compensation. */
const refundStep = createStep(
  "refund-online-payment",
  async ({ id, refunded_by, already_refunded }: RefundOnlinePaymentInput, { container }) => {
    const service = getService(container);
    const paymentModule = container.resolve(Modules.PAYMENT);
    let record: OnlinePaymentRecord = await service.retrieveOnlinePayment(id);
    if (record.status !== "needs_refund") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment doesn't need a refund.");
    }

    if (!record.order_id) {
      // It may have paid for an order after all
      record = (await settlePayment(record, container, record.issue, { last: true }))!;
      if (record.status !== "needs_refund") return new StepResponse(record);
    }

    let refund_ref: string | null = null;
    if (!already_refunded) {
      const payment = await findMedusaPayment(container, record);
      if (!payment) {
        refund_ref = await service.gateway.refund({
          bank_tran_id: record.bank_tran_id!,
          amount: Number(record.paid_amount),
        });
      } else if (payment.due > 0) {
        if (payment.isCaptured) {
          // Not with refundPaymentsWorkflow, which hides from staff why the gateway said no
          await paymentModule.refundPayment({
            payment_id: payment.id,
            amount: payment.due,
            created_by: refunded_by,
          });
          if (record.order_id) {
            await container.resolve(Modules.ORDER).addOrderTransactions({
              order_id: record.order_id,
              amount: -payment.due,
              currency_code: "bdt",
              reference: "refund",
              reference_id: payment.id,
            });
          }
        } else {
          await paymentModule.cancelPayment(payment.id);
        }
        refund_ref = (await findMedusaPayment(container, record))!.ref;
      }
    }

    return new StepResponse(
      await service.updateOnlinePayments({ id, status: "refunded", refund_ref })
    );
  }
);

export const refundOnlinePaymentWorkflow = createWorkflow(
  "refund-online-payment",
  function (input: RefundOnlinePaymentInput) {
    const cartId = findStep(input.id);
    const key = transform({ cartId }, ({ cartId }) => `online-payment:${cartId}`);
    acquireLockStep({ key, timeout: 30, ttl: 120 });
    const payment = refundStep(input);
    releaseLockStep({ key });
    return new WorkflowResponse(payment);
  }
);

// Medusa only logs what the gateway said
const CANCELED_WITHOUT_REFUND =
  "The order was cancelled, but SSLCommerz didn't confirm the refund. It may or may not have been made. Check this transaction in the SSLCommerz panel first.";

const checkCanceledOrderStep = createStep(
  "check-canceled-order-payment",
  async ({ order_id }: { order_id: string }, { container }) => {
    const service = getService(container);
    const [record] = await service.listOnlinePayments({ order_id, status: "completed" });
    const payment = record && (await findMedusaPayment(container, record));
    if (!payment) return new StepResponse(null);

    const needsRefund = payment.due > 0;
    await service.updateOnlinePayments({
      id: record.id,
      status: needsRefund ? "needs_refund" : "refunded",
      refund_ref: payment.ref,
      issue: needsRefund ? CANCELED_WITHOUT_REFUND : null,
    });
    return new StepResponse(needsRefund ? record.tran_id : null);
  }
);

/** Medusa cancels an order even when the gateway refuses the refund, and only logs it. */
export const checkCanceledOrderPaymentWorkflow = createWorkflow(
  "check-canceled-order-payment",
  function (input: { order_id: string }) {
    const tranId = checkCanceledOrderStep(input);
    when({ tranId }, ({ tranId }) => !!tranId).then(() => {
      notifyStaffStep(
        transform({ tranId }, ({ tranId }) => ({
          title: "An online payment needs a refund",
          description: `Payment ${tranId}. ${CANCELED_WITHOUT_REFUND} See "Online payments".`,
        }))
      );
    });
    return new WorkflowResponse(void 0);
  }
);
