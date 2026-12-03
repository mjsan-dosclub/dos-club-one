import { checkPassport } from "@/server/passport";
import { clientIp } from "@/server/http";

// Public, no sign-in (DC-122, DC-123): One is the data source for the check page on the OSF site.
// It answers only the status, the ID and the issue date. Status is read live; lookups are rate-limited per address.
const OSF_ORIGIN = "https://osf.descienceosclub.com";
const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": OSF_ORIGIN, Vary: "Origin" };

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await checkPassport(id, clientIp(req));
  if (r.state === "limited") return Response.json({ error: "Too many lookups. Try again in a minute." }, { status: 429, headers: { ...headers, "Retry-After": "60" } });
  if (r.state === "not_found") return Response.json({ error: "Not found" }, { status: 404, headers });
  return Response.json({ status: r.status, passportId: r.passportId, issuedAt: r.issuedAt }, { headers });
}
