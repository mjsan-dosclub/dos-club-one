// Shared by the server module and the client view (no server-only imports here).
export const BULK_CONFIRM_ABOVE = 5; // S11: more than 5 at once needs the typed words
export const PAGE_STEP = 20;
export const typedWords = (n: number) => `DEACTIVATE ${n}`;
