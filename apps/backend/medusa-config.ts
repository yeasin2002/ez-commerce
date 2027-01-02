import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'
import { checkProductionSettings } from './src/utils/check-production-settings'

// Jest loads it itself. Loading it again would refill what integration-tests/setup.js emptied,
// and connect the tests to the real services.
if (process.env.NODE_ENV !== 'test') loadEnv(process.env.NODE_ENV || 'development', process.cwd())
checkProductionSettings(process.env)

const redisUrl = process.env.REDIS_URL

type ModuleConfigs = Record<string, { resolve: string; options: object }>

// Without Redis, Medusa keeps events, workflows, locks and cached data in the memory of one server.
const redisModules: ModuleConfigs = redisUrl
  ? {
      [Modules.EVENT_BUS]: {
        resolve: "@medusajs/medusa/event-bus-redis",
        options: { redisUrl },
      },
      [Modules.WORKFLOW_ENGINE]: {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: { redis: { redisUrl } },
      },
      [Modules.LOCKING]: {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/locking-redis",
              id: "locking-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
      [Modules.CACHING]: {
        resolve: "@medusajs/medusa/caching",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/caching-redis",
              id: "caching-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
    }
  : {}

const socialLoginProviders = [
  ...(process.env.GOOGLE_CLIENT_ID
    ? [
        {
          resolve: "@medusajs/medusa/auth-google",
          id: "google",
          options: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackUrl: process.env.GOOGLE_CALLBACK_URL,
          },
        },
      ]
    : []),
  ...(process.env.FACEBOOK_CLIENT_ID
    ? [
        {
          resolve: "./src/modules/facebook_auth",
          id: "facebook",
          options: {
            clientId: process.env.FACEBOOK_CLIENT_ID,
            clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
            callbackUrl: process.env.FACEBOOK_CALLBACK_URL,
          },
        },
      ]
    : []),
]

const socialLoginModules: ModuleConfigs = socialLoginProviders.length
  ? {
      [Modules.AUTH]: {
        resolve: "@medusajs/medusa/auth",
        options: {
          providers: [
            { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
            ...socialLoginProviders,
          ],
        },
      },
    }
  : {}

const sslcommerzOptions = process.env.SSLCOMMERZ_STORE_ID
  ? {
      store_id: process.env.SSLCOMMERZ_STORE_ID,
      store_password: process.env.SSLCOMMERZ_STORE_PASSWORD,
      sandbox: process.env.SSLCOMMERZ_SANDBOX !== "false",
      base_url: process.env.SSLCOMMERZ_BASE_URL,
    }
  : undefined

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  modules: {
    ...redisModules,
    ...socialLoginModules,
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
    cart_reminder: {
      resolve: "./src/modules/cart_reminder",
    },
    stock_alert: {
      resolve: "./src/modules/stock_alert",
    },
    loyalty: {
      resolve: "./src/modules/loyalty",
    },
    store_content: {
      resolve: "./src/modules/store_content",
    },
    steadfast: {
      resolve: "./src/modules/steadfast",
      options: process.env.STEADFAST_API_KEY
        ? {
            api_key: process.env.STEADFAST_API_KEY,
            secret_key: process.env.STEADFAST_SECRET_KEY,
            base_url: process.env.STEADFAST_BASE_URL,
          }
        : undefined,
    },
    online_payment: {
      resolve: "./src/modules/online_payment",
      options: sslcommerzOptions,
    },
    [Modules.PAYMENT]: {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: sslcommerzOptions
          ? [
              {
                resolve: "./src/modules/sslcommerz",
                id: "sslcommerz",
                options: sslcommerzOptions,
              },
            ]
          : [],
      },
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
