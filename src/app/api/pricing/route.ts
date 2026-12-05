import { pricingAnswer } from "@/server/osf-pricing";

// DC-199: the rate card for the OSF Join page (board 56). Only the OSF server may ask.
export const GET = (req: Request) => pricingAnswer(req);
