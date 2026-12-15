import "server-only";

/**
 * True only on a local test machine (DC-354, DC-356): ONE_LOCAL_TEST=1 is set, the app is not the live site or a preview,
 * and DATABASE_URL points at this machine. Anything else is false, so the live site can never take the local shortcuts.
 */
export function onLocalTestMachine(env: Record<string, string | undefined> = process.env): boolean {
  if (env.ONE_LOCAL_TEST !== "1") return false;
  if ([env.ONE_ENV, env.VERCEL_ENV].some((e) => e === "production" || e === "preview")) return false;
  try {
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(env.DATABASE_URL ?? "").hostname);
  } catch {
    return false;
  }
}
