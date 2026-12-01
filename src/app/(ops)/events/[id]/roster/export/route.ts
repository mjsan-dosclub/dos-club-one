import { rosterCsv } from "@/server/events";
import { HttpError, SUPER, withAuth } from "@/server/http";

// Roster downloads: the filtered roster, or (?kind=whatsapp) the opt-in list for this event only.
export const GET = withAuth<{ id: string }>(SUPER, async (ctx, { id }) => {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) throw new HttpError(404, "Episode not found.");
  const params = Object.fromEntries(new URL(ctx.req.url).searchParams);
  const { kind, ...q } = params;
  const csv = await rosterCsv(Number(id), q, kind === "whatsapp" ? "whatsapp" : "roster", ctx.admin);
  const name = kind === "whatsapp" ? "whatsapp-opt-ins" : "attendees";
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="episode-${id}-${name}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
