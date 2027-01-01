import * as z from "zod";

/** The rule for every new password. */
export const newPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long");
