import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import { CONTACT_MODULE } from "../modules/contact";
import ContactModuleService from "../modules/contact/service";

export type CreateContactMessageInput = { name: string; email: string; message: string };

export const createContactMessageStep = createStep(
  "create-contact-message",
  async (input: CreateContactMessageInput, { container }) => {
    const service: ContactModuleService = container.resolve(CONTACT_MODULE);
    const message = await service.createContactMessages(input);
    return new StepResponse(message, message.id);
  },
  async (id, { container }) => {
    if (!id) return;
    const service: ContactModuleService = container.resolve(CONTACT_MODULE);
    await service.deleteContactMessages(id);
  }
);

export const createContactMessageWorkflow = createWorkflow(
  "create-contact-message",
  function (input: CreateContactMessageInput) {
    const message = createContactMessageStep(input);
    emitEventStep({ eventName: "contact.message_created", data: { id: message.id } });
    return new WorkflowResponse(message);
  }
);
