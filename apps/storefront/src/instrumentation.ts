import type { Instrumentation } from "next";

export async function register() {
  if (
    process.env.NEXT_PUBLIC_SENTRY_DSN &&
    process.env.NEXT_RUNTIME === "nodejs"
  ) {
    const { startErrorMonitoring } =
      await import("@lib/util/error-monitoring");
    startErrorMonitoring();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  ...args
) => {
  if (
    process.env.NEXT_PUBLIC_SENTRY_DSN &&
    process.env.NEXT_RUNTIME === "nodejs"
  ) {
    const { reportRequestError } = await import("@lib/util/error-monitoring");
    reportRequestError(...args);
  }
};
