import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, generateEntityId, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { openToken, StopPurpose } from "../emails/link-token";
import { NEWSLETTER_MODULE } from "../modules/newsletter";
import NewsletterModuleService from "../modules/newsletter/service";

/** What stops for an email address, by the kind of email the link was in */
const STOP: Record<StopPurpose, (container: MedusaContainer, email: string) => Promise<unknown>> = {
  newsletter: (container, email) =>
    container.resolve<NewsletterModuleService>(NEWSLETTER_MODULE).deleteSubscribers({ email }),
  cart_reminder: (container, email) =>
    container
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)("cart_reminder_opt_out")
      .insert({ id: generateEntityId(undefined, "cremout"), email })
      .onConflict()
      .ignore(),
};

// Nothing runs after it, so there is nothing to undo
const unsubscribeStep = createStep(
  "unsubscribe",
  async ({ token }: { token: string }, { container }) => {
    for (const purpose of Object.keys(STOP) as StopPurpose[]) {
      const email = openToken(container, purpose, token);
      if (email === null) continue;
      await STOP[purpose](container, email);
      return new StepResponse({ success: true });
    }
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This link isn't valid");
  }
);

/** Stops the kind of email that the link was in. Using a link again is fine. */
export const unsubscribeWorkflow = createWorkflow(
  "unsubscribe",
  function (input: { token: string }) {
    return new WorkflowResponse(unsubscribeStep(input));
  }
);
