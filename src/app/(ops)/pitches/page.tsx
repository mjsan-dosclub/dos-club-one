import { PitchList } from "./pitch-list";

export const metadata = { title: { absolute: "Speaker pitches · DOS Club One" } };

export default async function PitchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PitchList searchParams={await searchParams} trash={false} />;
}
