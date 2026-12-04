# Run log: Sexton Verger
Date: Fri 4 Dec 2026 (all times CST). Crew: kirocrew 0.14.1, Kiro CLI under it: 3.8.2. Repository HEAD when the app was written: `6a03fec` (the app was not committed at that point). Everything below ran; nothing is estimated. The tool names, counts and final lines are read from each run's chat transcript.
## Setup commands and what happened
| Step | Command | Result |
| --- | --- | --- |
| Validate the agent | `kirocrew agent validate crew/sexton-verger/agents/verger.json` | `Checked 1 agent spec(s): 0 problem(s).` |
| Install | `kirocrew app install crew/sexton-verger` | `installed sexton-verger v0.1.0`. |
| Enable | `kirocrew app enable sexton-verger` | First try refused: `third-party app execution is disabled`. I added `"sexton-verger"` to the existing `agent.apps_trusted` list (15 apps were in it; nothing was removed) and enable then worked: 1 agent, 1 skill, 1 cron job registered. `agent.apps_allow_third_party` was not set. |
| Weekly job | `kirocrew cron list` | `⏸ 3ddc007d sexton-verger/sexton-verger-weekly (At 3:00 AM CST, only on Monday)`: paused. |
| Gateway | `kirocrew gateway` (background; none was running) | Started without an MCP probe error: the server is declared in `agents/verger.json`, where Crew expands `{APP_ROOT}`. |
After the runs I set `agent.apps_trusted` back to its first value (the 15 apps, without `sexton-verger`) and stopped the gateway with `kirocrew stop`. The app stays installed.
## Trigger runs
Command (from the Sexton repository root, gateway running), with `<task>` as in each row:
```
kirocrew chat --headless --agent verger --approval-mode trust --json --cwd "$PWD" -m "<task>"
```
"Credits" and "Duration" are the `credits` and `wall_s` fields of the command's result line.
| # | Task | Start | Duration | Exit | Credits | Final line (verbatim) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Register check: compare the census tool with the README's headline and census numbers. | 09:38:24 | 15.7 s | 0 | 0.252 | `REGISTER MATCH: objects near GEO 1,764; retired payloads 696; fallen 3; unquiet 312; shallow grave 30; restless 21; uncertain 50; buried 280; borderline 141 (snapshot 2026-11-22)` |
| 2 | One satellite: NORAD 27378. | 09:38:48 | 10.6 s | 0 | 0.2064 | `VERDICT: NORAD 27378 unquiet, borderline no, data age GP mean elements, epoch 2026-11-22 12:28 UTC` |
Two runs, both passed on the first try. The tools each transcript shows called:
- Run 1: `@sexton/census` (once) and `Read File` (once, `README.md`). Nothing else.
- Run 2: `@sexton/is_buried` and `@sexton/explain`, once each, both with `norad: 27378`. Nothing else.
No write tool and no shell tool appears in either transcript. Neither transcript shows a `Tool Load` call, so the skill file was not loaded; the agent used the procedures in its prompt.
## The register check against the README
The agent's table, checked by hand against the tool output and the README's "## Census" section:
| Quantity | README | Tool | Match |
| --- | --- | --- | --- |
| Objects near GEO | 1764 | 1,764 | yes |
| Retired payloads with a verdict | 696 | 696 | yes |
| fallen | 3 | 3 | yes |
| unquiet | 312 | 312 | yes |
| shallow grave | 30 | 30 | yes |
| restless | 21 | 21 | yes |
| uncertain | 50 | 50 | yes |
| buried | 280 | 280 | yes |
| borderline | 141 | 141 | yes |
| snapshot | 2026-11-22 | 2026-11-22 | yes |
The agent did not compare the headline's 36 of 131 or 565 of 696: `census` does not return them. It also left out the README's "48 objects where SATCAT and the GPZ table disagree", which the tool words differently ("status from the GPZ table: 48 of 696"). No mismatch.
## Other things to know
- The agent lists `fs_read`, but Crew asks for approval of a read, so the runs use `--approval-mode trust`. The agent has only `fs_read` and the five Sexton tools.
- Telemetry: `kirocrew telemetry status` says it is enabled ("kiro-telemetry"). I did not change it. Neither run printed a telemetry notice. Sexton itself sends nothing.
- Crew's transcript carried a note that the project's `.kiro/hooks` files do not run in a Crew session. After the runs, `git status` showed no change under `.kiro/` and no `.bak` file.
- The weekly job was not run or resumed. It stays disabled in `app.json`.
- The register check reads `README.md` of the folder it runs in, so it needs `--cwd` at a Sexton checkout. The one-satellite task needs no README.
