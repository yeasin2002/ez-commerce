import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { LOYALTY_MODULE } from "../../../../../modules/loyalty";
import LoyaltyModuleService from "../../../../../modules/loyalty/service";
import { adjustPointsWorkflow } from "../../../../../workflows/adjust-points";
import { listLoyaltyEntries } from "../../../../../workflows/steps/loyalty";
import { AdjustPointsSchema } from "../../../loyalty/middlewares";

const getPoints = async ({ scope, params }: MedusaRequest) => ({
  balance: await scope.resolve<LoyaltyModuleService>(LOYALTY_MODULE).getBalance(params.id),
  entries: await listLoyaltyEntries(scope, params.id),
});

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return res.status(200).json(await getPoints(req));
}

export async function POST(req: MedusaRequest<AdjustPointsSchema>, res: MedusaResponse) {
  const { points, note } = req.validatedBody;
  await adjustPointsWorkflow(req.scope).run({ input: { customer_id: req.params.id, points, note } });

  return res.status(200).json(await getPoints(req as MedusaRequest));
}
