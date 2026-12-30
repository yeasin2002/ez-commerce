// The test runners create and drop their own temporary databases on this server.
process.env.DB_HOST ??= "localhost";
process.env.DB_PORT ??= "5433";
process.env.DB_USERNAME ??= "postgres";
process.env.DB_PASSWORD ??= "";

// Override the values loaded from .env so tests can't reach the dev database or Redis.
process.env.DATABASE_URL = `postgres://${process.env.DB_USERNAME}@${process.env.DB_HOST}:${process.env.DB_PORT}/medusa-test-unused`;
process.env.REDIS_URL = "";
