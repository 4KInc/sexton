# Methodology

This page lists every formula, constant, assumption and source behind Sexton, and what Sexton cannot see. It is shown on the site at `/sexton/method`.

## At a glance

Three terms come up often: GEO (geostationary orbit, the circular orbit about 35,786 km above the equator where a satellite stays over one spot), perigee (the lowest point of an orbit), and eccentricity (how far an orbit is from a perfect circle, where 0 is a circle).

**What we measured.** For each retired payload in the register, the perigee above GEO, taken from CelesTrak's current orbit data and set against the IADC disposal threshold T = 235 + 1000 × C_R·A/m. C_R·A/m is not known for any one satellite, so Sexton uses the range 0.012 to 0.045 m²/kg. The result is a verdict about an orbit, under those assumptions. It is never a verdict about an owner.

**Known limits.** The IADC guidelines are voluntary. The FCC rule covers only satellites the FCC authorizes, launched on or after 18 March 2002. Orbit data are good to about ±25 km, and many verdicts rest on SATCAT whole-kilometre altitudes. Sexton has no retirement dates. The register only sees objects still near GEO, so every share is a share of what it sees.

**What would change a verdict.** A perigee that moves more than 25 km across a band edge. A satellite whose true C_R·A/m lies in the range but on the other side of its threshold, which is the "uncertain" verdict. An eccentricity above 0.003. Newer orbit data. A different status in SATCAT or the GPZ table.

## What Sexton does

Sexton takes the public catalogue of objects near GEO, picks out the payloads that the catalogue lists as not operational, and places each one against the IADC disposal threshold. The result for each satellite is a verdict "under the stated assumptions". It is not a legal finding.

Each verdict shows its assumptions and its data age. The assumptions are a C_R·A/m range of 0.012 to 0.045 m²/kg and a mean-element uncertainty of ±25 km.

## Two rules, and who they bind

**The IADC guidelines are voluntary.** The IADC (Inter-Agency Space Debris Coordination Committee) Space Debris Mitigation Guidelines say in their Application section that organisations are "encouraged to use these Guidelines". They do not bind anyone.

**The FCC minimum-perigee rule has a narrow reach.** 47 CFR § 25.283 is the FCC's end-of-life rule.

- Paragraph (a) covers "a space station authorized to operate in the geostationary satellite orbit under this part", so it covers only satellites the FCC authorizes. It also begins "Unless otherwise explicitly specified in an authorization".
- Paragraph (d) says the minimum perigee "shall not apply to space stations launched prior to March 18, 2002". So it applies to launches from 18 March 2002.
- The paragraph (a) minimum perigee is 36,021 km + 1000·C_R·A/m, in altitude above the Earth's surface. Taking 35,786 km as GEO, that is 235 km + 1000·C_R·A/m above GEO, the same as the IADC formula.

Sexton cannot tell which satellites the FCC authorized. Many satellites in the register were not. The "launched before 18 March 2002" badge therefore says only that the rule's launch-date test is not met. It does not say that no rules applied. Licence conditions can still apply.

The FCC's first debris penalty shows the difference. Order DA 23-888 (2 October 2023) rests on the disposal plan in DISH's licence. It records a disposal of EchoStar-7 at 122 km above GEO against 300 km in that plan, and a civil penalty of $150,000. It cites the licence terms and section 25.102 of the FCC's rules, not § 25.283.

## Formulas

All distances are in km, mass in kg, and A/m in m²/kg. Values come from one config object (`src/engine/config.ts`), and the register carries the config it was built with.

### Constants

| Name | Value | Note |
| --- | --- | --- |
| Earth radius, R_e | 6378.135 km | WGS-72 |
| Gravitational parameter, μ | 398600.8 km³/s² | WGS-72 |
| Seconds per day | 86,400 | |
| GEO altitude | 35,786 km | above the equatorial radius |

### Perigee and apogee from GP mean elements

The GP data give mean motion in revolutions per day, and eccentricity e.

```
n  = mean motion × 2π / 86,400        (rad/s)
a  = (μ / n²)^(1/3)                   (km)
hp = a(1 − e) − R_e                   (perigee altitude)
ha = a(1 + e) − R_e                   (apogee altitude)
p  = hp − 35,786                      (perigee above GEO)
q  = ha − 35,786                      (apogee above GEO)
```

Fields are kept at full precision. Rounding happens only when the page is drawn.

### Perigee, apogee and eccentricity from SATCAT altitudes

SATCAT gives apogee and perigee as altitudes in whole kilometres, and no eccentricity.

```
rp = PERIGEE + R_e
ra = APOGEE + R_e
a  = (ra + rp) / 2
e  = (ra − rp) / (ra + rp)
```

Then p and q follow as above.

### The IADC threshold

The IADC formula asks for a perigee at least T above GEO, with eccentricity at most 0.003:

```
T(x) = 235 + 1000 · x         x = C_R · A/m
```

C_R is the solar radiation pressure coefficient. A/m is the satellite's cross-section area divided by its dry mass. SATCAT gives neither, so Sexton assumes a range:

| Quantity | Assumed range |
| --- | --- |
| C_R | 1.2 to 1.5 |
| A/m | 0.01 to 0.03 m²/kg |
| C_R·A/m | 0.012 to 0.045 m²/kg |

The ranges are Sexton's assumptions. They are not measured for any satellite. The low end of C_R·A/m gives T = 247 km, and the high end gives T = 280 km. Between 247 and 280 km the result depends on the true value, which is unknown.

The IADC text gives 235 km as the sum of 200 km (the top of the GEO protected region) and 35 km for the drop an object can suffer from lunar, solar and gravity-field perturbations.

### Verdicts

The first matching row wins. Verdicts are given only to retired payloads (see the status mapping).

| # | Verdict | Condition | Plain meaning |
| --- | --- | --- | --- |
| 1 | Fallen | q < −200 | The whole orbit is below the protected zone. |
| 2 | Unquiet | p ≤ 200 | The orbit reaches the protected zone. |
| 3 | Shallow grave | 200 < p < 247 | Above the zone, but below the IADC threshold for every assumed C_R·A/m. |
| 4 | Restless | p ≥ 247 and e > 0.003 | High enough, but more eccentric than the IADC formula allows. |
| 5 | Uncertain | 247 ≤ p < 280 | Inside the threshold band, so the result depends on the unknown C_R·A/m. |
| 6 | Buried | p ≥ 280 | Above the IADC threshold for every assumed C_R·A/m, with e ≤ 0.003. |

The protected zone is GEO ± 200 km.

### Borderline

A verdict is borderline when the perigee is within 25 km of a band edge (200, 247 or 280 km above GEO). The 25 km is the mean-element uncertainty Sexton assumes. It is an assumption, not a measured error for each object.

### Years since launch

Whole years from the launch date to the snapshot date. It drives the moss on a stone. It is not a retirement age.

### Launch year

The churchyard puts each stone in the column of its launch year. The year comes from the launch date. Without one, it comes from the international designator (for example 2002-006A), but only if the designator looks like a year, a number and letters, and the year is from 1957 to the snapshot year. Otherwise the stone goes in the "Unknown" column.

## Sources of data

| Data | Source | Used for |
| --- | --- | --- |
| SATCAT (CSV) | CelesTrak | Which objects exist near GEO, and their type, status, owner, launch date, apogee and perigee. The only source that reaches the graveyard orbit. |
| GPZ OMM (CSV) | CelesTrak | Precise GP mean elements for objects inside the GEO protected zone. |
| GPZ status table | CelesTrak | The PAY+, PAY-, R/B and DEB status of each GPZ object. It comes as HTML, although the request asks for CSV. |

GPZ (GEO Protected Zone) holds objects with both perigee and apogee within ±200 km of GEO. CelesTrak also offers GPZ-PLUS, which adds objects that cross the band. Sexton does not use it: no object in it, in the first snapshot, had a perigee above +200 km, so it does not reach the graveyard.

