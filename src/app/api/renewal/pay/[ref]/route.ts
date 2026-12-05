import { renewalPayAnswer } from "@/server/osf-pricing";

// DC-199: the amount of one renewal for the OSF payment page. No name, email or other personal data.
export async function GET(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  return renewalPayAnswer(req, (await params).ref);
}
