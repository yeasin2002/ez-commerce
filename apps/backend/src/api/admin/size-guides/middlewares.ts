import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { sizeGuidesSchema } from "../../../utils/size-guides";

export const sizeGuideAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/size-guides",
    method: "POST",
    middlewares: [validateAndTransformBody(sizeGuidesSchema)],
  },
];
