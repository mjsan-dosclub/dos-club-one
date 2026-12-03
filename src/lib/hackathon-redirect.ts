/** Where the Hackathons form sends the Super Admin after a button (one place, so it can be tested). Review-queue buttons keep them in the queue. */
export type HackIntent = "create" | "save" | "approve" | "hide" | "review";

export function afterSavePath(intent: HackIntent, id: string, back?: string | null): string {
  if (intent === "create") return "/hackathons/events?tab=review&saved=created";
  if (intent === "approve") return "/hackathons/events?tab=review&saved=approved";
  if (intent === "hide") return "/hackathons/events?tab=hidden&saved=hidden";
  if (intent === "review") return "/hackathons/events?tab=review&saved=review";
  return back === "queue" ? `/hackathons/events?tab=review&id=${id}&saved=corrections` : `/hackathons/events/${id}?saved=saved`;
}
