import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";

/** Shows a message under the bell in the admin. A failure must not undo what it reports. */
export const notifyStaffStep = createStep(
  "notify-staff",
  async (data: { title: string; description: string }, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
    logger.warn(`${data.title}: ${data.description}`);
    try {
      await container
        .resolve(Modules.NOTIFICATION)
        .createNotifications({ to: "", channel: "feed", template: "admin-ui", data });
    } catch (error) {
      logger.error(`The admin notification failed: ${(error as Error).message}`);
    }
    return new StepResponse(void 0);
  }
);
