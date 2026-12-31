import SteadfastModuleService from "./service";
import { Module } from "@medusajs/framework/utils";

export const STEADFAST_MODULE = "steadfast";

export default Module(STEADFAST_MODULE, {
  service: SteadfastModuleService,
});
