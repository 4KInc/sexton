# Snapshot review: 2026-11-29 (PR #1, held)

**Decision (owner, 2026-11-28): do not merge before submission.** The 22 Nov 2026 snapshot stays the submission data. This note is for the pull request. It compares the PR's `data/register.json` and `data/raw/2026-11-29/satcat.csv` with `main` (snapshot 2026-11-22). The downloads were all HTTP 200 and the manifest is complete, so nothing here is a download problem.

## Census diff (retired payloads)

| Verdict | 2026-11-22 | 2026-11-29 | Change |
| --- | --- | --- | --- |
| fallen | 3 | 3 | 0 |
| unquiet | 312 | 322 | +10 |
| shallow grave | 30 | 34 | +4 |
| restless | 21 | 22 | +1 |
| uncertain | 50 | 49 | -1 |
| buried | 280 | 280 | 0 |
| total | 696 | 710 | +14 |

The register only sees objects still near GEO. Satellites sent much higher, or that left GEO, may be missing.

How the changes add up: the 14 new retired payloads give unquiet +12, restless +1 and buried +1. The five verdict changes below give unquiet -2, shallow grave +4, uncertain -1 and buried -1. Buried is 0 in the table only because USA 149 (+1) cancels GSTAR 4 (-1). One more record is new to the register: 38697 TITAN 3C TRANSTAGE, a debris object (unmarked bones). No object left the register.

## The 14 new retired payloads

All 14 were "living payload" in the 2026-11-22 register. All 14 have SATCAT status code `-` (nonoperational) in the 2026-11-29 file. The old codes were `+` (11), `S` (2) and `P` (1). The change is in CelesTrak's file, so it is not a parsing or format artifact. Type, owner, launch date and decay date did not change. The SATCAT apogee and perigee moved by 0 to 14 km.

| NORAD | Name | Launched | SATCAT old to new | i (°) | P beyond ±15° latitude | Perigee above GEO (km) | Orbit data | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 26356 | USA 149 (DSP 20) | 2000-05-08 | P to - | 13.4 | 0 (not above 15°) | +344 | SATCAT | buried |
| 28885 | SYRACUSE 3A | 2005-10-13 | + to - | 5.1 | 0 (not above 15°) | +368 | SATCAT | restless (e = 0.00385) |
| 36828 | BEIDOU-2 IGSO-1 | 2010-07-31 | + to - | 54.3 | 79% | -237 | SATCAT | unquiet |
| 37210 | BEIDOU-2 G4 | 2010-10-31 | + to - | 4.1 | 0 (not above 15°) | -44.8 | GP | unquiet |
| 37256 | BEIDOU-2 IGSO-2 | 2010-12-17 | + to - | 47.3 | 77% | -250 | SATCAT | unquiet |
| 37384 | BEIDOU-2 IGSO-3 | 2011-04-09 | + to - | 62.6 | 81% | -145.5 | GP | unquiet |
| 37763 | BEIDOU-2 IGSO-4 | 2011-07-26 | + to - | 54.6 | 79% | -690 | SATCAT | unquiet |
| 37948 | BEIDOU-2 IGSO-5 | 2011-12-01 | + to - | 47.4 | 77% | -477 | SATCAT | unquiet |
| 38091 | BEIDOU-2 G5 | 2012-02-24 | + to - | 4.0 | 0 (not above 15°) | -48.3 | GP | unquiet |
| 38953 | BEIDOU-2 G6 | 2012-10-25 | + to - | 4.8 | 0 (not above 15°) | -29.5 | GP | unquiet |
| 40549 | BEIDOU-3S IGSO-1S | 2015-03-30 | S to - | 48.9 | 78% | -156.3 | GP | unquiet |
| 40938 | BEIDOU-3S IGSO-2S | 2015-09-29 | S to - | 49.0 | 78% | -269 | SATCAT | unquiet |
| 41586 | BEIDOU-2 G7 | 2016-06-12 | + to - | 2.1 | 0 (not above 15°) | -20.6 | GP | unquiet |
| 44231 | BEIDOU-2 G8 | 2019-05-17 | + to - | 2.1 | 0 (not above 15°) | -41.2 | GP | unquiet |

**P** is the share of each orbit spent beyond ±15° latitude, for a circular orbit (see "Inclination" in `docs/methodology.md`). The seven IGSO satellites (BeiDou-2 IGSO-1 to 5 and BeiDou-3S IGSO-1S and 2S) spend 77% to 81% of each orbit outside the IADC latitude band. The other seven new payloads have i of 13.4° or less and would not be flagged.

Twelve are BeiDou satellites. In the same file, three BeiDou-2 satellites in medium Earth orbit (38250, 38251, 38775) also changed from `+` to `-`; they are outside the near-GEO window and not in the register. USA 149 and Syracuse 3A are single changes with no pattern. CelesTrak does not say why a status changes, and no source for any of these changes has been opened.

## The 5 verdict changes among payloads that were already retired

Each is borderline in both snapshots, and each moved because SATCAT's whole-kilometre altitude moved by 1 to 3 km. All five sit within the register's ±25 km mean-element uncertainty.

| NORAD | Name | Old to new | Perigee above GEO (km) | Launched |
| --- | --- | --- | --- | --- |
| 20946 | GSTAR 4 | buried to uncertain | +281 to +278 | 1990-11-20 |
| 24819 | INMARSAT 3-F4 | unquiet to shallow grave | +197 to +202 | 1997-06-03 |
| 27499 | EUTELSAT 33D | uncertain to shallow grave | +247 to +245 | 2002-08-21 |
| 28134 | EXPRESS-AM22 (SESAT 2) | unquiet to shallow grave | +199 to +201 | 2003-12-28 |
| 32252 | OPTUS D2 | uncertain to shallow grave | +247 to +246 | 2007-10-05 |

Express-AM22 has a case file (it is one of the 36 story stones). Its wording needs a check against the new verdict.

## Why the PR is held

1. **Inclination.** Seven of the 14 new retired payloads are inclined geosynchronous orbits (the BeiDou IGSO and 3S IGSO satellites, i = 47 to 63°, outside the latitude band for 77% to 81% of each orbit). The IADC protected region is GEO ±200 km in altitude and ±15° in latitude. The register's rules read altitude only and have no inclination rule, so the verdict for these seven says less than it does for an orbit near the equator. `main` now flags every object with i above 15° (card, tooltip, ledger, parish lists and MCP replies) and leaves every verdict as it was. See "Inclination" in `docs/methodology.md`.
2. **No source for the status change.** BeiDou-2 G4 to G8 (37210, 38091, 38953, 41586, 44231) sit within about 50 km of GEO. All 12 BeiDou status changes arrived in one week, as a block, and no page opened says why. The register would put 12 new stones on the churchyard, in lantern, on the strength of a status code alone.

## What would let it merge

- A source that was opened for the BeiDou status change (or a decision to leave the 12 out).
- The inclination flag in place. It is on `main`. The PR branch must be rebuilt on it, because the PR's `register.json` carries the old config.
- Case notes for the new story stones. The post-rule retired payloads go from 131 to 144 and the story stones (unquiet or shallow grave, launched on or after 18 March 2002) go from 36 to 50. The 14 new story stones have no case file: the 12 BeiDou satellites, 27499 and 32252. 28134 needs its case note checked.
- Every "36 of 131" updated: the headline and census copy, the README, the page description and share card text, and the tests that pin 36 and 131. Operator coverage would read 57 of 144.
- The tests and the e2e run green on the rebuilt branch.
