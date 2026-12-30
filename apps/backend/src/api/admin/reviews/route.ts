import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { AdminListReviewsSchema } from "./middlewares";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { status, limit, offset } = req.validatedQuery as AdminListReviewsSchema;

  const { data: reviews, metadata } = await req.scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "review",
      fields: ["*", "product.id", "product.title"],
      filters: status ? { status } : {},
      pagination: { take: limit, skip: offset, order: { updated_at: "DESC", id: "DESC" } },
    });

  return res.status(200).json({ reviews, count: metadata!.count, limit, offset });
}
