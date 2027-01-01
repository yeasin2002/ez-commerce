import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  acquireLockStep,
  cancelOrderWorkflow,
  releaseLockStep,
  updateOrdersStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows";
import { STEADFAST_MODULE } from "../modules/steadfast";
import SteadfastModuleService from "../modules/steadfast/service";
import {
  getCancelRefusal,
  getRefund,
  SELF_SERVICE_ORDER_FIELDS,
  SelfServiceOrder,
} from "../utils/order-self-service";

export type CancelCustomerOrderInput = {
  order_id: string;
  customer_id: string;
  reason?: string;
};

export const validateCustomerOrderStep = createStep(
  "validate-customer-order",
  async ({ orders, order_id }: { orders: unknown[]; order_id: string }) => {
    if (!orders.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order id not found: ${order_id}`);
    }
    return new StepResponse(void 0);
  }
);

const validateCancellationStep = createStep(
  "validate-order-cancellation",
  async ({ order }: { order: SelfServiceOrder }, { container }) => {
    const consignments = await container
      .resolve<SteadfastModuleService>(STEADFAST_MODULE)
      .listConsignments({ order_id: order.id });
    const refusal = getCancelRefusal(order, !!consignments.length);
    if (!refusal) return new StepResponse(void 0);

    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, refusal);
  }
);

// Medusa cancels the order even when the payment provider refuses the refund, and only logs it.
const logMissingRefundStep = createStep(
  "log-missing-refund",
  async ({ order_id, due }: { order_id: string; due: number }, { container }) => {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Order ${order_id} was cancelled, but ${due} still has to be refunded by hand.`);
    return new StepResponse(void 0);
  }
);

export const cancelCustomerOrderWorkflow = createWorkflow(
  "cancel-customer-order",
  function (input: CancelCustomerOrderInput) {
    acquireLockStep({ key: input.order_id, timeout: 30, ttl: 120 });

    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: SELF_SERVICE_ORDER_FIELDS,
      filters: { id: input.order_id, customer_id: input.customer_id, is_draft_order: false },
    }).config({ name: "get-customer-order" });
    validateCustomerOrderStep({ orders, order_id: input.order_id });

    const order = transform({ orders }, ({ orders }) => orders[0] as unknown as SelfServiceOrder);
    validateCancellationStep({ order });

    // Shown to staff under "Metadata" on the order page
    when({ input }, ({ input }) => !!input.reason).then(() => {
      updateOrdersStep(
        transform({ order, input }, ({ order, input }) => ({
          selector: { id: order.id },
          update: { metadata: { ...order.metadata, cancellation_reason: input.reason } },
        }))
      ).config({ name: "save-cancellation-reason" });
    });

    cancelOrderWorkflow.runAsStep({
      input: { order_id: input.order_id, canceled_by: input.customer_id },
    });

    const { data: canceledOrders } = useQueryGraphStep({
      entity: "order",
      fields: SELF_SERVICE_ORDER_FIELDS,
      filters: { id: input.order_id },
    }).config({ name: "get-canceled-order" });
    const refund = transform({ canceledOrders }, ({ canceledOrders }) =>
      getRefund(canceledOrders[0] as unknown as SelfServiceOrder)
    );

    when({ refund }, ({ refund }) => refund.due > 0).then(() => {
      logMissingRefundStep({ order_id: input.order_id, due: refund.due });
      updateOrdersStep(
        transform({ canceledOrders, refund }, ({ canceledOrders, refund }) => ({
          selector: { id: canceledOrders[0].id },
          update: { metadata: { ...canceledOrders[0].metadata, refund_due: refund.due } },
        }))
      ).config({ name: "save-refund-due" });
    });

    releaseLockStep({ key: input.order_id });

    return new WorkflowResponse({ refund });
  }
);
