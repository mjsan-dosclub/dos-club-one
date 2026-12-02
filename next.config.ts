import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents/partialPrefetching from the scaffold are disabled: every page here is per-admin
  // and session-dependent, so request-time rendering is the simpler, correct model.
  poweredByHeader: false,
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
