import { unsubscribe } from "@/server/osf-email";
import { hookSecret } from "@/server/signed-hook";

// One-click unsubscribe from invitation email (DC-231). The link in the email carries a signed token; GET shows a button, POST does it
// (mail apps POST here directly for the List-Unsubscribe-Post header). No cookie: the token is the proof. No script and no inline style (the page CSP).
const page = (title: string, body: string) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body><main><h1>${title}</h1>${body}</main></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

const tokenOf = (req: Request) => new URL(req.url).searchParams.get("t") ?? "";

export async function GET(req: Request) {
  const t = tokenOf(req);
  const safe = t.replace(/[^A-Za-z0-9._-]/g, "");
  return page("Stop invitation emails", `<form method="post" action="/unsubscribe?t=${safe}"><button type="submit">Unsubscribe</button></form>`);
}

export async function POST(req: Request) {
  const secret = hookSecret();
  if (!secret || !(await unsubscribe(secret, tokenOf(req)))) return page("This link is not valid", "<p>Ask for a new invitation email, or reply to it.</p>");
  return page("You are unsubscribed", "<p>You will not get more invitations from us.</p>");
}
