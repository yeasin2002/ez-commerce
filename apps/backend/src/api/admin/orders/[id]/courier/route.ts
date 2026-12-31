import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { STEADFAST_MODULE } from "../../../../../modules/steadfast";
import SteadfastModuleService from "../../../../../modules/steadfast/service";
import { sendToSteadfastWorkflow } from "../../../../../workflows/send-to-steadfast";
import { SendToCourierSchema } from "../../courier/middlewares";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<SteadfastModuleService>(STEADFAST_MODULE);
  const [consignment = null] = await service.listConsignments({ order_id: req.params.id });

  return res.status(200).json({ is_enabled: service.isEnabled, consignment });
}

export async function POST(
  req: AuthenticatedMedusaRequest<SendToCourierSchema>,
  res: MedusaResponse
) {
  const { result } = await sendToSteadfastWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      order_id: req.params.id,
      sent_by: req.auth_context.actor_id,
    },
  });

  return res.status(200).json({ consignment: result });
}
