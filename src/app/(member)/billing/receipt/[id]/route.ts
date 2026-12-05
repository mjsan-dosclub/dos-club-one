import { cookies } from "next/headers";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { buildReceiptPdf } from "@/server/receipt-pdf";

/** The signed-in member's own receipt for a paid renewal. Another member's id is a 404. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) return new Response("Not signed in", { status: 401 });
  try {
    const { bytes, fileName } = await buildReceiptPdf(me.memberId, (await ctx.params).id);
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
  } catch (e) {
    if (e instanceof HttpError) return new Response(e.publicMessage, { status: e.status });
    throw e;
  }
}
