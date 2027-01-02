import { MedusaService } from "@medusajs/framework/utils";
import CartReminder from "./models/cart-reminder";
import CartReminderOptOut from "./models/cart-reminder-opt-out";

class CartReminderModuleService extends MedusaService({ CartReminder, CartReminderOptOut }) {}

export default CartReminderModuleService;
