import { MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { STEADFAST_MODULE } from "../modules/steadfast";
import SteadfastModuleService from "../modules/steadfast/service";

const FINAL_STATUSES = ["delivered", "partial_delivered", "cancelled"];

export type UpdateSteadfastStatusInput = {
  order_id?: string;
  consignment_id?: string;
  /** From a verified notification. Without it, Steadfast is asked. */
  status?: string;
};

const updateStatusStep = createStep(
  "update-steadfast-status",
  async ({ status, ...input }: UpdateSteadfastStatusInput, { container }) => {
    const service = container.resolve<SteadfastModuleService>(STEADFAST_MODULE);
    const filters = input.order_id
      ? { order_id: input.order_id }
      : { consignment_id: input.consignment_id! };
    const [record] = await service.listConsignments(filters);
    if (!record?.consignment_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order isn't sent to Steadfast.");
    }

    const latest = status ?? (await service.courier.getStatus("cid", record.consignment_id));
    // Notifications can arrive late: a delivered parcel doesn't become pending again
    const isLate =
      !!status &&
      FINAL_STATUSES.includes(record.status ?? "") &&
      !FINAL_STATUSES.includes(status);
    if (!latest || isLate) return new StepResponse(record);

    return new StepResponse(
      await service.updateConsignments({ id: record.id, status: latest }),
      { id: record.id, status: record.status }
    );
  },
  async (previous, { container }) => {
    if (!previous) return;
    await container
      .resolve<SteadfastModuleService>(STEADFAST_MODULE)
      .updateConsignments(previous);
  }
);

export const updateSteadfastStatusWorkflow = createWorkflow(
  "update-steadfast-status",
  function (input: UpdateSteadfastStatusInput) {
    return new WorkflowResponse(updateStatusStep(input));
  }
);
