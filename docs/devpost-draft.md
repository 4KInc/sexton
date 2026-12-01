# Sexton: a churchyard for retired geostationary satellites
Category: Costume Contest. Not published.

**Hook.** One stone per retired satellite, and a lantern on each of the 36 launched since the 2002 FCC rule that still sit in or near the protected zone.

## Inspiration
GEO is the circular orbit about 35,786 km above the equator, where a satellite stays over one spot. Perigee is an orbit's lowest point.
- The IADC guidelines ask for a perigee at least 235 km + 1000·C_R·A/m above GEO, and they are voluntary ([IADC-02-01 Rev. 2](https://orbitaldebris.jsc.nasa.gov/library/IADC-Space-Debris-Guidelines-Revision-2.pdf)).
- The FCC's first space debris enforcement action: "This marks a first in space debris enforcement by the Commission" ([news release](https://docs.fcc.gov/public/attachments/DOC-397412A1.txt)). Order DA 23-888, ¶1: "DISH disposed of the EchoStar-7 satellite at 122 kilometers (km) above its operational geostationary orbit, short of the 300 km above its operational geostationary orbit specified in its orbital debris mitigation plan in DISH's license." ([order](https://docs.fcc.gov/public/attachments/DA-23-888A1.txt))
- ESA reports that 70% to 90% of GEO payloads reaching end of life in the last decade cleared the protected region (ESA Issue 10, 8 September 2026, page 7).

The graveyard is the data model. A stone's height is its perigee above GEO, and moss marks a launch before the rule date. A lantern marks one of the 36.

## What it does
Each retired payload gets one of six verdicts, with its assumptions and data age beside it: C_R·A/m from 0.012 to 0.045 m²/kg, mean elements ±25 km, CelesTrak snapshot of 22 Nov 2026.
- **The opening.** The 36 lanterns light in launch order as the headline counts to "36 of 131".
- **In-character messages.** The sexton tour says "Mind the road." and "These I keep lit." The 404 reads "An empty plot". A failed load reads "The register would not rise."
- **A register to explore.** A table with a CSV export, a ledger per satellite, a parish page per operator, a census, and a no-JavaScript page.
- **Journalists:** which retired satellites of one operator are still in or near the zone? The parish page.
- **Regulators:** one satellite's orbit against the IADC threshold, with assumptions and data age.
- **Researchers:** the CSV export, `data/register.json` and the MCP server.

## How we built it (with Kiro)
A spec of <!-- count:tasks -->40<!-- /count --> tasks, <!-- count:steering:word -->five<!-- /count --> steering files and <!-- count:hooks:word -->four<!-- /count --> hooks. A script enforces `language.md` on every test run. The custom agent `orbital-coroner` writes case files from opened sources only. An MCP server with <!-- count:tools:word -->five<!-- /count --> tools and a Kiro power carry the register into chat. Kiro CLI ran headless in CI. <!-- count:tests -->1211<!-- /count --> tests run in <!-- count:files -->59<!-- /count --> files. More: [docs/kiro-usage.md](https://github.com/4KInc/sexton/blob/main/docs/kiro-usage.md).

## Challenges we ran into
- Hooks fire, but their output is not returned to the agent.
- ESA's range changed between editions: 70% to 95% in 2025, 70% to 90% in 2026.
- The grid library is larger than the main-page budget in `tech.md`, so it loads only when the table opens.

## Accomplishments
27 of 45 retired payloads launched after 2007 are buried (60.0%). The ±25 km band runs from 53.3% to 64.4%. That is below ESA's 70% to 90%, and the method was not tuned to match. A spot check, not a calibration: for EchoStar-7 the register gives a perigee of 110.1 km and an apogee of 137.1 km above GEO, and the FCC order records 122 km. Sexton has not reconciled the two sources. Roberts (Georgia Tech, 2025) gave the audit idea; that paper was not opened, so Sexton claims none of its method or figures.

## What we learned
- The register only sees objects still near GEO. Satellites sent much higher, or that left GEO, may be missing.
- There are no retirement dates, only launch dates and current orbits.
- The assumptions are Sexton's, not measured. The IADC guidelines are voluntary. The FCC rule (47 CFR § 25.283) applies only to satellites the FCC authorizes, launched on or after 18 March 2002.

## What's next
TODO(owner): verify what to say here.

## Links
- Live site: https://4kinc.github.io/sexton/
- Repository: https://github.com/4KInc/sexton
- Method: https://4kinc.github.io/sexton/#/method
