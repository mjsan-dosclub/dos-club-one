import { certificateFileName } from "@/lib/certificate";
import { certificateForLink } from "@/server/certificates";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import { clientIp } from "@/server/http";

// The certificate behind a speaker's private link. ?format=view (inline image), png or pdf. Anything else is a plain 404.
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const r = await certificateForLink((await params).token, clientIp(req));
  if (r.state === "limited") return new Response("Too many requests", { status: 429 });
  if (r.state !== "ok") return new Response("Not found", { status: 404 });
  const c = r.cert;
  const face = { kind: c.kind, certificateId: c.certificateId, recipientName: c.recipientName, certificateTitle: c.certificateTitle, sessionDate: c.sessionDate.toISOString().slice(0, 10) };
  const name = certificateFileName(c.episodeNumber, c.kind);
  const format = new URL(req.url).searchParams.get("format");
  const base = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };
  if (format === "pdf") return new Response(new Uint8Array(await renderCertificatePdf(face, name)), { headers: { ...base, "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}.pdf"` } });
  const png = new Uint8Array(await renderCertificatePng(face));
  return new Response(png, { headers: { ...base, "content-type": "image/png", "content-disposition": format === "png" ? `attachment; filename="${name}.png"` : "inline" } });
}
