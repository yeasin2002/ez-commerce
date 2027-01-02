import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

const DEFAULT_HOURS = 4;
/** Older carts are left alone, so switching reminders on doesn't email everyone */
const LATEST_AFTER_HOURS = 48;

/** How long a cart must be left alone before the reminder. 0 switches reminders off. */
export const getReminderHours = () => {
  const hours = Number(process.env.CART_REMINDER_HOURS || DEFAULT_HOURS);
  return hours > 0 ? hours : 0;
};

// A cart whose online payment is open or arrived isn't abandoned, even when it has no order yet.
// Changing a product doesn't always change the cart's own date.
const ABANDONED_CARTS = `
  select cart.id, lower(cart.email) as email, line.changed_at
  from cart
  cross join lateral (
    select greatest(cart.updated_at, max(updated_at)) as changed_at,
      count(*) filter (where deleted_at is null) as items
    from cart_line_item where cart_id = cart.id
  ) line
  where cart.completed_at is null
    and cart.deleted_at is null
    and cart.email is not null
    and cart.created_at > now() - interval '30 days'
    and line.items > 0
    and line.changed_at < now() - ? * interval '1 hour'
    and line.changed_at > now() - ? * interval '1 hour'
    and not exists (
      select 1 from "order"
      where lower("order".email) = lower(cart.email) and "order".created_at >= line.changed_at
    )
    and not exists (
      select 1 from online_payment where cart_id = cart.id and status <> 'expired'
    )
    and not exists (
      select 1 from cart_reminder_opt_out where email = lower(cart.email)
    )
`;

const getLimits = () => [getReminderHours(), getReminderHours() + LATEST_AFTER_HOURS];

/** Plans a reminder for every abandoned cart: one per cart, and one per person in a week. */
export const planCartReminders = (container: MedusaContainer) =>
  container.resolve(ContainerRegistrationKeys.PG_CONNECTION).raw(
    `insert into cart_reminder (id, cart_id, email)
     select distinct on (abandoned.email)
       'crem_' || gen_random_uuid(), abandoned.id, abandoned.email
     from (${ABANDONED_CARTS}) abandoned
     where not exists (
       select 1 from cart_reminder
       where cart_id = abandoned.id
         or (email = abandoned.email and created_at > now() - interval '7 days')
     )
     order by abandoned.email, abandoned.changed_at desc
     on conflict do nothing`,
    getLimits()
  );

/** The address of a cart that is still abandoned. The shopper may have come back meanwhile. */
export const getAbandonedCartEmail = async (container: MedusaContainer, cartId: string) => {
  const { rows } = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw<{ rows: { email: string }[] }>(`${ABANDONED_CARTS} and cart.id = ?`, [
      ...getLimits(),
      cartId,
    ]);
  return rows[0]?.email;
};
