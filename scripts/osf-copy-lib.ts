import type { Client } from "pg";

// Copies the OSF tables from the owner's Neon database into schema `osf` of the common database (DC-033, DC-036).
// Safe to re-run: rows are matched on the primary key and inserted or updated, never deleted. Only counts are reported; no row data is printed.
// `admins` and `admin_login_attempts` are never copied (OSF admin passwords stay behind; One has its own admin accounts).

/** Parents before children, so foreign keys hold while copying. */
export const COPY_ORDER = [
  "domains", "site_settings", "speakers", "students", "registrations", "episodes", "episode_registrations", "episode_speakers", "tips", "hall_of_fame",
  "zoom_registration_jobs", "invite_campaigns", "invite_batches", "invite_recipients", "invite_delivery_imports", "invite_sent_history", "invite_suppressions",
  "attendance_syncs", "attendance_participants", "attendance_overrides", "attendance_audit", "attendance_tasks", "episode_trash", "lounge_codes",
  "mobile_devices", "push_subscriptions", "push_notification_history", "speaker_applications",
] as const;

/** The content tables copied during beta (DC-062): One's admin edits these, so the copy brings OSF's changes in. Registrations, attendance, pitches and push stay untouched. */
export const CONTENT_TABLES = ["domains", "site_settings", "speakers", "students", "episodes", "episode_speakers", "tips"] as const;

export type TableReport = { table: string; source: number; targetBefore: number; inserted: number; updated: number; pruned: number };

const ident = (s: string) => `"${s.replaceAll('"', '""')}"`;
const BATCH = 200;

/**
 * `prune` is a one-time repair (for example after copying from the wrong database): it also removes archive rows whose primary key is not in the source.
 * Without it the archive only ever grows. A dry run with prune only counts what would go.
 */
export async function copyOsf(source: Client, target: Client, opts: { apply: boolean; prune?: boolean; sourceSchema?: string; tables?: readonly string[] }): Promise<TableReport[]> {
  const sourceSchema = opts.sourceSchema ?? "public";
  const order = opts.tables ? COPY_ORDER.filter((t) => opts.tables!.includes(t)) : COPY_ORDER; // same parent-first order, fewer tables
  const out: TableReport[] = [];
  const pruned = new Map<string, number>();
  const pkOf = async (table: string) => (await target.query<{ attname: string }>(
    `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey) WHERE i.indrelid = $1::regclass AND i.indisprimary ORDER BY array_position(i.indkey::int2[], a.attnum)`,
    [`osf.${table}`],
  )).rows.map((r) => r.attname);
  await target.query("BEGIN");
  try {
    // Counts before anything is changed, so the report shows what the archive held when the run started.
    const held = new Map<string, number>();
    for (const table of order) held.set(table, Number((await target.query<{ n: string }>(`SELECT count(*)::text AS n FROM osf.${ident(table)}`)).rows[0]!.n));
    if (opts.prune) {
      // Children first, so a parent is never removed while a row still points at it.
      for (const table of [...order].reverse()) {
        const pk = await pkOf(table);
        const keys = (await source.query<{ r: unknown }>(`SELECT to_jsonb(t) AS r FROM (SELECT ${pk.map(ident).join(", ")} FROM ${ident(sourceSchema)}.${ident(table)}) t`)).rows.map((x) => x.r);
        const missing = `FROM osf.${ident(table)} x WHERE NOT EXISTS (SELECT 1 FROM jsonb_populate_recordset(NULL::osf.${ident(table)}, $1::jsonb) s WHERE ${pk.map((c) => `s.${ident(c)} = x.${ident(c)}`).join(" AND ")})`;
        if (opts.apply) pruned.set(table, (await target.query(`DELETE ${missing}`, [JSON.stringify(keys)])).rowCount ?? 0);
        else pruned.set(table, Number((await target.query<{ n: string }>(`SELECT count(*)::text AS n ${missing}`, [JSON.stringify(keys)])).rows[0]!.n));
      }
    }
    for (const table of order) {
      const pk = await pkOf(table);
      if (!pk.length) throw new Error(`osf.${table} has no primary key`);
      // Only the columns the source has: a column that exists only here (for example certificate_title) is never overwritten with empty.
      const srcCols = new Set((await source.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2`, [sourceSchema, table])).rows.map((r) => r.column_name));
      const cols = (await target.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'osf' AND table_name = $1 ORDER BY ordinal_position`, [table])).rows.map((r) => r.column_name).filter((c) => srcCols.has(c));
      const src = (await source.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${ident(sourceSchema)}.${ident(table)}`)).rows[0]!.n;
      const rep: TableReport = { table, source: Number(src), targetBefore: held.get(table) ?? 0, inserted: 0, updated: 0, pruned: pruned.get(table) ?? 0 };
      if (opts.apply && rep.source > 0) {
        const set = cols.filter((c) => !pk.includes(c)).map((c) => `${ident(c)} = EXCLUDED.${ident(c)}`).join(", ");
        const list = cols.map(ident).join(", ");
        const sql = `INSERT INTO osf.${ident(table)} (${list}) SELECT ${list} FROM jsonb_populate_recordset(NULL::osf.${ident(table)}, $1::jsonb) ON CONFLICT (${pk.map(ident).join(", ")}) ${set ? `DO UPDATE SET ${set}` : "DO NOTHING"} RETURNING (xmax = 0) AS inserted`;
        // Page through the source by primary key so a large table is never held in memory at once.
        const orderBy = pk.map(ident).join(", ");
        for (let offset = 0; offset < rep.source; offset += BATCH) {
          const rows = (await source.query<{ r: unknown }>(`SELECT to_jsonb(t) AS r FROM ${ident(sourceSchema)}.${ident(table)} t ORDER BY ${orderBy} LIMIT ${BATCH} OFFSET ${offset}`)).rows.map((x) => x.r);
          const res = await target.query<{ inserted: boolean }>(sql, [JSON.stringify(rows)]);
          for (const r of res.rows) r.inserted ? rep.inserted++ : rep.updated++;
        }
      }
      out.push(rep);
    }
    if (opts.apply) {
      // Serial columns continue after the highest copied id.
      const seqs = await target.query<{ t: string; c: string }>(
        `SELECT c.relname AS t, a.attname AS c FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid WHERE n.nspname = 'osf' AND c.relkind = 'r' AND a.attnum > 0 AND pg_get_serial_sequence('osf.' || quote_ident(c.relname), a.attname) IS NOT NULL`,
      );
      for (const s of seqs.rows) await target.query(`SELECT setval(pg_get_serial_sequence('osf.${ident(s.t)}', $1), GREATEST((SELECT COALESCE(MAX(${ident(s.c)}), 0) FROM osf.${ident(s.t)}), 1))`, [s.c]);
    }
    await target.query(opts.apply ? "COMMIT" : "ROLLBACK");
  } catch (e) {
    await target.query("ROLLBACK");
    throw e;
  }
  return out;
}
