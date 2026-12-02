import Link from "next/link";
import type { NudgeRow } from "@/server/nudges";
import { BellIcon } from "../../(sign-in)/ui";
import { dismissNudgeAction } from "./nudge-actions";

/** In-app suggestions (N06). Renders nothing when there are none. `skin` picks the style set of the page it sits on. */
export function NudgeList({ nudges, skin = "one" }: { nudges: NudgeRow[]; skin?: "one" | "portal" }) {
  if (nudges.length === 0) return null;
  const one = skin === "one";
  return (
    <section className={one ? "one-card m-wide" : "glass card"} aria-labelledby="nudge-h" id="nudges" data-testid="nudges">
      {one ? <span className="one-badge one-badge-info one-badge-bell" id="nudge-h"><BellIcon size={13} /> For you</span> : <h2 id="nudge-h" style={{ fontSize: "1.05rem" }}>For you</h2>}
      <ul className={one ? "m-list" : undefined} style={one ? undefined : { listStyle: "none", padding: 0, margin: "0.6rem 0 0", display: "grid", gap: "0.6rem" }}>
        {nudges.map((n) => (
          <li key={n.id} style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
            <span>
              <strong>{n.title}</strong>
              <br />
              <span className={one ? "one-muted" : "hint"}>{n.body}</span>{" "}
              <Link className={one ? "one-link" : undefined} href={n.href}>Open</Link>
            </span>
            <form action={dismissNudgeAction}>
              <input type="hidden" name="id" value={n.id} />
              <button type="submit" className={one ? "one-btn one-btn-ghost" : "btn btn-ghost btn-sm"} aria-label={`Dismiss: ${n.title}`}>Dismiss</button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
