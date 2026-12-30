import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { WISHLIST_MODULE } from "../modules/wishlist";
import WishlistModuleService from "../modules/wishlist/service";

export type AddWishlistItemsInput = { customer_id: string; product_ids: string[] };

/** Skips products that are saved already or no longer for sale. */
export const addWishlistItemsStep = createStep(
  "add-wishlist-items",
  async ({ customer_id, product_ids }: AddWishlistItemsInput, { container }) => {
    const wishlistService: WishlistModuleService = container.resolve(WISHLIST_MODULE);
    const { data: products } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product",
      fields: ["id"],
      filters: { id: product_ids, status: ProductStatus.PUBLISHED },
    });
    const existing = await wishlistService.listWishlistItems(
      { customer_id, product_id: product_ids },
      { take: product_ids.length }
    );
    const saved = new Set(existing.map(({ product_id }) => product_id));

    const created = await wishlistService.createWishlistItems(
      products
        .filter(({ id }) => !saved.has(id))
        .map(({ id }) => ({ customer_id, product_id: id }))
    );
    const ids = created.map(({ id }) => id);
    return new StepResponse(ids, ids);
  },
  async (ids, { container }) => {
    if (!ids?.length) return;
    const wishlistService: WishlistModuleService = container.resolve(WISHLIST_MODULE);
    await wishlistService.deleteWishlistItems(ids);
  }
);

export const addWishlistItemsWorkflow = createWorkflow(
  "add-wishlist-items",
  function (input: AddWishlistItemsInput) {
    return new WorkflowResponse(addWishlistItemsStep(input));
  }
);
