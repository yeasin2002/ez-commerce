import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import { getPersonalisation } from "../../../utils/personalisation";
import { normalizePhone } from "../../../utils/phone";
import { OrderLookupSchema } from "./middlewares";

// No name, address, email or phone, and no order ID, which would open the confirmation page.
const ORDER_FIELDS = [
  "display_id",
  "status",
  "created_at",
  "canceled_at",
  "currency_code",
  "item_subtotal",
  "shipping_subtotal",
  "discount_subtotal",
  "tax_total",
  "total",
];
const ITEM_FIELDS = [
  "id",
  "title",
  "product_title",
  "variant_title",
  "thumbnail",
  "quantity",
  "unit_price",
];
const SHIPPING_METHOD_FIELDS = ["id", "name"];
const FULFILLMENT_FIELDS = ["packed_at", "shipped_at", "delivered_at", "canceled_at"];
const LABEL_FIELDS = ["id", "tracking_number", "tracking_url"];

type Row = Record<string, unknown>;

const prefix = (relation: string, fields: string[]) =>
  fields.map((field) => `${relation}.${field}`);

const pick = (row: Row, fields: string[]) =>
  Object.fromEntries(fields.map((field) => [field, row[field] ?? null]));

// Medusa returns more than was asked for, so the response is built from the lists above.
const toPublicOrder = (order: Row) => ({
  ...pick(order, [...ORDER_FIELDS, "fulfillment_status", "payment_status"]),
  items: ((order.items ?? []) as Row[]).map((item) => ({
    ...pick(item, ITEM_FIELDS),
    // The printed text, without the other metadata
    personalisation: getPersonalisation(item) ?? null,
  })),
  shipping_methods: ((order.shipping_methods ?? []) as Row[]).map((method) =>
    pick(method, SHIPPING_METHOD_FIELDS)
  ),
  fulfillments: ((order.fulfillments ?? []) as Row[]).map((fulfillment) => ({
    ...pick(fulfillment, FULFILLMENT_FIELDS),
    labels: ((fulfillment.labels ?? []) as Row[]).map((label) => pick(label, LABEL_FIELDS)),
  })),
});

export async function POST(req: MedusaRequest<OrderLookupSchema>, res: MedusaResponse) {
  const { order_number, contact } = req.validatedBody;

  const {
    data: [match],
  } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "email", "shipping_address.phone", "billing_address.phone"],
    filters: { display_id: String(order_number), is_draft_order: false },
  });

  const contacts = [
    match?.email?.toLowerCase(),
    normalizePhone(match?.shipping_address?.phone ?? ""),
    normalizePhone(match?.billing_address?.phone ?? ""),
  ];
  if (!contact || !contacts.includes(contact)) {
    // The same answer for an unknown order and for wrong details
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "We couldn't find an order with these details."
    );
  }

  const { result } = await getOrderDetailWorkflow(req.scope).run({
    input: {
      order_id: match.id,
      fields: [
        ...ORDER_FIELDS,
        ...prefix("items", [...ITEM_FIELDS, "metadata"]),
        ...prefix("shipping_methods", SHIPPING_METHOD_FIELDS),
        ...prefix("fulfillments", FULFILLMENT_FIELDS),
        ...prefix("fulfillments.labels", LABEL_FIELDS),
      ],
    },
  });

  return res.status(200).json({ order: toPublicOrder(result as unknown as Row) });
}
