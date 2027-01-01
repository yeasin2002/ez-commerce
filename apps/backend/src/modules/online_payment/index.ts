import OnlinePaymentModuleService from "./service";
import { Module } from "@medusajs/framework/utils";

export const ONLINE_PAYMENT_MODULE = "online_payment";

export default Module(ONLINE_PAYMENT_MODULE, {
  service: OnlinePaymentModuleService,
});
