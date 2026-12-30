import { MedusaService } from "@medusajs/framework/utils";
import StoreContent from "./models/store-content";

class StoreContentModuleService extends MedusaService({
  StoreContent,
}) {}

export default StoreContentModuleService;
