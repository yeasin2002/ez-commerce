import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";

// Medusa keeps the items of every version of an order. Only the current version counts.
const CHANGED_SOLD_COUNTS = `
  with sold as (
    select line_item.product_id, sum(item.quantity)::int as units
    from "order"
    join order_item item
      on item.order_id = "order".id and item.version = "order".version and item.deleted_at is null
    join order_line_item line_item on line_item.id = item.item_id
    where "order".deleted_at is null
      and "order".canceled_at is null
      and "order".status not in ('canceled', 'draft')
      and not "order".is_draft_order
    group by line_item.product_id
  )
  select product.id, coalesce(sold.units, 0) as units
  from product
  left join sold on sold.product_id = product.id
  where product.deleted_at is null
    and coalesce(product.metadata->>'sold_count', '0') <> coalesce(sold.units, 0)::text
`;

const getChangedSoldCountsStep = createStep(
  "get-changed-sold-counts",
  async (_: void, { container }) => {
    const { rows } = await container
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)
      .raw<{ rows: { id: string; units: number }[] }>(CHANGED_SOLD_COUNTS);
    return new StepResponse(rows);
  }
);

export const updateSoldCountsWorkflow = createWorkflow("update-sold-counts", function () {
  const changed = getChangedSoldCountsStep();

  when({ changed }, ({ changed }) => changed.length > 0).then(() => {
    updateProductsWorkflow.runAsStep({
      input: transform({ changed }, ({ changed }) => ({
        // Medusa merges this into the metadata the product already has
        products: changed.map(({ id, units }) => ({ id, metadata: { sold_count: units } })),
      })),
    });
  });

  return new WorkflowResponse(changed);
});
