"use server";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { toggleFavourite } from "@/server/admin-favourites";

/** Star beside a sidebar entry. Returns the new state, or an error message. */
export async function toggleFavouriteAction(href: string): Promise<{ on?: boolean; error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try { return { on: await toggleFavourite(me, href) }; }
  catch (e) { if (e instanceof HttpError) return { error: e.publicMessage }; throw e; }
}
