import { randomInt } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, PromotionStatus } from "@medusajs/framework/utils";
import { LOYALTY_MODULE } from "../../modules/loyalty";
import LoyaltyModuleService from "../../modules/loyalty/service";
import { STORE_CONTENT_MODULE } from "../../modules/store_content";
import StoreContentModuleService from "../../modules/store_content/service";
import {
  LOYALTY_CURRENCY,
  LOYALTY_DEFAULTS,
  LOYALTY_KEY,
  LoyaltySettings,
} from "../../utils/loyalty";

/** `started_at` is when staff last switched the program on */
export type SavedLoyaltySettings = LoyaltySettings & { started_at?: string | null };

export const getLoyaltySettings = async (
  container: MedusaContainer
): Promise<SavedLoyaltySettings> => {
  const service: StoreContentModuleService = container.resolve(STORE_CONTENT_MODULE);
  const [saved] = await service.listStoreContents({ key: LOYALTY_KEY });
  return { ...LOYALTY_DEFAULTS, ...saved?.value };
};

/** The settings that everyone may see */
export const getLoyaltyProgram = async (container: MedusaContainer) => {
  const { started_at: _, ...settings } = await getLoyaltySettings(container);
  return { ...settings, currency_code: LOYALTY_CURRENCY };
};

// Without letters and numbers that look alike
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const createCode = (length: number) =>
  Array.from({ length }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export const listLoyaltyEntries = async (container: MedusaContainer, customer_id: string) => {
  const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
  const entries = await service.listLoyaltyEntries(
    { customer_id },
    { order: { created_at: "DESC", id: "DESC" }, take: 50 }
  );
  const orderIds = [...new Set(entries.flatMap(({ order_id }) => order_id ?? []))];
  const { data: orders } = orderIds.length
    ? await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order",
        fields: ["id", "display_id"],
        filters: { id: orderIds },
      })
    : { data: [] };
  const numbers = new Map(orders.map(({ id, display_id }) => [id, Number(display_id)]));
  return entries.map(({ id, type, points, created_at, order_id, note }) => ({
    id,
    type,
    points,
    created_at,
    order_display_id: numbers.get(order_id ?? "") ?? null,
    note,
  }));
};

/** Vouchers that can still be used */
export const listVouchers = async (container: MedusaContainer, customer_id: string) => {
  const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
  const entries = await service.listLoyaltyEntries(
    { customer_id, type: "redeemed" },
    { order: { created_at: "DESC" }, take: null }
  );
  if (!entries.length) return [];
  const { data: promotions } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "promotion",
    fields: ["code", "used", "limit"],
    filters: { code: entries.map((entry) => entry.voucher_code!), status: PromotionStatus.ACTIVE },
  });
  const usable = new Set(
    promotions.filter(({ used, limit }) => (used ?? 0) < (limit ?? 1)).map(({ code }) => code)
  );
  return entries
    .filter((entry) => usable.has(entry.voucher_code!))
    .map((entry) => ({
      code: entry.voucher_code!,
      amount: entry.voucher_amount!,
      currency_code: LOYALTY_CURRENCY,
    }));
};

export const hasDeliveredOrder = async (container: MedusaContainer, customer_id: string) => {
  const { rows } = await container.resolve(ContainerRegistrationKeys.PG_CONNECTION).raw<{
    rows: unknown[];
  }>(
    `select 1 from "order"
     join order_fulfillment link on link.order_id = "order".id and link.deleted_at is null
     join fulfillment on fulfillment.id = link.fulfillment_id
     where "order".customer_id = ? and fulfillment.delivered_at is not null limit 1`,
    [customer_id]
  );
  return rows.length > 0;
};

/**
 * Whether someone else ordered with this phone number before. Then the "friend" isn't a new
 * customer, but probably the same person with a second account.
 */
export const isPhoneKnown = async (
  container: MedusaContainer,
  order: { customer_id: string; created_at: Date | string; phone?: string | null }
) => {
  // The last 10 digits are the same with and without the country code
  const digits = (order.phone ?? "").replace(/\D/g, "").slice(-10);
  if (digits.length < 10) return true;
  const { rows } = await container.resolve(ContainerRegistrationKeys.PG_CONNECTION).raw<{
    rows: unknown[];
  }>(
    `select 1 from "order"
     join order_address address on address.id = "order".shipping_address_id
     where "order".created_at < ? and "order".customer_id is distinct from ?
       and "order".deleted_at is null
       and right(regexp_replace(address.phone, '[^0-9]', '', 'g'), 10) = ? limit 1`,
    [new Date(order.created_at), order.customer_id, digits]
  );
  return rows.length > 0;
};
