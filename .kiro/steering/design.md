---
inclusion: always
---

# Design

This is the costume. The Costume Contest category is judged on the interface.

## Mood

A Victorian churchyard at night, seen through a modern instrument. Cinematic and atmospheric, never a cartoon. The page should feel designed, not typed.

## Palette

- Near-black blue-grey ground, bone-white text, moss green, and one lantern amber.
- Lantern amber (`--lantern`, oklch(0.80 0.13 70)) marks focus and selection, and lights the story stones: unquiet and shallow-grave verdicts launched on or after 18 March 2002. It is never used for text.
- Define every colour as a CSS custom property, in OKLCH. No hard-coded colours elsewhere.
- The ground is a near-black blue, never #000, with three surfaces that get lighter as they rise. Text is bone at three levels: primary 7:1 or better, secondary and muted 4.5:1 or better on every surface.
- One story colour: lantern, with a soft halo and a slow flicker (opacity 0.85 to 1, 3 to 6 s, staggered), for the story stones only. Post-rule stones that are not the story are muted bone at 60%. Stones launched before the rule date are moss at 43% (the least that keeps 3:1 against the ground). Story stones draw in lantern alone (outline, halo, any fill), with no moss; their years since launch are on the card. A selected stone turns bone, thick, still, with the lantern box. Error bars on non-story stones are quiet (about 25% effective).
- Verdict marks differ by shape and fill: buried solid pale, shallow grave half filled, restless lightly filled, uncertain hatched, unquiet an open outline, fallen tipped and dim. The legend, the badges and the census key draw the same marks.
- Atmosphere tokens (OKLCH): `--lantern-halo` (halo behind a story stone), `--fog-light` (two fog layers on the road, 40 s and 90 s drifts, at most 0.12 opacity, static under reduced motion), `--bone-fill-50/30/22` (the census key's fills), `--lantern-fill` (lantern at 16%, behind a pressed Unquiet or Shallow grave filter chip). The moon is one static glow near the top right of the high ground.
- Every text and background pair meets WCAG AA. Check contrast when choosing or changing a colour.

## Type

- Display: IM Fell English (headings, headstone names). Body: IBM Plex Sans. Readings and labels: IBM Plex Mono with tabular figures for every number, unit, date and NORAD id. All self-hosted, OFL, recorded in THIRD_PARTY.md.
- Exception: on the static no-JS page, census counts use Plex Sans with tabular figures, to avoid the comma gap in Plex Mono.

## Every spooky element carries data

| Element | Data |
| --- | --- |
| Headstone height | Perigee above GEO |
| Moss | Years since launch |
| Sway | Eccentricity above 0.003 |
| The road, shallow ground, the churchyard wall, consecrated ground | The protected zone, below the threshold, the IADC threshold band, above the threshold |
| A headstone lying flat below the road | Fallen: the whole orbit is below the protected zone |

Moss shows years since launch, not data age. SATCAT gives no element date for most graveyard objects, so data age is shown as text next to each object (the GP epoch, or "SATCAT, element date not given"). Moss must never suggest a retirement date.

Inside the chart, every mark carries data; if a mark carries no data, leave it out. Around the chart, atmosphere is allowed and wanted: moonlit gradient ground, depth, soft fog or grain, glow on focus, cards and panels. Atmosphere must never look like data and never reduce contrast below WCAG AA.

## Chart labels
- Zone names (high ground, consecrated ground, the wall, shallow ground, the road, below the zone) sit inside their bands at the plot's left edge, small and muted. Tick numbers stay in the gutter, thinned where the scale compresses. No label overlaps another label or covers a stone. The chart carries no SVG `<title>`, so the browser shows no native tooltip.

## Layout
- The picture first, words second. Every view opens with its main visual or its key numbers above the fold at 1440×900 and 390×844.
- Use the full width on desktop. No single narrow text column with empty space beside it.
- Long explanations go in collapsible panels or side notes, not in the opening.
- Verdicts show as badges: the churchyard word large, with its plain meaning under it, smaller. This still pairs each word with its meaning once.
- Addresses are clean paths under `/sexton/` with the History API: `/sexton/`, `/table`, `/census`, `/method`, `/parish`, `/parish/op/<key>`, `/parish/owner/<code>`, `/sat/<NORAD>`. Query keys stay as they are. An old `#/...` address is turned into its path on load. Links are real `href`s.
- Census, about two screens tall at 1440 (about five at 390) with the notes closed. Above the fold at 1440×900: the legend, the four figures and § 03.1 with its chart and sentences. Then § 03.2 (the two bold cause lines and the cause table, the explanation behind a fold), § 03.3 verdicts and § 03.4 launch era side by side, and By owner (the top 8 codes, then "Show all"). One line stays under § 03.1: "These shares are not a success rate; see Notes on these numbers." The other notes are one "Notes on these numbers" section of closed `<details>`, one per note, each summary carrying the note's § number, its heading and its `census-<id>` anchor; an address ending in that anchor opens it. Spacing comes from the existing scale.
- Parish list, about 1.2 screens tall at 1440 (about 3.2 at 390): the operators in 3 columns at 1440 (so no current name is cut), 2 at 768 and 1 at 390; the SATCAT owner codes in a denser 8, 4 and 2, across the full content width, alphabetical along each row, in a grid (not CSS columns, which leave a tall empty gap in WebKit). Each entry is one link: the name, and the count as a bare right-aligned number. The column label "Retired payloads" appears once over each list, not in each cell, and the link's accessible name reads "ISRO, 10 retired payloads". A name too long for its cell is cut with an ellipsis and its `title` holds the full name.
- Parish group page (one operator or one owner code), under about 2 screens at 1440 with the default page (parish/owner/US: 181 payloads, about 1,640 px): the verdict summary on the left (the counts and causes for each part, the assumptions and data age, the borderline, era and source lines) and the payloads on the right as a compact table, one row per payload with its name (a link to its ledger, with the operator's source as a small link where one names it), NORAD id, verdict and perigee. The table is paged like the table page: `page=` and `size=` in the address (25, 50, 100 or all, default 50), the same pager, and every row is drawn when the page prints. One column below 900 px. Rows are 24 px tall and each link in them is a 24 px target (axe target-size, WCAG 2.2); the list entries put a space between the name and the count, so the visible text is part of the link's label. Table captions are kept for a screen reader and not drawn; each verdict word is paired with its meaning once, in the first part.
## Filter toolbar
- One toolbar for the churchyard and the table: a search field (icon, clear button), Owner and Launch era as styled native selects, six verdict toggle chips (the chart's glyph, the word, a live count for the other filters; `aria-pressed`), "Show unmarked bones" as a switch (`role="switch"`), and a line of removable pills with "Clear all" and "Showing N of M" (hidden with no filter).
- Pressed chips are filled with a 2 px border. Only a pressed Unquiet or Shallow grave chip takes lantern (border, glyph, `--lantern-fill`); its words stay bone.
- Churchyard: the options open in a panel that floats over the chart, so the plot top stays under 420 px. Table: always in the row from 901 px. Phone: a bottom sheet with a Done button. Escape closes the panel where it can close.

## Desktop table (AG Grid)
- Over 600 px the table is an AG Grid Community grid, themed with `themeQuartz.withParams` from the tokens: surface-1 ground, surface-2 header and hover, bone text, Plex Sans for text and headers, Plex Mono with tabular figures for numbers, 40 px rows and header, hairline row rules, no zebra stripes. Lantern only for focus and for a story row's 3 px left border (on its pinned row-number cell); the verdict cell is the table's own chip.
- The grid scrolls in its own box (the viewport less 9rem, at least 26rem), with its header and the row number and Name columns held in place. Directly above it: the caption and the one-line p, q, e, ± key. Under it: the row count.
- The columns fit the content width with no sideways scroll at 1280 and 1440: # and Name are fixed and pinned, the rest flex from minimums that fit each header with its sort arrow. Header separators are the resize handles, short and faint, brighter only while the header is hovered.
- The grid's data age sits beside its Orbit column, so it drops the source: "22 Nov 2026, 09:58 UTC" for GP rows, "Date not given" for SATCAT rows. Everywhere else (the HTML table, cards, ledger) keeps the full text.
- The verdict chip's stone is drawn as in the chart legend: 28 by 34 px, bone-soft at full strength, lantern on a story row.

## Motion

- Slow and subtle.
- All motion is off under `prefers-reduced-motion`. The data must still be readable without motion.

## Copy

- Use the churchyard words: fallen, unquiet, shallow grave, uncertain, buried, restless, unmarked bones.
- Always pair each one, once, with its plain technical meaning. Example: "Shallow grave (perigee below the IADC threshold)".
- Pair each churchyard word with its plain meaning once per view, at its first appearance (a legend, a column-header note or a badge). Repeated uses, such as table cells and chips, show the word only.
- Follow language.md.
