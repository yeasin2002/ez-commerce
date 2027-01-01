import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateProductOptionsWorkflow } from "@medusajs/medusa/core-flows";

const VALUE_ORDER: Record<string, string[]> = {
  Size: ["S", "M", "L", "XL"],
  Edition: ["Fan Version", "Player Issue"],
};

/**
 * Since Medusa 2.25 option values are sorted by rank. Values seeded before that
 * have none, so sizes were shown as L, M, S, XL.
 */
export default async function rankSizeAndEditionValues({
  container,
}: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: options } = await query.graph({
    entity: "product_option",
    fields: ["id", "title", "values.value", "values.rank"],
    filters: { title: Object.keys(VALUE_ORDER) },
  });

  for (const option of options) {
    // Keep an order chosen in the admin. Medusa's generated type lacks `rank`.
    const values = option.values as { value: string; rank?: number | null }[];
    if (values.some(({ rank }) => rank != null)) continue;

    const existing = values.map(({ value }) => value);
    const ranks = Object.fromEntries(
      VALUE_ORDER[option.title]
        .filter((value) => existing.includes(value))
        .map((value, rank) => [value, rank]),
    );
    await updateProductOptionsWorkflow(container).run({
      input: { selector: { id: option.id }, update: { ranks } },
    });
  }
}
