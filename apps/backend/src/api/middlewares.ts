import { defineMiddlewares } from "@medusajs/framework/http";
import { authMiddlewares } from "./auth/middlewares";
import { customerPasswordStoreMiddlewares } from "./store/customers/me/password/middlewares";
import { newsletterStoreMiddlewares } from "./store/newsletter/middlewares";
import { orderPrivacyStoreMiddlewares } from "./store/orders/middlewares";

export default defineMiddlewares({
  routes: [
    ...authMiddlewares,
    ...customerPasswordStoreMiddlewares,
    ...newsletterStoreMiddlewares,
    ...orderPrivacyStoreMiddlewares,
  ],
});
