import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { REVIEW_MODULE } from "../../../../modules/review";
import ReviewModuleService from "../../../../modules/review/service";
import { getAverage } from "../helpers";

/** Average rating of every reviewed product, so a page of product cards needs one request. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const reviewService: ReviewModuleService = req.scope.resolve(REVIEW_MODULE);
  const rows = await reviewService.countRatings();

  const byProduct = new Map<string, typeof rows>();
  for (const row of rows) {
    byProduct.set(row.product_id, [...(byProduct.get(row.product_id) ?? []), row]);
  }

  return res.status(200).json({
    ratings: Object.fromEntries(
      [...byProduct].map(([productId, ratings]) => [productId, getAverage(ratings)])
    ),
  });
}
