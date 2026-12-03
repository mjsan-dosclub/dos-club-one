import { isPassportId } from "@/lib/passport";
import { osfCheck } from "@/server/osf-check";
import { lookupPassport } from "@/server/passport";

// Public, no sign-in (DC-122, DC-123, DC-127): One is the data source for the check page on the OSF site.
// It answers only the status, the ID and the issue date. Status is read live; lookups are guarded in osfCheck.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return osfCheck(req, id, { scope: "passport", valid: isPassportId, lookup: (k) => lookupPassport(k), shape: (f) => ({ status: f.status, passportId: f.passportId, issuedAt: f.issuedAt }) });
}
