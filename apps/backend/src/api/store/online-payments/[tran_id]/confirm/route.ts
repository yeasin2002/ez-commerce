import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { confirmOnlinePaymentWorkflow } from "../../../../../workflows/confirm-online-payment";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await confirmOnlinePaymentWorkflow(req.scope).run({
    input: { tran_id: req.params.tran_id },
  });

  return res.status(200).json(result);
}
