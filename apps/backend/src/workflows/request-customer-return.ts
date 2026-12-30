import { MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  acquireLockStep,
  beginReturnOrderWorkflow,
  confirmReturnRequestWorkflow,
  releaseLockStep,
  requestItemReturnWorkflow,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows";
import {
  getReturnableFulfillments,
  getReturnableItems,
  RETURN_WINDOW_DAYS,
  SELF_SERVICE_ORDER_FIELDS,
  SelfServiceOrder,
} from "../utils/order-self-service";
import { validateCustomerOrderStep } from "./cancel-customer-order";

export type RequestCustomerReturnInput = {
  order_id: string;
  customer_id: string;
  items: { id: string; quantity: number }[];
  reason_id?: string;
  note?: string;
};

type ValidateReturnInput = {
  order: SelfServiceOrder;
  items: RequestCustomerReturnInput["items"];
};

const validateReturnStep = createStep(
  "validate-customer-return",
  async ({ order, items }: ValidateReturnInput) => {
    const returnable = new Map(
      getReturnableItems(order).map(({ id, quantity }) => [id, quantity])
    );

    if (!returnable.size) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `This order has nothing to return. You can return items within ${RETURN_WINDOW_DAYS} days of delivery.`
      );
    }
    if (items.some(({ id, quantity }) => quantity > (returnable.get(id) ?? 0))) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "You can't return more than was delivered, or return an item twice."
      );
    }
    return new StepResponse(void 0);
  }
);

/** The same three steps staff take in the admin, so the return shows up on their order page. */
export const requestCustomerReturnWorkflow = createWorkflow(
  "request-customer-return",
  function (input: RequestCustomerReturnInput) {
    acquireLockStep({ key: input.order_id, timeout: 30, ttl: 120 });

    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: SELF_SERVICE_ORDER_FIELDS,
      filters: { id: input.order_id, customer_id: input.customer_id, is_draft_order: false },
    });
    validateCustomerOrderStep({ orders, order_id: input.order_id });

    const order = transform({ orders }, ({ orders }) => orders[0] as unknown as SelfServiceOrder);
    validateReturnStep({ order, items: input.items });

    const orderChange = beginReturnOrderWorkflow.runAsStep({
      input: transform({ order, input }, ({ order, input }) => ({
        order_id: order.id,
        // The items go back into stock at the location they were sent from
        location_id: getReturnableFulfillments(order)[0].location_id,
        created_by: input.customer_id,
      })),
    });

    requestItemReturnWorkflow.runAsStep({
      input: transform({ orderChange, input }, ({ orderChange, input }) => ({
        return_id: orderChange.return_id!,
        items: input.items.map(({ id, quantity }) => ({
          id,
          quantity,
          reason_id: input.reason_id,
          internal_note: input.note,
        })),
      })),
    });

    confirmReturnRequestWorkflow.runAsStep({
      input: transform({ orderChange, input }, ({ orderChange, input }) => ({
        return_id: orderChange.return_id!,
        confirmed_by: input.customer_id,
      })),
    });

    releaseLockStep({ key: input.order_id });

    return new WorkflowResponse(transform({ orderChange }, ({ orderChange }) => ({ id: orderChange.return_id! })));
  }
);
