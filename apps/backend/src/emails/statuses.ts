/**
 * pending: waits for its first or next try. sending: a server is busy with it.
 * failed: given up. skipped: no longer needed when its turn came.
 */
export const EMAIL_STATUSES = ["pending", "sending", "sent", "failed", "skipped"] as const;
