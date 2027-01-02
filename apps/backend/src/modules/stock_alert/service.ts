import { MedusaService } from "@medusajs/framework/utils";
import StockAlert from "./models/stock-alert";

class StockAlertModuleService extends MedusaService({ StockAlert }) {}

export default StockAlertModuleService;
