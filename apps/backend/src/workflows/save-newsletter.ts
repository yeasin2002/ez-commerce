import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { NEWSLETTER_MODULE } from "../modules/newsletter";
import NewsletterModuleService from "../modules/newsletter/service";

export type SaveNewsletterInput = { id?: string; subject: string; body: string };

const notADraft = () =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, "This newsletter was already sent or deleted");

// In all three, nothing runs after the step, so there is nothing to undo
const saveNewsletterStep = createStep(
  "save-newsletter",
  async ({ id, subject, body }: SaveNewsletterInput, { container }) => {
    const service = container.resolve<NewsletterModuleService>(NEWSLETTER_MODULE);
    if (!id) return new StepResponse(await service.createNewsletters({ subject, body }));

    // In one query, so the text can't change any more once somebody pressed Send
    const changed = await container
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)("newsletter")
      .where({ id, status: "draft" })
      .update({ subject, body, updated_at: new Date() });
    if (!changed) throw notADraft();
    return new StepResponse(await service.retrieveNewsletter(id));
  }
);

const deleteNewsletterStep = createStep(
  "delete-newsletter",
  async ({ id }: { id: string }, { container }) => {
    const deleted = await container
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)("newsletter")
      .where({ id, status: "draft" })
      .delete();
    if (!deleted) throw notADraft();
    return new StepResponse({ id });
  }
);

const startNewsletterStep = createStep(
  "start-newsletter",
  async ({ id }: { id: string }, { container }) => {
    const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    await db.transaction(async (trx) => {
      // Of two people who press Send, only one changes the draft
      const started = await trx("newsletter")
        .where({ id, status: "draft" })
        .update({ status: "sending", updated_at: new Date() });
      if (!started) throw notADraft();

      const { rowCount } = await trx.raw(
        `insert into newsletter_delivery (id, newsletter_id, email)
         select 'nldel_' || gen_random_uuid(), ?, email
         from newsletter_subscriber where deleted_at is null`,
        [id]
      );
      if (!rowCount) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There are no subscribers yet");
      }
    });
    return new StepResponse({ id });
  }
);

/** Creates a draft, or changes one when it gets an id. */
export const saveNewsletterWorkflow = createWorkflow(
  "save-newsletter",
  function (input: SaveNewsletterInput) {
    return new WorkflowResponse(saveNewsletterStep(input));
  }
);

export const deleteNewsletterWorkflow = createWorkflow(
  "delete-newsletter",
  function (input: { id: string }) {
    return new WorkflowResponse(deleteNewsletterStep(input));
  }
);

/** Lists who gets it. The job send-newsletters sends the emails. */
export const startNewsletterWorkflow = createWorkflow(
  "start-newsletter",
  function (input: { id: string }) {
    return new WorkflowResponse(startNewsletterStep(input));
  }
);