Objects are joined by NORAD catalogue number. The site never calls CelesTrak. A script saves a snapshot, and the register is built from the saved files.

Where both exist, GP wins for the orbit, because it is more precise. SATCAT is used for the orbit only when GP has none.

## The near-GEO filter

SATCAT lists about 69,000 objects, so Sexton needs a rule for which are near GEO. An object is in the register when:

- its decay date is empty,
- its orbit centre is `EA` (Earth), and
- its apogee and perigee are both within 2,000 km of GEO (altitudes from 33,786 to 37,786 km).

Every object in the GPZ file is also included, whatever SATCAT says.

**Why ±2,000 km.** In the 2026-11-22 snapshot the window caught 648 not-operational payloads. Widening it to ±3,000 km adds about 5% more, and each step after that adds about 1%. The extra payloads are mostly in other regimes: drifting thousands of kilometres below GEO, or on eccentric orbits. The window already holds everything from the protected zone up to +1,739 km.

**The blind spot.** The register sees only objects still near GEO. Satellites sent much higher, satellites that left GEO, and satellites drifting well below it may be missing. In the 2026-11-22 spike, a ±10,000 km window would have added 45 retired payloads to the 648. Any total or share on this site is therefore not directly comparable with figures that count every GEO retirement.

**One object is added by the GPZ rule.** MEV-2 (46113) fails the orbit-centre test because SATCAT gives the NORAD id of the satellite it is docked to instead of `EA`. It is in the register because it is in the GPZ file.

## SATCAT whole-kilometre altitudes against GP mean elements

SATCAT altitudes are whole kilometres. GP perigee and apogee are computed to a fraction of a kilometre. Rounding alone causes at most 0.5 km of error in an altitude.

For the 868 GPZ objects that are in both (2026-11-22 snapshot):

- The median difference in perigee is 0.29 km, and the 95th percentile is 1.12 km.
- 863 objects differ by under 5 km. The other five are operational payloads, whose SATCAT and GP values come from different times. SATCAT was about 21 hours older, so a manoeuvre is the likely cause. This was not checked.
- For the 191 retired payloads in both, the largest difference is 0.85 km, and none is over 1 km.

The ±25 km band is 50 times the 0.5 km rounding error. But everything above +200 km comes from SATCAT alone, because GP data cover only orbits inside the protected zone. The check above could be run only on orbits inside the zone. That it carries over to the graveyard is an assumption. The census page shows how many verdicts rest on SATCAT altitudes.

### The story stones that rest on SATCAT altitudes alone
15 of the 36 story stones have an orbit that comes from SATCAT whole-kilometre altitudes alone. The `gpz-plus.csv` file of 2026-11-20 is kept only as evidence and is not a source of any verdict. It has mean elements for 12 of them, all dated 20 November 2026, two days before the 2026-11-22 snapshot. The table puts SATCAT's perigee (p) and apogee (q), in km above GEO, next to the values computed from those mean elements with the engine's own formula, and the difference (GP-PLUS minus SATCAT).

| NORAD | Name | SATCAT p | SATCAT q | GP-PLUS p | GP-PLUS q | Difference in p | Difference in q |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 27516 | KODAMA (DRTS) | +193.0 | +374.0 | +192.9 | +373.8 | −0.1 | −0.2 |
| 27528 | HISPASAT 30W-4 | +160.0 | +604.0 | +160.2 | +603.6 | +0.2 | −0.4 |
| 27775 | COSMOS 2397 | −238.0 | +115.0 | −237.5 | +115.4 | +0.5 | +0.4 |
| 27813 | BEIDOU-1 G3 | +61.0 | +218.0 | +60.3 | +218.0 | −0.7 | +0.0 |
| 27951 | INSAT-3E | −212.0 | −83.0 | −212.1 | −83.4 | −0.1 | −0.4 |
| 28134 | EXPRESS-AM22 (SESAT 2) | +199.0 | +317.0 | +198.9 | +317.0 | −0.1 | +0.0 |
| 28218 | SUPERBIRD-A2 | +124.0 | +333.0 | +123.6 | +332.5 | −0.4 | −0.5 |
| 29155 | EWS-G1 (GOES 13) | +166.0 | +679.0 | +166.2 | +678.4 | +0.2 | −0.6 |
| 30323 | BEIDOU-1 G4 | +79.0 | +554.0 | +79.0 | +554.0 | +0.0 | +0.0 |
| 33414 | VENESAT-1 | −1.0 | +568.0 | −1.2 | +568.1 | −0.2 | +0.1 |
| 43087 | ANGOSAT 1 | +162.0 | +345.0 | +161.8 | +345.4 | −0.2 | +0.4 |
| 55138 | USA 340 | −435.0 | +634.0 | −435.0 | +634.1 | +0.0 | +0.1 |

The largest difference in p or q is 0.7 km, against the ±25 km band. The 3 stones with no row in the file are AMOS-2 (28132), RADUGA-1M 1 (32373) and PAKSAT-1R (37779). For those, no cross-check was possible. This is a check on 12 orbits against one other file. It does not show that every SATCAT-only orbit above +200 km is as close.

### Eccentricity from rounded altitudes

Eccentricity from SATCAT is computed from altitudes rounded to 1 km. The error is at most 1.2e-5, which is 0.4% of the 0.003 limit. The median difference from GP eccentricity was 0.0000047.

Most objects are far from the limit. But in the 2026-11-22 spike, 25 retired payloads that rest on SATCAT alone had an eccentricity within 0.0005 of 0.003. The closest, GORIZONT 28 at 0.00302, was about 2e-5 from the limit, which is more than the rounding error. For objects within 0.0005 of the limit, the ledger adds a note that the Restless result depends on the whole-km rounding.

## The status mapping

Only retired payloads get a verdict.

**From SATCAT.** The type is OBJECT_TYPE: `PAY` (payload), `R/B` (rocket body), `DEB` (debris). Anything else is unknown. A payload is split by OPS_STATUS_CODE:

| Code | Meaning | Sexton |
| --- | --- | --- |
| `-` | Non-operational | Retired payload |
| `+`, `P`, `B`, `S`, `X` | Operational, partly operational, backup, spare, extended mission | Living payload |
| blank, `?` or anything else | Unknown | Unknown payload |

Rocket bodies and debris get no verdict. They are "unmarked bones" and are shown only when switched on.

**From the GPZ table.** `PAY-` is a retired payload, `PAY+` a living payload, `R/B` a rocket body, and `DEB` debris.

**Which one decides.** SATCAT decides, with one exception. In the 2026-11-22 snapshot, 48 payloads were in SATCAT with a blank status, while the GPZ table listed them as `PAY-` (not operational). They were launched between 1973-03-06 and 1997-11-12. For these, Sexton uses the table's status, marks the status source as "GPZ table", and keeps a record of the disagreement. The ledger says so. Without this rule, those 48 would have no verdict, and the count of retired payloads would be 648 instead of 696. The table is also the source when SATCAT has no row for an object.

A real SATCAT status is never overridden. No operational payload in SATCAT was listed as not operational by the table, or the other way round.

## What the register cannot see

- **Objects that are not near GEO.** See the near-GEO filter above.
- **Retirement dates.** SATCAT gives a launch date, and GP gives the current orbit. Nothing in either says when a satellite stopped working or when it was moved. Sexton never states or implies a retirement date. Moss on a stone shows years since launch only.
- **A satellite's real C_R·A/m.** Sexton assumes a range, so some verdicts are "uncertain".
- **Manoeuvres since the data date.** Each object shows its data age: the GP epoch, or "SATCAT, element date not given". SATCAT gives no element date for most graveyard objects.
- **What a satellite's operator planned.** Some licences set a different disposal height. Sexton checks only the IADC formula.
- **Who authorized a satellite.** See the FCC scope above.
- **The next 100 years.** Sexton does not propagate orbits.

