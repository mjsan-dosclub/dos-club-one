import "server-only";

// Environment guard (OSF server/runtime-flags.js, DC-051). The database holds real students, so outside the live site nothing may email them:
// Zoom registers only the addresses on ZOOM_TEST_ALLOWLIST. On the live site a TEST event does the same, so a test never reaches real students.
export type RuntimeFlags = { environment: "development" | "preview" | "production"; production: boolean; zoomTestAllowlist: string[] };

const list = (v: string | undefined) => String(v ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

export function runtimeFlags(env: Record<string, string | undefined> = process.env): RuntimeFlags {
  // ONE_ENV wins; on Vercel VERCEL_ENV says whether this is the production site. Anything unknown counts as not production (the safe side).
  const raw = env.ONE_ENV || env.VERCEL_ENV;
  const environment = raw === "production" || raw === "preview" ? raw : "development";
  return { environment, production: environment === "production", zoomTestAllowlist: list(env.ZOOM_TEST_ALLOWLIST) };
}

/** May Zoom be told about this email? Real students are only reachable from a real event on the live site. */
export function zoomMayRegister(flags: RuntimeFlags, o: { email: string | null | undefined; isTest: boolean }): boolean {
  if (flags.production && !o.isTest) return true;
  return flags.zoomTestAllowlist.includes(String(o.email ?? "").trim().toLowerCase());
}
