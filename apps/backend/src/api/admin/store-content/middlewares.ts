import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { STORE_CONTENT_SECTIONS, storeContentSchemas } from "../../../utils/store-content";

export const storeContentAdminMiddlewares: MiddlewareRoute[] = STORE_CONTENT_SECTIONS.map(
  (section) => ({
    matcher: `/admin/store-content/${section}`,
    method: "POST",
    middlewares: [validateAndTransformBody(storeContentSchemas[section])],
  })
);
