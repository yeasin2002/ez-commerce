import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "crypto";

/** What a link is allowed to do. A token of one purpose doesn't work for another. */
export type LinkPurpose = StopPurpose | "restore_cart";
/** The kinds of email that people can stop */
export type StopPurpose = "newsletter" | "cart_reminder";

const IV_LENGTH = 12;
const TAG_LENGTH = 16;

const getKey = (container: MedusaContainer, purpose: LinkPurpose) => {
  const { jwtSecret } = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
    .http;
  if (!jwtSecret) throw new Error("JWT_SECRET is needed for links in emails");
  return Buffer.from(hkdfSync("sha256", String(jwtSecret), "", `email-link:${purpose}`, 32));
};

/** Encrypts a value for a link. Nobody can read it, change it or make one for another person. */
export const sealToken = (container: MedusaContainer, purpose: LinkPurpose, value: string) => {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", getKey(container, purpose), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
};

/** The value in a token, or null when the token isn't ours. */
export const openToken = (container: MedusaContainer, purpose: LinkPurpose, token: string) => {
  const key = getKey(container, purpose);
  const data = Buffer.from(token, "base64url");
  if (data.length <= IV_LENGTH + TAG_LENGTH) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, IV_LENGTH), {
      authTagLength: TAG_LENGTH,
    });
    decipher.setAuthTag(data.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH));
    const encrypted = data.subarray(IV_LENGTH + TAG_LENGTH);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};
