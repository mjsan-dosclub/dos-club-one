import { certificateFile } from "../../file-route";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return certificateFile((await params).id, "pdf");
}
