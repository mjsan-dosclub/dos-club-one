// DEV ONLY: send ONE plain test email to check the SES SMTP login and the verified sender address.
// Usage: npx tsx --env-file=.env.local scripts/dev-send-test-email.ts you@example.com
// Needs SES_SMTP_USER, SES_SMTP_PASS and SES_FROM_EMAIL in the env file. Prints only the outcome (ok or the failure reason and status). Never prints the login, password or the address.
import { sendEmail } from "../src/server/email/send";

async function main() {
  const to = process.argv[2];
  if (!to) throw new Error("Usage: npx tsx --env-file=.env.local scripts/dev-send-test-email.ts you@example.com");
  const r = await sendEmail({
    to: { email: to },
    subject: "DOS Club One: test email",
    text: "This is a test email from DOS Club One. If you can read it, sending works. No action needed.",
    html: "<p>This is a test email from DOS Club One. If you can read it, sending works. No action needed.</p>",
  });
  console.log(r.ok ? `SENT via ${r.provider}, message id ${r.id}` : `NOT SENT: provider=${r.provider ?? "none"} reason=${r.reason}${"status" in r && r.status ? ` status=${r.status}` : ""}`);
}
main();
