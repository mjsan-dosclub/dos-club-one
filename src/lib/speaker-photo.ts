/** The OSF server keeps speaker pictures that were uploaded there; their stored address is a path such as /api/speakers/11/photo?v=123 (DC-089). */
export const OSF_API_ORIGIN = "https://open-source-friday.onrender.com";

/**
 * A speaker's picture address that a browser can load, or null when there is none.
 * Accepts a full https address (our own uploads), an OSF path (/api/speakers/…) and a Supabase storage path (joined to `storageBase`).
 */
export function speakerPhotoSrc(stored: string | null | undefined, storageBase?: string | null): string | null {
  const v = stored?.trim();
  if (!v) return null;
  if (/^data:/i.test(v)) return null; // the picture itself is stored in the column (DC-116); lists load it from the OSF photo route by id
  if (/^https:\/\//i.test(v)) return v;
  if (/^\/api\/speakers\/\d+\/photo(\?[\w=&.-]*)?$/.test(v)) return `${OSF_API_ORIGIN}${v}`;
  const base = storageBase?.replace(/\/+$/, "");
  if (base && /^\/?storage\/v1\/object\/public\//.test(v)) return `${base}/${v.replace(/^\//, "")}`;
  return null;
}

/** Where the OSF server serves speaker `id`'s picture (404 when there is none). Used when the stored address is empty or not one we can load. */
export const osfPhotoById = (id: number, version?: Date | number | null) => `${OSF_API_ORIGIN}/api/speakers/${id}/photo${version ? `?v=${new Date(version).getTime()}` : ""}`;

/** A picture stored in the column (DC-116) is loaded from the OSF route by id; `?v=` is the last update, so a new upload is never hidden by the browser's one-day cache. */
export const storedPhotoSrc = (stored: string | null | undefined, id: number, updatedAt: Date | string | number | null | undefined): string | null =>
  stored && /^data:image\//i.test(stored) ? osfPhotoById(id, updatedAt ? new Date(updatedAt) : null) : null;
