# Design: sexton-core

This design implements `requirements.md`. It follows `.kiro/steering/` and the data findings in `docs/spike.md`. Requirement numbers are written R1.6 and so on.

## 1. Overview

```
data/raw/<date>/ (committed)      test/fixtures/ (committed)
        │                                  │
        └──────────── scripts/build-register.ts ────────────┐
                         │ reads files, checks sha256        │
                         ▼                                   ▼
                  src/engine/ (pure)                 test/fixtures/register.json
                         │                                   │
                         ▼                                   │
                  data/register.json ──────── Vite build ◄───┘ (fallback, labelled "sample data")
                                                  │
                                                  ▼
                                   GitHub Pages: static site in src/ui/
```

The site has three layers:

- **Engine** (`src/engine/`): pure TypeScript. It takes file contents as strings, plus a snapshot date and a config. It returns records, verdicts, rejections and a census. It has no DOM, no network, no clock and no `fs`.
- **Scripts** (`scripts/`): Node 24 runs the `.ts` files directly, with type stripping. `build-register.ts` is the only code that reads `data/raw/` and writes `data/register.json`. Nothing in this spec downloads data, except the on-demand Action (R11) calling the existing `snapshot.ts`.
- **Site** (`src/ui/`): Vite + TypeScript, no framework. At run time it fetches one file, `register.json`. Case files and the methodology are bundled at build time.

TypeScript runs strict, with `erasableSyntaxOnly`, so Node can strip types: no enums, no namespaces, no parameter properties. It also uses `allowImportingTsExtensions` and `noEmit`, and imports use `.ts` extensions.

### 1.1 Project setup
Choices the first task made where this design was silent:
- `package.json` has `"type": "module"` and `engines.node >= 24`. `@types/node` is pinned to the 24 line.
- `tsconfig.json` adds `verbatimModuleSyntax`, `isolatedModules`, `moduleResolution: bundler` and `lib` ES2023 + DOM. `include` covers `src`, `scripts`, `test`, `vite.config.ts` and `vitest.config.ts`, so `tsc --noEmit` also checks the scripts and tests.
- `vitest.config.ts` is separate from `vite.config.ts` and runs only `test/**/*.test.ts`.
- `src/engine/config.ts` was created in task 1 (the smoke test must import it) with the design 2.2 object. Task 2 adds the derived thresholds.
- `.gitignore` excludes `node_modules/`, `dist/` and `*.tsbuildinfo`. `package-lock.json` is committed, for `npm ci` in the deploy workflow.
- `npm run build-register` points at `scripts/build-register.ts`, which task 7 creates. It fails until then.
## 2. Engine

### 2.1 Modules

| File | Job |
| --- | --- |
| `config.ts` | The one config object (2.2). |
| `types.ts` | Record, verdict, rejection, census and register types. |
| `values.ts` | Strict number, integer and date checks for the parsers. |
| `csv.ts` | RFC 4180 CSV parser: quoted fields, `""` escapes, CRLF and LF. It returns rows with line numbers. It never throws. |
| `satcat.ts` | SATCAT rows to `SatcatRow`, or a rejection. |
| `gp.ts` | GPZ OMM rows to `GpRow`, or a rejection. |
| `gpz-table.ts` | GPZ table HTML to `{ norad, status }` rows, or a rejection. It uses string scanning, not a DOM, matching the method in `scripts/spike-2026-11-20.ts`. |
| `orbit.ts` | Mean motion to a, perigee, apogee and height above GEO. SATCAT whole-km altitudes to e. |
| `merge.ts` | The near-GEO filter, joins by NORAD id, source selection and status disagreements. |
| `classify.ts` | `classifyOrbit`, the threshold, the borderline flag and the era badge. |
| `census.ts` | Counts. |
| `engine.ts` | `runEngine(input, config)`, which ties the modules together. |

### 2.2 Config

This file holds every number in the engine (tech.md). Other modules import it and never repeat a literal.

```ts
export const CONFIG = {
  earth: { radiusKm: 6378.135, muKm3PerS2: 398600.8, secondsPerDay: 86400 }, // WGS-72
  geoAltitudeKm: 35786,
  nearGeo: { lowerKm: -2000, upperKm: 2000, orbitCenter: 'EA' },   // confirmed in the spike (task 19)
  protectedZoneKm: 200,                                            // ± around GEO
  iadc: {
    baseKm: 235, factorKm: 1000,                                   // T(x) = 235 + 1000·x
    crAmMin: 0.012, crAmMax: 0.045,                                // m²/kg
    crRange: [1.2, 1.5], amRange: [0.01, 0.03],                    // shown as assumptions
    eccentricityMax: 0.003,
  },
  uncertaintyKm: 25,                                               // ± mean-element uncertainty
  fccRuleDate: '2002-03-18',
  status: { retired: ['-'], living: ['+', 'P', 'B', 'S', 'X'] },   // anything else: unknown
  gpzTableStatus: { 'PAY-': 'retired', 'PAY+': 'living', 'R/B': 'rocket body', 'DEB': 'debris' },
} as const;
```

The threshold edges are computed, not stored: `thresholdLowKm = baseKm + factorKm·crAmMin` (247) and `thresholdHighKm = baseKm + factorKm·crAmMax` (280). A test asserts they equal exactly 247 and 280. `register.json` carries the config it was built with, so the site draws bands and fills in the maths from the same numbers.

### 2.3 Engine API

```ts
interface EngineInput {
  satcatCsv?: string;        // absent until SATCAT is downloaded
  gpzCsv?: string;
  gpzTableHtml?: string;
  snapshotDate: string;      // ISO date, passed in (no clock)
}
function runEngine(input: EngineInput, config = CONFIG): EngineResult;
// EngineResult = { records, rejections, noOrbitDataCount, census }
```

### 2.4 Parsing and rejection (R1.1–R1.3, R1.10–R1.12)

- Columns are found by header name. A file missing a required header gives one file-level rejection, and none of its rows are used.
- A row is rejected with `{ source, line, reason }` in these cases: wrong field count, a required field missing or non-numeric, a date that is not `YYYY-MM-DD`, `e < 0` or `e ≥ 1`, mean motion ≤ 0, or apogee below perigee.
- A SATCAT row with blank APOGEE or PERIGEE is not rejected. It adds 1 to `noOrbitDataCount` and is left out (R1.11).
- Duplicate NORAD ids are resolved by rules that don't depend on row order:
  - GP: the newer EPOCH wins. If epochs tie, the smaller raw line wins, compared as strings.
  - SATCAT and the GPZ table: the smaller raw line wins. The others are rejected as "duplicate NORAD id".
- Choices made in task 3:
- Extra module `values.ts`: strict number, whole-number and calendar-date checks. `Number('')` is 0, so blank is never passed to `Number`. Dates are checked by calendar arithmetic, not a Date object.
- Every parser returns `{ rows, rejections }` (SATCAT also `noOrbitDataCount`). Rows come back sorted by NORAD id and rejections by line. `source` is the file name: `satcat.csv`, `gpz.csv` or `table-gpz.csv`.
- A file-level problem (empty file, missing required header, no table head or body) is one rejection with `line` 0, or the header's line, and no rows.
- Required headers. SATCAT: OBJECT_NAME, OBJECT_ID, NORAD_CAT_ID, OBJECT_TYPE, OPS_STATUS_CODE, OWNER, LAUNCH_DATE, DECAY_DATE, INCLINATION, APOGEE, PERIGEE, ORBIT_CENTER. GP: the seven in R1.2. Table: "NORAD Catalog Number" and "Latest Data".
- Row checks run in this order, and the first failure is the reason: field count, NORAD id, blank APOGEE or PERIGEE (counted as no orbit data and not rejected, so a row that is both blank and otherwise malformed counts as no orbit data), non-numeric APOGEE or PERIGEE, APOGEE below PERIGEE, dates, INCLINATION, then e outside [0, 1) from the altitudes.
- SATCAT LAUNCH_DATE, DECAY_DATE and INCLINATION may be blank (null). A non-blank value must be valid. A GP EPOCH must be `YYYY-MM-DDTHH:MM:SS` with an optional fraction.
- The table parser keeps the status code as written. Merge (task 4) maps it with `config.gpzTableStatus`, and an unmapped code becomes "unknown". The parser matches tags in lower case, as CelesTrak writes them, and rejects a row whose cell count differs from the header's. A row's line is the line of its `<tr` in the file.
- Duplicates are resolved over rows that passed validation. The "raw line" for the tie-break is the row's text, without the line break. The loser becomes a "duplicate NORAD id" rejection.
- Each parser has an outer try/catch as well as one per row, so an unexpected exception is a rejection with reason "unexpected error: …".
Every parser wraps its row loop so that an unexpected exception becomes a rejection. `runEngine` never throws (R1.12).

### 2.5 Merge (R1.4–R1.9)

