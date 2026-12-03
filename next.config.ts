import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents/partialPrefetching from the scaffold are disabled: every page here is per-admin
  // and session-dependent, so request-time rendering is the simpler, correct model.
  poweredByHeader: false,
  // Pictures are saved inside the form as base64 (DC-116); three of them can pass 1 MB. Vercel allows 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  serverExternalPackages: ["@node-rs/argon2", "embedded-postgres", "pg", "@napi-rs/canvas"],
  // The certificate files read the fonts and the background from assets/ at run time.
  outputFileTracingIncludes: { "/certificates/**": ["./assets/**"], "/platform/certificates/**": ["./assets/**"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
