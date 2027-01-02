import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { loyaltySettingsSchema } from "../../../utils/loyalty";

export const AdjustPointsSchema = z.object({
  points: z
    .number()
    .int()
    .min(-1_000_000)
    .max(1_000_000)
    .refine((points) => points !== 0, { message: "Enter how many points to add or take away" }),
  note: z.string().trim().min(1, "Enter a reason").max(200),
});

export type AdjustPointsSchema = z.infer<typeof AdjustPointsSchema>;

export const loyaltyAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/loyalty",
    method: "POST",
    middlewares: [validateAndTransformBody(loyaltySettingsSchema)],
  },
  {
    matcher: "/admin/customers/:id/loyalty",
    method: "POST",
    middlewares: [validateAndTransformBody(AdjustPointsSchema)],
  },
];
