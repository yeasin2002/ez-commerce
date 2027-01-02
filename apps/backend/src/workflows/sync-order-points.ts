import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import type { MedusaContainer } from "@medusajs/framework/types";
import { LOYALTY_MODULE } from "../modules/loyalty";
import LoyaltyModuleService from "../modules/loyalty/service";
import { getKeptValue, getPoints, LOYALTY_CURRENCY, LoyaltyEntryType } from "../utils/loyalty";
import { getLoyaltySettings, isPhoneKnown } from "./steps/loyalty";

type Order = Parameters<typeof getKeptValue>[0] & {
  id: string;
  customer_id: string;
  created_at: string;
  canceled_at?: string | null;
  currency_code: string;
  customer?: { has_account: boolean } | null;
  shipping_address?: { phone?: string | null } | null;
  promotions?: ({ code?: string | null } | null)[] | null;
};

/**
 * Compares the points an order should give now with the points it gave before, and adds the
 * difference. So it can run again after every delivery, return or cancellation, in any order.
 */
const syncOrder = async (container: MedusaContainer, order_id: string) => {
  const {
    data: [order],
  } = (await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "created_at",
      "canceled_at",
      "currency_code",
      "total",
      "items.*",
      "items.total",
      "items.detail.*",
      "customer.has_account",
      "shipping_address.phone",
      "promotions.code",
    ],
    filters: { id: order_id },
  })) as unknown as { data: Order[] };
  if (!order?.customer_id || !order.customer?.has_account) return;
  if (order.currency_code !== LOYALTY_CURRENCY) return;

  const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
  const settings = await getLoyaltySettings(container);
  const entries = await service.listLoyaltyEntries({ order_id }, { take: null });
  const value = getKeptValue(order);

  const setPoints = async (
    type: LoyaltyEntryType,
    customer_id: string,
    wanted: number,
    extra: { spend_per_point?: number } = {}
  ) => {
    const earlier = entries.filter((e) => e.type === type && e.customer_id === customer_id);
    const points = wanted - earlier.reduce((sum, entry) => sum + entry.points, 0);
    if (!points) return;
    await service.createLoyaltyEntries({
      type,
      customer_id,
      points,
      order_id,
      key: `${type}:${order_id}:${customer_id}:${earlier.length}`,
      ...extra,
    });
  };

  const isInProgram =
    settings.is_enabled &&
    !!settings.started_at &&
    new Date(order.created_at) >= new Date(settings.started_at);

  const spend_per_point =
    entries.find((entry) => entry.spend_per_point)?.spend_per_point ??
    (isInProgram ? settings.spend_per_point : null);
  if (spend_per_point) {
    // An order can move to another account. The points stay with the first one.
    const owner = entries.find(({ type }) => type === "earned")?.customer_id ?? order.customer_id;
    await setPoints("earned", owner, getPoints(value, spend_per_point), {
      spend_per_point,
    });
  }

  const [referral] = await service.listLoyaltyReferrals({ friend_id: order.customer_id });
  if (referral) {
    let { order_id: rewardedOrder, points, min_order } = referral;
    if (
      !rewardedOrder &&
      isInProgram &&
      settings.referral_points > 0 &&
      value > 0 &&
      value >= settings.referral_min_order &&
      !(await isPhoneKnown(container, { ...order, phone: order.shipping_address?.phone }))
    ) {
      [rewardedOrder, points, min_order] = [
        order_id,
        settings.referral_points,
        settings.referral_min_order,
      ];
      await service.updateLoyaltyReferrals({ id: referral.id, order_id, points, min_order });
    }
    if (rewardedOrder === order_id) {
      const wanted = value > 0 && value >= (min_order ?? 0) ? (points ?? 0) : 0;
      await setPoints("referral", order.customer_id, wanted);
      await setPoints("referral", referral.referrer_id, wanted);
    }
  }

  // Medusa doesn't make a used code valid again after a cancellation
  const codes = (order.promotions ?? []).flatMap((promotion) => promotion?.code ?? []);
  if (order.canceled_at && codes.length) {
    const redeemed = await service.listLoyaltyEntries({ type: "redeemed", voucher_code: codes });
    for (const { customer_id, voucher_code, points } of redeemed) {
      const key = `voucher_returned:${voucher_code}`;
      if ((await service.listLoyaltyEntries({ key })).length) continue;
      await service.createLoyaltyEntries({
        type: "voucher_returned",
        customer_id,
        points: -points,
        order_id,
        voucher_code,
        key,
      });
    }
  }
};

const syncOrderPointsStep = createStep(
  "sync-order-points",
  async ({ order_id }: { order_id: string }, { container }) => {
    await container
      .resolve(Modules.LOCKING)
      // Two orders of one friend must not both become the rewarded one, so it's one lock for all
      .execute("loyalty-orders", () => syncOrder(container, order_id), { timeout: 30 });
    return new StepResponse(void 0);
  }
);

export const syncOrderPointsWorkflow = createWorkflow(
  "sync-order-points",
  function (input: { order_id: string }) {
    syncOrderPointsStep(input);
    return new WorkflowResponse(void 0);
  }
);
