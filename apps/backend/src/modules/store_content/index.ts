import StoreContentModuleService from "./service";
import { Module } from "@medusajs/framework/utils";

export const STORE_CONTENT_MODULE = "store_content";

export default Module(STORE_CONTENT_MODULE, {
  service: StoreContentModuleService,
});
