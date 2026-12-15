# DESIGN-SPEC: the measured values every screen must match

Source: the design canvas artifact 94b77583-08d5-49a1-af89-56094da28925 (the board HTML is the truth, not a picture of it). Values below are copied from the board styles. Where a screen is not covered here, open its board and copy the numbers from the board HTML. Never estimate by eye.
If a value here disagrees with `src/styles/tokens.css`, this file wins for how a screen looks (DC-124). Fix tokens.css, never the screen.

## 1. Page
- Page background #F4F7F9 with a 36px grid (lines rgba(16,34,43,.04)). Text colour #10222B.
- Fonts (DC-344, DC-345): Manrope everywhere, weights 400/500/600/700, loaded once in the root layout and read through `--font-app`. Buttons and chip, tab and choice labels 600 with letter spacing 0; input values and placeholders 400, normal spacing; badges keep .03em and section labels keep capitals and .1em, in Manrope. A code font (`--font-code`, system monospace) remains only for real code and key material (recovery codes, secret key, seat copy box, session codes, email text preview). Space Grotesk and JetBrains Mono are no longer used.
- Main area padding: 28px 40px. Student and Super Admin pages both.
- Page title (h1): student 28px, and 32px on Events, Certificates, Notifications and Passport as the boards draw them (DC-148); Super Admin and College 28px; weight 600; letter-spacing -.02em to -.025em; margin 0; sub-line muted 13px, 6px below; 20px gap before content.
- Section heading: 17px weight 600, margin 26px 0 12px; optional muted line 13px.
- Card grids: gap 18px (tile and board rows), 22px between a main column and a side column.

## 2. Colour (use tokens, values must equal these)
- Green #2F8A36 (primary button, active nav text, success). Green wash #E6F3E7.
- Blue #1593C3 (info, links). Blue wash #E3F3FA.
- Amber #B7791F, wash #FBF1DD. Red #C0392B, wash #FBE9E7.
- Muted text #5B6F7A. Border #DCE5EA. Neutral pill/track #EAF0F3. Table header bg #F4F7F9. Disabled bg #EEF2F4, disabled text #6B7B84.
- No other colour. No raw hex outside tokens.css.

## 3. Type scale (px)
- 32 student h1 | 28 admin h1 | 22 card title with name | 20 state title | 17 section heading / card heading | 16 board card title
- 14 form input text | 13.5 table cell and list row | 13 body, muted, nav, field label (weight 600) | 12.5 buttons, small muted | 12 help text | 11 mono labels, pills
- Weights: 600 headings and names, 500 nav and buttons, 400 body. Do not use 700 except the tick marks and the red/amber alert icons.
- Mono label: 11px, letter-spacing .1em, uppercase, colour #5B6F7A. Table header: 11px mono, letter-spacing .08em, uppercase, #5B6F7A.
- Muted text: #5B6F7A, line-height 1.5.

## 4. Components
Button (pill)
- Mono 12.5px, weight 500, letter-spacing .02em, radius 999px, padding 11px 20px, border 1px.
- Primary: bg #2F8A36, text #fff, border #2F8A36. Secondary: bg #fff, text #10222B, border #DCE5EA. Disabled: bg #EEF2F4, text #6B7B84, border #DCE5EA, cursor not-allowed.
- Buttons in a row: gap 10px. Primary first on the left, unless the board shows otherwise.
Pill / status chip
- Mono 11px, letter-spacing .03em, padding 4px 10px, radius 999px. Pairs: green (#2F8A36 on #E6F3E7), blue (#1593C3 on #E3F3FA), amber (#B7791F on #FBF1DD), neutral (#5B6F7A on #EAF0F3).
Card
- bg #fff, border 1px #DCE5EA, radius 18px, padding 22px (24 to 26 on state cards), shadow 0 8px 24px rgba(16,34,43,.05).
Table (grid rows, not <table> styling)
- Header row: padding 12px 18px, bg #F4F7F9, bottom border 1px #DCE5EA. Body row: padding 12px 18px, grid gap 12px, 13.5px, bottom border 1px #DCE5EA, vertically centred. Table sits inside a card with overflow hidden.
Field
- Label 13px weight 600, 6px above input. Input: border 1px #DCE5EA, bg #fff, radius 12px, padding 12px 14px, 14px text, placeholder #5B6F7A. Help text 12px muted, 5px below. Required mark: red asterisk after the label.
Info banner (info, warning, error)
- Radius 14px, padding 12px 14px, gap 12px, 1px border in the colour at 20% alpha, wash background, 22px round icon with white glyph.
Rule row (✓ list)
- 13px, padding 8px 0, top border 1px #DCE5EA, gap 8px, tick in green weight 700.
Nav (header)
- Items: radius 999px, 13px, weight 500, colour #5B6F7A, padding 8px 14px (student) or 8px 16px (Super Admin). Active: weight 600, #2F8A36 on #E6F3E7. Header has the logo image, never text.
Switch
- 38x22 pill, on #2F8A36, off #C9D6DD, 18px white knob 2px inset.
Loading bars
- 10px high, radius 8px, #EAF0F3, pulse 1.4s.

## 5. Every screen
- Loading, empty and error states exist and match the board. No alert, confirm or prompt. Required marks on required fields. Real placeholders.
- Responsive: boards are 1280 wide. At narrower widths the grid stacks; spacing values stay the same.

## 6. Known conflicts the owner must settle (do not choose; ask)
- tokens.css uses the "liquid glass" T-Portal theme (accent-dark #0D6B90 button fill, glass surfaces, 0.5rem radii). The boards use solid white cards, radius 18px and a #2F8A36 primary button. DC-124 says the boards win. tokens.css must be aligned.
- Contrast: white 12.5px text on #2F8A36 is 4.37:1, below the AA 4.5:1 for small text (FACTS F3). Boards keep #2F8A36 until the owner decides (OQ-83).
