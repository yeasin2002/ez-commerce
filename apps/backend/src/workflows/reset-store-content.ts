import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { STORE_CONTENT_MODULE } from "../modules/store_content";
import StoreContentModuleService from "../modules/store_content/service";
import type { StoreContentSection } from "../utils/store-content";

export type ResetStoreContentInput = { key: StoreContentSection };

/** Deletes the saved section, so the store shows its default again. */
export const resetStoreContentStep = createStep(
  "reset-store-content",
  async ({ key }: ResetStoreContentInput, { container }) => {
    const service: StoreContentModuleService = container.resolve(STORE_CONTENT_MODULE);
    const [previous] = await service.listStoreContents({ key });
    if (!previous) return new StepResponse({ key }, null);

    await service.deleteStoreContents(previous.id);
    return new StepResponse({ key }, { id: previous.id, key, value: previous.value });
  },
  async (previous, { container }) => {
    if (!previous) return;
    const service: StoreContentModuleService = container.resolve(STORE_CONTENT_MODULE);
    await service.createStoreContents(previous);
  }
);

export const resetStoreContentWorkflow = createWorkflow(
  "reset-store-content",
  function (input: ResetStoreContentInput) {
    return new WorkflowResponse(resetStoreContentStep(input));
  }
);
