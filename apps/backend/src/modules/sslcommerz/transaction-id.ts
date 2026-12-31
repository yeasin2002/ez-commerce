import { randomBytes } from "node:crypto";

/** "payses_01ABC..." without its prefix: 26 characters */
const sessionPart = (sessionId: string) => sessionId.split("_").pop()!;

/** Unique for every attempt. SSLCommerz allows 30 characters. */
export const createTransactionId = (sessionId: string) =>
  `${sessionPart(sessionId)}${randomBytes(2).toString("hex")}`;

export const belongsToSession = (transactionId: string, sessionId: string) =>
  transactionId.length === 30 && transactionId.slice(0, -4) === sessionPart(sessionId);
