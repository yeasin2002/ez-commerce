import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { InferTypeOf } from "@medusajs/framework/types";
import { NEWSLETTER_MODULE } from "../modules/newsletter";
import Subscriber from "../modules/newsletter/models/subscriber";
import NewsletterModuleService from "../modules/newsletter/service";

export type CreateSubscriberInput = {
  email: string;
};

type SubscriberDTO = InferTypeOf<typeof Subscriber>;

export const createSubscriberStep = createStep(
  "create-subscriber",
  async (input: CreateSubscriberInput, { container }) => {
    const newsletterService: NewsletterModuleService = container.resolve(NEWSLETTER_MODULE);
    const email = input.email.toLowerCase();

    // Check if subscriber already exists
    const existing = await newsletterService.listSubscribers({ email });
    if (existing.length > 0) {
      // This run did not create the row, so a rollback must not delete it.
      // Explicit null: if omitted, StepResponse passes the output to the compensation.
      return new StepResponse<SubscriberDTO, string | null>(existing[0], null);
    }

    const subscriber = await newsletterService.createSubscribers({ email });
    return new StepResponse<SubscriberDTO, string | null>(subscriber, subscriber.id);
  },
  async (subscriberId, { container }) => {
    if (!subscriberId) return;
    const newsletterService: NewsletterModuleService = container.resolve(NEWSLETTER_MODULE);
    await newsletterService.deleteSubscribers(subscriberId);
  }
);

export const createSubscriberWorkflow = createWorkflow(
  "create-subscriber",
  function (input: CreateSubscriberInput) {
    const subscriber = createSubscriberStep(input);
    return new WorkflowResponse(subscriber);
  }
);