### Inclination
The IADC protected region is GEO ±200 km in altitude and ±15° in latitude. **The register uses altitude only.** The verdict rules look at the perigee, the apogee and the eccentricity, and nothing in the engine reads the inclination. An orbit tilted more than 15° spends part of each orbit beyond the latitude band, and the altitude rules say nothing about that part. Sexton does not change any verdict for this. It flags the object instead, with the share of each orbit spent beyond ±15° latitude: "Inclined orbit (i = n°): outside the IADC latitude band (±15°) for about P% of each orbit." The tooltip carries a shorter line: "Inclined orbit (i = n°): about P% of each orbit beyond ±15° latitude." P is rounded to a whole percent, and a share that rounds to nothing reads "under 1%". The flag shows on the stone card, in the tooltip, in the ledger, in the parish lists (and their CSV and JSON files) and in the replies of the MCP tools. The limit is `inclination.flagAboveDeg` in the config (15), taken from the IADC latitude band, not from the data.

**The share.** For a circular orbit of inclination i, the latitude φ follows sin φ = sin i · sin u, where u grows evenly with time. The orbit is inside the band while |sin u| is below sin 15° / sin i, so the share beyond the band is

```
P = 1 − (2/π) · asin( sin 15° / sin i )      (P = 0 at or below 15°)
```

This assumes a circular orbit. It is a share of time, not of distance, and it says nothing about altitude. P rises from 0 at 15° to about 65% at 30° and about 80% at 55°.

Flagged in the 2026-11-22 snapshot: 15 retired payloads. The inclination comes from SATCAT or from the GP mean elements.

| NORAD | Name | Launched | Inclination (°) | P (beyond ±15° latitude) | Verdict |
| --- | --- | --- | --- | --- | --- |
| 634 | SYNCOM 2 (A 26) | 1963-07-26 | 29.7 | 65% | unquiet |
| 22563 | UFO 1 (USA 98) | 1993-03-25 | 26.2 | 60% | uncertain |
| 8746 | LES-8 | 1976-03-15 | 22.7 | 53% | unquiet |
| 8747 | LES-9 | 1976-03-15 | 22.6 | 53% | unquiet |
| 40547 | IRNSS-1D | 2015-03-28 | 19.3 | 43% | buried |
| 22988 | USA 99 (MILSTAR-1 1) | 1994-02-07 | 17.9 | 36% | buried |
| 23567 | USA 110 | 1995-05-14 | 16.4 | 26% | unquiet |
| 20402 | JCSAT-2 | 1990-01-01 | 16.1 | 23% | shallow grave |
| 24834 | FENGYUN 2A | 1997-06-10 | 15.7 | 19% | restless |
| 25642 | RADUGA-1 4 | 1999-02-28 | 15.7 | 19% | unquiet |
| 20771 | YURI-3A (BS-3A) | 1990-08-28 | 15.6 | 18% | buried |
| 18877 | SAKURA-3A (CS-3A) | 1988-02-19 | 15.2 | 10% | buried |
| 21989 | NSS-101 (INTELSAT 101) | 1992-06-10 | 15.1 | 7% | restless |
| 23680 | LUCH-1 | 1995-10-11 | 15.1 | 5% | unquiet |
| 18952 | TELECOM 1C | 1988-03-11 | 15.0 | 4% | restless |

An uncontrolled geostationary satellite's inclination drifts up to about 15° over a few decades. The objects just above 15° are probably drifted geostationary satellites, outside the band for a small part of each orbit. The first five (above 19°) are clearly inclined orbits. 40 other objects near GEO (rocket bodies, living payloads, debris and unknown payloads) also have an inclination above 15°. They have no verdict and no stone, so the flag has nowhere to show.

**The headline group.** Of the 131 retired payloads launched on or after 18 March 2002, one is flagged: 40547 IRNSS-1D, buried. None of the 36 story stones is flagged, so the headline (36 of 131) does not change.

## How the churchyard draws the data

- **Height** is perigee above GEO. The scale is linear from −300 to +400 km. Above +400 km it is compressed up to +1,000 km, and a zigzag marks the break. The same height on the high ground means a larger distance than below the break. Objects beyond either end are counted at the edge. Their exact values are on the card and in the ledger.
- **Columns** are launch years. Busy years get wider columns, so the spacing between years is not to scale.
- **Moss** is years since launch, in four steps: under 10, 10 to 19, 20 to 29 and 30 or more. Lantern stones carry no moss, so they draw in lantern alone. Their years are on the card.
- **Sway** marks eccentricity above 0.003.
- **Dotted bar** marks a borderline verdict.
- **Names** are drawn for three stones that have case files: NORAD 15873, 27378 and 40258. The list is in the config. Every other case file is in its ledger, not on the chart.

## The group launched on or after 18 March 2002
The census opens with the retired payloads launched on or after 18 March 2002. That is the date from which 47 CFR § 25.283 can apply, and it is the date Sexton uses for "before FCC rule" (`fccRuleDate`). Earlier launches are shown as context: "565 of 696 retired payloads predate any guideline", counted at snapshot 2026-11-22. That is not a failure. Nobody asked those satellites to meet a rule that did not exist when they launched.
Inside the group, "in or near the protected zone" means the verdicts unquiet (perigee at most 200 km above GEO) and shallow grave (perigee above 200 km and below the IADC threshold). All six verdicts are listed, so nothing is hidden. The group is a launch-date split of the same verdicts. It changes no verdict.
The register only sees objects still near GEO. Satellites sent much higher, or that left GEO, may be missing, so every share is a share of what the register sees.
## Validation against published figures
Sexton's shares are checked for plausibility against a published range. The check does not change any verdict.
**What Sexton counts.** Retired payloads launched after 2007 (`validation.afterLaunchYear`). Sexton has no retirement dates, so launch year stands in for "retired after 2007". A satellite launched in 2008 may have reached the end of its operation in any later year, and one launched earlier may have reached it after 2007 as well.
**Sexton's result, snapshot 2026-11-22.** 27 of 45 retired payloads launched after 2007 are buried (60.0%). The band for the ±25 km mean-element uncertainty moves every perigee and apogee down or up by 25 km and classifies again. It runs from 24 of 45 (53.3%) to 29 of 45 (64.4%). The upper end counts buried and uncertain, because an uncertain perigee is above the low end of the IADC threshold band.
**ESA.** ESA's Annual Space Environment Report, Issue 10, 8 September 2026, page 7 of 152: "Between 85% and 100% of all payloads reaching end-of-life during the last decade in the GEO protected region attempt to comply with space debris mitigation measures. Between 70% and 90% do so successfully, with the compliance trend asymptotically increasing, but with notable exceptions in 2015 and 2022." Page 135 defines a successful attempt as one where the payload clears the GEO protected region in line with the IADC formulation, the same formula Sexton uses. So 70% to 90% is a range over the years of the last decade. It is not one rate. Sexton shows the Issue 10 range. History: the 2025 issue gave 70% to 95%.
**IADC status report.** IADC Report on the Status of the Space Debris Environment, A/AC.105/C.1/2025/CRP.10, 6 February 2025, opened 2026-12-01. PDF page 7 of 29 (printed page 5) says that "between 60% and 90% do so successfully, with the compliance trend asymptotically increasing (Figure 14)". The cohort it names is "all spacecraft reaching end-of-life during the last decade in the GEO protected region". PDF page 18 defines the rate as the spacecraft disposed of in a given year that comply with the IADC guidelines, over all spacecraft that reached end of life in that year, as assessed by the contributing agencies. Sexton does not tune to this figure. Sexton's 60.0% sits at the bottom of that range, and its band (53.3% to 64.4%) reaches below it. Why the figures differ: Sexton's cohort is payloads launched after 2007 that are still visible near GEO, with one verdict each from one snapshot orbit, while the IADC rate is by end-of-life year and comes from the agencies' own assessments.
**Roberts (2025).** Not used. The paper was not opened (tried again on 2026-12-01: the Georgia Tech page lists only the title, date, publisher and author), so no figure or method from it is on this site.
**Where Sexton falls.** 60.0%, and the whole band (53.3% to 64.4%), is below ESA's 70% to 90%. The 45 payloads, snapshot 2026-11-22:
- **Verdicts.** 27 buried, 1 uncertain, 1 shallow grave, 16 unquiet. Counting uncertain as a success gives 27 to 28 of 45 (60.0% to 62.2%).
- **Borderline.** 5 of 45 are within 25 km of a band edge: 3 buried (281, 294 and 304 km above GEO, against the 280 km top of the band), the uncertain one (276 km) and the shallow grave (241 km). Moving every perigee 25 km the favourable way gives at most 29 of 45 (64.4%) buried or uncertain. 70% of 45 is 31.5, so 32 would be needed.
- **Unquiet.** The other 16 have perigees from −435 to +162 km above GEO. The highest (ANGOSAT 1) is 38 km below the 200 km zone edge, so none is borderline. 13 have GP mean elements, 3 have SATCAT altitudes only.

