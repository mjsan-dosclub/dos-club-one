import { quoteAnswer } from "@/server/osf-pricing";

// DC-199: tier, price, gateway charge and total for a passing year (boards 56, 57). One decides the tier from the India date.
export const GET = (req: Request) => quoteAnswer(req);
