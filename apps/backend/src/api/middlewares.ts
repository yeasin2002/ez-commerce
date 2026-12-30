import { defineMiddlewares } from "@medusajs/framework/http";
import { contactMessageAdminMiddlewares } from "./admin/contact-messages/middlewares";
import { orderCourierAdminMiddlewares } from "./admin/orders/courier/middlewares";
import { reviewAdminMiddlewares } from "./admin/reviews/middlewares";
import { storeContentAdminMiddlewares } from "./admin/store-content/middlewares";
import { authMiddlewares } from "./auth/middlewares";
import { sslcommerzHookMiddlewares } from "./hooks-sslcommerz/middlewares";
import { contactStoreMiddlewares } from "./store/contact/middlewares";
import { customerOrderStoreMiddlewares } from "./store/customers/me/orders/middlewares";
import { customerPasswordStoreMiddlewares } from "./store/customers/me/password/middlewares";
import { wishlistStoreMiddlewares } from "./store/customers/me/wishlist/middlewares";
import { allowedFieldsStoreMiddlewares } from "./store/middlewares";
import { newsletterStoreMiddlewares } from "./store/newsletter/middlewares";
import { orderLookupStoreMiddlewares } from "./store/order-lookup/middlewares";
import { orderPrivacyStoreMiddlewares } from "./store/orders/middlewares";
import { reviewStoreMiddlewares } from "./store/reviews/middlewares";

export default defineMiddlewares({
  routes: [
    ...authMiddlewares,
    ...allowedFieldsStoreMiddlewares,
    ...contactStoreMiddlewares,
    ...customerOrderStoreMiddlewares,
    ...customerPasswordStoreMiddlewares,
    ...newsletterStoreMiddlewares,
    ...orderLookupStoreMiddlewares,
    ...orderPrivacyStoreMiddlewares,
    ...reviewStoreMiddlewares,
    ...wishlistStoreMiddlewares,
    ...contactMessageAdminMiddlewares,
    ...orderCourierAdminMiddlewares,
    ...reviewAdminMiddlewares,
    ...storeContentAdminMiddlewares,
    ...sslcommerzHookMiddlewares,
  ],
});
