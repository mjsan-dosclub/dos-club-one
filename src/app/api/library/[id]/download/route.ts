import { SUPER, withAuth } from "@/server/http";
import { libraryDownload } from "@/server/library";

// The original file, for a Super Admin only; every download is audited.
export const GET = withAuth<{ id: string }>(SUPER, async (ctx, p) => {
  const f = await libraryDownload(ctx.admin, p.id, { ip: ctx.ip, userAgent: ctx.userAgent });
  return new Response(new Uint8Array(f.bytes), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${f.name.replace(/[^\w.\- ]/g, "_")}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
});
