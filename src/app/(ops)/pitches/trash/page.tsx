import { PitchList } from "../pitch-list";

export const metadata = { title: { absolute: "Enquiry trash · DOS Club One" } };

export default async function PitchTrashPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PitchList searchParams={await searchParams} trash />;
}
