import { communityData } from "@/server/community";
import { requireMember } from "@/server/member-auth";
import { initials } from "@/app/(sign-in)/ui";

export const metadata = { title: { absolute: "Tips and hall of fame · DOS Club One" } };

// Tips and hall of fame (canvas 10): short takeaways from episodes, and the people who stood out.
export default async function CommunityPage() {
  await requireMember();
  const d = await communityData();
  return (
    <>
      <h1>Tips and hall of fame</h1>
      <p className="one-muted" style={{ marginTop: 4 }}>Short takeaways from episodes, and the people who stood out.</p>
      {d.tips.length === 0 ? (
        <p className="one-card m-gap">No tips yet. The team adds a short takeaway after each session.</p>
      ) : (
        <div className="m-tips" data-testid="tips">
          {d.tips.map((t) => (
            <section key={t.id} className="one-card m-tip">
              <p className="m-tip-text">{t.text}</p>
              <div className="m-gap">
                {t.ofTheWeek && <span className="one-badge one-badge-ok" style={{ marginRight: 6 }}>Tip of the week</span>}
                {t.episode !== null && <span className="one-badge one-badge-muted">EP {t.episode}</span>}
              </div>
            </section>
          ))}
        </div>
      )}
      <div className="one-eyebrow m-fame-h">Hall of fame{d.hallEpisode !== null ? ` · EP ${d.hallEpisode}` : ""}</div>
      {d.awards.length === 0 ? (
        <p className="one-card m-gap">No one is featured yet. Awards appear here after a session, with the student&apos;s consent.</p>
      ) : (
        <div className="m-tips" data-testid="hall-of-fame">
          {d.awards.map((a) => (
            <section key={a.key} className="one-card m-fame">
              <span className="one-avatar" aria-hidden="true">{initials(a.name)}</span>
              <div>
                <div className="one-mono one-muted m-fame-k">{a.label.toUpperCase()}</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{a.name}</div>
                {a.college && <div className="one-muted" style={{ fontSize: 13 }}>{a.college}</div>}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
