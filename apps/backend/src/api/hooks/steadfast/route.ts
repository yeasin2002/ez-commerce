import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateSteadfastStatusWorkflow } from "../../../workflows/update-steadfast-status";
import { SteadfastNotificationSchema } from "../../hooks-steadfast/middlewares";

export async function POST(req: MedusaRequest<SteadfastNotificationSchema>, res: MedusaResponse) {
  const { consignment_id, status } = req.validatedBody;
  // Other notifications only describe where the parcel is
  if (status) {
    await updateSteadfastStatusWorkflow(req.scope).run({ input: { consignment_id, status } });
  }

  return res.status(200).json({ status: "success" });
}
