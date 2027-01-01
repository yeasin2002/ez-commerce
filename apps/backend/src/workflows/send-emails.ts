import type { CreateNotificationDTO } from "@medusajs/framework/types";
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { sendNotificationsStep } from "@medusajs/medusa/core-flows";

// A sent email can't be taken back, so there is nothing to compensate
export const sendEmailsWorkflow = createWorkflow(
  "send-emails",
  function (input: CreateNotificationDTO[]) {
    return new WorkflowResponse(sendNotificationsStep(input));
  }
);
