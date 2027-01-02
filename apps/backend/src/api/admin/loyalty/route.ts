import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { LoyaltySettings } from "../../../utils/loyalty";
import { saveLoyaltySettingsWorkflow } from "../../../workflows/save-loyalty-settings";
import { getLoyaltyProgram } from "../../../workflows/steps/loyalty";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return res.status(200).json({ program: await getLoyaltyProgram(req.scope) });
}

export async function POST(req: MedusaRequest<LoyaltySettings>, res: MedusaResponse) {
  await saveLoyaltySettingsWorkflow(req.scope).run({ input: req.validatedBody });

  return res.status(200).json({ program: await getLoyaltyProgram(req.scope) });
}