How the groups differ:
- **Objects.** ESA counts "payloads reaching end-of-life during the last decade in the GEO protected region" (page 7). Sexton counts retired payloads launched after 2007 and still near GEO.
- **Threshold.** ESA's page 135 uses the IADC formulation, as Sexton does. Sexton calls a payload buried only above 280 km, the top of the band. The sections read do not say which C_R·A/m ESA uses. Here that moves at most 1 payload.
- **Date.** ESA counts by end-of-life. Sexton has no retirement dates, so it uses launch year. It reads each orbit at the snapshot date.

**Spot check: EchoStar-7 (NORAD 27378).** The register gives a perigee of 110.1 km and an apogee of 137.1 km above GEO (GP mean elements, snapshot 2026-11-22). FCC DA 23-888 records a disposal of EchoStar-7 at 122 km above GEO, in the order adopted and released 2 October 2023: "DISH disposed of the EchoStar-7 satellite at 122 kilometers (km) above its operational geostationary orbit, short of the 300 km above its operational geostationary orbit specified in its orbital debris mitigation plan in DISH's license." (DA 23-888, ¶1). The order's figure lies between the register's perigee and apogee. Sexton has not reconciled the two sources and does not know the date of the order's measurement. EchoStar-7 was launched on 2002-02-21, before the 18 March 2002 rule date, so it is not one of the 36. This is a spot check on one satellite, not a calibration: no threshold or verdict was set from it. `test/spot-check.test.ts` pins the two register values and the consistency.

One satellite is 2.2 percentage points of 45. The data do not say why the 16 are unquiet. Nothing was tuned to close the gap, no verdict changes, and no cause of the gap is established. This comparison is on this page and in the README's "How far to trust this" section, which quotes it. The census page counts what the sources say about each of the 18 payloads that are not buried (16 unquiet, 1 shallow grave, 1 uncertain). Each has a case file with its cause, quoted from a source that was opened, or the words "No cause in the sources opened".
## Font
IM FELL English (Igino Marini, 2010), IBM Plex Sans and IBM Plex Mono (IBM Corp., 2017), all under the SIL Open Font License 1.1 and self-hosted, so the site loads no font from another server. The licence is `src/ui/fonts/OFL.txt`. `docs/credits.md` records where the files came from.
## Credits

- **Thomas González Roberts** (Georgia Tech) for the idea of auditing GEO disposal against the IADC guidelines. His paper (IAA Space Traffic Management Conference, March 2025) was not opened and was not used. Any error in Sexton is Sexton's own, not Roberts'.
- **CelesTrak** (T.S. Kelso) for SATCAT, the GP data and the GPZ table.

## Sources

A link is listed only if it was opened, on 2026-11-23 or on the date in its "What was checked" cell. A link that could not be opened is shown as "LINK NEEDED".

