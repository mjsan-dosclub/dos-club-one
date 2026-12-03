// Plain (not server-only) so client forms can import it.
export type InterestRow = { id: string; group: string; name: string };
export const GROUPS: [string, string][] = [["THEME", "Themes"], ["TECH", "Tech"], ["FORMAT", "Format"], ["LEVEL", "Level"]];
