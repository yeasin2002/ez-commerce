import {
  errorHandler,
  getHttpResponseFromError,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type * as SentryModule from "@sentry/node";
import { NO_PERSONAL_DATA, scrub } from "./scrub-report";

let Sentry: typeof SentryModule | undefined;

/** Sends errors to Sentry. Does nothing, and loads nothing, without SENTRY_DSN. */
export const startErrorMonitoring = () => {
  if (!process.env.SENTRY_DSN) return;
  Sentry = require("@sentry/node") as typeof SentryModule;
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    dataCollection: NO_PERSONAL_DATA,
    beforeSend: scrub,
  });
};

const handleError = errorHandler();

/** Medusa's own error handler, which also reports errors that are the server's fault. */
export const reportingErrorHandler = (
  error: any,
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
): void => {
  if (Sentry && getHttpResponseFromError(error).statusCode >= 500) {
    Sentry.captureException(error, {
      tags: { method: req.method, route: String(req.route?.path ?? "unknown") },
    });
  }
  handleError(error, req, res, next);
};
