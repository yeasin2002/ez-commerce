import { MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { CONTACT_MODULE } from "../modules/contact";
import ContactModuleService from "../modules/contact/service";

export type UpdateContactMessageInput = { id: string; status: "new" | "resolved" };

export const updateContactMessageStep = createStep(
  "update-contact-message",
  async (input: UpdateContactMessageInput, { container }) => {
    const service: ContactModuleService = container.resolve(CONTACT_MODULE);
    const [previous] = await service.listContactMessages({ id: input.id });
    if (!previous) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "This message doesn't exist");
    }
    const message = await service.updateContactMessages(input);
    return new StepResponse(message, { id: previous.id, status: previous.status });
  },
  async (previous, { container }) => {
    if (!previous) return;
    const service: ContactModuleService = container.resolve(CONTACT_MODULE);
    await service.updateContactMessages(previous);
  }
);

export const updateContactMessageWorkflow = createWorkflow(
  "update-contact-message",
  function (input: UpdateContactMessageInput) {
    return new WorkflowResponse(updateContactMessageStep(input));
  }
);
