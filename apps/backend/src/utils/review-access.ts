import { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { REVIEW_MODULE } from "../modules/review";
import ReviewModuleService from "../modules/review/service";

export type ReviewAccessInput = { customer_id: string; product_id: string };

/**
 * Whether a customer can review a product, which takes a delivered or completed order with it.
 * `reason` tells why not.
 */
export const getReviewAccess = async (
  container: MedusaContainer,
  { customer_id, product_id }: ReviewAccessInput
) => {
  const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
  const [review = null] = await reviewService.listReviews({ customer_id, product_id });
  if (review) return { review, order_id: null, reason: "already_reviewed" as const };

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "status", "items.product_id", "items.detail.delivered_quantity"],
    // Works, but is missing from the type
    filters: { customer_id, items: { product_id } } as object,
  });
  const orders = data.filter(
    ({ status, items }) =>
      !["canceled", "draft"].includes(status) &&
      items?.some((item) => item?.product_id === product_id)
  );
  const received = orders.find(
    ({ status, items }) =>
      status === "completed" ||
      items?.some(
        (item) =>
          item?.product_id === product_id && Number(item.detail?.delivered_quantity ?? 0) > 0
      )
  );
  if (received) return { review: null, order_id: received.id, reason: null };

  return {
    review: null,
    order_id: null,
    reason: orders.length ? ("not_delivered" as const) : ("not_purchased" as const),
  };
};