| Source | Link | What was checked |
| --- | --- | --- |
| FCC DA 23-888, Order (DISH, EchoStar-7) | https://docs.fcc.gov/public/attachments/DA-23-888A1.txt | Opened. It records a disposal 122 km above GEO against 300 km in the licence's disposal plan, and a $150,000 civil penalty. |
| FCC news release, 2 October 2023 (Enforcement Bureau, DISH) | https://docs.fcc.gov/public/attachments/DOC-397412A1.txt | Opened 2026-12-01. Headline "FCC TAKES FIRST SPACE DEBRIS ENFORCEMENT ACTION", and the sentence "This marks a first in space debris enforcement by the Commission". Used in the Devpost draft only. |
| 47 CFR § 25.283, end-of-life disposal | https://www.law.cornell.edu/cfr/text/47/25.283 | Opened. Paragraph (a) gives 36,021 km + 1000·C_R·A/m. Paragraph (d) excludes space stations launched before March 18, 2002. |
| IADC Space Debris Mitigation Guidelines, IADC-02-01 Revision 2 (March 2020), as hosted by the NASA Orbital Debris Program Office | https://orbitaldebris.jsc.nasa.gov/library/IADC-Space-Debris-Guidelines-Revision-2.pdf | Opened. Section 2 (page 6) says organisations are "encouraged" to use the guidelines. The GEO formula and the 0.003 limit are on page 11 of the document. This is an older revision than the current one. |
| IADC Space Debris Mitigation Guidelines, current revision, on the IADC site | LINK NEEDED | iadc-home.org returned 403 Forbidden. |
| ESA Space Environment Report 2025, summary page | https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2025 | Opened. |
| ESA's Annual Space Environment Report, Issue 9.1, 21 October 2025 | https://www.sdo.esoc.esa.int/environment_report/Space_Environment_Report_I9R1_20251021.pdf | Opened 2026-11-24. Page 7 of 146: the 70% to 95% range. Section 6.2 (page 131): the IADC formula for GEO, and what a successful attempt is. History only: the 2025 issue gave 70% to 95%. |
| ESA's Annual Space Environment Report, Issue 10, 8 September 2026 | https://www.sdo.esoc.esa.int/environment_report/Space_Environment_Report_I10R1_20260908.pdf | Opened 2026-11-24 and read again on 2026-12-01. Page 7 of 152: "Between 70% and 90% do so successfully", in the sentence quoted in Validation. Page 135: a successful attempt is one that clears the GEO protected region in line with the IADC formulation. The text was read from https://www.sdo.esoc.esa.int/publications/Space_Environment_Report_I10R1_20260908.pdf (the same file name; the `/environment_report/` path answered 404 to curl that day). |
| IADC Report on the Status of the Space Debris Environment, A/AC.105/C.1/2025/CRP.10, 6 February 2025 | https://www.iadc-home.org/documents_public/file_down/id/5914 | Opened 2026-12-01 (the file answered 403 to a plain download and 200 to browser request headers). PDF page 7 of 29 (printed page 5): "between 60% and 90% do so successfully" for "all spacecraft reaching end-of-life during the last decade in the GEO protected region". PDF page 18: how the rate of compliance is defined. |
| Roberts, "Assessing Compliance with Post-mission Disposal Guidelines in Geosynchronous Orbit", IAA Space Traffic Management Conference, March 2025 | https://iac.gatech.edu/publications/pub/8089 | Opened: a listing page (title, date, author), not the paper; opened again on 2026-12-01 with the same result. Not used. |
| CelesTrak SATCAT format | https://celestrak.org/satcat/satcat-format.php | Opened. Field list, with altitudes in kilometres. |
| CelesTrak SATCAT operational status codes | https://celestrak.org/satcat/status.php | Opened (again 2026-11-27). Gives the meaning of `+`, `-`, `P`, `B`, `S`, `X`, `D` and `?`. The page lists `-` as "Nonoperational", which is why a SATCAT payload with that code is a retired payload in the register. |
| JAXA, press release on the end of operation of Kizuna (WINDS), in Japanese | https://www.jaxa.jp/press/2019/03/20190301a_j.html | Opened 2026-11-27. Agency statement, in Japanese. It says that communication with Kizuna was not restored after a communication fault and that operation from the ground was judged impossible: 「きずな」との通信が復旧しないことから、地上からの運用不可能と判断し. (The English reading is ours, not the page's: communication was not restored, so operation from the ground was judged impossible.) The page also gives dates, which Sexton does not use. Approved by the owner 2026-11-27 for 32500. Operator (owner-approved 2026-11-27 for 32500): 宇宙航空研究開発機構（以下、JAXA）は、超高速インターネット衛星「きずな」（WINDS）の通信異常発生後、約2週間に亘って地上局から「きずな」との通信を試みてきました。 |
| SatNews, "Venezuela's Only Telecoms Satellite is Lost in Space" (AP story) | https://satnews.com/2020/03/31/venezuelas-only-telecoms-satellite-is-lost-in-space/ | Opened 2026-11-27. News outlet. "Venezuela’s only telecommunications satellite has veered off its orbit and stopped working, creating a logistical headache for the cash-strapped nation." It says tumbling and does not say contact was lost. Approved by the owner 2026-11-27 for 33414. |
| SpaceNews, "Spacecom Stock Tumbles Following Amos-5 Failure" | https://spacenews.com/spacecom-stock-tumbles-following-amos-5-failure/ | Opened 2026-11-27. News outlet, reporting the operator's statement. "Satellite fleet operator Spacecom of Israel on Nov. 22 said its Amos-5 telecommunications satellite had abruptly ceased functioning Nov. 21 and that attempts to restore service had failed." The page also says Amos-5 "is not responding to commands". The page's dates are not used. Approved by the owner 2026-11-27 for 37950. Operator (owner-approved 2026-11-27 for 37950): "Satellite fleet operator Spacecom of Israel on Nov. 22 said its Amos-5 telecommunications satellite had abruptly ceased functioning" (the date is not used). |
| Spaceflight Now, "Intelsat declares drifting satellite total loss" | https://spaceflightnow.com/2019/04/22/intelsat-declares-drifting-satellite-total-loss/ | Opened 2026-11-27. News outlet, printing an Intelsat statement. Two quotes, each verbatim: "Late on April 7, the Intelsat 29e propulsion system experienced damage that caused a leak of the propellant on board the satellite resulting in a service disruption to customers on the satellite." and "While working to recover the satellite, a second anomaly occurred, after which all efforts to recover the satellite were unsuccessful." The page prints "Intelsat said in a statement," between them. The date in the first quote is not used. Approved by the owner 2026-11-27 for 41308. The Business Wire release of the statement timed out and was not opened. Operator (owner-approved 2026-11-27 for 41308): "Intelsat has declared the Intelsat 29e communications satellite a total loss". |
| DatacenterDynamics, "Intelsat’s 33e GEO satellite breaks up in orbit" | https://www.datacenterdynamics.com/en/news/intelsats-33e-geo-satellite-breaks-up-in-orbit/ | Opened 2026-11-27. News outlet, quoting Intelsat. "The satellite experienced an anomaly on October 19, resulting in a loss of power and service to customers". The date in the quote is not used. Approved by the owner 2026-11-27 for 41748. Operator (owner-approved 2026-11-27 for 41748): "Intelsat has lost one of its geostationary satellites after it seemingly broke up in orbit." |
| Via Satellite, "Intelsat’s IS-33e Satellite is a ‘Total Loss’" | https://www.satellitetoday.com/connectivity/2024/10/21/intelsats-is-33e-satellite-is-a-total-loss/ | Opened 2026-11-27. News outlet. "U.S. Space Forces-Space (S4S) on Saturday confirmed the satellite broke up in orbit." The page says Intelsat started a failure review board, so it gives no cause of the breakup. Approved by the owner 2026-11-27 for 41748. |
| SpaceNews, "Angola eyes new satellite as African space race accelerates" | https://spacenews.com/angola-eyes-new-satellite-as-african-space-race-accelerates/ | Opened 2026-11-27. News outlet. "Eventually, the satellite stopped sending data and Energia confirmed it was inoperable." Approved by the owner 2026-11-27 for 43087. |
| Seoul Economic Daily, "Korea's First Geostationary Satellite Chollian-1 Ends 16-Year Mission, Reaches Graveyard Orbit" | https://en.sedaily.com/finance/2026/06/08/koreas-first-geostationary-satellite-chollian-1-ends-16 | Opened 2026-11-27. News outlet, reporting a statement by the Korea Aerospace Research Institute (KARI). The page says it is AI-translated from Korean, so the English is a machine translation. "The disposal was carried out by shutting off power to all of the satellite's payloads to end its mission, then moving the satellite to a disposal orbit, or graveyard orbit, about 300 kilometers higher than its existing geostationary orbit (at an altitude of approximately 35,786 kilometers)." The page's dates are not used. Approved by the owner 2026-11-27 for 36744, as "disposal reported by operator". No KARI page was found. |
| JAXA slides for MEXT (paper 38-3), on the end of operation of the Data Relay Test Satellite Kodama (DRTS), in Japanese | https://www.mext.go.jp/b_menu/shingi/gijyutu/gijyutu2/059/shiryo/__icsFiles/afieldfile/2017/10/27/1397652_4.pdf | Opened 2026-11-27 by the owner in a browser, and re-read by the assistant with pdftotext (the fetch tool could not open PDFs) Slide 15, section 3.2. Agency statement in Japanese. 静止高度より近地点高度を約292㎞上昇させ、離心率を0.003以下に調整。 26.258㎏の推薬排出を確認。 (The English reading is ours: the perigee altitude was raised about 292 km above the geostationary altitude and the eccentricity was adjusted to 0.003 or less; venting of 26.258 kg of remaining propellant was confirmed.) The slides give dates, which Sexton does not use. Approved by the owner 2026-11-27 for 27516, as "disposal reported by operator". |
| russianforces.org, "Problems with Russian military satellites" | https://russianforces.org/blog/2003/11/problems_with_russian_military.shtml | Opened 2026-11-27. A research site on Russian strategic forces (the owner: Pavel Podvig's). "Cosmos-2397 early-warning satellite, launched on April 24, 2003, was reported to develop problems with its engines after several months of operation." "The spacecraft performed its last maneuver in June 2003 and since then has been drifting eastward on the geostationary orbit." "The loss of Cosmos-2397 has left Russia with only three operational early-warning satellites of the first-generation US-KS system." The page says "reported". Its dates are not used. Approved by the owner 2026-11-27 for 27775. |
| SatNews, "Russia—The Seasoned Yamal-201 Goes… Nowhere… (Satellite)" | https://satnews.com/2014/07/16/russia-the-seasoned-yamal-201-goes-nowhere-satellite/ | Opened 2026-11-27. News outlet, reporting ITAR-TASS and the owner, Gazprom Space Systems. "the Russian communication satellite — Yamal-201 — could not be repaired after a malfunction in June and is now deemed lost." "“The satellite will not work anymore,” Gazprom Space Systems (GKS), which owns the satellite, told ITAR-TASS". The page's dates are not used. Approved by the owner 2026-11-27 for 28094 (cause) and for its owner label. |
| MEASAT Global Berhad, "MEASAT to Retire MEASAT-3" (press release, 6 August 2021) | https://www.measat.com/wp-content/uploads/2021/08/EXT-MEASAT-to-Retire-MEASAT-3-210806.pdf | Opened 2026-11-27 by the owner in a browser, and re-read by the assistant with pdftotext (the fetch tool could not open PDFs). Operator statement. "MEASAT Global Berhad (“MEASAT”) will retire its MEASAT-3 satellite after an anomaly on 21 June 2021. The incident resulted in a complete outage of service and is still under investigation in partnership with our satellite provider Boeing Satellite Systems (“BSS”). Despite maintaining continuous telemetry and command control of MEASAT-3, further testing and recovery efforts found that the satellite could not re-enter service." The release also says "The satellite will be de-orbited in the following weeks." That sentence is not used. The release's dates are not used. Approved by the owner 2026-11-27 for 29648 (cause, primary source). |
| Satellite Evolution, "MEASAT to retire MEASAT-3" | https://www.satelliteevolution.com/post/measat-to-retire-measat-3 | Opened 2026-11-27. Trade outlet that reprints MEASAT's release word for word (quote marks around BSS are straight). The two quotes in the row above appear here too. "MEASAT Global Berhad will retire its MEASAT-3 satellite" is the operator's own wording. Approved by the owner 2026-11-27 for 29648 (cause, second source) and for the operator label. |
| Via Satellite, "Report: Nigcomsat 1 Declared ‘Total Loss’" | https://www.satellitetoday.com/connectivity/2008/11/20/report-nigcomsat-1-declared-total-loss/ | Opened 2026-11-27. Trade outlet. "The Nigcomsat 1 spacecraft, shut down Nov. 9 after suffering power problems, has lost both solar arrays and is “a total loss,” according to press reports." The page also names "T. Ahmed Rufai, CEO of Nigerian Communications Satellite Ltd. (Nigcomsat)". The page's dates are not used. Approved by the owner 2026-11-27 for 31395 (cause, and the operator label). |
| China Great Wall Industry Corporation, satellite communication projects | https://cgwic.com/CommunicationsSatellite/project.html | Opened 2026-11-27. The builder's contractor's page. "On November 11, 2008, NigComSat-1 failed in orbit after running out of power due to solar array anomaly." It also says NigComSat-1 was "delivered ... in orbit to Nigerian CommunicationS Satellite Ltd. (NigComSat Ltd.)", and of PakSat-1R that it "was delivered in orbit to SUPARCO". The page's dates are not used. Approved by the owner 2026-11-27 for 31395 (cause) and 37779 (label: customer (delivered in orbit to SUPARCO)). |
| Hispasat, HispaSat 30W-6 (page in Spanish) | https://www.hispasat.com/es/flota-e-infraestructura/flota-de-satelites/hispasat-30w-6 | Opened 2026-11-27. Operator page. "El HispaSat 30W-6, se ubica en 30º Oeste y servirá de reemplazo al HispaSat 30W-4, aportando a HispaSat capacidad adicional en banda Ku para las regiones andina y brasileña." It gives no cause and no disposal. Approved by the owner 2026-11-27 for 27528 (operator, label: by implication). |
| ISRO, INSAT-3A | https://new1.isro.gov.in/INSAT_3A.html | Opened 2026-11-27. Agency page. "स्‍वामी / Owner: ISRO". The page says owner, not operator. Approved by the owner 2026-11-27 for 27714 (label: listed as owner). |
| ISRO, GSAT-2 | https://www.isro.gov.in/GSAT_2.html | Opened 2026-11-27. Agency page. "स्‍वामी / Owner: ISRO". The page says owner, not operator. Approved by the owner 2026-11-27 for 27807 (label: listed as owner). |
| ISRO, INSAT-3E | https://www.isro.gov.in/INSAT_3E.html | Opened 2026-11-27. Agency page. "स्‍वामी / Owner: ISRO". The page says owner, not operator. Approved by the owner 2026-11-27 for 27951 (label: listed as owner). |
| ISRO, Spacecraft Missions (status table) | https://www.isro.gov.in/SpacecraftMissions.html | Opened 2026-11-27. Agency page. The table lists INSAT-3A as "Not Operational" and gives no cause. |
| The Times of Israel, "After loss of satellite in SpaceX blast, Israeli company brings in replacement" | https://www.timesofisrael.com/after-loss-of-satellite-in-spacex-blast-israeli-company-brings-in-replacement/ | Opened 2026-11-27. News outlet. "Israeli satellite operator Spacecom announced Monday that its newly-christened Amos-7 satellite had begun operations in orbit over the earth." "“Co-located with Amos-3, Amos-7 is replacing the Amos-2 satellite that is reaching the end of life after servicing customers for over 13 years,” the company announced." The page gives no disposal. The years of service are not used. Approved by the owner 2026-11-27 for 28132 (operator Spacecom). |
| Via Satellite, "RSCC Transfers Traffic from Express AM22 to Express AM6 Satellite" | https://www.satellitetoday.com/technology/2015/07/14/rscc-transfers-traffic-from-express-am22-to-express-am6-satellite/ | Opened 2026-11-27. Trade outlet. "Russian Satellite Communications Company, the state satellite operator of Russia, has successfully completed the transferring of the traffic load from its Express АМ22 satellite" (the page spells АМ22 with Cyrillic letters). It reports a move to another orbital slot, no failure and no disposal. Approved by the owner 2026-11-27 for 28134 (operator RSCC). |
| SatNews, "RSCC Alters The Express-AM33 Satellite’s Orbital Slot" | https://satnews.com/2021/08/17/rscc-alters-the-express-am33-satellites-orbital-slot/ | Opened 2026-11-27 (batch 1 too). "Specialists of the Ops Dept of the Russian Satellite Communications Company (RSCC) orbital constellation have completed the translation of the Express-AM33 satellite". No cause and no disposal. Approved by the owner 2026-11-27 for 32478 (operator RSCC). |
| University of Wisconsin CIMSS Satellite Blog, "GOES-N to GOES-13, EWS-G1 and the Graveyard (Orbit)" | https://cimss.ssec.wisc.edu/satellite-blog/archives/55455 | Opened 2026-11-27. A university satellite blog. "As it currently does with EWS-G1, NOAA will operate EWS-G2 on behalf of the Space Force". "EWS-G1 (Electro-optical Infrared Weather System Geostationary) is a U.S. Space Force mission." The post describes a planned move to a higher orbit ("EWS-G1 will soon be placed in a “super synchronous” (or “graveyard“) higher orbit"), not a completed disposal, so it gives no cause. Approved by the owner 2026-11-27 for 29155 (operator NOAA; U.S. Space Force mission). |
| Space.com (from SpaceNews), "New Chinese Satellite Suffers Life-Shortening Leak" | https://www.space.com/9110-chinese-satellite-suffers-life-shortening-leak.html | Opened 2026-11-27. "Owned by China Satellite Communications Corp of Beijing". The page says owner, not operator. A fault that shortens life is not a cause of a missing disposal, so no cause is taken from it. Approved by the owner 2026-11-27 for 37150 (label: listed as owner). |
| Spaceflight Now, "Chinese TV broadcasting satellite reaches operational orbit after off-target launch" | https://spaceflightnow.com/2017/07/13/chinese-tv-broadcasting-satellite-reaches-operational-orbit-after-off-target-launch/ | Opened 2026-11-27. Trade outlet. "according to China Satcom, the craft’s owner and operator." The page describes a launch shortfall, not a disposal, so no cause is taken from it. Approved by the owner 2026-11-27 for 42763 (operator China Satcom). |
| Agencia Bolivariana para Actividades Espaciales (ABAE), "Venezuela celebra 17 años del lanzamiento del satélite Simón Bolívar" (in Spanish) | https://abae.gob.ve/venezuela-celebra-17-aniversario-lanzamiento-satelite-simon-bolivar/ | Opened 2026-11-27. Agency page. "El satélite fue operado de manera profesional por nuestros especialistas, quienes garantizaron su funcionamiento las 24 horas del día durante todo su tiempo de servicio, desde nuestra estación terrena de control satelital". The page gives no cause and gives a date of the end of operation, which Sexton does not use. Approved by the owner 2026-11-27 for 33414 (operator ABAE). |
| ISRO, KALPANA-1 | https://www.isro.gov.in/KALPANA-1.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27525 KALPANA-1 (METSAT 1) (operator ISRO; label: listed as owner). |
| ISRO, EDUSAT (GSAT-3) | https://www.isro.gov.in/EDUSAT.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28417 GSAT-3 (EDUSAT) (operator ISRO; label: listed as owner). |
| ISRO, INSAT-4A | https://www.isro.gov.in/INSAT_4A.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28911 INSAT-4A (operator ISRO; label: listed as owner). |
| ISRO, INSAT-4B | https://www.isro.gov.in/INSAT_4B.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 30793 INSAT-4B (operator ISRO; label: listed as owner). |
| ISRO, INSAT-4CR | https://www.isro.gov.in/INSAT_4CR.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 32050 INSAT-4CR (operator ISRO; label: listed as owner). |
| ISRO, GSAT-12 | https://www.isro.gov.in/GSAT_12.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 37746 GSAT-12 (operator ISRO; label: listed as owner). |
| ISRO, IRNSS-1D | https://www.isro.gov.in/IRNSS_1D.html | Opened 2026-11-28. Operator or agency page. "स्वामी / Owner: ISRO" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 40547 IRNSS-1D (operator ISRO; label: listed as owner). |
| Via Satellite, "Zombiesats Attack! (More Brains Needed)" | https://www.satellitetoday.com/connectivity/2010/07/01/zombiesats-attack-more-brains-needed/ | Opened 2026-11-28. Trade or news outlet. "the Orbital Sciences-built, Intelsat-owned-and-operated Galaxy 15 satellite" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28884 GALAXY 15 (G-15) (operator Intelsat; label: operator). |
| EUMETSAT, "Dienstältester europäischer Wettersatellit sicher im „Friedhofsorbit“ angekommen" (page in German) | https://www.eumetsat.int/de/dienstaeltester-europaeischer-wettersatellit-sicher-im-friedhofsorbit-angekommen | Opened 2026-11-28. Operator or agency page. "Der weltweit dienstälteste Wettersatellit im geostationären Orbit, Meteosat-8 von EUMETSAT" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27509 METEOSAT-8 (MSG-1) (operator EUMETSAT; label: by implication). |
| JAXA, 技術試験衛星VIII型「きく8号」（ETS-VIII） トピックス一覧 (page in Japanese) | https://www.jaxa.jp/projects/sat/ets8/topics_j.html | Opened 2026-11-28. Operator or agency page. "JAXAでは、東日本大震災における災害対策支援の一環として、技術試験衛星VIII型「きく8号」（ETS-VIII）を用いたブロードバンド環境を岩手県の大船渡市や大槌町に提供し" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29656 KIKU-8 (ETS-VIII) (operator JAXA; label: by implication). |
| NASA Goddard, "NASA's Flight Dynamics Facility Completes Critical End-of-Mission Operations for TDRS-10" | https://etd.gsfc.nasa.gov/etd-featured-stories/nasas-flight-dynamics-facility-completes-critical-end-of-mission-operations-for-tdrs-10/ | Opened 2026-11-28. Operator or agency page. "NASA’s Flight Dynamics Facility (FDF) successfully completed a challenging end-of-mission campaign for the Tracking and Data Relay Satellite (TDRS-10)" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27566 TDRS 10 (operator NASA; label: by implication). |
| Via Satellite, "Thaicom DeOrbits Thaicom 5" | https://www.satellitetoday.com/connectivity/2020/02/27/thaicom-deorbits-thaicom-5/ | Opened 2026-11-28. Trade or news outlet. "Thaicom has migrated its customers from the Thaicom 5 satellite to Thaicom 6 and other satellites, the company announced Thursday." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29163 THAICOM 5 (operator Thaicom; label: operator). |
| WMO OSCAR, Satellite: FY-2C | https://space.oscar.wmo.int/satellites/view/fy_2c | Opened 2026-11-28. Agency notice. "Space agency CMA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28451 FENGYUN 2C (operator CMA (China Meteorological Administration); label: listed as space agency). |
| WMO OSCAR, Satellite: FY-2D | https://space.oscar.wmo.int/satellites/view/fy_2d | Opened 2026-11-28. Agency notice. "Space agency CMA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29640 FENGYUN 2D (operator CMA (China Meteorological Administration); label: listed as space agency). |
| WMO OSCAR, Satellite: FY-2E | https://space.oscar.wmo.int/satellites/view/fy_2e | Opened 2026-11-28. Agency notice. "Space agency CMA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 33463 FENGYUN 2E (operator CMA (China Meteorological Administration); label: listed as space agency). |
| WMO OSCAR, Satellite: FY-2F | https://space.oscar.wmo.int/satellites/view/fy_2f | Opened 2026-11-28. Agency notice. "Space agency CMA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 38049 FENGYUN 2F (operator CMA (China Meteorological Administration); label: listed as space agency). |
| Via Satellite, "Chinese State Inquiry Determines Cause of Palapa-D Failure" | https://www.satellitetoday.com/connectivity/2009/11/23/chinese-state-inquiry-determines-cause-of-palapa-d-failure/ | Opened 2026-11-28. Trade or news outlet. "Palapa D is owned by Indonesian satellite communications company Indosat" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 35812 PALAPA D (operator Indosat; label: listed as owner, as stated in 2009). |
| SpaceNews, "Successful launch of WildBlue-1 and AMC-18" (Arianespace release) | https://spacenews.com/5-for-5-for-ariane-5-in-2006-successful-launch-of-wildblue-1-and-amc-18/ | Opened 2026-11-28. Trade or news outlet. "it will enable operator WildBlue Communications to provide broadband Internet access for the contiguous United States" "The AMC-18 satellite will be operated by SES AMERICOM" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29643 WILDBLUE-1 (operator WildBlue Communications; label: operator, as stated at launch in 2006); 29644 AMC-18 (operator SES AMERICOM; label: operator, as stated at launch in 2006). |
| WMO, News from Members: Korea Meteorological Administration, COMS retirement information | https://wmo.int/media/news-from-members/coms-retirement-information-korea-meteorological-administration | Opened 2026-11-28. Agency notice. "The COMS, located at 128.2 °E and operated by KMA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 36744 COMS 1 (operator KMA (Korea Meteorological Administration); label: operator). |
| Hispasat, "El Amazonas 1 acaba su vida útil y es llevado a la órbita cementerio" (page in Spanish) | https://www.hispasat.com/es/sala-de-prensa/notas-de-prensa/archivo-2017/277/el-amazonas-1-acaba-su-vida-util-y-es-llevado-a-la-orbita-cementerio | Opened 2026-11-28. Operator or agency page. "HispaSat, el operador español de comunicaciones por satélite, ha finalizado hoy el proceso de reorbitado del satélite Amazonas 1." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28393 AMAZONAS 1 (operator Hispasat; label: operator). |
| SpaceNews, "\"Sudden External Impact\" Disables Russian Satellite" | https://spacenews.com/sudden-external-impact-disables-russian-satellite-owners-moving-craft-graveyard-orbit/ | Opened 2026-11-28. Trade or news outlet. "RSCC’s Express-AM11 telecommunications spacecraft" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28234 EXPRESS-AM11 (operator RSCC (Russian Satellite Communications Company); label: by implication). |
| GlobalSecurity.org, "Successful launch of French military satellite Syracuse 3B, built by Alcatel Alenia Space" (reprint of the builder's release) | https://www.globalsecurity.org/space/library/news/2006/space-060814-thales01.htm | Opened 2026-11-28. Trade or news outlet. "The new-generation military communications satellite Syracuse 3B, built by Alcatel Alenia Space as prime contractor for French defense procurement agency DGA" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29273 SYRACUSE 3B (operator DGA (French defence procurement agency); label: customer). |
| Nasdaq (Business Wire), "Update on EUTELSAT 5 West B status" (Eutelsat Communications release) | https://www.nasdaq.com/press-release/update-on-eutelsat-5-west-b-status-2020-01-17 | Opened 2026-11-28. Trade or news outlet. "following the end of life in stable orbit of EUTELSAT 5 West A" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27460 EUTELSAT 5 WEST A (operator Eutelsat; label: by implication). |
| SpaceNews, "Inquiry Finds Cable Clip to Blame For Telstar 14R Deployment Failure" | https://spacenews.com/inquiry-finds-cable-clip-blame-telstar-14r-deployment-failure/ | Opened 2026-11-28. Trade or news outlet. "causing satellite owner Telesat of Canada to rely exclusively on the south array, which deployed normally, to operate Telstar 14R/Estrela do Sul 2." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 37602 TELSTAR 14R (operator Telesat; label: listed as owner, as stated in 2011). |
| Arianespace, "Sixth successful Arianespace mission in 2007: RASCOM-QAF1 and Horizons-2 in orbit" | https://newsroom.arianespace.com/sixth-successful-arianespace-mission-in-2007-rascom-qaf1-and-horizons-2-in-orbit/ | Opened 2026-11-28. Trade or news outlet. "Arianespace is particularly proud of launching the first pan-African satellite, RASCOM-QAF1. Operator RASCOMSTAR-QAF will use this satellite to offer a broad array of dedicated communications services to all of Africa" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 32387 RASCOM-QAF 1 (operator RASCOMSTAR-QAF; label: operator, as stated at launch in 2007). |
| NASA NSSDCA, SPACEWARN Bulletin 581 | https://nssdc.gsfc.nasa.gov/spacewarn/spx581.html | Opened 2026-11-28. Agency notice. "Intelsat 903 is a geosynchronous communications spacecraft of the Intelsat consortium" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27403 INTELSAT 903 (IS-903) (operator Intelsat; label: by implication, as stated at launch in 2002). |
| Spaceflight Now, Atlas Launch Report, "The AMC 16 satellite" (Lockheed Martin release) | https://www.spaceflightnow.com/atlas/av005/041214amc16.html | Opened 2026-11-28. Trade or news outlet. "The AMC 16 telecommunications satellite, designed and built by Lockheed Martin for SES AMERICOM of Princeton, NJ" "to expand SES AMERICOM's world-wide fleet of satellites … AMC 10 and AMC 11 were successfully launched on Atlas 2AS vehicles from Cape Canaveral in February and May 2004" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28472 AMC-16 (operator SES AMERICOM; label: customer, as stated at launch in 2004); 28154 AMC-10 (GE-10) (operator SES AMERICOM; label: by implication, as stated in 2004); 28252 AMC-11 (operator SES AMERICOM; label: by implication, as stated in 2004). |
| FCC DA 02-1455, Order and Authorization (EchoStar Satellite Corporation, EchoStar VIII) | https://docs.fcc.gov/public/attachments/DA-02-1455A1.txt | Opened 2026-11-28. FCC filing. "By this Order, we grant EchoStar Satellite Corporation (EchoStar) authority to launch and operate a new direct broadcast satellite (DBS), EchoStar VIII" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 27501 ECHOSTAR 8 (operator EchoStar Satellite Corporation; label: licensee authorized to launch and operate, as stated at launch in 2002). |
| Arianespace, "Arianespace to launch SPACEWAY 3" | https://newsroom.arianespace.com/arianespace-to-launch-spaceway-3/ | Opened 2026-11-28. Trade or news outlet. "Hughes Network Systems, LLC (Hughes) will operate the all Ka-band SPACEWAY 3 satellite" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 32018 SPACEWAY 3 (operator Hughes Network Systems; label: operator, as stated at launch in 2007). |
| SpaceNews, "Sea Launch Prepares for Liftoff of DIRECTV 7S Satellite on May 4" (Sea Launch release) | https://spacenews.com/sea-launch-prepares-for-liftoff-of-directv-7s-satellite-on-may-4/ | Opened 2026-11-28. Trade or news outlet. "the launch of the DIRECTV 7S broadcast satellite for DIRECTV Inc." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28238 DIRECTV 7S (operator DIRECTV; label: customer, as stated at launch in 2004). |
| SpaceNews, "Sea Launch Successfully Delivers XM-3 to Orbit" (Sea Launch release) | https://spacenews.com/sea-launch-successfully-delivers-xm-3-to-orbit/ | Opened 2026-11-28. Trade or news outlet. "Sea Launch Company today successfully delivered XM Satellite Radio’s XM-3 satellite to orbit" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28626 XM-3 (RHYTHM) (operator XM Satellite Radio; label: by implication, as stated at launch in 2005). |
| SpaceNews, "XM Radio's XM-4 Satellite Successfully Delivered to Transfer Orbit" (XM release) | https://spacenews.com/xm-radios-xm-4-satellite-successfully-delivered-to-transfer-orbit/ | Opened 2026-11-28. Trade or news outlet. "XM Satellite Radio (NASDAQ: XMSR) today announced the successful launch of its XM-4 satellite." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 29520 XM-4 (BLUES) (operator XM Satellite Radio; label: by implication, as stated at launch in 2006). |
| GlobalSecurity.org, "Boeing Delivers Satellite to DIRECTV Following Successful On-Orbit Testing" (reprint of Boeing release) | https://www.globalsecurity.org/space/library/news/2006/space-060419-boeing01.htm | Opened 2026-11-28. Trade or news outlet. "Boeing [NYSE:BA] today announced the handover of the Spaceway F2 satellite to DIRECTV, Inc." Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28903 SPACEWAY 2 (operator DIRECTV; label: customer, as stated in 2006). |
| SpaceNews, "Boeing-Built DIRECTV 10 Satellite Delivers First Signals from Space" (Boeing release) | https://spacenews.com/boeing-built-directv-10-satellite-delivers-first-signals-from-space/ | Opened 2026-11-28. Trade or news outlet. "Once on-orbit testing is complete, we’ll hand over the satellite to DIRECTV, and they can put it into service" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 31862 DIRECTV 10 (operator DIRECTV; label: customer, as stated at launch in 2007). |
| GlobalSecurity.org, "Sea Launch Successfully Delivers Spaceway to Orbit" (reprint of Sea Launch release) | https://www.globalsecurity.org/space/library/news/2005/space-050426-boeing01.htm | Opened 2026-11-28. Trade or news outlet. "Sea Launch Company today successfully delivered DIRECTV's Spaceway F1 satellite to orbit" Used here for the operator label only; the page's dates are not used. Approved by the owner 2026-11-28 for 28644 SPACEWAY 1 (operator DIRECTV; label: by implication, as stated at launch in 2005). |
| CelesTrak GP data formats | https://celestrak.org/NORAD/documentation/gp-data-formats.php | Opened. GP data are Brouwer mean elements fitted with SGP4. It lists the GPZ and GPZ-PLUS data sets. |
| CelesTrak | https://celestrak.org/ | Opened. |
| SIL Open Font License 1.1 | https://openfontlicense.org/open-font-license-official-text/ | Opened. |
| IM FELL English licence file | https://raw.githubusercontent.com/google/fonts/main/ofl/imfellenglish/OFL.txt | Opened. Copyright 2010 Igino Marini. |
| IBM Plex licence file | https://raw.githubusercontent.com/IBM/plex/master/LICENSE.txt | Opened 2026-11-24. Copyright 2017 IBM Corp., Reserved Font Name "Plex", SIL Open Font License 1.1. |
| WGS-72 constants (Earth radius and μ) | LINK NEEDED | No source has been opened. |

The ESA range is used in the Validation section only, because it was found in the report itself (above).

## What we do not say

Sexton gives a verdict on an orbit, never on a satellite's owner. It avoids these words and phrases about any satellite or operator:

- "violated", "violation" and "violates"
- "illegal" and "unlawful"
- "non-compliant", "noncompliant" and "non compliant"
- "broke the law"
- "breach" and "in breach"

It says "below the IADC disposal threshold under the stated assumptions" instead. It also never gives a retirement date, such as "retired in 2015", because the data do not contain one.
