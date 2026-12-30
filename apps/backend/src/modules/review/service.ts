import { Context, InferTypeOf } from "@medusajs/framework/types";
import { InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils";
import { SqlEntityManager } from "@medusajs/framework/mikro-orm/knex";
import Review from "./models/review";

export type ReviewDTO = InferTypeOf<typeof Review>;

type RatingCount = { product_id: string; rating: number; count: number };

class ReviewModuleService extends MedusaService({
  Review,
}) {
  /** How many approved reviews there are per product and number of stars. */
  @InjectManager()
  async countRatings(
    productId?: string,
    @MedusaContext() context: Context<SqlEntityManager> = {}
  ): Promise<RatingCount[]> {
    return context.manager!.execute(
      `select product_id, rating, count(*)::int as count
       from review
       where status = 'approved' and deleted_at is null ${productId ? "and product_id = ?" : ""}
       group by product_id, rating`,
      productId ? [productId] : []
    );
  }
}

export default ReviewModuleService;
