import { db } from "@/lib/db";

// A published hackathon's banner (DC-116). Banners uploaded in One are stored in the row as a base64 picture, the OSF way; lists never carry
// the picture itself, they point here. Public, but only for approved events. An https banner is passed on as a redirect.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const e = await db.hackathonEvent.findFirst({ where: { id, state: "APPROVED" }, select: { bannerUrl: true } });
  const v = e?.bannerUrl;
  if (!v) return new Response(null, { status: 404 });
  if (/^https:\/\//i.test(v)) return Response.redirect(v, 302);
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v);
  if (!m) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(m[2]!, "base64")), { headers: { "Content-Type": `image/${m[1]}`, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
