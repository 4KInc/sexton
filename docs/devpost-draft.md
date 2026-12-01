# Sexton: a churchyard for retired geostationary satellites
Costume Contest draft, not published.

One stone per retired satellite; a lantern on each of the 36 launched since the 2002 FCC rule that still sit in or near the protected zone.

## Inspiration
TODO(owner): two or three sentences in your own words on why you built it.

GEO is the circular orbit about 35,786 km above the equator, where a satellite stays over one spot. Perigee is an orbit's lowest point.
- The IADC guidelines, which are voluntary, ask for a perigee at least 235 km + 1000·C_R·A/m above GEO ([IADC](https://orbitaldebris.jsc.nasa.gov/library/IADC-Space-Debris-Guidelines-Revision-2.pdf)).
- FCC: "This marks a first in space debris enforcement by the Commission" ([news release](https://docs.fcc.gov/public/attachments/DOC-397412A1.txt)). Order DA 23-888, ¶1: "DISH disposed of the EchoStar-7 satellite at 122 kilometers (km) above its operational geostationary orbit, short of the 300 km above its operational geostationary orbit specified in its orbital debris mitigation plan in DISH's license." ([order](https://docs.fcc.gov/public/attachments/DA-23-888A1.txt))
- ESA: 70% to 90% of GEO payloads reaching end of life in the last decade cleared the protected region (Issue 10, page 7).

The graveyard is the data model: a stone's height is its perigee above GEO, moss marks a launch before the rule date, and a lantern marks one of the 36.

## What it does
Each retired payload gets one of six verdicts, with assumptions (C_R·A/m 0.012 to 0.045 m²/kg, mean elements ±25 km) and data age (CelesTrak snapshot, 22 Nov 2026).
- **The opening.** The 36 lanterns light in launch order as the headline counts up to "36 of 131".
- **In character.** The tour says "Mind the road." and "These I keep lit." The 404 reads "An empty plot". A failed load reads "The register would not rise."
- **A register to explore.** A table with CSV export, ledgers, parish pages, a census and a no-JavaScript page.
- **For** journalists (parish pages: one operator's satellites in or near the zone), regulators (a ledger per satellite, with assumptions and data age) and researchers (CSV export, `data/register.json`, MCP server).

## How we built it (with Kiro)
A spec of <!-- count:tasks -->40<!-- /count --> tasks, <!-- count:steering:word -->five<!-- /count --> steering files and <!-- count:hooks:word -->four<!-- /count --> hooks; a script enforces `language.md` on every test run. The agent `orbital-coroner` writes the case files. An MCP server (<!-- count:tools:word -->five<!-- /count --> tools) and a Kiro power put the register in chat. Kiro CLI ran headless in CI.

## Challenges we ran into
- Hook output is not returned to the agent.
- ESA's range changed between editions: 70% to 95% in 2025, 70% to 90% in 2026.
- The grid library exceeds the main-page budget in `tech.md`, so it loads with the table.
- Validation: 27 of 45 retired payloads launched after 2007 are buried (60.0%), and the ±25 km band runs from 53.3% to 64.4%. ESA's range is 70% to 90%, and the method was not tuned to match. The populations differ: Sexton counts payloads launched after 2007 that are still visible near GEO; ESA counts payloads that reached end of life in the decade. A spot check, not a calibration: the register gives EchoStar-7 a perigee of 110.1 km and an apogee of 137.1 km above GEO; the FCC order records 122 km, and the two are not reconciled.

## Accomplishments
- A register of 1,764 objects near GEO, with 696 retired payloads each given a verdict.
- <!-- count:tests -->1216<!-- /count --> tests in <!-- count:files -->59<!-- /count --> files, and mutation testing over the engine ([report](https://github.com/4KInc/sexton/blob/main/docs/mutation-report.md)).
- Case files from opened sources only, every number cited.
- An MCP server and a Kiro power, install-checked.

## What we learned
- The register only sees objects still near GEO; satellites sent much higher, or that left GEO, may be missing. It has no retirement dates, only launch dates and current orbits.
- The assumptions are Sexton's, not measured. The IADC guidelines are voluntary; the FCC rule (47 CFR § 25.283) covers only satellites the FCC authorizes, launched on or after 18 March 2002.

## What's next
TODO(owner): verify what to say here.

## Links
- Live site: https://4kinc.github.io/sexton/
- Repository: https://github.com/4KInc/sexton
- Method: https://4kinc.github.io/sexton/#/method
