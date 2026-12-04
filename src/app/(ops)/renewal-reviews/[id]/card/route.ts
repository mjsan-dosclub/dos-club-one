import { HttpError, SUPER, withAuth } from "@/server/http";
import { claimCard } from "@/server/renewal-review";

// The ID card image for the review panel. Super Admin only; never cached; served only as an image.
export const GET = withAuth<{ id: string }>(SUPER, async (ctx, { id }) => {
  const c = await claimCard(ctx.admin, id);
  if (!c) throw new HttpError(404, "That ID card was not found");
  return new Response(Buffer.from(c.bytes), { headers: { "Content-Type": "image/jpeg", "Content-Disposition": 'inline; filename="id-card.jpg"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
