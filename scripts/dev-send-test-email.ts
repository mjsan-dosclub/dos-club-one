// DEV ONLY: send ONE plain test email to check the provider key and the verified from-domain.
// Usage: npx tsx --env-file=.env.local scripts/dev-send-test-email.ts you@example.com
// Prints only the outcome (provider, ok or the failure reason and status). Never prints keys or the address.
import { sendEmail } from "../src/server/email/send";

async function main() {
  const to = process.argv[2];
  if (!to) throw new Error("Usage: npx tsx --env-file=.env.local scripts/dev-send-test-email.ts you@example.com");
  const r = await sendEmail({
    to: { email: to },
    subject: "DOS Club One: test email",
    text: "This is a test email from DOS Club One. If you can read it, sending works. No action needed.",
    html: "<p>This is a test email from DOS Club One. If you can read it, sending works. No action needed.</p>",
    idempotencyKey: `dev-test-${new Date().toISOString().slice(0, 13)}`,
  });
  console.log(r.ok ? `SENT via ${r.provider}, message id ${r.id}` : `NOT SENT: provider=${r.provider ?? "none"} reason=${r.reason}${"status" in r && r.status ? ` status=${r.status}` : ""}`);
}
main();
