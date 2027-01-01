import * as Sentry from "@sentry/nextjs";
import { NO_PERSONAL_DATA, scrub } from "./scrub-report";

// Imported only when NEXT_PUBLIC_SENTRY_DSN is set, so that the store doesn't
// load Sentry without it.
export const startErrorMonitoring = () => {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NODE_ENV,
    dataCollection: NO_PERSONAL_DATA,
    beforeSend: scrub,
  });
};

export const reportRequestError = Sentry.captureRequestError;
