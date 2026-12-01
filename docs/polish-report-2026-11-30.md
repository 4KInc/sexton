# Polish report, rounds 1 to 3 (2026-11-30 to 2026-12-01)
Covers the three polish rounds for Kiroween 2026 (Costume Contest). Nothing the register computes was changed in any round: `data/register.json` was unchanged by every commit (`git diff --exit-code data/register.json` exited 0 after `npm run census`, each time).

## Round 1
| Task | What changed | Commit |
| --- | --- | --- |
| 1. Counts that cannot drift | Test, file, property-test, tool, hook, steering and task counts in the docs are stamped by `npm run stamp-counts` between `<!-- count:KEY -->` marks, and `test/counts.test.ts` fails on a stale one. The MCP server has five tools. | [1edcb6c](https://github.com/4KInc/sexton/commit/1edcb6c) |
| 2. Works without JavaScript | `index.html` carries a static page (headline, assumptions, snapshot date, census, six verdicts, links). The og and twitter numbers are written at build time from `data/register.json` by `scripts/static-page.ts`. | [ae14016](https://github.com/4KInc/sexton/commit/ae14016) |

## Round 2
| Task | What changed | Commit |
| --- | --- | --- |
| 0. Browser checks, static page | Run 46556792215 passed on the static page. Two cosmetic fixes: the census counts use Plex Sans so "1,764" has no gap after the 1, and the final list of links has the heading "Sources and data". One test added. | [b79ceb5](https://github.com/4KInc/sexton/commit/b79ceb5) |
| 3. How far to trust this | README section with the ESA comparison and the EchoStar-7 spot check (a spot check, not a calibration; not one of the 36), mirrored in `docs/methodology.md` and `data/cases/27378.md`. `test/spot-check.test.ts` pins p and q and checks the mean is within ±25 km of 122. Two older guards that forbade any ESA mention in the README now allow it in that section only. | [5c0b807](https://github.com/4KInc/sexton/commit/5c0b807) |
| 4. Who uses it and for what | README section under the title with three live deep links, all opened on the live site at 1440×900 and 390×844. The first screen did not say what a stone is, so `HERO.headlineSub` gained one sentence, with a test. | [dc4ebbf](https://github.com/4KInc/sexton/commit/dc4ebbf) |
| 3, follow-up: FCC quote | The owner opened DA 23-888 on 2026-11-30. Paragraph 1 is quoted with "(DA 23-888, ¶1)" in the README, the methodology and the case file, replacing the three `TODO(owner)` marks. The `.txt` link returned HTTP 400 to the agent, which is why the owner did this. | [963c5c2](https://github.com/4KInc/sexton/commit/963c5c2) |

## Round 3
| Task | What changed | Commit |
| --- | --- | --- |
| 5. `docs/kiro-usage.md` | "Answers to the Kiroween write-up questions" at the top, one short paragraph each, plus the line that Kiro Crew was not used. Every row's last cell is at most two sentences. The long hook-log timestamps moved word for word to "Agent hooks: evidence" in `docs/kiro-journal.md`. `test/hook-evidence.test.ts` reads the journal's evidence table, not that cell, so it needed no change. | [8da6a85](https://github.com/4KInc/sexton/commit/8da6a85) |
| 6. Drafts | `docs/devpost-draft.md` (under 700 words, Costume Contest, stamped counts) and `docs/blog-outline.md` (headings and bullets, names the Kiroween 2026 hackathon). `test/devpost-draft.test.ts` checks the word limit, the register numbers, the FCC quote against the methodology, the links and the language. | [947e79c](https://github.com/4KInc/sexton/commit/947e79c) |
| 7. Fresh clone, deploy, licence | See below. This report and the journal line are in the commit that adds this file. | the commit that adds this file |

### Task 7 results
- **Fresh clone** of `947e79c` in a clean temporary folder. Node v24.19.0, npm 11.17.0. `npm ci` 3 s, `npm test` 17 s (1,201 tests in 59 files passed, language check passed), `npm run build` under 1 s (Vite reports 217 ms; the timer counts whole seconds). The README's "Run, test, build" works as written with Node 24. Its first line says `npm install`, and `npm ci` also works.
- **Node 22.23.5** (with the same npm 11.17.0): `npm ci`, `npm test` (1,201 passed, 15.9 s) and `npm run build` all passed. It is not a supported setup: the README says "Needs Node 24", `package.json` says `>=24`, every workflow uses 24, and nothing stopped `npm ci`.
- **Deploy:** run 46587201070 succeeded on `947e79c`. The live `index.html` is byte-identical to the one built in the fresh clone, and the live `register.json` has the same SHA-256 as the built one.
- **Licence:** the GitHub API reports the repository licence as MIT (`spdx_id: MIT`).
- **`.kiro/`:** all 15 files on disk are tracked, `git check-ignore` matches none of them, the only `.gitignore` is at the root and does not list it, and the GitHub contents API lists the folder.

## Results
- **`npm test`, final:** 59 test files, 1,201 tests passed, language check passed. After each commit above the totals were: 1,190 (b79ceb5), 1,193 (5c0b807), 1,194 (dc4ebbf, 963c5c2, 8da6a85), 1,201 (947e79c).
- **Register diff:** `git diff --exit-code data/register.json` exit 0 after `npm run census`, before every commit.
- **Browser checks (`e2e.yml`) run ids:**
  - 46556792215: success, on ae14016 (the static page).
  - 46580263819: success, on dc4ebbf (after the site copy change).
  - 46588336768: success, on 1008d19 (the round 3 report commit). The commit after it only adds this line, so no site file differs from the one that was checked.
  - The Pages deploy of 1008d19 (run 46588336547) succeeded.

## Open `TODO(owner)`
- `docs/kiro-usage.md`, property tests: the table lists 47 `fc.assert` calls and was written on 2026-11-24, while the stamped count is 69. The table is out of date or incomplete.
- Not changed, and stale: `docs/devpost-facts.md` still says three case files were written by the custom agent, "82 dated lines" in the journal, and gives line counts from 2026-11-26. Verify before using it for the Devpost form.
- Decision for the owner: the static page's census counts use Plex Sans, not Plex Mono (`design.md` says every number is mono), because the mono comma left a gap in "1,764". The app's own pages are unchanged.

## The owner's manual list
- Check with VoiceOver (axe finds only what a machine can test).
- Check on a real phone (a 390 px window is not a phone).
- Check in Safari and Firefox (Playwright's WebKit and Firefox are engines, not the apps).
- Record the video from `?demo=1`, under 3 minutes.
- Upload it to YouTube.
- Write the social post.
- Publish the blog from `docs/blog-outline.md`.
- Fill in the Devpost form from `docs/devpost-draft.md` (not published).
- Submit by Dec 3.
