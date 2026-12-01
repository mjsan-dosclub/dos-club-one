# Proposal for the PM: add canvas colours to docs/FACTS.md
FACTS.md is read-only for Claude Code, and guard test GRD-03 requires every hex in `src/styles/tokens.css` to appear in FACTS.md.
The design canvas (artifact 94b77583-08d5-49a1-af89-56094da28925, screens 02, 05, 06, 07, Main) uses the colours below that FACTS.md does not have.
Paste this block into FACTS.md after F3.13 (the source is the canvas, owner-approved by DC-011), then tell Claude Code.

| ID | Fact (design canvas) | Value |
|---|---|---|
| F3.14 | Card / input border | `#DCE5EA` |
| F3.15 | Danger (badge text, error icon) | `#C0392B` |
| F3.16 | Danger tint (badge and notice background) | `#FBE7E4` |
| F3.17 | Warning (badge text) | `#B7791F` |
| F3.18 | Warning tint | `#FBF1DD` |
| F3.19 | Info tint (blue notice, "Seat invite" badge) | `#E3F3FA` |
| F3.20 | Success tint ("Active" badge) | `#E6F3E7` |
| F3.21 | Provider icon chip background | `#EAF0F3` |
| F3.22 | Input placeholder text | `#9AA9B1` |
| F3.23 | Starred-speaker star | `#E0A100` |

Notes: the canvas muted text is `#5B6F7A`; FACTS F3.8 has `#5B6F79` (one digit apart), so the build uses F3.8. The canvas uses `#2F8A36` (F3.4) as the button fill with white text; F3.4 is "large/bold text only" (4.37:1), so the 12.5px button labels are below 4.5:1. The owner chose this look in the canvas.
These also settle the open D3 item (danger and warning hues) in tokens.css.
