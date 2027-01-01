// The test runners create and drop their own temporary databases on this server.
process.env.DB_HOST ??= "localhost";
process.env.DB_PORT ??= "5433";
process.env.DB_USERNAME ??= "postgres";
process.env.DB_PASSWORD ??= "";

// Override the values loaded from .env so tests can't reach the dev database or Redis.
process.env.DATABASE_URL = `postgres://${process.env.DB_USERNAME}@${process.env.DB_HOST}:${process.env.DB_PORT}/medusa-test-unused`;
process.env.REDIS_URL = "";
// Tests must not send real email. A test that needs it sets its own local server.
process.env.SMTP_HOST = "";
// Optional services stay off unless a test turns them on.
process.env.GOOGLE_CLIENT_ID = "";
process.env.FACEBOOK_CLIENT_ID = "";
process.env.SENTRY_DSN = "";
process.env.SSLCOMMERZ_STORE_ID = "";
process.env.STEADFAST_API_KEY = "";
