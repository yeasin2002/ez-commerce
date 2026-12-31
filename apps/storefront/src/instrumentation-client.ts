if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  import("@lib/util/error-monitoring")
    .then(({ startErrorMonitoring }) => startErrorMonitoring())
    .catch(() => {});
}
