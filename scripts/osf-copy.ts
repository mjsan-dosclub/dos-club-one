import pg from "pg";
import { CONTENT_TABLES, copyOsf } from "./osf-copy-lib";

// Owner runs this. Dry run by default (counts only). Add --apply to copy. Safe to re-run (the final pull on 25 Dec 2026 uses the same command).
//   npm run osf:copy            -> dry run
//   npm run osf:copy -- --apply -> copy
//   npm run osf:copy -- --content-only -> beta mode (DC-062): only domains, site_settings, speakers, students, episodes, episode_speakers, tips
//   npm run osf:copy -- --prune  -> dry run that also counts archive rows the source does not have (add --apply to remove them)
// Needs OSF_SOURCE_URL (the Neon database, read only is enough) and DATABASE_URL or DIRECT_URL (the common database) in .env.prod.local.
const apply = process.argv.includes("--apply");
const contentOnly = process.argv.includes("--content-only"); // during beta: registrations, attendance, pitches and push are left alone
const prune = process.argv.includes("--prune"); // one-time repair: also remove archive rows the source does not have
const sourceUrl = process.env.OSF_SOURCE_URL;
const targetUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!sourceUrl || !targetUrl) {
  console.error("Set OSF_SOURCE_URL and DATABASE_URL (or DIRECT_URL) in .env.prod.local first.");
  process.exit(1);
}
if (new URL(sourceUrl).host === new URL(targetUrl).host && new URL(sourceUrl).pathname === new URL(targetUrl).pathname) {
  console.error("Source and target are the same database. Stopping.");
  process.exit(1);
}
async function main() {
  const source = new pg.Client({ connectionString: sourceUrl });
  const target = new pg.Client({ connectionString: targetUrl });
  await source.connect();
  await target.connect();
  try {
    await source.query("SET default_transaction_read_only = on");
    const rows = await copyOsf(source, target, { apply, prune, ...(contentOnly ? { tables: CONTENT_TABLES } : {}) });
    console.log(apply ? "COPIED (counts only)" : "DRY RUN (nothing written)");
    console.table(rows);
    if (!apply) console.log("Check the counts, then run again with --apply.");
  } finally {
    await source.end();
    await target.end();
  }
}

main().catch((e) => {
  console.error("Copy failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
