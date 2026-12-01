# Sexton: a churchyard for retired geostationary satellites
Draft, not published. Category: Costume Contest.

**Hook.** One stone per retired satellite, and a lantern on each of the 36 launched since the 2002 FCC rule that still sit in or near the protected zone.

## The problem
GEO is the circular orbit about 35,786 km above the equator, where a satellite stays over one spot. A retired satellite should be raised above the belt. Perigee is the lowest point of an orbit.
- The IADC guidelines ask for a perigee at least 235 km + 1000·C_R·A/m above GEO, and they are voluntary ([IADC-02-01 Rev. 2](https://orbitaldebris.jsc.nasa.gov/library/IADC-Space-Debris-Guidelines-Revision-2.pdf)).
- The FCC's first debris penalty: "DISH disposed of the EchoStar-7 satellite at 122 kilometers (km) above its operational geostationary orbit, short of the 300 km above its operational geostationary orbit specified in its orbital debris mitigation plan in DISH's license." (DA 23-888, ¶1, [order](https://docs.fcc.gov/public/attachments/DA-23-888A1.txt))
- ESA reports that 70% to 95% of payloads reaching end of life in the last decade in the GEO protected region clear it successfully (Annual Space Environment Report, Issue 9.1, page 7).

## What it does
Sexton gives each retired payload one of six verdicts, with the assumptions and the data age beside it: C_R·A/m from 0.012 to 0.045 m²/kg, mean elements ±25 km, CelesTrak snapshot of 22 Nov 2026.
- **The opening.** The 36 lanterns light one by one in launch order while the headline counts up to "36 of 131".
- **The sexton tour.** A short guided walk past the road, the rule line and EchoStar-7.
- **A register to explore.** A table with a CSV export, a ledger per satellite, a parish page per operator, and a census.
- **A page without JavaScript.** The headline, census and verdicts are written at build time from `data/register.json`.

## Who it is for
- **Journalists:** which retired satellites of one operator are still in or near the zone? The parish page.
- **Regulators and licensing staff:** one satellite's orbit against the IADC threshold, with assumptions and data age.
- **Researchers:** the CSV export, `data/register.json` and the MCP server.

## How far to trust it
27 of 45 retired payloads launched after 2007 are buried (60.0%). The band for the ±25 km uncertainty runs from 53.3% to 64.4%. That is below ESA's 70% to 95%, and the method was not tuned to match. One spot check: the register gives EchoStar-7 a perigee of 110.1 km and an apogee of 137.1 km above GEO, and the FCC order records 122 km. Sexton has not reconciled the two sources. This is a spot check, not a calibration. The audit idea comes from Roberts (Georgia Tech, 2025). That paper was not opened, so Sexton claims none of its method or figures.

## How it was built with Kiro
A spec of <!-- count:tasks -->40<!-- /count --> tasks, <!-- count:steering:word -->five<!-- /count --> steering files and <!-- count:hooks:word -->four<!-- /count --> hooks. The steering file `language.md` is enforced by a script on every test run. A custom agent, `orbital-coroner`, writes case files from opened sources only. An MCP server with <!-- count:tools:word -->five<!-- /count --> tools and a Kiro power carry the register into chat. Kiro CLI ran headless in CI. <!-- count:tests -->1201<!-- /count --> tests run in <!-- count:files -->59<!-- /count --> files. Details: [docs/kiro-usage.md](https://github.com/4KInc/sexton/blob/main/docs/kiro-usage.md).

## The limits
- The register only sees objects still near GEO. Satellites sent much higher, or that left GEO, may be missing.
- There are no retirement dates. We know each launch date and current orbit only.
- The assumptions are Sexton's, not measured for each satellite. The IADC guidelines are voluntary. The FCC rule (47 CFR § 25.283) applies only to satellites the FCC authorizes, launched on or after 18 March 2002.

## Why the graveyard is the data model
A stone's height is its perigee above GEO, and moss marks a stone launched before the rule date. A lantern marks one of the 36.

## Links
- Live site: https://4kinc.github.io/sexton/
- Repository: https://github.com/4KInc/sexton
- Method page: https://4kinc.github.io/sexton/#/method
