import type { NextConfig } from "next";

const isStaticExport = process.env.VERCEL === "1" || process.env.NEXT_STATIC_EXPORT === "1";
const backendUrl = process.env.CALIBER_BACKEND_URL || "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  ...(isStaticExport ? { output: "export" } : {}),
  images: {
    unoptimized: true,
  },
  ...(!isStaticExport
    ? {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `${backendUrl}/api/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
