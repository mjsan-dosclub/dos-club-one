import { listDomainChoices, listSpeakerChoices } from "@/server/events";
import { requirePageAdmin } from "@/server/page-auth";
import { createEventAction } from "../actions";
import { EventForm } from "../event-form";

export const metadata = { title: { absolute: "Create event · DOS Club One" } };

export default async function NewEventPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const [speakers, domains] = await Promise.all([listSpeakerChoices(me), listDomainChoices(me)]);
  return (
    <>
      <EventForm action={createEventAction} editing={false} defaults={{ event_mode: "Online", startTime: "19:00", endTime: "20:00" }} extras={{ speakers, domains, speakerIds: [], agenda: [], materials: [] }} />
    </>
  );
}
