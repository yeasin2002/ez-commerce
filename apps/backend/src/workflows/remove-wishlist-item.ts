import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { WISHLIST_MODULE } from "../modules/wishlist";
import WishlistModuleService from "../modules/wishlist/service";

export type RemoveWishlistItemInput = { customer_id: string; product_id: string };

export const removeWishlistItemStep = createStep(
  "remove-wishlist-item",
  async (input: RemoveWishlistItemInput, { container }) => {
    const wishlistService: WishlistModuleService = container.resolve(WISHLIST_MODULE);
    const items = await wishlistService.listWishlistItems(input);
    await wishlistService.deleteWishlistItems(items.map(({ id }) => id));
    return new StepResponse(undefined, items);
  },
  async (items, { container }) => {
    if (!items?.length) return;
    const wishlistService: WishlistModuleService = container.resolve(WISHLIST_MODULE);
    await wishlistService.createWishlistItems(items);
  }
);

export const removeWishlistItemWorkflow = createWorkflow(
  "remove-wishlist-item",
  function (input: RemoveWishlistItemInput) {
    return new WorkflowResponse(removeWishlistItemStep(input));
  }
);
