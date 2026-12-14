import "server-only";
import { z } from "zod";
import { HttpError } from "@/server/http";
import { setFollow } from "@/server/zing";

/** Follow or unfollow one interest from Saved and alerts, on the phone (DC-338): the web's own `setFollow`. */
export async function mobileSetFollow(memberId: string, body: unknown) {
  const b = body && typeof body === "object" ? (body as { interestId?: unknown; on?: unknown }) : {};
  if (typeof b.on !== "boolean") throw new HttpError(422, "Choose on or off.");
  if (!z.string().uuid().safeParse(b.interestId).success) throw new HttpError(422, "Pick interests from the lists.");
  await setFollow(memberId, b.interestId as string, b.on);
}
