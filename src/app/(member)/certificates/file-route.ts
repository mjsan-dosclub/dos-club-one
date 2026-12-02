import { cookies } from "next/headers";
import { certificateFileName } from "@/lib/certificate";
import { getOwnCertificate } from "@/server/certificates";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";

/** The holder's own issued certificate as a file. Anything else (signed out, someone else's, revoked, unknown) is a plain 404. */
export async function certificateFile(id: string, kind: "pdf" | "png"): Promise<Response> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) return new Response("Not signed in", { status: 401 });
  try {
    const c = await getOwnCertificate(me.memberId, id);
    const face = { certificateId: c.certificateId, recipientName: c.recipientName, certificateTitle: c.certificateTitle, sessionDate: c.sessionDate.toISOString().slice(0, 10) };
    const name = certificateFileName(c.episodeNumber, c.kind);
    const headers = { "cache-control": "private, no-store", "content-disposition": `attachment; filename="${name}.${kind}"` };
    if (kind === "png") return new Response(new Uint8Array(await renderCertificatePng(face)), { headers: { ...headers, "content-type": "image/png" } });
    return new Response(new Uint8Array(await renderCertificatePdf(face, name)), { headers: { ...headers, "content-type": "application/pdf" } });
  } catch (e) {
    if (e instanceof HttpError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
