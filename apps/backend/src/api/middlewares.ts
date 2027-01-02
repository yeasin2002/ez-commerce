import { defineMiddlewares } from "@medusajs/framework/http";
import { contactMessageAdminMiddlewares } from "./admin/contact-messages/middlewares";
import { orderCourierAdminMiddlewares } from "./admin/orders/courier/middlewares";
import { newsletterAdminMiddlewares } from "./admin/newsletters/middlewares";
import { loyaltyAdminMiddlewares } from "./admin/loyalty/middlewares";
import { onlinePaymentAdminMiddlewares } from "./admin/online-payments/middlewares";
import { reviewAdminMiddlewares } from "./admin/reviews/middlewares";
import { sizeGuideAdminMiddlewares } from "./admin/size-guides/middlewares";
import { storeContentAdminMiddlewares } from "./admin/store-content/middlewares";
import { authMiddlewares } from "./auth/middlewares";
import { sslcommerzHookMiddlewares } from "./hooks-sslcommerz/middlewares";
import { steadfastHookMiddlewares } from "./hooks-steadfast/middlewares";
import { bestSellerStoreMiddlewares } from "./store/best-sellers/middlewares";
import { cartStoreMiddlewares } from "./store/carts/middlewares";
import { cartReminderStoreMiddlewares } from "./store/cart-reminders/middlewares";
import { contactStoreMiddlewares } from "./store/contact/middlewares";
import { loyaltyStoreMiddlewares } from "./store/customers/me/loyalty/middlewares";
import { customerOrderStoreMiddlewares } from "./store/customers/me/orders/middlewares";
import { customerPasswordStoreMiddlewares } from "./store/customers/me/password/middlewares";
import { wishlistStoreMiddlewares } from "./store/customers/me/wishlist/middlewares";
import { allowedFieldsStoreMiddlewares } from "./store/middlewares";
import { newsletterStoreMiddlewares } from "./store/newsletter/middlewares";
import { offerStoreMiddlewares } from "./store/offers/middlewares";
import { onlinePaymentStoreMiddlewares } from "./store/online-payments/middlewares";
import { orderLookupStoreMiddlewares } from "./store/order-lookup/middlewares";
import { orderPrivacyStoreMiddlewares } from "./store/orders/middlewares";
import { reviewStoreMiddlewares } from "./store/reviews/middlewares";
import { stockAlertStoreMiddlewares } from "./store/stock-alerts/middlewares";
import { sizeGuideStoreMiddlewares } from "./store/size-guides/middlewares";
import { searchSuggestionStoreMiddlewares } from "./store/search-suggestions/middlewares";
import { unsubscribeStoreMiddlewares } from "./store/unsubscribe/middlewares";
import { reportingErrorHandler } from "../utils/error-monitoring";

export default defineMiddlewares({
  errorHandler: reportingErrorHandler,
  routes: [
    ...authMiddlewares,
    ...allowedFieldsStoreMiddlewares,
    ...bestSellerStoreMiddlewares,
    ...cartStoreMiddlewares,
    ...cartReminderStoreMiddlewares,
    ...contactStoreMiddlewares,
    ...customerOrderStoreMiddlewares,
    ...customerPasswordStoreMiddlewares,
    ...loyaltyStoreMiddlewares,
    ...newsletterStoreMiddlewares,
    ...offerStoreMiddlewares,
    ...onlinePaymentStoreMiddlewares,
    ...orderLookupStoreMiddlewares,
    ...orderPrivacyStoreMiddlewares,
    ...reviewStoreMiddlewares,
    ...searchSuggestionStoreMiddlewares,
    ...stockAlertStoreMiddlewares,
    ...sizeGuideStoreMiddlewares,
    ...unsubscribeStoreMiddlewares,
    ...wishlistStoreMiddlewares,
    ...contactMessageAdminMiddlewares,
    ...orderCourierAdminMiddlewares,
    ...newsletterAdminMiddlewares,
    ...loyaltyAdminMiddlewares,
    ...onlinePaymentAdminMiddlewares,
    ...reviewAdminMiddlewares,
    ...sizeGuideAdminMiddlewares,
    ...storeContentAdminMiddlewares,
    ...sslcommerzHookMiddlewares,
    ...steadfastHookMiddlewares,
  ],
});
