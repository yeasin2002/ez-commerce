import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { LOYALTY_KEY, LoyaltySettings } from "../utils/loyalty";
import { saveStoreContentStep } from "./save-store-content";
import { getLoyaltySettings } from "./steps/loyalty";

/** Older orders must not earn points for a promise that nobody made when they were placed. */
const addStartStep = createStep(
  "add-loyalty-start",
  async (settings: LoyaltySettings, { container }) => {
    const previous = await getLoyaltySettings(container);
    const isSwitchedOn = settings.is_enabled && !previous.is_enabled;
    const started_at = isSwitchedOn ? new Date().toISOString() : (previous.started_at ?? null);
    return new StepResponse({
      key: LOYALTY_KEY as typeof LOYALTY_KEY,
      value: { ...settings, started_at } as Record<string, unknown>,
    });
  }
);

export const saveLoyaltySettingsWorkflow = createWorkflow(
  "save-loyalty-settings",
  function (settings: LoyaltySettings) {
    return new WorkflowResponse(saveStoreContentStep(addStartStep(settings)));
  }
);
