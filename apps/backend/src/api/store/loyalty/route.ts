import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getLoyaltyProgram } from "../../../workflows/steps/loyalty";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return res.status(200).json({ program: await getLoyaltyProgram(req.scope) });
}
