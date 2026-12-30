import type { NextConfig } from "next";
import checkEnvVariables from "./check-env-variables";
import { withNetworkQr } from "./scripts/ip-to-qr";

// Run check for required environment variables during boot
checkEnvVariables();

const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME;
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME;

const isLocalBackend = (
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://localhost:9000"
).startsWith("http://localhost");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keeps the token of a reset link out of the Referer header
  headers: async () => [
    {
      source: "/:path*/forgot-password",
      headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
    },
  ],
  images: {
    // Next.js blocks private addresses. Local uploads are served by MinIO.
    dangerouslyAllowLocalIP: isLocalBackend,
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https" as const,
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
};

export default withNetworkQr(nextConfig);
