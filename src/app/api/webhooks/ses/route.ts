import { handleSesHook } from "@/server/email/bounces";

// Called by Amazon SNS, not by a browser: no cookie, no origin check. The SNS signature and our topic ARN are the authentication.
// SNS posts the JSON as text/plain, so the raw body is read as text.
export async function POST(req: Request) {
  const r = await handleSesHook({ rawBody: await req.text(), topicArn: process.env.SES_SNS_TOPIC_ARN });
  return Response.json(r.body, { status: r.status });
}
