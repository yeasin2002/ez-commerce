import { MedusaContainer } from "@medusajs/framework/types";
import { updateSoldCountsWorkflow } from "../workflows/update-sold-counts";

/** Keeps `product.metadata.sold_count`, which "Best Selling" in the shop sorts by, up to date. */
export default async function updateSoldCountsJob(container: MedusaContainer) {
  await updateSoldCountsWorkflow(container).run();
}

export const config = {
  name: "update-sold-counts",
  schedule: "0 * * * *",
};
