import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { SSLCOMMERZ_PROVIDER } from "../start-online-payment";
import { checkPersonalisedLines } from "../steps/personalised-lines";

/**
 * When an order fails after a held payment was authorized, Medusa cancels that payment, which sends
 * the money back, but leaves its session authorized. Completing the cart again would then create an
 * order on the cancelled payment.
 */
completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  const onlineSessions = (cart.payment_collection?.payment_sessions ?? []).filter(
    (session) => session?.provider_id === SSLCOMMERZ_PROVIDER
  );
  // An online customer may have paid already. That cart was checked before the payment.
  if (!cart.completed_at && !onlineSessions.length) await checkPersonalisedLines(container, cart.id);

  const sessionIds = onlineSessions
    .filter((session) => session?.authorized_at)
    .map((session) => session!.id);
  if (!sessionIds.length) return;

  const payments = await container
    .resolve(Modules.PAYMENT)
    .listPayments({ payment_session_id: sessionIds } as object);
  // Medusa refunds a captured payment itself and replaces its session
  if (!payments.some(({ canceled_at, captured_at }) => canceled_at && !captured_at)) return;

  // Completing a cart that has its order only returns that order
  const {
    data: [link],
  } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cart.id },
  });
  if (link?.order_id) return;

  throw new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    "This payment was cancelled because we couldn't place your order. Please choose a payment method again."
  );
});
