import {
  AuthenticatedMedusaRequest,
  MiddlewareRoute,
  validateAndTransformBody,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../../../utils/rate-limit";

export const RedeemPointsSchema = z.object({
  points: z.number().int().positive().max(1_000_000_000),
});

export type RedeemPointsSchema = z.infer<typeof RedeemPointsSchema>;

export const AddReferralSchema = z.object({
  code: z.string().trim().min(1).max(20),
});

export type AddReferralSchema = z.infer<typeof AddReferralSchema>;

const byCustomer = (req: unknown) => [(req as AuthenticatedMedusaRequest).auth_context?.actor_id];

// Medusa already requires customer auth for /store/customers/me*
export const loyaltyStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/loyalty/vouchers",
    method: "POST",
    middlewares: [
      validateAndTransformBody(RedeemPointsSchema),
      rateLimit({ max: 30, getKeys: byCustomer }),
    ],
  },
  {
    matcher: "/store/customers/me/loyalty/referral",
    method: "POST",
    middlewares: [
      validateAndTransformBody(AddReferralSchema),
      // Stops guessing other people's codes
      rateLimit({ max: 10, getKeys: byCustomer }),
    ],
  },
];
