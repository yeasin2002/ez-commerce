import { Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";

const STUCK_AFTER_MS = 10 * 60 * 1000;

type Status = "pending" | "failure";
type NotificationService = {
  listNotifications: (filters: object, config: object) => Promise<{ id: string }[]>;
  // Works, but is missing from the type
  updateNotifications: (data: { id: string; status: Status }[]) => Promise<unknown>;
};

const failStuckEmailsStep = createStep(
  "fail-stuck-emails",
  async (_: void, { container }) => {
    const service = container.resolve(Modules.NOTIFICATION) as unknown as NotificationService;
    const stuck = await service.listNotifications(
      {
        channel: "email",
        status: "pending",
        created_at: { $lt: new Date(Date.now() - STUCK_AFTER_MS).toISOString() },
      },
      { select: ["id"], take: null }
    );
    const ids = stuck.map(({ id }) => id);
    if (ids.length) {
      await service.updateNotifications(ids.map((id) => ({ id, status: "failure" })));
    }
    return new StepResponse(ids, ids);
  },
  async (ids, { container }) => {
    if (!ids?.length) return;
    const service = container.resolve(Modules.NOTIFICATION) as unknown as NotificationService;
    await service.updateNotifications(ids.map((id) => ({ id, status: "pending" })));
  }
);

/** An email stays pending when the server stops while sending it. Medusa resends only failed ones. */
export const failStuckEmailsWorkflow = createWorkflow("fail-stuck-emails", function () {
  return new WorkflowResponse(failStuckEmailsStep());
});
