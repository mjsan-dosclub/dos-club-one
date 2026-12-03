// Bulk upload columns for Hackathons (canvas 79). The first seven are required.
export const REQUIRED_COLUMNS = ["title", "organizer", "officialUrl", "format", "regStatus", "startsOn", "endsOn"] as const;
export const OPTIONAL_COLUMNS = ["city", "country", "regDeadline", "description", "bannerUrl", "prizeKind", "currency", "prizeValue", "goodies"] as const;
export const BULK_COLUMNS = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS] as const;
export const BULK_COLUMNS_TEXT = BULK_COLUMNS.join(", ");
export const MAX_ROWS = 500;
export const MAX_BYTES = 200 * 1024;
