import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { STORE_CONTENT_MODULE } from "../modules/store_content";
import StoreContentModuleService from "../modules/store_content/service";
import type { LOYALTY_KEY } from "../utils/loyalty";
import type { SIZE_GUIDES_KEY } from "../utils/size-guides";
import type { StoreContentSection } from "../utils/store-content";

export type SaveStoreContentInput = {
  key: StoreContentSection | typeof SIZE_GUIDES_KEY | typeof LOYALTY_KEY;
  value: Record<string, unknown>;
};

export const saveStoreContentStep = createStep(
  "save-store-content",
  async ({ key, value }: SaveStoreContentInput, { container }) => {
    const service: StoreContentModuleService = container.resolve(STORE_CONTENT_MODULE);
    const [previous] = await service.listStoreContents({ key });
    const saved = previous
      ? await service.updateStoreContents({ id: previous.id, value })
      : await service.createStoreContents({ key, value });
    return new StepResponse(saved, { id: saved.id, previousValue: previous?.value });
  },
  async (change, { container }) => {
    if (!change) return;
    const service: StoreContentModuleService = container.resolve(STORE_CONTENT_MODULE);
    if (change.previousValue) {
      await service.updateStoreContents({ id: change.id, value: change.previousValue });
    } else {
      await service.deleteStoreContents(change.id);
    }
  }
);

export const saveStoreContentWorkflow = createWorkflow(
  "save-store-content",
  function (input: SaveStoreContentInput) {
    return new WorkflowResponse(saveStoreContentStep(input));
  }
);
