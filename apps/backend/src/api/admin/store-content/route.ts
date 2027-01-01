import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { STORE_CONTENT_MODULE } from "../../../modules/store_content";
import StoreContentModuleService from "../../../modules/store_content/service";
import { withDefaults } from "../../../utils/store-content";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: StoreContentModuleService = req.scope.resolve(STORE_CONTENT_MODULE);
  const saved = await service.listStoreContents();

  return res.status(200).json({
    store_content: withDefaults(saved),
    // The sections that no longer show their default
    edited: saved.map(({ key }) => key),
  });
}
