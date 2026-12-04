import { listTrash } from "@/server/events";
import { FlashNotice } from "@/components/admin/chrome";
import { noticeText } from "@/lib/notices";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../ui";
import { TrashList } from "./trash-row";

export const metadata = { title: { absolute: "Event trash · DOS Club One" } };

export default async function EventTrashPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listTrash(me);
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  return (
    <>
      <PageHead title="Event trash" sub="Deleted upcoming events and disposable tests are stored with their history.">
        <a className="one-btn one-btn-ghost et-btn" href="/events/trash">Refresh</a>
      </PageHead>
      <FlashNotice text={noticeText(one("notice"), one("ep"))} dismissHref="/events/trash" />
      <TrashList rows={rows} />
    </>
  );
}