1. **Population.** The population is SATCAT rows that pass the near-GEO filter (empty DECAY_DATE, ORBIT_CENTER `EA`, apogee and perigee both within GEO + [lowerKm, upperKm]), plus every GP NORAD id. GPZ objects lie within ±200 km of GEO by construction (spike §d), so the union only adds GP objects that SATCAT lacks.
2. **Orbit.** If a GP row exists, the orbit comes from GP (2.6) with `orbitSource = { kind: 'GP', epoch }`. Otherwise it comes from SATCAT with `orbitSource = { kind: 'SATCAT' }`.
3. **Type and status.** If a SATCAT row exists, SATCAT decides (`statusSource: 'SATCAT'`). Otherwise the GPZ table decides (`statusSource: 'GPZ table'`), and owner and launch date are `null`, shown as "unknown". If neither has the object, type and status are "unknown".
4. **Disagreement, and the "unknown payload" exception.** When SATCAT and the GPZ table both cover an object, the engine maps both to {retired payload, living payload, rocket body, debris, unknown}. If they differ, it stores `disagreement = { satcat, gpzTable }`. SATCAT wins, with one exception (owner's decision, 2026-11-22): when SATCAT has the object as a payload with a blank or unknown OPS_STATUS_CODE ("unknown payload") and the GPZ table maps it to a retired or living payload, the table's status is used and `statusSource` is `'GPZ table'`. The disagreement record is kept, so it reads `{ satcat: 'unknown', gpzTable: <table kind> }`. A SATCAT status that is real (retired, living, rocket body, debris, unknown type) is never overridden.
5. **Order.** The output is sorted by NORAD id, which makes it independent of input order (R1.13).
Choices made in task 4:
- `mergeSources({ satcat, gp, table }, snapshotDate, config)` returns `{ records, outsidePopulation }`. `satcat` is `null` when SATCAT is absent. Records are `MergedRecord`s (no verdict yet). `SatRecord` adds `verdict` and `caseFile`. The `SatRecord` and `MergedRecord` types are in `types.ts`.
- `outsidePopulation` counts SATCAT rows that fail the filter and whose id is not in GP. A row that fails the filter but whose object is in GP is in the population, and its SATCAT type, status, owner and dates are still used.
- Type and status from SATCAT: OBJECT_TYPE `PAY` splits by OPS_STATUS_CODE; `R/B` is a rocket body; `DEB` is debris; any other type is "unknown". The type codes are in `config.satcatTypes`. A table-only record gets `objectType` `PAY`, `R/B` or `DEB` from its mapped kind, or `null` if the code is not in `config.gpzTableStatus`.
- The disagreement test collapses "unknown payload" into "unknown", so SATCAT `?` against table `PAY-` is a disagreement, stored as `{ satcat: 'unknown', gpzTable: 'retired payload' }`. The record keeps the SATCAT status, except in the "unknown payload" case above, where it takes the table's.
- Choices made with the "unknown payload" change: (a) only a table status of retired payload or living payload fills the gap. If the table says rocket body or debris for a SATCAT payload, or has a code that is not in `config.gpzTableStatus`, the status stays "unknown payload" (the disagreement is still recorded for rocket body and debris). That is a type conflict, not a missing status. (b) Only status and `statusSource` change. `objectType`, owner, launch date, name and designator still come from SATCAT. (c) A record is "SATCAT had no status" when `statusSource === 'GPZ table'` and `disagreement !== null` (a table-only record has no disagreement). The ledger (5.6, item 7) says so in those words, and the census counts these records separately. (d) The 48 such objects in the 2026-11-22 set (spike §f) all have a table status of PAY-, so retired payloads rise from 648 to 696.
- Name and designator come from SATCAT if it has the row, else GP. Inclination comes with the orbit source. A blank SATCAT owner is `null`, shown as "unknown".
- `launchYear` is the launch date's year (`'launch date'`). Without a launch date it is the designator's year, but only if the designator looks like `YYYY-NNN` plus letters and the year is from `config.firstLaunchYear` (1957) to the snapshot year. Otherwise it is `null`. It sits on the record, not the verdict (see 2.7).
- A SATCAT row with blank APOGEE or PERIGEE never reaches merge (the parser counts it). If that object is also in GP, it takes its type and status from the GPZ table.

### 2.6 Orbit maths (R2)

```
n   = meanMotion · 2π / secondsPerDay                 (rad/s)
a   = cbrt(μ / n²)                                    (km)
hp  = a(1 − e) − Re ,  ha = a(1 + e) − Re             (altitude, km)
p   = hp − 35,786 ,    q  = ha − 35,786               (above GEO, km)

SATCAT only:  rp = PERIGEE + Re,  ra = APOGEE + Re,  e = (ra − rp)/(ra + rp)
```

Fields are stored at full float precision. Rounding happens only in the UI (5.6).
Choices made in task 2:
- `orbit.ts` exports `orbitFromMeanMotion(n, e, config)`, `eccentricityFromAltitudes(apogeeKm, perigeeKm, config)` and `orbitFromAltitudes(apogeeKm, perigeeKm, config)`. All take the config as an argument and return an `Orbit` (`semiMajorAxisKm`, `perigeeKm`, `apogeeKm`, `pKm`, `qKm`, `e`).
- SATCAT APOGEE and PERIGEE are treated as altitudes above the Earth radius, as the formula above reads. For the SATCAT path, `a = (apogee + perigee)/2 + Re`. Task 19 confirms this against real SATCAT rows.
- The config is `CONFIG` plus the exported type `Config = typeof CONFIG`. `thresholdLowKm` and `thresholdHighKm` are computed with `baseKm + factorKm·crAmMin` and `…crAmMax`. In floating point these give exactly 247 and 280, and the test checks it.
- `types.ts` holds the record, verdict, rejection and census types. The `margins` keys are `zone`, `low` and `high`, as in the 3.1 example. The census `byOwner` and `pairs` keys are strings.
- The golden test keeps its own small reader of the committed files. The table parser returns only the status, and the golden test needs the table's perigee.

### 2.7 Classification (R3)

`classifyOrbit({ p, q, e }, config)` is a pure function of three numbers. The first matching rule wins:

| # | Verdict | Condition | Plain meaning |
| --- | --- | --- | --- |
| 1 | fallen | q < −200 | The whole orbit is below the protected zone. It is not in the zone and not in the graveyard. |
| 2 | unquiet | p ≤ 200 | The orbit reaches the protected zone. |
| 3 | shallow grave | 200 < p < 247 | Above the zone, but below the IADC threshold for every assumed C_R·A/m. |
| 4 | restless | p ≥ 247 and e > 0.003 | High enough, but the orbit is more eccentric than the IADC guideline (e ≤ 0.003). |
| 5 | uncertain | 247 ≤ p < 280 | Inside the threshold band. The result depends on the unknown C_R·A/m. |
| 6 | buried | p ≥ 280 | Above the IADC threshold for every assumed C_R·A/m, with e ≤ 0.003. |

The order in the table guarantees the e conditions in R3.3: rows 5 and 6 are reached only when e ≤ 0.003. When q ≥ −200, the verdicts get worse in the order buried, uncertain, shallow grave, unquiet. The property tests (7.2) use this order.

`classify(record)` calls `classifyOrbit` only for retired payloads:
- Rocket bodies and debris get `{ kind: 'unmarked bones' }`.
- Living and unknown-status payloads get `{ kind: 'no verdict', reason }`.

Each verdict also carries the following:

- `borderline`: true when some edge in [200, 247, 280] satisfies |p − edge| ≤ 25. This equals "[p − 25, p + 25] contains the edge" (R3.4).
- `margins`: p − 200, p − 247 and p − 280, for the ledger maths.
- `era`: `'before FCC rule'` when the launch date is before 2002-03-18, `null` when it is on or after that date, and `'unknown'` when there is no launch date. Only the first shows a badge. Launch dates are compared as ISO strings, so there's no Date object and no clock.
- `yearsSinceLaunch`: the snapshot date minus the launch date, in whole years. It drives the moss. It is `null` when the launch date is unknown.
- `launchYear` and `launchYearSource` are not on the verdict. They are on every record, set by merge (2.5), because the churchyard places every object by launch year, with or without a verdict.

Choices made in task 5:
- `classify.ts` exports `classifyOrbit`, `classify(record, snapshotDate, config)`, `iadcThresholdKm(x)`, `edgesKm`, `isBorderline`, `marginsOf`, `eraOf` and `yearsSinceLaunch`. The borderline edges are the zone edge (`protectedZoneKm`) and the two thresholds. The "fallen" cut-off is `−protectedZoneKm`. The e limit is `iadc.eccentricityMax`.
- R3.5 (attach the orbit source and snapshot date to each verdict) is met without copying them onto the verdict. Every record has `orbitSource`, and the register has `snapshot.set`. The verdict holds only the fields listed above, so the register doesn't repeat them for every record.
- `reason` for "no verdict" is `'living payload'`, `'unknown status'` (a payload whose status code is not a known one) or `'unknown type'` (neither SATCAT nor the GPZ table gives a type).
- `yearsSinceLaunch` counts whole years by comparing month and day, so a launch on 18 March is a full year old on 18 March. A launch date after the snapshot date (bad data) gives 0.
- A fallen, unquiet or shallow-grave object can also be borderline. The flag looks only at p, not at the verdict.
### 2.8 Census (R5)

The census covers all records in the population:

- **Population:** total records, records outside the population (SATCAT rows that failed the filter), rejected rows, and the `noOrbitDataCount`.
- **Objects by type:** retired payloads, living payloads, unknown-status payloads, rocket bodies and debris.
- **Retired payloads:**
  - counts by verdict (the six verdicts);
  - borderline yes/no;
  - era (before rule, on or after the rule, unknown);
  - orbit source (GP, SATCAT);
  - by owner: the SATCAT owner code to counts by verdict, with `unknown` as its own key.
- **Disagreements:** the total, and a count per (SATCAT, GPZ table) pair. A pair whose SATCAT side is `unknown` and whose table side is a payload kind is a case where SATCAT had no status and the table's was used. The README census line counts these separately, from the records.
- **Snapshot date.**

Each grouping is built from one pass over the same list, so its counts must add up to that list's length. A property test checks this (R5.2).

The census holds no percentages. The site computes "share buried" etc. and always shows them with the caveats in R5.5.

Choices made in task 6:
- `buildCensus(records, { snapshotDate, outsidePopulation, rejectedRows, noOrbitData })` takes classified `SatRecord`s. Retired payloads are the records whose verdict is `kind: 'verdict'`. The "unmarked bones" count is `byType['rocket body'] + byType['debris']`. The "no verdict" count is the living, unknown-status and unknown-type kinds in `byType`.
- Census keys: `byType` has all six kinds, `byVerdict` all six verdicts, each present even when 0. `byOwner` is keyed by the SATCAT owner code, with `unknown` for a record with no owner, and its keys are sorted. A disagreement pair is keyed `"<SATCAT kind> | <GPZ table kind>"`, for example `"living payload | retired payload"`. Disagreements are counted over all records, not only retired payloads.
- `rejectedRows` is the number of rejections, including file-level ones. `outsidePopulation` comes from merge.
- `runEngine` sets `caseFile: false` on every record. `build-register.ts` sets it.
- A `snapshotDate` that is not a real `YYYY-MM-DD` date gives no records and one rejection `{ source: 'engine', line: 0, reason: 'snapshotDate is not YYYY-MM-DD' }`. Any other unexpected exception becomes a rejection with source `engine`.
- An input that is absent (`undefined`, or not a string) is treated as not given. A given file that fails at file level (for example a missing header) contributes its rejection and no rows.
## 3. Build-time register (R4)

`scripts/build-register.ts [--set <dir>] [--out <file>]`:

1. Picks the newest `data/raw/<date>/` whose `manifest.json` has `complete: true` (or the folder given by `--set`).
2. Requires `satcat.csv`, `gpz.csv` and `table-gpz.csv`, each with a 200 manifest entry. Otherwise it exits 1 with, for example: `No complete snapshot with satcat.csv in data/raw/. Run scripts/snapshot.ts when CelesTrak allows it, or add satcat.csv by hand with a manifest entry. This script never downloads.`
3. Recomputes each file's sha256 and exits 1 if it differs from the manifest.
4. Calls `runEngine` with `snapshotDate` = the set's folder date, never the clock.
5. Writes `register.json` (5.1) with two-space JSON. Keys are in a fixed order and records are sorted by NORAD id, so two runs give byte-identical output (R4.4).

Choices made in task 7:
- Options are `--set <dir>`, `--out <file>` and `--cases <dir>` (default `data/cases`). A missing cases folder means no case files. Relative paths are resolved against the current directory. Exit codes: 0 done, 1 the snapshot is not usable (nothing is written), 2 bad arguments.
- The script exports `main(argv, io)` and `buildRegisterText(setDir, casesDir)`, so tests can call it in-process. It runs as a command only when it is the entry file.
- Newest set: folders in `data/raw/` named `YYYY-MM-DD`, newest first, the first whose manifest has `complete: true`. `--set` skips that search but still needs `complete: true`.
- A required file is usable when the folder has it and the manifest has an entry for it with `httpStatus` 200. If there are several, the last one is used. Failed entries are ignored.
- Error messages. No complete set: the message in step 2 above. A required file missing from the folder or the manifest: `<set> has no <file> (it needs the file and a manifest entry with httpStatus 200). Run scripts/snapshot.ts when CelesTrak allows it, or add <file> by hand with a manifest entry. This script never downloads.` A hash difference: `sha256 mismatch for <file> in <set>: manifest says <x>, the file is <y>. Nothing was written.`
- `snapshotDate` is the folder name when that is a real `YYYY-MM-DD` date. Otherwise it is the date part of the manifest's `startedAt` (this is how the fixture folder `snapshot/` gets 2026-11-20). With neither, the script exits 1. `snapshot.set` holds the same date.
- `register.json` has the keys, in this order: `schema`, `sample` (always false here; the Vite copy sets it for the fixture), `snapshot`, `config` (the whole `CONFIG`, including the two thresholds), `records`, `rejections`, `noOrbitDataCount`, `census`. `snapshot.sources` lists `satcat.csv`, `gpz.csv`, `table-gpz.csv` with `file`, `url`, `fetchedAt`, `sha256`, `bytes` from the manifest. It has no timestamp, so two runs match byte for byte.
- The file is written only after every check passes.
- The fixture register is built with `node scripts/build-register.ts --set test/fixtures/snapshot --out test/fixtures/register.json --cases test/fixtures/cases`. Passing `--cases` keeps it independent of `data/cases/`. The fixture has no Luch/Olymp (40258), so no record in it has `caseFile: true`. Task 14 can add a row if the UI needs one.
- The two tests on the real `data/raw/` skip themselves once a complete set with SATCAT exists (task 20). Task 20 should replace them with a check on the real register.
**Fixture register.** `--set test/fixtures/snapshot --out test/fixtures/register.json` builds a small register from the hand-made fixtures, using the same code path. The UI is developed against it while SATCAT is missing.

**Which register the site uses.** At build time, Vite copies `data/register.json` into the output as `register.json`. If that file doesn't exist, it copies `test/fixtures/register.json` instead and sets `"sample": true` in it. The site then shows a fixed banner on every page: "Sample data for layout only. This is not the register." So the early deploy (tasks.md) is live without pretending to show real results.

### 3.1 register.json

```jsonc
{
  "schema": 1,
  "sample": false,
  "snapshot": { "set": "2026-11-20", "sources": [ { "file", "url", "fetchedAt", "sha256", "bytes" } ] },
  "config": { /* CONFIG as used, plus thresholdLowKm and thresholdHighKm */ },
  "records": [ {
    "norad": 27378, "name": "ECHOSTAR 7", "intlDes": "2002-006A",
    "objectType": "PAY", "status": "retired", "statusSource": "SATCAT",
    "owner": "US", "launchDate": "2002-02-21",
    "launchYear": 2002, "launchYearSource": "launch date", "decayDate": null,
    "perigeeKm": 35896.4, "apogeeKm": 35922.2, "pKm": 110.4, "qKm": 136.2,
    "e": 0.00030476, "inclinationDeg": 0.03,
    "orbitSource": { "kind": "GP", "epoch": "2026-11-20T12:07:02.320608" },
    "disagreement": null,
    "verdict": { "kind": "verdict", "verdict": "unquiet", "borderline": false,
                 "margins": { "zone": -89.6, "low": -136.6, "high": -169.6 },
                 "era": "before FCC rule", "yearsSinceLaunch": 24 },
    "caseFile": true
  } ],
  "rejections": [ { "source": "satcat.csv", "line": 1234, "reason": "APOGEE is not a number" } ],
  "noOrbitDataCount": 0,
  "census": { /* 2.8 */ }
}
```

The values above are illustrative, apart from p, q and e, which come from spike §b.

## 4. Language check (R10)

`scripts/check-language.ts`:

- Banned stems live in one exported list: `violat`, `illegal`, `non-compliant`, `noncompliant`, `non compliant`, `broke the law`, `breach`, `unlawful`. Matching is case-insensitive. `language.md` lists the same stems, and a test checks the two lists match.
- It scans `src/ui/**`, `data/cases/**`, `docs/**` and `README.md`. It also scans `index.html`, which holds user-facing text but sits outside `src/ui/`. It reads text files only (`.ts`, `.css`, `.html`, `.md`, `.json`, `.svg`).
- In `docs/methodology.md` it skips the section from the heading `## What we do not say` up to the next `## ` heading.
- On a hit it prints `file:line: "match"` for each one and exits 1. With no hits it exits 0.
- Choices the spec left open:
  - The skipped section ends at the next line that starts with `## `. A `###` sub-heading does not end it. The heading match ignores case and surrounding spaces, and must be the whole line.
  - The skip applies only to the path `docs/methodology.md`. If the file or the heading is missing, nothing is skipped.
  - The check works line by line. A phrase split over two lines (for example "non-" then "compliant") is not caught.
  - `.kiro/` is outside the scan set. That keeps `language.md`, which lists the stems, from flagging itself. Specs and steering are not user-facing.
  - Folders that do not exist (for example `data/cases/` before case files are written) are skipped without error.
  - The script takes optional file paths. With paths it scans only those files, with the same rules. This allows one-off scans outside the default set.
  - Output: one `file:line: "match"` line per match, with the match as written in the file. Then a summary line on stderr, and exit 1.
- `npm test` runs `tsc --noEmit && vitest run && node scripts/check-language.ts`. The typecheck always runs first. Task 17 appends the contrast check.

## 5. Site

### 5.1 Routes (R7.2)
Changed 2026-12-02: the site uses **path routes** under `/sexton/`, with the History API (it used hash routes before). An old `#/...` address still works: on load it is turned into its path form with `history.replaceState`, with the query kept. Links are real `href`s, and the router handles a plain click without a reload. Back and Forward work.
| Route | View |
| --- | --- |
| `/sexton/` | Churchyard, with filters as query parameters: `/sexton/?verdict=buried&owner=US&era=before&q=intelsat` |
| `/sexton/table` | The same data as a table, with the same filters |
| `/sexton/sat/27378` | Ledger for one object |
| `/sexton/census` | Census |
| `/sexton/parish`, `/sexton/parish/op/<name>`, `/sexton/parish/owner/<code>` | The parish register: the list, one sourced operator, one SATCAT owner code |
| `/sexton/method` | Methodology and honesty page |
**GitHub Pages has no fallback to the home page.** The build writes a copy of `index.html` (so each returns 200) for the four fixed routes (`table`, `census`, `method`, `parish`), for every object in the register (`sat/<NORAD>/index.html`) and for every operator and owner code (`parish/op/<key>/index.html`, `parish/owner/<code>/index.html`; `scripts/route-paths.ts` lists them). `404.html` is the same file again, for any other path (a mistyped address, or an operator name with a slash), which Pages sends with status 404; the app reads the path and draws the page or the not-found page. Every copy carries the same page without JavaScript. The copies make the output about 20 MB in about 1,860 files (it was about 3 MB in 21 files). On Cloud Run, nginx falls back to `/sexton/index.html` for any path that is not a file, so deep links and reloads return 200, while a missing asset or `register.json` stays a 404. A trailing slash (`/sexton/table/`, which Pages produces for a folder) is removed by the router.
### 5.2 Files

```
index.html                 shell: skip link, nav, <main>, sample banner slot
src/ui/main.ts             fetch register.json, start router
src/ui/router.ts           hash parsing → view
src/ui/state.ts            filters ↔ hash query
src/ui/copy.ts             all user-facing strings, one place (language check reads it)
src/ui/views/{churchyard,table,ledger,census,method}.ts
src/ui/svg/{scale,headstone,bands}.ts
src/ui/content.ts          import.meta.glob of data/cases/*.md and docs/methodology.md (?raw)
src/ui/markdown.ts         marked, with raw HTML escaped
src/ui/styles/{tokens,base,churchyard,table,ledger,print}.css
src/ui/fonts/              self-hosted serif (woff2) + OFL.txt
```

The only runtime dependency is `marked`, for markdown. Raw HTML in markdown is escaped, not passed through.

### 5.3 Visual system

**Palette (CSS custom properties in `tokens.css`).** Contrast was checked with the WCAG formula. The smallest text ratio on a dark background is 5.38 : 1.

| Token | Value | Use | Contrast |
| --- | --- | --- | --- |
| `--ground` | `#14181e` | page background | — |
| `--road` | `#1d232b` | protected-zone band | — |
| `--stone` | `#2a3038` | headstone face | — |
| `--bone` | `#e9e4d8` | text, headstone outline | 14.0 on ground, 12.5 on road, 10.5 on stone |
| `--bone-muted` | `#a8a99f` | secondary text | 7.5 on ground, 6.7 on road, 5.6 on stone |
| `--moss` | `#8fae78` | moss, positive marks | 7.2 on ground, 6.4 on road, 5.4 on stone |
| `--lantern` | `#e8a83e` | focus ring and selection only | 8.6 on ground, 7.6 on road, 6.4 on stone |
| `--ink`, `--ink-muted`, `--paper` | `#1a1a1a`, `#555555`, `#ffffff` | print only | 17.4 and 7.5 on paper |

**Type.** The display serif is IM FELL English (SIL Open Font License), self-hosted as woff2. Its licence goes in `src/ui/fonts/OFL.txt` and is credited on the methodology page. Body text and tables use the system sans stack (`system-ui, …`), so no second font is loaded. Numbers on headstones also use the serif with `font-variant-numeric: lining-nums`. I'll test small numbers for legibility in the first UI task. If the serif is too rough at that size, the numbers move to the sans.

### 5.4 Churchyard view (R6)

**Axes.**
- y is p. From −300 to +400 km the scale is linear, at 0.8 px per km, so −200 to +400 keeps its old size. From +400 to +1,000 km ("high ground") it is compressed: the height is 140 px and grows with ln(1 + d/100), where d is km above +400. A zigzag across the plot marks the break at +400, the high-ground ticks (+500, +600, +800, +1,000) are in italic, and the legend says the scale is compressed. The scale is in `svg/scale.ts` and is UI layout, not a threshold.
- Objects above +1,000 or below −300 km are off-scale. They stand in a 44 px strip above the top limit or below the bottom limit. Each strip has one label with the count, for example "▲ 15 more above +1,000 km". The exact value of each stays in its aria-label, its card and its ledger (R6.3).
- x is `launchYear` (R6.2): one column per year, with stones in a column arranged in lanes (see task 8b). When the launch date is unknown, the year comes from the international designator (2.7). Only objects with no usable year go in a narrow "launch year unknown" column at the left. A stone placed by designator year gets no moss, and its card says "launch year from designator".
- A thin vertical line at 18 March 2002 is labelled "FCC minimum-perigee rule (launches from 18 Mar 2002)". It carries the era, so it passes the "every element carries data" rule.

**Bands** (R6.4). Band edges come from `register.config`:

| Band | Range | Label (shown once) |
| --- | --- | --- |
| below the road | p < −200 | "Below the protected zone" |
| the road | −200 ≤ p ≤ 200 | "The road: the GEO protected zone, ±200 km" |
| shallow ground | 200 < p < 247 | "Shallow ground: above the zone, below the IADC threshold" |
| the churchyard wall | 247 ≤ p < 280 | "The churchyard wall: the IADC threshold band. Where it stands depends on the unknown C_R·A/m" |
| consecrated ground | p ≥ 280 | "Consecrated ground: above the IADC threshold for every assumed C_R·A/m" |

The wall is drawn as a low stone wall whose top edge is shaded from 247 to 280, so its height visibly spans the uncertainty.

The verdict uses p only when q ≥ −200. So an unquiet stone can stand below the road when its perigee is below −200 km but its apogee reaches the zone. Its ledger explains this.

**Headstones** (R6.5–R6.7). Each verdict has its own shape, so colour is never the only cue (R6.10):

| Verdict | Glyph |
| --- | --- |
| buried | upright headstone with a rounded top, set in the ground |
| uncertain | upright headstone with a "?" carved in it |
| shallow grave | headstone sunk to half height in a mound |
| unquiet | headstone with no base, outlined, standing on the road |
| restless | upright headstone that sways (or is tilted, under reduced motion) |
| fallen | headstone lying flat, below the road |

- **Moss** grows on the stone's lower edge in four steps by years since launch: under 10, 10–19, 20–29 and 30 or more. The steps are drawn as coverage, not colour alone. The legend says "Moss: years since launch".
- **Sway** is a CSS rotation about the stone's base. The angle is proportional to e, from 1° to 4° over e from 0.003 to 0.03. One cycle takes 8 s, and stones are out of phase by NORAD id. Under `prefers-reduced-motion: reduce` there's no animation, and the stone is drawn at that same angle without moving, so the data stays readable.
- **Borderline** objects get a small dotted "±25 km" whisker.
- **Unmarked bones** (rocket bodies and debris) are small plain markers with no inscription. They're hidden by default and turned on with a filter. Living and unknown-status payloads aren't drawn, since they're not retired. They appear in the table view.
- **Selection.** Clicking or tapping a stone marks it in lantern amber and shows a small card with name, verdict, p, data age and a link to its ledger. Each stone is an SVG `<a href="/sexton/sat/ID">` with `aria-label`, for example "ECHOSTAR 7, unquiet, perigee plus 110.4 kilometres above GEO". A skip link before the SVG goes to the table view.

**Filters** (R6.8): owner (select), verdict (checkboxes), era (before the rule / on or after / unknown), "show unmarked bones", and search by name or NORAD id. All are kept in the hash query, so a filtered view can be shared.

**Small screens.** Below 900 px (changed from 600 px in Task 17, so 200% zoom on a laptop gets readable text) the chart keeps its year columns and its natural size (1 viewBox unit is 1 px), inside its own horizontally scrollable box. The page itself never scrolls sideways. A line above the box says the chart scrolls and links to the table view. The in-chart band names and the 18 March label are dropped, and the legend carries the full band labels at every width.
**Keyboard.** The chart is one Tab stop (roving tabindex): one stone has `tabindex="0"` and the others `-1`. The stop is the selected stone, or else the first stone in order. Arrow keys move focus and the stop with it. Order is by year column, then top to bottom, then left to right. Left and right go to the next column that has stones, to the stone nearest in height. Up and down move within the column. Home and End go to the first and last stone. Enter selects (opens the card). The skip link to the table stays before the chart.
Choices made in task 8 (the scale, lane and off-scale bullets are replaced by task 8b below):
- **Files built.** `index.html`, `main.ts`, `router.ts`, `copy.ts`, `format.ts`, `html.ts`, `register.ts`, `views/churchyard.ts`, `svg/{scale,headstone,bands}.ts`, `styles/{tokens,base,churchyard}.css`, `fonts/`. `state.ts`, the other views, `content.ts`, `markdown.ts`, `print.css` come in their own tasks. Until then `/sexton/table`, `/sexton/sat/<id>`, `/sexton/census` and `/sexton/method` show "This page is not built yet." The `Table` nav item is also lit for a ledger page.
- **Register at build time.** `scripts/register-source.ts` picks `data/register.json`, or the fixture with `sample: true`. A Vite plugin in `vite.config.ts` emits it as `register.json` and serves it in dev. The page fetches `${BASE_URL}register.json` and nothing else. `index.html` has an empty-data icon (`data:,`) so the browser asks for no favicon.
- **Not in this task.** Filters and search (task 11), and the "show unmarked bones" switch. Rocket bodies, debris and objects with no verdict are not drawn.
- **Scale and size.** y runs from −300 to +450 km at 0.8 px per km. A stone is 14 × 19 units, one column per launch year is 22 units wide, with one empty column at each end of the range. Below 600 px wide the columns cover five years and the in-chart band names and the 18 March label are dropped. The legend carries the full band labels at every width. The page redraws when the screen crosses 600 px, and keeps the selected stone.
- **Lanes.** Stones in one column sit in 3 lanes (4 when narrow) by NORAD id modulo the lane count. Stones with a similar p and year still overlap. A real register will have more stones than the fixture, so a crowded year may need a fix (task 17 or later).
- **Off-scale.** A stone above +450 sits near the top edge with "▲ +1,914 km" above it. A stone below −300 sits near the bottom edge with "▼ −386 km" under it.
- **Glyphs.** Buried: upright stone on a ground line. Uncertain: "?" carved in it. Shallow grave: the stone sunk and cut off at the ground line, a low mound over its base. Unquiet: outlined, no fill, no ground line. Restless: an upright stone with a crack line, which I added so it differs from "buried" even when the tilt is only 1°. Fallen: lying on its side on the base line. Moss is clipped to the stone: four steps cover 15, 30, 50 and 75% of its height. Under 10 years is step 1. No launch date means no moss.
- **Sway.** Only stones with e above `iadc.eccentricityMax` sway. `--sway-angle` is 1° at 0.003 and 4° at 0.03, and 8 s per cycle, out of phase by NORAD id. The tilt is always drawn. The animation runs only inside `prefers-reduced-motion: no-preference`.
- **Selection.** A click or Enter on a stone selects it (lantern outline) and fills the card under the chart. It does not change the address. The card's "Open the ledger" link goes to `/sexton/sat/<id>`. The stone links still carry that `href`.
- **Skip links.** One at the top of the page ("Skip to main content", handled in script so that focus moves to the main element) and one before the chart ("Skip the churchyard drawing and go to the table view"). The second goes to `/sexton/table`.
- **Numbers in the serif.** IM FELL English has old-style figures. A 7 drops below the line in "ECHOSTAR 7". So digits in names and headings are wrapped in `<span class="num">` and set in the sans. Stones carry no numbers, only the "?" carving, and off-scale values are in the sans.
- **p display.** `format.ts` has the rule from 5.6: GP to 0.1 km, SATCAT to whole km, and 2 decimals when rounding would reach a band edge. Task 12 adds the tests it names.
- **Moss tests.** The card says "Launch year from the international designator. Moss is not shown." for a stone placed by designator year.
Choices made in task 8b (the real register has 696 stones):
- **Range.** The data has 124 retired payloads above +400 km, 41 above +600, 15 above +1,000, and 14 below −200 (8 below −300). So the linear range stays −300 to +400. The high ground adds +400 to +1,000. Only 15 stones above and 8 below are off-scale.
- **Why a log curve.** Most of the high-ground stones are between +400 and +600 (83 of 109). A log curve gives that part room, and still shows +1,000. It is strictly increasing, so order is never lost. The break is drawn, so no one reads the curve as linear.
- **Stone size.** 10 × 14 units, down from 14 × 19. Moss steps cover 15, 30, 50 and 75% of the height, so the smallest step is 2 px. The whisker sits just outside the stone. The sway angles are unchanged (1° to 4°), as is the reduced-motion tilt.
- **Lanes.** A stone never moves up or down, because height is data. Within a year column stones are sorted by y, then NORAD id, and each takes the first lane where no stone in that lane is closer than one stone height. Lanes are 11 units apart, at most 3 per column. A column is as wide as its lanes need (at least 12 units), so crowded years are wider. When all 3 lanes are taken, the stone goes in the lane with the fewest overlaps and shifts sideways by 4 units per overlapped stone. No two stones ever share a position. The layout covers all retired payloads and the shown bones, so filtering never moves a stone.
- **Overlap measure.** Two stones overlap when their boxes (10 × 14) share area. On the 2026-11-22 register, before: 536 of 696 stones overlap another at desktop width (807 pairs) and 629 at phone width (2,460 pairs), counting 14 × 19 boxes. After: 93 stones (86 pairs), the same at both widths. `node scripts/overlap.ts` prints it.
- **Width.** The chart is 1,654 units wide on the real register (1,536 before). It is scaled to fit at desktop widths.
- **Phone.** The 5-year columns are gone, because a wide column holds too many stones. The chart is the same drawing at 1 : 1. The y-axis labels scroll with it.
- **Focus.** The hit area of a stone is its box plus 1 unit, so neighbours do not take each other's clicks. The roving stop follows focus, survives a redraw, and is restored by Shift+Tab.
### 5.5 Table view (R6.9)

- A real `<table>` with `<caption>` and `scope` headers. Its columns are name, NORAD, owner, launch date, verdict, borderline, p, q, e, orbit source and data age.
- Sortable column headers are `<button>`s with `aria-sort`.
- The same filters as the churchyard apply. The table also lists living, unknown and unmarked-bones objects, with "no verdict" and the reason.

Choices made in task 11:
- **Files.** `state.ts` (pure: parse, canonical query, `applyFilters`, `sortRecords`), `views/filters.ts` (the form), `views/table.ts`. `router.ts` gains `replaceQuery`.
- **One filtered set.** Both views call `applyFilters(register.records, filters)`. The churchyard then draws the part it can draw (retired payloads, plus unmarked bones when on). The table lists the whole set. Living, unknown-status and unknown-type payloads are in the table only, and the churchyard status line says so.
- **Query keys.** `owner` (a code, or `(not given)`), `verdict` (repeated), `era` (`before`, `after`, `unknown`), `bones=1`, `q`, and for the table `sort` (a column key) and `dir=desc`. Defaults are left out, and keys come in a fixed order, so one state gives one address. Search text is trimmed and its spaces collapsed.
- **Rules.** Filters combine with AND. A verdict or era filter keeps only objects that have a verdict. Search matches the name anywhere (any case) or the start of the NORAD id. The owner list is built from the register, plus an owner named in the address.
- **Unmarked bones are off by default in both views.** So the table does not list rocket bodies and debris until "Show unmarked bones" is on. This keeps the two views on one set. Bones are small diamonds in the churchyard, not links, with a spoken label.
- **Columns do not move when filtering.** Year columns come from all retired payloads, plus the bones that are shown.
- **No redraw while typing.** A change writes the query with `history.replaceState` and redraws only the results, so focus stays in the form. Back does not undo a filter change. The nav links for the churchyard and the table carry the current query.
- **Verdict words.** The filter shows the bare word. Each page pairs the words with their meaning once: the legend on the churchyard, a key above the table.
- **Table.** Sort buttons in the headers, `aria-sort` on the sorted column only (ascending first, a second press reverses), missing values last, ties by NORAD id. A status line (`role="status"`) gives the count and the sort. The table sits in a keyboard-focusable scroll region, because it is wider than a phone. Only objects with a verdict link to a ledger.
### 5.6 Ledger (R7)

The ledger is `/sexton/sat/<norad>` and has these sections, in this order:

1. **Name, NORAD, international designator, owner, launch date, era badge.** If the launch date is unknown, it says "unknown", with no badge.
2. **The verdict in plain words.** For example: "Unquiet: its perigee is +110.4 km above GEO, inside the protected zone (±200 km). Its perigee is below the IADC disposal threshold under the stated assumptions."
3. **Threshold maths, numbers filled in from `register.config`.** For example: "T = 235 + 1000 × C_R·A/m. With C_R·A/m from 0.012 to 0.045 m²/kg, T is 247 to 280 km. p = +110.4 km, which is 136.6 km below 247 and 169.6 km below 280."
4. **Assumptions.** The C_R and A/m ranges, ±25 km mean-element uncertainty, and the borderline flag.
5. **Orbit source and data age.** Either "GP mean elements, epoch 2026-11-20 12:07 UTC", or "SATCAT whole-km apogee and perigee, element date not given".
6. **Snapshot date and source links,** from `register.snapshot`.
7. **Status source and any disagreement** between SATCAT and the GPZ table. When SATCAT has the object as a payload with no status and the table's status was used, say so: "SATCAT lists this object as a payload but gives no status. The status comes from the GPZ table (PAY-)."
8. **Case file**, if one exists (R8).
9. **Context.** The IADC guidelines are voluntary. The FCC minimum-perigee rule applies only to satellites the FCC authorizes, launched on or after 18 March 2002. Retirement date is unknown.
10. **Buttons:** "Print exhumation report" (`window.print()`) and "Download JSON". The JSON is a Blob of this record plus `snapshot` and `config`, saved as `sexton-<norad>.json`.

**Rounding.** p is shown to 0.1 km for GP orbits and whole km for SATCAT. If rounding would put the shown value on the other side of a band edge (for example, 199.96 shown as 200.0), it's shown to 2 decimals instead.

**Print CSS** (`print.css`, R7.3):
- Paper and ink colours, with no churchyard SVG, nav or buttons.
- A serif heading reading "Exhumation report", then the NORAD id.
- Sections 1–9 as plain blocks. Link URLs are printed after each link text with `a::after { content: " (" attr(href) ")" }`.
- A footer with the snapshot date and the register's source hashes.

Choices made in task 12:
- **Files.** `views/ledger.ts` (pure string builders plus `mountLedger`), `styles/ledger.css`, `styles/print.css`. The page text is in `copy.ts` under `LEDGER`. The sections have headings, in the order above: the object, the verdict, the threshold maths, assumptions, orbit source and data age, snapshot and sources, status source, context, report and data.
- **Section 8 (case file).** Drawn by task 14 between status source and context. See 5.8.
- **Who gets a ledger.** Only objects with a verdict (retired payloads), as the table already links. Any other NORAD id in the register gets one plain sentence ("has no verdict ... so it has no ledger") and a link to the table. An id not in the register gets "no object with NORAD id".
- **Boundary-safe rounding is extended.** `formatP` still shows 2 decimals when 0.1 km (GP) or 1 km (SATCAT) rounding would cross an edge. If 2 decimals still cross, it adds decimals up to 6. The same rule applies to the gaps in the maths (`formatGap`: a gap that rounds to 0 but is not 0 gets more decimals, so it never reads as "on the edge") and to eccentricity (`formatE`: 5 decimals, more if the shown value would sit on the other side of 0.003, so 0.003004 is not shown as 0.00300).
- **The eccentricity-rounding note.** Shown when the orbit is SATCAT-only, |e − 0.003| ≤ 0.0005 (`ECC_NOTE_BAND` in `copy.ts`) **and** p ≥ 247. Below 247 the verdict is decided by perigee before eccentricity is looked at (2.7), so the rounding cannot change it and the note would be false. In the 2026-11-22 register this is 18 of the 25 SATCAT-only retired payloads that are within 0.0005 (docs/spike.md, section f).
- **Orbit source.** GP: the epoch, and a line that perigee and apogee come from the mean motion and eccentricity. SATCAT: "whole-km apogee and perigee, element date not given", with the 1 km rounding (up to 0.5 km in each altitude) stated. Both show perigee and apogee above GEO, the altitudes above the equatorial radius, eccentricity and data age.
- **Status source.** Four cases: SATCAT status (one line); SATCAT payload with no status and the GPZ table's status used (the sentence in section 7, with the table code, such as PAY-); no SATCAT entry; SATCAT and table disagree (both shown, SATCAT used).
- **Off-scale and high-ground objects.** The numbers are the register values. A note says the churchyard counts the object at the edge (beyond +1,000 or −300 km), or draws it on the compressed high ground (above +400 km), and that the drawn position is not the value.
- **Download.** `sexton-<norad>.json` holds `sample`, `snapshot`, `config` and `record`, pretty-printed.
- **Print.** The page title, nav, buttons and chart are hidden. A serif "Exhumation report: NORAD n" heads the page. Only `http` links print their address after the link text, because a relative address means nothing on paper. The footer (print only) lists the snapshot date and each source file's SHA-256.
- **Retirement date.** The context section says only that we know the launch date and current orbit, not when a satellite retired. Tests check that no sentence about retiring carries a year, for all 696 real ledgers.
### 5.7 Census page (R5.3–R5.5)

- A table of verdict counts for retired payloads, with shares, the era split and the owner table.
- Next to it go ESA's 70–90% (Issue 10; the 2025 issue gave 70–95%) and Roberts' 73%, each with its source (6), and a fixed caveat block. Each figure is shown only if section 6 marks it **verified**. An unverified figure is left out, and the page says "Comparison with <source> pending a checked source." The figures and their verified state live in one list in `src/ui/copy.ts`. Both the census task and the final audit check that list against section 6. The block says Sexton has no retirement dates. It also says objects sent much higher or that left GEO are missing, so the shares can't be compared directly.
- The number of disagreements, rejected rows and "no orbit data" rows.

Choices made in task 13:
- **Files.** `views/census.ts` (pure string builders plus `mountCensus`), `styles/census.css`, and `CENSUS` and `COMPARISONS` in `copy.ts`. Page order: what the register holds, verdicts, borderline, era, orbit source, status source, owners, rows left out, what the register cannot see, comparison, the caveat block. The intro repeats the voluntary-guidelines sentence, the "no retirement date" sentence, the assumptions line and the blind-spot sentence, because language.md wants them wherever totals or shares appear.
- **Shares.** Always written "n of N (x.x%)", to 0.1%. A share that is not 0 or 100 is never shown as 0.0% or 100.0% (it reads "<0.1%" or ">99.9%"). Denominators: the register's 1,764 objects for the type table, and the retired payloads (696 in 2026-11-22) for everything else. The census still holds no percentages (2.8); `formatShare` in `format.ts` computes them.
- **Numbers come from `register.census`.** Each count sits in an element with a `data-census` path, and a test reads every one back against `register.census` and checks that every census count is shown. The one exception is the count of retired payloads whose status came from the GPZ table (48 of 696). The census has no field for it, so the page counts it from the records (`statusSource` is `GPZ table` and the verdict is a verdict), the same way the README line does. The census engine is unchanged.
- **Extra statements.** The share of verdicts that rest on SATCAT whole-km altitudes (the orbit-source row, 457 of 696), the GPZ-table status count, the borderline count, and the near-GEO filter blind spot. The blind-spot text states the configured window from `config.nearGeo` (both limits, orbit centre) and says that satellites sent much higher, or that left GEO, are not in the register. It gives no count of the missing ones, because the only measure (45 retired payloads in a ±10,000 km window) is from the 648-payload spike and would go stale.
- **Comparison list.** `COMPARISONS` has, for each figure, `verified`, `where` (the place in the source) and a checked `url`. A figure is rendered only when `verified` is true and `where` is set, with its link. Otherwise only "Comparison with <source> pending a checked source." is shown: no number and no link, since the two checked pages do not contain the figures. A test reads the "verified" column of section 6 above and fails if the list disagrees. Both figures are unverified today.
- **Owner table.** One row per SATCAT owner code, as given (no country names, no merging), sorted by total retired payloads and then by code, one column per verdict. It scrolls sideways inside a labelled box on a phone.
- **Disagreement pairs.** The SATCAT side `unknown` is shown as "no status given".
### 5.8 Case files (R8)

The format is `data/cases/<norad>.md`:

```markdown
---
norad: 40258
title: Luch/Olymp
provisional: true
---
Markdown body.
```

- `content.ts` loads them with `import.meta.glob('/data/cases/*.md', { query: '?raw', eager: true })` and parses the small front matter by hand: three keys, no YAML library. A file with bad front matter fails the build with its name.
- A provisional file shows "Provisional: not yet confirmed against SATCAT" above its body (R8.3).
- `build-register.ts` sets `caseFile: true` on records that have one.
- This spec writes no case-file contents. The loader is tested with a fixture case file in `test/fixtures/cases/`.

Choices made in task 14:
- **Files.** `src/ui/case-file.ts` is the pure parser (`parseCaseFile`, `parseCaseFiles`, `CaseFileError`). `content.ts` globs `data/cases/*.md` and exports `CASES` (a map by NORAD id). `markdown.ts` renders. `scripts/check-cases.ts` checks a folder with the same parser. `content.ts` does not load `docs/methodology.md`: task 15 adds that (done).
- **The build fails on a bad file.** A glob in the bundle only throws when the code runs in a browser, so a Vite plugin (`casesPlugin` in `vite.config.ts`) runs `checkCaseDir` at `buildStart`. The message is `Bad case file data/cases/<name>: <problem>`. `SEXTON_CASES_DIR` overrides the folder (tests only).
- **Front matter rules.** The file starts with a `---` line and has a closing `---` line. Each non-blank line is `key: value`. The keys are `norad`, `title` and `provisional`, with no unknown or repeated keys. `norad` and `title` are required. `provisional` is optional and means false when absent; it must be `true` or `false`. A title may be wrapped in matching quotes. `norad` must be a whole number equal to the id in the file name. The file name must be `<norad>.md`, so any other `.md` file in `data/cases/` fails the build. The body must not be empty. (`build-register.ts` still ignores other names. The build is what rejects them.)
- **Markdown safety.** Raw HTML, block or inline, is escaped and shown as text. A link keeps its address only if it starts with `http://`, `https://` or `#` (case-insensitive). Any other link, including `javascript:`, `data:`, `vbscript:`, relative and `//` links and entity-encoded forms, shows its text with no link. External links get `rel="noopener noreferrer"`. An image shows its alt text only, so the site loads nothing from other hosts. Headings shift down three levels (`#` becomes `h4`, never past `h6`), because the section is an `h2` and the case title an `h3`.
- **On the ledger.** The section shows only when the record's `caseFile` is true and the file is loaded. Its heading is "Case file", then the title, then the body. A provisional file shows "Provisional: not yet confirmed against SATCAT" (in `LEDGER.provisional`) in a bordered note above the title and body. `ledgerHtml`, `ledgerPageHtml` take the case map as an optional last argument (default `CASES`), so tests can pass fixtures.
- **Fixtures.** `test/fixtures/cases/40258.md` is the provisional fixture. A non-provisional file must not go in that folder under a NORAD id that is in the fixture snapshot, because `build-register.ts --cases test/fixtures/cases` would set its `caseFile` and make `test/fixtures/register.json` stale. Tests write other files inline or to temporary folders.
- **Language check.** `data/cases` is in `SCAN_DIRS`. A test copies the script into a temporary tree with a bad case file for each stem, and checks exit 1 and the file name. `npm test` ends with the same script, so a banned stem in a real case file fails it.
### 5.9 Methodology page (R9)

`docs/methodology.md` is bundled as raw text and rendered at `/sexton/method`. It contains:

- every formula in 2.6–2.7, with the config values;
- the near-GEO filter and why it was chosen;
- the status mapping;
- what the register can't see;
- why retirement dates are unknown;
- that the IADC guidelines are voluntary, and that the FCC minimum-perigee rule applies only to satellites the FCC authorizes, launched on or after 18 March 2002;
- the font licence;
- credit to Roberts for the audit method;
- the sources (6);
- a "What we do not say" section, which the language check skips.

Choices made in task 15:
- `content.ts` exports `METHODOLOGY` (the file as raw text). `views/method.ts` renders it with `renderDocument` in `markdown.ts` (same safety rules, headings kept at their level, leading `# Title` dropped, tables in a labelled scroll box). `styles/method.css` styles it.
- The ESA and Roberts comparison figures are not on the page. Spike §f findings are dated to the 2026-11-22 snapshot.
- `test/methodology.test.ts` checks every number in `CONFIG` against the file, the spike topics, that every link is in a list of opened links, and the render.

## 6. Sources

Every link was checked on 2026-11-20, and the ones used by the methodology page were opened again on 2026-11-23 (see docs/methodology.md, Sources). A link that couldn't be checked is written "LINK NEEDED" and must stay that way until someone opens it (R5.4).

A **figure** counts as verified only when someone has found it in the source itself and recorded the page or section here. Unverified figures are not shown (R5.3, 5.7). On 2026-11-20 both comparison figures were unverified. On 2026-11-24 the ESA figure was checked in the primary document and is **verified**. The Roberts figure is still **unverified**:

| Figure | Status | Where it must be found |
| --- | --- | --- |
| ESA: 70–90% of GEO retirements succeed | verified | Checked 2026-11-24 and again 2026-12-01 in ESA's Annual Space Environment Report, Issue 10, 8 September 2026 (https://www.sdo.esoc.esa.int/environment_report/Space_Environment_Report_I10R1_20260908.pdf), page 7 of 152: "Between 70% and 90% do so successfully, with the compliance trend asymptotically increasing, but with notable exceptions in 2015 and 2022." The sentence before it says "Between 85% and 100% of all payloads reaching end-of-life during the last decade in the GEO protected region attempt to comply with space debris mitigation measures." So it is a range over the last decade for payloads, not one rate. Page 135 defines success as clearing the GEO protected region in line with the IADC formulation. History: Issue 9.1, 21 October 2025, page 7 of 146, gave 70% to 95% (section 6.2, page 131 has the same definition). |
| Roberts: 73% | unverified | The paper itself. LINK NEEDED. |

| Source | Link | Check result |
| --- | --- | --- |
| FCC DA 23-888, Order (DISH, EchoStar-7) | https://docs.fcc.gov/public/attachments/DA-23-888A1.txt | Opened. It states 122 km above GEO against 300 km in the licence's debris plan, and a $150,000 civil penalty. |
| 47 CFR § 25.283, FCC end-of-life disposal | https://www.law.cornell.edu/cfr/text/47/25.283 | Opened. (a) gives 36,021 km + 1000·C_R·A/m. (d) says the minimum perigee doesn't apply to space stations launched before 18 March 2002. |
| ESA Space Environment Report 2025 (summary page) | https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2025 | Opened. The 70–95% GEO figure isn't on this summary page. It is in the full report (row above). |
| Roberts, "Assessing Compliance with Post-mission Disposal Guidelines in Geosynchronous Orbit", IAA Space Traffic Management Conference, March 2025 | https://iac.gatech.edu/publications/pub/8089 | Opened. This is a listing page, not the paper. **The 73% figure isn't verified.** A link to the paper is LINK NEEDED. |
| IADC Space Debris Mitigation Guidelines | LINK NEEDED (iadc-home.org); opened 2026-11-23: IADC-02-01 Revision 2 (March 2020) at https://orbitaldebris.jsc.nasa.gov/library/IADC-Space-Debris-Guidelines-Revision-2.pdf | iadc-home.org returned 403 again. The NASA-hosted copy is an older revision. Section 2 (page 6) says organisations are "encouraged" to use it. The GEO formula and e ≤ 0.003 are on page 11. |
| CelesTrak SATCAT format documentation | https://celestrak.org/satcat/satcat-format.php | Opened 2026-11-23. Status codes: https://celestrak.org/satcat/status.php, also opened. |

Two notes on these sources:
- **The FCC rule's reach.** 47 CFR § 25.283 applies only to satellites the FCC authorizes, launched on or after 18 March 2002. Many satellites in the register are not FCC-authorized. language.md says so, and every place the rule is mentioned must say so too.
- **EchoStar-7 needs careful wording.** Its designator, 2002-006A, means it was among the first launches of 2002. If SATCAT confirms a launch date before 18 March 2002, it gets the era badge, yet it was fined. DA 23-888 rests on the disposal plan in DISH's licence, not on the general minimum-perigee rule. So the era badge must not read as "no rules applied". The ledger text for the badge is: "Launched before 18 Mar 2002: the FCC's minimum-perigee rule does not apply. Licence conditions may still apply."

## 7. Testing

### 7.1 Fixtures (`test/fixtures/`)

- `snapshot/satcat.csv`: about 25 hand-made rows, with columns in the real order from spike §f. It covers:
  - every verdict;
  - each borderline edge, at exactly ±25 km and just outside;
  - e just above and below 0.003;
  - decayed objects, ORBIT_CENTER other than `EA`, and objects just inside and outside ±2,000 km;
  - blank APOGEE (no orbit data), malformed rows, a duplicate NORAD id and a quoted name with a comma;
  - each status code, R/B, DEB and unknown status;
  - EchoStar-7 and Intelsat 511, so GP wins;
  - a GPZ-table disagreement;
  - launch dates the day before and the day of 18 March 2002;
  - a row with a blank LAUNCH_DATE and designator `2002-006A`. It gets launchYear 2002 from the designator, with no era badge and no moss.
- `snapshot/gpz.csv` and `snapshot/table-gpz.csv`: about 6 rows each, cut down from the committed files, plus one GP-only object that isn't in the fixture SATCAT.
- `snapshot/manifest.json`: real sha256 values for the fixture files, with `complete: true`.
- `cases/40258.md`: a fixture case file.
- `register.json`: built from `snapshot/` by `build-register.ts`. A test fails if it's out of date.

### 7.2 Properties (fast-check)

| Property | Generator and check |
| --- | --- |
| perigee ≤ apogee | Random valid mean motion and e in [0, 1): hp ≤ ha. |
| T non-decreasing | x1 ≤ x2 in [0, 0.1]: T(x1) ≤ T(x2). |
| monotone, e ≤ 0.003 | e ≤ 0.003, p1 ≤ p2, q chosen ≥ −200: rank(v(p1)) ≤ rank(v(p2)), ranks unquiet 0 < shallow 1 < uncertain 2 < buried 3. |
| monotone, e > 0.003 | e > 0.003, same: ranks unquiet 0 < shallow 1 < restless 2. |
| fallen iff q < −200 | Any p ≤ q, e: (v = fallen) ⇔ q < −200. |
| never buried if e > 0.003 | Any p, q ≥ −200, e > 0.003: v ≠ buried. |
| all verdicts reachable | fc.sample, then all six verdicts seen, plus one fixed example per verdict. |
| borderline exact | Any p: flag ⇔ ∃ edge, p − 25 ≤ edge ≤ p + 25. |
| order independence | Shuffle the fixture rows of each file: `runEngine` output is deep-equal. |
| GP wins | For a generated GP row and SATCAT row with the same NORAD id: orbitSource is GP. |
| census adds up | Random record lists: every grouping sums to its population size. |
| parsers never throw | `fc.string()` and `fc.fullUnicodeString()` into each parser and `runEngine`: no exception. |

### 7.3 Golden and example tests

- On `data/raw/2026-11-20/`, every GPZ object's perigee is within 1 km of the GPZ table (R2.3).
- EchoStar-7 is unquiet with p = +110.4 ± 0.05 km. Intelsat 511 is unquiet with p = +17.6 ± 0.05 km. Both use GPZ-table status, since there's no SATCAT.
- `thresholdLowKm` is 247 and `thresholdHighKm` is 280, exactly.
- Launch-year fallback: the blank-launch-date fixture row has `launchYear` 2002 and `launchYearSource` `'designator'`, with `era` `'unknown'` and `yearsSinceLaunch` `null`. A malformed designator gives `launchYear` `null`.
- `build-register.ts` exits 1 with the missing-SATCAT message on the real `data/raw/`, writes nothing, and opens no network connection. A test stubs `fetch` to throw.
- `check-language.ts` flags a fixture file with each stem, skips the methodology section, and its list matches language.md.

UI checks are manual, done in each UI task: keyboard path, VoiceOver on macOS, contrast of any new colour, reduced motion, a phone-width viewport, and print preview.

## 8. GitHub Actions

### 8.1 Deploy (`.github/workflows/deploy.yml`)

- Runs on push to `main`, and on workflow_dispatch.
- Jobs: `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact`, `actions/deploy-pages`.
- Permissions are `pages: write` and `id-token: write`, plus `contents: read`.
- Vite `base` is `/sexton/`. Third-party actions are pinned to a commit SHA.
- It never runs `snapshot.ts`, and it doesn't run `build-register.ts`: `data/register.json` is committed.

### 8.2 Refresh snapshot (`.github/workflows/refresh-snapshot.yml`, R11)

- Runs only on `workflow_dispatch`.
- Steps:
  1. `node scripts/snapshot.ts`. Its 2-hour, partial-body and 15-minute rules read the committed manifests, so they hold on the runner too.
  2. `node scripts/build-register.ts`.
  3. Commit on a new branch `snapshot/<date>`, then `gh pr create`.
- If any step fails, the job fails without opening a PR. There are no retries (R11.3).
- Permissions are `contents: write` and `pull-requests: write`.
- The repository setting "Allow GitHub Actions to create pull requests" must be on.
- Risk: CelesTrak may treat cloud runner addresses differently from a home connection. A failure there costs one try per data set per 2 hours, which is the same as running it locally.

## 9. Requirement coverage

| Requirement | Design section |
| --- | --- |
| R1 Ingest | 2.4, 2.5 |
| R2 Orbit maths | 2.6, 7.3 |
| R3 Classification | 2.7 |
| R4 Register | 3 |
| R5 Census | 2.8, 5.7, 6 |
| R6 Churchyard | 5.3, 5.4 |
| R7 Ledger | 5.1, 5.6 |
| R8 Case files | 5.8 |
| R9 Methodology | 5.9, 6 |
| R10 Language check | 4 |
| R11 Refresh | 8.2 |
| R12 Tests | 7 |
| R13 Parish register (owners and sourced operators) | 10 |
| R14 Causes of the post-2007 non-buried payloads | 11 |
| R15 Cross-browser and accessibility checks | 12 |
| R16 Mutation testing | 13 |
| R17 Kiro power | 14 |
| R18 Hook evidence | 15 |

Sections 10 to 15 were written before any of their tasks started. What they say about outside tools was checked against the sources named in each section, or is marked **unverified**.

## 10. Parish register (R13)
**Two kinds of group.** The 131 retired payloads launched on or after 18 March 2002 may carry an operator. Every other record, and every one of the 131 without a sourced operator, is grouped by its SATCAT owner code. SATCAT owner codes are mostly countries or organisations (US, CIS, PRC), so they do not name an operator, and the page never treats them as one.
**Operator data.** One committed file, `data/operators.json`: `{ "schema": 1, "entries": [ { "norad", "operator", "sourceUrl", "sourceTitle", "openedOn" } ] }`, sorted by NORAD id. `scripts/build-register.ts` joins it by NORAD id and adds `operator` (string or `null`) and `operatorSource` (URL or `null`) to each retired payload on or after 18 March 2002, and nothing to any other record. Without an entry, `operator` is `null` and the page says "operator not sourced". The operator name is the one in the source, not a guess. No inference from the satellite's name, the owner code or the launch site. A source counts only if someone opened it and wrote the date. Accepted sources: an operator's own site, an FCC or ITU filing, an agency notice. Filling the file is a separate task, done with the owner (task 24a), and the file may start empty. The register `schema` goes to 2 when the fields are added, and the loader is checked for both.
**Guard test.** `test/operators.test.ts` reads `data/operators.json` and the register: every non-null operator has an http(s) `sourceUrl` and an `openedOn` date; every entry's NORAD id is a retired payload on or after 18 March 2002; no entry is a duplicate; no record outside the 131 has an operator. A fast-check property builds registers with random entries and checks the same rule on the join.
**Built (2026-11-27).** The register stays at schema 1: the operator fields are optional and additive, as `causes` is. A post-rule retired payload has `operator`, `operatorRelation` and `operatorSource` (all null when no source was opened); no other record has them. `scripts/build-register.ts` reads `operators.json` from the folder that holds the cases folder and stops the build on a bad entry or on an id that is not a post-rule retired payload. `src/engine/parish.ts` (`parishOf`, `parishGroups`) loads with the parish view; `operatorCoverage` is in `src/engine/operator-coverage.ts` so the census does not load the rest. The page text is in `src/ui/parish-copy.ts` and the view in `src/ui/views/parish.ts`, both loaded on first open, to keep the main chunk under 100 kB (99.75 kB). The table has an `operator=` query key and a removable pill, and no select. The owner "unknown" has no retired payload in the 2026-11-22 register, so its page says so; a register with one gets the full page titled "Owner not given".
**Route.** `/sexton/parish` lists the groups in two blocks, "Operator (sourced)" and "SATCAT owner (country or organisation)", each in alphabetical order, each with its retired-payload count. `/sexton/parish/op/<name>` is an operator and `/sexton/parish/owner/<code>` an owner code (both through `encodeURIComponent`). The nav gets one item, "Parish". Hash routes follow 5.1. A payload with a sourced operator appears on the operator page and, because its SATCAT owner is still its owner, on its owner-code page as well. The two kinds are never merged, and the owner-code page says how many of its payloads have a sourced operator.
**Pure part.** `src/engine/parish.ts` exports `parishOf(records, group, config)` where `group` is `{ kind: 'operator' | 'owner', key }`. It returns counts by verdict (all six, zeros kept), borderline, era, orbit source, the group's retired payloads sorted by NORAD id, and the GP epoch range. It also exports `operatorCoverage(records, config)`, `{ sourced, of }`, for the census line. A property test checks the owner counts against `census.byOwner[code]` for every code in a generated register (R13.13) and the operator counts against a direct count. The owner "unknown" is the code with no SATCAT owner.
**Census line.** The census page gets "operator sourced for n of 131", from `operatorCoverage`, with 131 computed (retired payloads launched on or after 18 March 2002), never typed.
**Page.** Built like the ledger and census: pure string builders in `src/ui/views/parish.ts`, text in `copy.ts`. Section order: what the group is (the "Operator (sourced)" label with each payload's source link, or the "SATCAT owner (country or organisation)" label with the code exactly as given), the counts with the assumptions line beside them (reusing `assumptionsLine`), the rows, what the register cannot see, the voluntary-guidelines and FCC-scope sentences, downloads. Counts link to `/sexton/table?owner=<code>&verdict=<v>`, which `state.ts` already parses (5.5). The table has no operator filter today. Operator-page counts link to `/sexton/table?operator=<name>&verdict=<v>`, so task 24 adds an `operator` query key to `state.ts` (5.5) and its round-trip test.
**Wording.** No ranking, no score, no "most" or "least", no share column on the index. The index shows counts only, so it cannot be read as a league table. Verdicts use `verdictCopy` and the language.md phrase. Years are labelled "since launch".
**Downloads.** CSV and JSON built in the browser from the register, as the ledger's JSON is. The CSV carries the snapshot date, the C_R·A/m range and ±25 km as columns on every row, plus `data_age`, `operator` and `operator_source`. Print uses `print.css`.
**Unverified.**
- That SATCAT owner codes name the operator. They are SATCAT's owner field and are mostly countries, so the design does not use them as operators. The CelesTrak SATCAT documentation was opened on 2026-11-23 for status codes only. Its owner-code list was not read, so no code-to-name mapping is allowed yet.
- How many of the 131 will get a sourced operator. It depends on the sources the owner opens. The census line says the number.
- That insurers and regulators want these outputs. Nobody from those groups has been asked. The CSV and print layout are guesses at what they need.
- Which characters can appear in an owner code or an operator name. `encodeURIComponent` covers any of them, and a test runs every key in the real register.
## 11. Why the post-2007 payloads that are not buried were not buried (R14)
**What exists.** The census page already has the validation panel (`validationHtml` and `validationChartHtml` in `views/census.ts`), fed by `disposalRate` in `src/engine/headline.ts` and `config.validation.afterLaunchYear` (2007). The README headline paragraph names ESA's range. `docs/methodology.md` has the "Validation against published figures" section with the 2026-11-22 numbers typed in.
**What R14 changes.** The question moves from "explain the ESA gap" to "what caused each non-buried payload". The ESA comparison leaves the README and the census page and stays in `docs/methodology.md`, Validation, only.
- **Case notes.** One file per payload in `data/cases/<norad>.md`, written by the orbital-coroner agent in write mode, each with a "Cause" line (R14.2). The group is read from the register: retired payloads with `launchYear > config.validation.afterLaunchYear` and a verdict other than buried. The group was first the 18 post-2007 payloads that are not buried, and was changed by the owner on 2026-11-27 to the 36 story stones: retired payloads with era null (launched on or after 18 March 2002) whose verdict is unquiet or shallow grave, the headline's set. 17 of the 36 had case notes; COMS 1 (uncertain) left the group and keeps its file. `causeGroup(records)` in `src/engine/causes.ts` takes no config.
- **Sources first.** The coroner may use only sources in the Sources table of `docs/methodology.md` whose link was opened. The agent has no web tool. So for each payload, the owner or a task opens a source (operator notice, agency or regulator document, a published orbit-disposal statement) and adds it to the Sources table with "What was checked". If none is found, the cause line reads "No cause in the sources opened". The task stops and asks the owner before the coroner runs, with the list of the 18.
- **USA 340 (55138).** SATCAT altitudes only: perigee 35,351 km, apogee 36,420 km, so p = −435 km and q = +634 km above GEO, verdict unquiet, launched 2022-11-01, owner US. Its apogee is above the zone's lower edge, so the whole orbit is not below the zone, which is why the engine does not say fallen. The check compares SATCAT with any GP or GPZ-table row for 55138 in the committed raw files, records what each says, and says whether the verdict follows from the engine's rules. It changes no verdict by hand. A disagreement goes to the owner.
- **Cause categories.** Five: "failed in orbit or broke up before disposal", "disposal reported by operator", "disposal attempted, perigee short", "no disposal reported", "No cause in the sources opened". The first was called "lost contact or broke up before disposal" until 2026-11-27 and was renamed by the owner, because some sources say a satellite stopped working, not that contact was lost. "Disposal reported by operator" was added the same day for a source that reports a completed disposal, so the category does not say the perigee fell short when the operator's figure and the register's are within the ±25 km uncertainty. A shorter life is not a cause of a missing disposal.
- **Where the category lives.** Each case file has a `# Cause` section whose first line is `Cause category: <one of the five>`. A pure function `causeOf(body)` in `src/ui/case-file.ts` reads it, and `causeCounts(cases, group)` in `src/engine/causes.ts` counts the five categories over the group. The front matter keeps its three keys.
- **Quotes.** The case note quotes only approved rows, verbatim. A quote with words inside it, or with a date, is split into fragments, each a verbatim part of the sentence, with the source's own "…" where the gap is. The note does not repeat any date of the end of operation or mission.
- **The census and README line.** "Of the 36, 6 failed in orbit or broke up before they could be moved." Built from `causeCounts` on the census page. The README line is written by `scripts/readme-line.ts` between two marker comments and a test checks that the README text equals the generated line, so it cannot drift from the register.
- **Cause table.** On the case-file list page, a table of the five categories with counts from `causeCounts`. A test reads them back.
- **Validation in methodology.** `docs/methodology.md`, Validation: kept as is (numbers, quote and page, differences). It gets the line "Nothing was tuned to close the gap, no verdict changes, and no cause of the gap is established." and a link to the cause table. Its typed numbers stay, because a test (task 26) compares them to the register.
- **Removed.** The README sentence naming ESA, the census validation panel, chart and `COMPARISONS` ESA entry (the Roberts entry stays and stays omitted while unverified). The tests that read them are updated in the same task.
**Wording.** The notes report what a source says. They name the cause only as the source words it. They do not say Sexton or ESA is wrong and do not judge an operator.
**Verified (the methodology page cites these).**
- ESA Issue 10, page 7 of 152: the 70–90% sentence (checked again 2026-12-01), and "payloads reaching end-of-life during the last decade in the GEO protected region". Page 135: success is clearing the GEO protected region in line with the IADC formulation. History: Issue 9.1, page 7 of 146, gave 70–95% (section 6.2, page 131 has the same definition).
**Unverified.**
- Which C_R·A/m ESA uses. The sections read do not say. The methodology page says the effect on Sexton's count is at most 1 payload. That is Sexton's own calculation, not ESA's.
- Whether any of the 18 is still operated, or retired before 2008. SATCAT gives no such date.
- Whether sources exist for each of the 18. Not known until they are searched.
- Roberts' figure. The paper was not opened (section 6).
## 12. Cross-browser and accessibility checks (R15)

**Tools.** Playwright for Chromium, Firefox and WebKit, and `@axe-core/playwright` with `axe-core` for the rules. From the npm registry on 2026-11-27: `@playwright/test` 1.65.1 is Apache-2.0, `@axe-core/playwright` 4.14.1 and `axe-core` are MPL-2.0. The owner approved them on 2026-11-27 as dev dependencies only. They are pinned in `package.json` and listed in THIRD_PARTY.md under "Development only (not in dist/)". MPL-2.0 is a new licence for the repo (the lock file also has `lightningcss`, build only), so the build is checked: no axe code may be in `dist/`.

**Layout.** `e2e/*.spec.ts` and `playwright.config.ts`. The config runs `vite build` then `vite preview` on the `/sexton/` base, so the tests use the built files and test what ships. `npm run test:e2e` is separate from `npm test`. `vitest.config.ts` includes only `test/**/*.test.ts`, so it never picks the specs up.

**Checks.**
- Axe with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, on every route and viewport in R15.2, also after a stone is selected and with the filter panel open.
- Layout: `document.documentElement.scrollWidth <= innerWidth` at 390 px, and the chart or the key numbers inside the first screen at 1440×900 and 390×844.
- Keyboard and reduced motion: the path in R15.5. For motion, `page.emulateMedia({ reducedMotion: 'reduce' })`, then `document.getAnimations()` is empty.
- Network: `page.on('request')` collects URLs. Only the page's own origin and path prefix pass.

**Workflow.** `.github/workflows/e2e.yml`, `workflow_dispatch` only, third-party actions pinned by SHA, `contents: read`. It installs the browsers with Playwright, runs the suite, and uploads the report as an artifact on failure.

**Honest limits.** Axe finds only the rules it can test automatically. It does not replace VoiceOver, a real phone or Safari. WebKit in Playwright is the WebKit engine, not the Safari app. The docs say so (R15.8). The contrast script over `tokens.css` (task 17) stays. Axe checks contrast in the rendered page, which can differ.

**Unverified.**
- (Verified 2026-11-27.) axe-core's API documentation (doc/API.md, "Axe-core Tags") lists `wcag22aa` as WCAG 2.2 Level AA, and the installed `axe.js` contains it. If a run rejects it, use `wcag21aa` and say so.
- (Verified 2026-11-27.) `ag-grid-community` 36.3.0, which `/sexton/table` loads on wider screens, passes axe in all three browsers at the three sizes.
- That all three browsers install on the runner image the other workflows use. `.github/workflows/e2e.yml` has not been run. It installs them with `npx playwright install --with-deps chromium firefox webkit`.
- The run time. Locally on an Apple-silicon Mac: the whole suite (240 tests across three browsers) in about 1.1 minutes; the axe specs alone in 46 s; the census spike (9 tests) in 10 s. The runner will be slower.

## 13. Mutation testing (R16)

**Tool.** Stryker Mutator: `@stryker-mutator/core` 10.1.1 and `@stryker-mutator/vitest-runner` 10.1.1, both Apache-2.0, from the npm registry on 2026-11-27. The runner's peer range is `vitest >=2.0.0`, which includes the 5.1.1 in `package.json`. Neither is installed.

**Scope.** `src/engine/**` only. It is pure, has no DOM and no clock, and is where the property tests are. `src/engine/config.ts` is included, since changing a threshold should break a test.

**Splitting the tests.** The property tests sit in the same files as the examples (for example `test/classify.test.ts`). R16.6 needs a rule. Two options:
1. **Name rule.** Property tests move to `<thing>.props.test.ts` files. This is the clearest rule, but it moves tests and changes what `test:engine` runs.
2. **Switch in a setup file.** An environment variable makes `fc.assert` do nothing, so the property tests pass without checking and kill no mutants. The files stay as they are.

Option 2 changes no test. It cannot switch off a property that reaches fast-check by another route than `fc.assert`. Task 30 tries option 2 first and counts the property tests it did not switch off. If any remain, task 31 does option 1. **Unverified:** that every property test calls `fc.assert` directly.

**Timebox (owner, 2026-11-27).** The owner approved both packages, dev only. If Stryker does not run against `src/engine/` with this TypeScript and Vitest after one attempt plus one fix (for example dropping the TypeScript checker plugin), the work stops. The journal records exactly what failed and task 30 is marked "attempted, not working". Nothing is patched around it.
**Three runs.** Stryker builds the mutant list from the code, not the tests, so the three runs see the same mutants. The report compares kill sets: examples only, properties only, all. "Killed only by properties" is the set killed by the properties run and not by the examples run.

**Report.** `docs/mutation-report.md` is written by a script from Stryker's JSON report, so the numbers are not typed by hand. `reports/` goes in `.gitignore`. The report adds a triage table for the survivors, which a person fills in.

**What it will not show.** A mutation score is about these tests on this code at this commit. It does not say the code is right. Mutants in dead code show up as survivors and need triage.

**Unverified.**
- That Stryker 10.1.1 works with TypeScript 7.0.2 and `erasableSyntaxOnly`. If mutants are not type-checked, invalid ones show up as errors, not as compile-error results.
- That the vitest runner works with Vitest 5.1.1. The peer range says yes. No run was made.
- Run time. Per-test coverage should let each mutant run only the tests that reach it.

**Built (2026-11-28).** `npm run mutate` is `scripts/mutate.ts`: one Vitest run that records the property tests, three Stryker runs (all, examples, properties), then `scripts/mutation-report.ts`, which writes `docs/mutation-report.md` from the JSON in `reports/mutation/` (ignored by git). It is in neither `npm test` nor the deploy workflow. What the spike and the run settled:
- **Stryker and TypeScript 7.** Stryker core calls `ts.parseConfigFileTextToJson`, which TypeScript 7 does not have, so the first run stopped before any mutant. `tsconfigFile` in `stryker.config.json` names a file that does not exist, so the step finds nothing to rewrite. The tests run through Vitest, which does not need it. No checker plugin is installed.
- **The split rule (option 2, with one change).** `test/setup/properties.ts` makes `fc.assert` do nothing under `SEXTON_NO_PROPERTIES=1`. One test reached fast-check through `fc.sample`. It now goes through `fc.assert` (and is skipped under the switch), and `test/mutation-split.test.ts` fails if any test file uses another fast-check runner or has more `fc.property` than `fc.assert`. So option 1 (moving tests) was not needed. The properties run skips every test not on the list of tests that call `fc.assert`; the list comes from the recording run. A test that holds both an example check and a property counts as a property test there.
- **Which tests run.** Only the engine tests: files that import `src/engine/` and from the UI at most `copy.ts` and `register.ts` (`engineTestFiles` in `vitest.config.ts`). A mutant that any test reaches while its file loads is "static" and must run every test. With all 924 tests the first run did not finish in 35 minutes, and 14 files of 240 tests take about 15 to 25 minutes per run. The scores are therefore about the engine tests, not the UI tests. `test/power.test.ts` is out of the run, because it compares the bundled power with a fresh build from `src/`.
- **What the score is.** Killed or timed out, over killed, timed out, survived and not covered.
## 14. Kiro power (R17)

**Format, checked on 2026-11-27** at https://kiro.dev/docs/powers/ and https://kiro.dev/docs/powers/create/ (both opened). A power is a directory with a required `plugin.json` (`$schema`, `name`, `version`, `description`, `author.name`, `keywords`; optional `homepage`, `repository`, `license`), optional `skills/<name>/SKILL.md` (front matter `name` and `description`; optional `scripts/` and `references/`) and an optional `mcp.json` (`mcpServers` with `type`, `command`, `args`, `env`). Kiro namespaces the MCP server names on install. A power can be imported from a folder or a GitHub URL, and can live in a folder of a repository.

**Layout.** `power/sexton/` with:
- `plugin.json`: name `sexton`, keywords such as `geostationary`, `GEO graveyard`, `IADC`, `satellite disposal` and `space debris`. Task 32 settles the list.
- `skills/read-a-verdict/`, `skills/write-in-sextons-words/` and `skills/refresh-the-snapshot/`. The first two hold the rules of language.md and the verdict table (2.7) as references. The third tells a person how to run `scripts/snapshot.ts`. It does not run it.
- `mcp.json` that starts the server, and `server/` with the bundled server and a copy of `register.json`.

**The server is the hard part.** The MCP server imports `src/engine`, `src/ui` and `scripts/` files, and needs `@modelcontextprotocol/sdk` and `zod`. An installed power has none of those. Options:
1. **Bundle** the server to one `.mjs` file with Vite's SSR build. Vite is already a dependency, so nothing new.
2. **Point at the repository** (`node scripts/mcp/server.ts` from a clone). It works only inside a clone.

Option 1 is the plan. `scripts/build-power.ts` writes `power/sexton/server/server.mjs` and `register.json`. A test fails if either is out of date (R17.5).

**Unverified.**
- That Vite SSR can bundle the MCP SDK into one file that runs under `node` on its own.
- How `command` and `args` paths resolve for an installed power (against the power directory or the workspace). The docs page shows `npx` only.
- Whether `autoApprove`, used in `.kiro/settings/mcp.json` today, is allowed in a power's `mcp.json`. The docs page does not list it. Without it, each tool call asks for approval.
- Whether a power can carry steering or hooks. The docs list manifest, skills and MCP only, so R17.9 leaves them out.
- Whether the installer has Node 24, which the server needs (`engines.node >= 24`). The power's description says so.
- Which Kiro versions install powers. The docs page's version table is unclear, so the install test records the version used.
**Built (2026-11-27).** The power is `powers/sexton/` (not `power/`): `plugin.json`, `mcp.json`, `skills/sexton-verdicts/SKILL.md`, and the server and data it carries (`server/sexton-mcp.mjs`, `server/THIRD_PARTY_LICENSES.txt`, `data/register.json`, `data/cases/`). Checked on 2026-11-27 against https://kiro.dev/docs/powers/create/ (page updated 8 October 2026) and the Agent Plugins 1.0.0 specification and schema (agent-plugins.org, the agentplugins/agent-plugins-spec repository). Settled by reading them, and then by a test:
- **Paths.** The specification says `command` is a bare name or a `./` path and is not expanded, that `args`, `env` values and `cwd` expand `${PLUGIN_ROOT}` and `${PLUGIN_DATA}`, and that `cwd` defaults to the plugin root. So `mcp.json` runs `node` with `${PLUGIN_ROOT}/server/sexton-mcp.mjs --register ${PLUGIN_ROOT}/data/register.json --cases ${PLUGIN_ROOT}/data/cases`. `test/power.test.ts` copies the power to a folder outside the repository (with spaces in its name), expands the placeholders itself, starts the server over stdio with the MCP SDK's client and gets answers, also from another working directory. How Kiro itself resolves them is not tested here: the install check (task 34) is the owner's.
- **autoApprove.** Not allowed. The MCP schema's stdio server is closed (`additionalProperties: false`, fields `type`, `command`, `args`, `env`, `cwd`), and the specification says an unknown field makes that server entry invalid. So the power has none; the workspace's own `.kiro/settings/mcp.json` keeps its `autoApprove`. Whether Kiro has its own place for approvals in a power (the specification's `extensions` field is client-defined) is not documented, and nothing was added.
- **A fifth tool.** The question "What is Intelsat's disposal record?" needs the parish register, which the four tools cannot give. `parish(name, kind?)` was added to the server (read-only, same annotations), with the same assumptions, data age and limits as the pages. The workspace's `autoApprove` list was not changed.
- **Bundle.** `node scripts/build-power.ts` bundles the server with Vite's SSR build (790 kB, unminified), copies the register and the case files, and writes the licence notices of the eight packages inside it. `--check` and a test fail when any of it is out of date.
- **Skill.** From language.md: verdict word with assumptions and data age, never a bare yes or no, no judging words, no retirement dates, no ranking, no operator worked out from a name, and the near-GEO limit. It does not list the banned stems, because `powers/` is scanned by the language check.

## 15. Hook evidence (R18)

**Where things stand** (from `docs/kiro-journal.md`: "Agent hooks" and the 2026-11-23 line for S1). The repository has three hook files with four hooks:

| File | Hook | State in the journal |
| --- | --- | --- |
| `census-on-raw-data.json` | Census on raw data created | Not seen. The files under `data/raw/` were made with shell commands. |
| `census-on-raw-data.json` | Census on raw data changed | Not seen. |
| `engine-tests-on-save.json` | Engine tests on save | Not seen. No recorded save in `src/engine/` after the hooks were enabled. |
| `language-check-on-save.json` | Language check on save | Seen on 2026-11-23: the chat UI showed "Run Command Hook — Language check on save", and Kiro's log has two `ContextualHookInvoked` entries. The result did not reach the agent, so its output was not quoted. |

This is the starting point for task 35. The journal's existing table (trigger, matcher and command of each hook) stays. The evidence table goes next to it.

**Evidence table.** Columns: file, hook, date, Kiro client and version, the action that triggered it, where it was seen, the output quoted exactly, and the state ("seen" or "not yet seen"). A failing run gets its own row.

**How to trigger each hook.** With the agent's file-save and file-create tools, never a shell command. The journal records that shell writes did not fire the hooks, and the hooks docs (opened 2026-11-27, https://kiro.dev/docs/hooks/) describe agent saves.
- Language check: for the failing run, save a scratch file in `docs/` that holds a banned stem, then delete it in the same task.
- Engine tests: a no-change save in `src/engine/` for the passing run. For the failing run, a temporary change that a test catches, then revert it in the same task. Neither is committed.
- Census: create and save a scratch file under `data/raw/`. The hook runs `npm run census`, which rewrites the README block, so check `git diff README.md` afterwards and restore it if it changed.

**The guard.** `test/hook-evidence.test.ts` reads `.kiro/hooks/*.json` and the evidence table and applies R18.5. It runs no hook, so it needs no Kiro.

**Unverified.**
- Whether a hook's output reaches the agent. On 2026-11-23 it did not. The hooks docs say a command hook receives session context on STDIN and say nothing about output returning. "Seen" may have to rest on the chat UI and the Kiro log. R18.2 allows that.
- Whether a file saved by the person in the editor fires a `PostFileSave` hook. The docs example describes saves by the agent. Not tested.
- Whether the log entry names the hook that fired. The journal does not record it.
