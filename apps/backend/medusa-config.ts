import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  modules: {
    newsletter: {
      resolve: "./src/modules/newsletter",
    },
    review: {
      resolve: "./src/modules/review",
    },
    wishlist: {
      resolve: "./src/modules/wishlist",
    },
    contact: {
      resolve: "./src/modules/contact",
    },
    store_content: {
      resolve: "./src/modules/store_content",
    },
    [Modules.NOTIFICATION]: {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/notification-local",
            id: "local",
            options: { channels: process.env.SMTP_HOST ? ["feed"] : ["feed", "email"] },
          },
          ...(process.env.SMTP_HOST
            ? [
                {
                  resolve: "./src/modules/smtp",
                  id: "smtp",
                  options: {
                    channels: ["email"],
                    host: process.env.SMTP_HOST,
                    port: Number(process.env.SMTP_PORT || 587),
                    secure: process.env.SMTP_SECURE === "true",
                    user: process.env.SMTP_USER,
                    password: process.env.SMTP_PASSWORD,
                    from: process.env.EMAIL_FROM,
                  },
                },
              ]
            : []),
        ],
      },
    },
    [Modules.FILE]: {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/file-s3",
            id: "s3",
            options: {
              file_url: process.env.S3_FILE_URL,
              access_key_id: process.env.S3_ACCESS_KEY_ID,
              secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
              region: process.env.S3_REGION,
              bucket: process.env.S3_BUCKET,
              endpoint: process.env.S3_ENDPOINT,
              additional_client_config: {
                forcePathStyle: true,
              },
            },
          },
        ],
      },
    },
  },
  plugins: [
    // Medusa adds this one by default. It only serves stores hosted on Medusa Cloud.
    { resolve: "@medusajs/cloud", options: { disabled: true } },
    {
      resolve: "@rsc-labs/medusa-store-analytics-v2",
      options: {},
    },
  ],
})
