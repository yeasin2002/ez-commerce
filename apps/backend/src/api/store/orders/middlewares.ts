import {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { defaultStoreRetrieveOrderFields } from "@medusajs/medusa/api/store/orders/query-config";

// Payment `data` can hold provider secrets, so only these payment fields are readable.
const SAFE_PAYMENT_FIELDS = ["id", "provider_id", "amount", "currency_code", "created_at"].map(
  (field) => `payment_collections.payments.${field}`
);

// "*items" and "items.*" mean the same thing
const normalizeField = (field: string) =>
  field.startsWith("*") ? `${field.slice(1)}.*` : field;

// Everything someone other than the owner may select. An allowlist, because relations such as
// customer.orders or cart lead to unmasked personal data.
const GUEST_ORDER_FIELDS = new Set([
  ...defaultStoreRetrieveOrderFields.map(normalizeField),
  ...SAFE_PAYMENT_FIELDS,
  "items.metadata",
  "items.metadata.*",
  "items.product.*",
]);

const MASKED_ADDRESS_FIELDS = ["phone", "address_1", "address_2"];

const maskAddress = (address?: Record<string, unknown> | null) => {
  for (const field of MASKED_ADDRESS_FIELDS) {
    if (address?.[field]) {
      address[field] = "***";
    }
  }
};

const getOrderAccess = async (req: AuthenticatedMedusaRequest) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "customer.has_account"],
    filters: { id: req.params.id },
  });

  if (!order) {
    return "unknown";
  }
  if (order.customer_id && order.customer_id === req.auth_context?.actor_id) {
    return "owner";
  }
  return order.customer?.has_account ? "other_account" : "guest";
};

const restrictToGuestView = (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const requested = req.queryConfig.fields.map(normalizeField);
  req.queryConfig.fields = requested.filter((field) => GUEST_ORDER_FIELDS.has(field));
  if (requested.includes("payment_collections.payments.*")) {
    req.queryConfig.fields.push(...SAFE_PAYMENT_FIELDS);
  }

  const json = res.json.bind(res);
  res.json = (body: any) => {
    maskAddress(body?.order?.shipping_address);
    maskAddress(body?.order?.billing_address);
    return json(body);
  };
};

export async function protectOrder(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const access = await getOrderAccess(req);

  if (access === "other_account") {
    // Same error as the core route gives for an unknown ID
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order id not found: ${req.params.id}`
    );
  }
  if (access === "guest") {
    restrictToGuestView(req, res);
  }

  next();
}

// Any customer may request a transfer, and the core routes answer with the full order.
export async function protectTransferResponse(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const access = await getOrderAccess(req);

  if (access === "other_account") {
    const json = res.json.bind(res);
    res.json = (body: any) => json(body?.order ? { order: { id: body.order.id } } : body);
  }
  if (access === "guest") {
    restrictToGuestView(req, res);
  }

  next();
}

export const orderPrivacyStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id",
    method: "GET",
    middlewares: [protectOrder],
  },
  {
    matcher: "/store/orders/:id/transfer/request",
    method: "POST",
    middlewares: [protectTransferResponse],
  },
  {
    matcher: "/store/orders/:id/transfer/cancel",
    method: "POST",
    middlewares: [protectTransferResponse],
  },
];
