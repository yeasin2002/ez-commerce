import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { STEADFAST_MODULE } from "../../../../../../../modules/steadfast";
import SteadfastModuleService from "../../../../../../../modules/steadfast/service";
import {
  getCancelRefusal,
  getRefund,
  getReturnableItems,
  getReturnRefusal,
  SELF_SERVICE_ORDER_FIELDS,
  SELF_SERVICE_RETURN_FIELDS,
  SelfServiceOrder,
  SelfServiceReturn,
} from "../../../../../../../utils/order-self-service";

/** What the customer can still do with this order, and the returns they already asked for */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const {
    data: [data],
  } = await query.graph({
    entity: "order",
    fields: SELF_SERVICE_ORDER_FIELDS,
    filters: {
      id: req.params.id,
      customer_id: req.auth_context.actor_id,
      is_draft_order: false,
    },
  });

  if (!data) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order id not found: ${req.params.id}`);
  }
  const order = data as unknown as SelfServiceOrder;

  const consignments = await req.scope
    .resolve<SteadfastModuleService>(STEADFAST_MODULE)
    .listConsignments({ order_id: order.id });
  const { data: returns } = await query.graph({
    entity: "return",
    fields: [
      "id",
      ...SELF_SERVICE_RETURN_FIELDS,
      "items.id",
      "items.reason.label",
    ],
    // "open" returns are drafts staff are still working on
    filters: { order_id: order.id, status: ["requested", "partially_received", "received", "canceled"] },
  });

  const pastReturns = returns as unknown as SelfServiceReturn[];

  return res.status(200).json({
    cancel_refusal: getCancelRefusal(order, !!consignments.length),
    refund: getRefund(order),
    returnable_items: getReturnableItems(order, pastReturns),
    return_refusal: getReturnRefusal(order, pastReturns),
    returns,
  });
}
