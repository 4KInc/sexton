# Sexton Verger: a Kiro Crew app
Also published as a standalone repo: https://github.com/4KInc/sexton-verger
Sexton Verger answers from the Sexton register of retired geostationary satellites. It is read-only. It has one agent, `verger`, and it uses only the five Sexton MCP tools: `is_buried`, `census`, `explain`, `list` and `parish`.
It does two kinds of task. Each ends with exactly one final line in plain text.
1. **Register check.** It calls `census` once, reads the README's "## The headline number" and "## Census" sections, and compares every number that both state. It never computes a number itself.
   - `REGISTER MATCH: <the compared numbers> (snapshot <date>)`
   - `REGISTER DIFFERS: <field> README <a> tool <b>`
   - `INCOMPLETE: <what did not run>`
2. **One satellite.** It calls `is_buried`, then `explain`, for the NORAD id given.
   - `VERDICT: NORAD <id> <verdict word>, borderline <yes|no>, data age <as the tool gives it>`
   - `INCOMPLETE: <what did not run>`
Not a legal or regulatory finding. The register is a public, per-satellite reading of CelesTrak data under stated assumptions.
## What is in it
| Path | What it is |
| --- | --- |
| `app.json` | The Crew app manifest: name, the agent, the skill, the weekly job (off). |
| `agents/verger.json` | The agent. Tools: `fs_read` and the five Sexton tools. No write tool, no shell tool. It starts the Sexton server itself (`mcpServers`, paths under `{APP_ROOT}`). Its prompt carries a short copy of both procedures, because a Crew agent may not find its skill. |
| `skills/verger/SKILL.md` | The `verger` skill: the full procedures and the final-line forms. |
| `mcp/sexton-mcp.mjs`, `mcp/THIRD_PARTY_LICENSES.txt` | The Sexton MCP server, built as one file. Byte-for-byte copies of `powers/sexton/server/`. |
| `data/register.json`, `data/cases/` | The register and the case files. Byte-for-byte copies of `powers/sexton/data/`. |
| `assets/icon.png` | The icon, scaled from `docs/images/churchyard.png`. |
| `run-log.md` | What was run, with the results. |
The copies are taken from `powers/sexton`. `test/crew-app.test.ts` fails when they differ.
## Install and run
Needs Kiro Crew (tested with kirocrew 0.14.1) and Node.js 20 or later on your PATH. Install Crew with `kiro-cli crew -y -- --help`.
```
kirocrew app install crew/sexton-verger
kirocrew app enable sexton-verger
```
Crew refuses to enable a third-party app until you trust it. Either approve it from the dashboard's App Store, or add this app alone to the trusted list (keep the apps already in it):
```
kirocrew config get agent.apps_trusted
kirocrew config set agent.apps_trusted --value-base64=$(printf '["sexton-verger"]' | base64)
```
The second command replaces the list, so put the apps from the first command in it as well. Do not set `agent.apps_allow_third_party=true` for this; that trusts every third-party app. The app runs one Node.js process (the bundled Sexton server) and nothing else.
Start the gateway in one terminal and run a task from another, from the Sexton repository root:
```
kirocrew gateway
kirocrew chat --headless --agent verger --approval-mode trust --json --cwd "$PWD" -m "Register check: compare the census tool with the README's headline and census numbers."
kirocrew chat --headless --agent verger --approval-mode trust --json --cwd "$PWD" -m "One satellite: NORAD 27378."
```
The answer is in the chat transcript; the command prints a result line with `"credits"` and the transcript path. `--approval-mode trust` lets that one chat approve its tool calls.
## The weekly job (off)
`app.json` declares one job, `sexton-verger-weekly` (03:00 every Monday), with `"enabled": false`. After `app enable` it appears in `kirocrew cron list` as paused. When it runs it asks the agent for one register check. Turn it on only if you want a weekly run (each run costs credits; see `run-log.md`):
```
kirocrew cron list
kirocrew cron resume <job-id>
```
Turn it off again with `kirocrew cron pause <job-id>`. The weekly job has not been run.
## Limits
- Every verdict assumes C_R·A/m from 0.012 to 0.045 m²/kg and mean elements within ±25 km. Every answer states the data age.
- The IADC guidelines are voluntary. The FCC minimum-perigee rule (47 CFR § 25.283) applies only to satellites the FCC authorizes, launched on or after 18 March 2002.
- The register only sees objects still near GEO. Satellites sent much higher, or that left GEO, may be missing.
- The register holds a launch date and the current orbit. It does not hold a retirement date, and the agent never states one.
- The agent never says a satellite or an operator broke a rule. It says "below the IADC disposal threshold under the stated assumptions".
- The register check reads the README of the folder it runs in, so run it with the working folder at a Sexton checkout.
- The copies are taken from `powers/sexton`; a test fails when they differ.
- Tested with kirocrew 0.14.1 only.
