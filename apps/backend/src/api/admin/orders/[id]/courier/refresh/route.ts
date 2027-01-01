import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateSteadfastStatusWorkflow } from "../../../../../../workflows/update-steadfast-status";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await updateSteadfastStatusWorkflow(req.scope).run({
    input: { order_id: req.params.id },
  });

  return res.status(200).json({ consignment: result });
}
