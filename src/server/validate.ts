import "server-only";
import type { z } from "zod";
import { HttpError } from "./http";

/** Parses with a shared schema; the first problem becomes a 422 the page can show as is. */
export function parseOrThrow<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const r = schema.safeParse(value);
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? "Invalid input");
  return r.data;
}
