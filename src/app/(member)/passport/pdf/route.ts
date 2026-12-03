import { cookies } from "next/headers";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { buildPassportPdf } from "@/server/passport-pdf";

/** The student's own Passport as a PDF, made from live data now. Refused when the membership has ended or a required section is missing. */
export async function GET() {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) return new Response("Not signed in", { status: 401 });
  try {
    const { bytes, fileName } = await buildPassportPdf(me.memberId);
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store" } });
  } catch (e) {
    if (e instanceof HttpError) return new Response(e.publicMessage, { status: e.status });
    throw e;
  }
}
