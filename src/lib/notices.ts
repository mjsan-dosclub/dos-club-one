// The short confirmation shown after a save, archive or delete: the address carries a code and the episode number, never free text.
export const NOTICE_CODES = ["created", "saved", "archived", "trashed"] as const;
export type NoticeCode = (typeof NOTICE_CODES)[number];

export function noticeText(code: string | undefined, episode: string | undefined): string | null {
  if (!code || !(NOTICE_CODES as readonly string[]).includes(code)) return null;
  const n = /^\d{1,10}$/.test(episode ?? "") ? `Episode ${episode}` : "The event";
  const text: Record<NoticeCode, string> = {
    created: `${n} was created.`,
    saved: `${n} was saved. Your changes are in place.`,
    archived: `${n} was archived. Its registrations and attendance are kept.`,
    trashed: `${n} was moved to Event trash. You can restore it from here.`,
  };
  return text[code as NoticeCode];
}

export const noticeQuery = (code: NoticeCode, episode: number | null) => `notice=${code}${episode ? `&ep=${episode}` : ""}`;
