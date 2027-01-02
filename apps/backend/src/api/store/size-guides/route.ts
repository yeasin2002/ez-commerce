import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { STORE_CONTENT_MODULE } from "../../../modules/store_content";
import StoreContentModuleService from "../../../modules/store_content/service";
import { SIZE_GUIDES_KEY, SizeGuide } from "../../../utils/size-guides";
import { SizeGuideQuerySchema } from "./middlewares";

const SIZE_OPTION = /size|সাইজ/i;

/**
 * The guide staff chose for the product. Otherwise, for a product with sizes, the guide of its
 * category or of the closest parent category that has one.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { product_id } = req.validatedQuery as SizeGuideQuerySchema;
  const service: StoreContentModuleService = req.scope.resolve(STORE_CONTENT_MODULE);
  const [[saved], { data: products }] = await Promise.all([
    service.listStoreContents({ key: SIZE_GUIDES_KEY }),
    req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product",
      fields: ["metadata", "options.title", "categories.mpath"],
      filters: { id: product_id, status: "published" },
    }),
  ]);
  const guides = (saved?.value.items ?? []) as SizeGuide[];
  const product = products[0];

  let guide = product && guides.find(({ id }) => id === product.metadata?.size_guide_id);
  if (!guide && product?.options?.some((option) => SIZE_OPTION.test(option?.title ?? ""))) {
    // "grandparent.parent.category" for every category of the product
    const paths = (product.categories ?? []).map((category) =>
      (category?.mpath ?? "").split(".").reverse()
    );
    const closest = Math.max(0, ...paths.map((path) => path.length));
    for (let distance = 0; distance < closest && !guide; distance++) {
      guide = guides.find(({ category_ids }) =>
        paths.some((path) => path[distance] && category_ids.includes(path[distance]))
      );
    }
  }

  res.setHeader("Cache-Control", "public, max-age=60");
  return res.status(200).json({
    size_guide: guide ? { title: guide.title, text: guide.text, rows: guide.rows } : null,
  });
}
