# Mutation report

Written by `scripts/mutation-report.ts` from Stryker's JSON reports on 2026-11-28, with the working tree at commit ecf5506. Do not edit by hand: the survivor notes come from `docs/mutation-triage.json`.

A mutation score says how many small changes to `src/engine/` these tests notice. It is about these tests on this code. It does not say the code is right. A mutant in dead code survives and needs a person to read it. Stryker 10.1.1 with the Vitest runner, Vitest 5.1.1, TypeScript 7.0.2, Node 24.

## Three runs

The three runs see the same mutants. **All**: every test. **Examples**: `fc.assert` does nothing (`test/setup/properties.ts`), so the property tests kill nothing. **Properties**: only the tests that call `fc.assert` run. A test that holds both example checks and a property counts as a property test in the properties run.

## Score per file

Score = killed or timed out, over killed, timed out, survived and not covered. Compile errors, runtime errors and ignored mutants are left out.

| File | Mutants | Score, all (before) | Score, all | Examples only | Properties only |
| --- | ---: | ---: | ---: | ---: | ---: |
| `src/engine/causes.ts` | 80 | 81.25% | 92.50% | 92.50% | 35.90% |
| `src/engine/census.ts` | 83 | 86.75% | 93.98% | 93.98% | 54.88% |
| `src/engine/classify.ts` | 103 | 100.00% | 100.00% | 100.00% | 53.40% |
| `src/engine/csv.ts` | 185 | 77.72% | 90.81% | 90.76% | 45.95% |
| `src/engine/engine.ts` | 58 | 72.41% | 89.66% | 89.66% | 10.34% |
| `src/engine/gp.ts` | 102 | 81.37% | 85.29% | 84.31% | 40.20% |
| `src/engine/gpz-table.ts` | 211 | 63.51% | 80.57% | 80.09% | 6.16% |
| `src/engine/headline.ts` | 78 | 92.31% | 97.44% | 97.44% | 43.59% |
| `src/engine/merge.ts` | 217 | 89.86% | 89.86% | 89.86% | 27.04% |
| `src/engine/operator-coverage.ts` | 21 | 95.24% | 95.24% | 95.24% | 71.43% |
| `src/engine/operator-owners.ts` | 10 | 0.00% | 100.00% | 100.00% | 0.00% |
| `src/engine/orbit.ts` | 28 | 89.29% | 100.00% | 100.00% | 64.29% |
| `src/engine/parish.ts` | 188 | 49.12% | 86.86% | 86.86% | 14.04% |
| `src/engine/satcat.ts` | 148 | 87.84% | 88.51% | 88.51% | 5.41% |
| `src/engine/values.ts` | 110 | 78.18% | 94.55% | 93.64% | 40.91% |
| **All of `src/engine/`** | 1622 | 78.18% | 89.99% | 89.80% | 29.73% |

"Before" is the run at commit ecf5506, before the tests added for the survivors below. Its total counts every mutant once.

## Who kills what

Over the mutants the all run counts (killed, timed out, survived or not covered):

| Killed by | Mutants |
| --- | ---: |
| both the examples and the properties | 467 |
| the examples only | 977 |
| **the properties only** | 3 |
| only a test that is in neither run alone | 1 |
| no test (survivors) | 161 |

"Killed only by the properties" is the set the properties run kills and the examples run does not. A test that is in neither run alone is one that needs both an example check and a property in the same test.

## Survivors and triage

161 survivors in the all run: 29 equivalent mutants, 132 open (each note says whether it is a real gap), 0 gaps closed by a test, 0 not triaged. Tests in test/mutation-gaps.test.ts that killed a baseline survivor: 10.

A real gap gets a test that kills it, or is listed as open. An equivalent mutant changes the code without changing what it does; the note says why. Adding tests stopped after 10, so the real gaps still listed are open. The tests that killed baseline survivors are in the next section.

| File and line | Mutator | Replacement | Status | Triage | Note |
| --- | --- | --- | --- | --- | --- |
| `src/engine/causes.ts:61` | ConditionalExpression | `true` | survived | equivalent | A record with no verdict has no verdict word, so it is not "unquiet" without the check on the verdict. |
| `src/engine/causes.ts:18` | MethodExpression | `l` | survived | open | Real gap, not tested after the first 10 tests: a cause line with leading space is not tried. |
| `src/engine/causes.ts:21` | MethodExpression | `lines[i]!` | survived | open | Real gap, not tested after the first 10 tests: a cause line with leading space is not tried. |
| `src/engine/causes.ts:23` | Regex | `/^Cause category:\s*(.+)/` | survived | equivalent | The line is already trimmed and split on line breaks, so the pattern end "$" adds nothing. |
| `src/engine/causes.ts:25` | MethodExpression | `m[1]!` | survived | equivalent | The line is trimmed, and "\s*" takes leading space, so m[1] has no space to trim. |
| `src/engine/causes.ts:37` | ConditionalExpression | `true` | survived | equivalent | A record with no verdict has no era, and undefined is not null, so the filter drops it without the check on the verdict. |
| `src/engine/census.ts:71` | EqualityOperator | `a <= b` | survived | open | Real gap, not tested after the first 10 tests: the order of the keys of the owner counts is not checked. |
| `src/engine/census.ts:71` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the order of the keys of the owner counts is not checked. |
| `src/engine/census.ts:71` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the order of the keys of the owner counts is not checked. |
| `src/engine/census.ts:71` | EqualityOperator | `a >= b` | survived | open | Real gap, not tested after the first 10 tests: the order of the keys of the owner counts is not checked. |
| `src/engine/census.ts:71` | EqualityOperator | `a <= b` | survived | open | Real gap, not tested after the first 10 tests: the order of the keys of the owner counts is not checked. |
| `src/engine/csv.ts:139` | BlockStatement | `{}` | not covered | open | Builds the text of the rejection for an unexpected exception. No test makes the code throw, so none reads this text. |
| `src/engine/csv.ts:140` | ObjectLiteral | `{}` | not covered | open | Builds the text of the rejection for an unexpected exception. No test makes the code throw, so none reads this text. |
| `src/engine/csv.ts:140` | StringLiteral | `''` | not covered | open | Builds the text of the rejection for an unexpected exception. No test makes the code throw, so none reads this text. |
| `src/engine/csv.ts:28` | ConditionalExpression | `true` | survived | equivalent | A row whose first field is empty and which has one field has no comma and no other text, so "fields.length === 1" and raw.trim() add nothing to the other tests. |
| `src/engine/csv.ts:28` | MethodExpression | `raw` | survived | equivalent | A row whose first field is empty and which has one field has no comma and no other text, so "fields.length === 1" and raw.trim() add nothing to the other tests. |
| `src/engine/csv.ts:122` | EqualityOperator | `item.line <= current.line` | survived | equivalent | Two candidates never share a line number. |
| `src/engine/csv.ts:136` | EqualityOperator | `a.reason <= b.reason` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:136` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:136` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:136` | EqualityOperator | `a.reason >= b.reason` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:136` | EqualityOperator | `a.reason <= b.reason` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:28` | ConditionalExpression | `true` | survived | equivalent | A row whose first field is empty and which has one field has no comma and no other text, so "fields.length === 1" and raw.trim() add nothing to the other tests. |
| `src/engine/csv.ts:56` | BooleanLiteral | `true` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:65` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:71` | BooleanLiteral | `true` | survived | open | Real gap, not tested after the first 10 tests: the CSV reader and rejection sort are checked on a few inputs only. |
| `src/engine/csv.ts:75` | ConditionalExpression | `true` | survived | equivalent | At rowStart = text.length the row is empty and the blank-row test skips it. |
| `src/engine/csv.ts:75` | EqualityOperator | `rowStart <= text.length` | survived | equivalent | At rowStart = text.length the row is empty and the blank-row test skips it. |
| `src/engine/engine.ts:68` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/engine.ts:69` | StringLiteral | `''` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/engine.ts:70` | ArrayDeclaration | `[]` | not covered | open | Real gap, not tested after the first 10 tests. |
| `src/engine/engine.ts:70` | ObjectLiteral | `{}` | not covered | open | Real gap, not tested after the first 10 tests. |
| `src/engine/engine.ts:37` | ObjectLiteral | `{}` | survived | open | Real gap, not tested after the first 10 tests. |
| `src/engine/engine.ts:54` | ArrayDeclaration | `["Stryker was here"]` | survived | open | Real gap, not tested after the first 10 tests. |
| `src/engine/gp.ts:39` | StringLiteral | `"Stryker was here!"` | not covered | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:52` | StringLiteral | `""` | not covered | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:89` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:90` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:101` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:102` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:102` | ArrayDeclaration | `["Stryker was here"]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:102` | ArrayDeclaration | `[]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gp.ts:72` | ArrayDeclaration | `["Stryker was here"]` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:72` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:97` | EqualityOperator | `a.epoch >= b.epoch` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:97` | EqualityOperator | `a.raw <= b.raw` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:39` | MethodExpression | `row.fields[col[name]!] ?? ''` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:52` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gp.ts:72` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the GP parser messages and tie-break are not pinned. |
| `src/engine/gpz-table.ts:125` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:126` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:132` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:133` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:133` | ArrayDeclaration | `["Stryker was here"]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:133` | ArrayDeclaration | `[]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/gpz-table.ts:26` | ArrayDeclaration | `["Stryker was here"]` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:130` | EqualityOperator | `a.raw <= b.raw` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:33` | EqualityOperator | `i <= html.length` | survived | equivalent | At i = html.length, indexOf finds no "<" and the loop ends with the same text. |
| `src/engine/gpz-table.ts:35` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:35` | EqualityOperator | `open <= 0` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:36` | MethodExpression | `html` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:39` | MethodExpression | `html` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:40` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:41` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:41` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:41` | EqualityOperator | `close <= 0` | survived | equivalent | close is the index of ">" after a "<", so it is at least 1. |
| `src/engine/gpz-table.ts:41` | EqualityOperator | `close >= 0` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:42` | ArithmeticOperator | `close - 1` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:44` | MethodExpression | `out.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:44` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:44` | Regex | `/\s/g` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:53` | EqualityOperator | `i <= chunk.length` | survived | equivalent | At i = chunk.length, indexOf finds no tag and the loop ends the same way. |
| `src/engine/gpz-table.ts:57` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:57` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:57` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:57` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:62` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:62` | EqualityOperator | `gt <= 0` | survived | equivalent | gt is the index of ">" after a tag start, so it is at least 1. |
| `src/engine/gpz-table.ts:64` | EqualityOperator | `end <= 0` | survived | equivalent | end is found after gt, so it is at least 2. |
| `src/engine/gpz-table.ts:75` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:76` | EqualityOperator | `headEnd <= 0` | survived | equivalent | "</thead>" cannot start where "<thead" starts, so headEnd is at least 1. |
| `src/engine/gpz-table.ts:84` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:85` | EqualityOperator | `bodyStart <= 0` | survived | equivalent | bodyStart is searched from headEnd, which is at least 1. |
| `src/engine/gpz-table.ts:85` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:86` | EqualityOperator | `bodyEnd <= 0` | survived | equivalent | bodyEnd is found after bodyStart, so it is at least 1. |
| `src/engine/gpz-table.ts:98` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:98` | EqualityOperator | `k + 1 <= starts.length` | survived | equivalent | For the last row starts[k + 1] is undefined, and slice(start, undefined) reads to the end, as body.length does. |
| `src/engine/gpz-table.ts:98` | ArithmeticOperator | `k - 1` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/gpz-table.ts:101` | EqualityOperator | `p <= absolute` | survived | equivalent | html[absolute] is the "<" of a row tag, never a newline, so counting it changes nothing. |
| `src/engine/gpz-table.ts:103` | MethodExpression | `body.slice(start, end)` | survived | open | Real gap, not tested after the first 10 tests: the status-table scan is checked on a few inputs, not on a tag at the very start, an unclosed tag, or identical duplicate rows. |
| `src/engine/headline.ts:90` | ArithmeticOperator | `r.qKm + u` | survived | equivalent | The lower bound counts buried only; "buried" needs a high perigee, and q is not below p, so q ± u never decides fallen there. |
| `src/engine/headline.ts:91` | ArithmeticOperator | `r.qKm - u` | survived | equivalent | The upper bound counts buried or uncertain, which need a high perigee. q is not below p, so q ± u never turns them into fallen. |
| `src/engine/merge.ts:168` | StringLiteral | `"Stryker was here!"` | not covered | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:174` | StringLiteral | `"Stryker was here!"` | not covered | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:56` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:56` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:56` | EqualityOperator | `kind !== 'living payload'` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:56` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:57` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:57` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:57` | EqualityOperator | `kind !== 'rocket body'` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:57` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:58` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:58` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:58` | EqualityOperator | `kind !== 'debris'` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:58` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:72` | ConditionalExpression | `true` | survived | equivalent | The perigee is never above the apogee, so a failing apogee test is already caught by the perigee test. |
| `src/engine/merge.ts:79` | Regex | `/^(\d{4})-\d{3}[A-Z]*/` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:79` | Regex | `/(\d{4})-\d{3}[A-Z]*$/` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:75` | ConditionalExpression | `true` | survived | equivalent | The perigee is never above the apogee, so a failing upper perigee test is already caught by the apogee test. |
| `src/engine/merge.ts:79` | Regex | `/^(\d{4})-\d{3}[A-Z]$/` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:93` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:168` | OptionalChaining | `g.intlDes` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/merge.ts:174` | OptionalChaining | `g.name` | survived | open | Real gap, not tested after the first 10 tests: the object-type lookup, the designator pattern and the name and designator fallbacks are not pinned. |
| `src/engine/operator-coverage.ts:7` | ConditionalExpression | `true` | survived | equivalent | A record with no verdict has no era, and undefined is not null, so isPostRule is false without the check on the verdict. |
| `src/engine/parish.ts:111` | ConditionalExpression | `true` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | ConditionalExpression | `false` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | EqualityOperator | `a.key <= b.key` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | EqualityOperator | `a.key >= b.key` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | UnaryOperator | `+1` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | ConditionalExpression | `true` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | ConditionalExpression | `false` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | EqualityOperator | `a.key >= b.key` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | EqualityOperator | `a.key <= b.key` | not covered | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:24` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:23` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:24` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:95` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:95` | EqualityOperator | `e <= first` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:96` | EqualityOperator | `e >= last` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:100` | LogicalOperator | `first === null && last === null` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:100` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:100` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:14` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/parish.ts:111` | EqualityOperator | `x <= y` | survived | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:111` | EqualityOperator | `x >= y` | survived | open | Real gap, not tested after the first 10 tests. The report calls these mutants not covered, although the group list is built in test/parish.test.ts; the reason is not known. |
| `src/engine/parish.ts:123` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: a group of one kind with a record of the other, ties in the epoch range and the group order are not pinned. |
| `src/engine/satcat.ts:55` | StringLiteral | `"Stryker was here!"` | not covered | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:76` | StringLiteral | `""` | not covered | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:128` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:129` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:135` | BlockStatement | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:136` | ObjectLiteral | `{}` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:136` | ArrayDeclaration | `["Stryker was here"]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:136` | ArrayDeclaration | `[]` | not covered | open | A defensive catch around code that does not throw on any input the tests can build. No test makes it run. |
| `src/engine/satcat.ts:105` | BlockStatement | `{}` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:106` | StringLiteral | `""` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:106` | ArrayDeclaration | `["Stryker was here"]` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:55` | MethodExpression | `row.fields[col[name]!] ?? ''` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:76` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:80` | EqualityOperator | `e <= 1` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:80` | ConditionalExpression | `true` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:105` | ConditionalExpression | `false` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/satcat.ts:133` | EqualityOperator | `a.raw <= b.raw` | survived | open | Real gap, not tested after the first 10 tests: the SATCAT parser messages, bounds and tie-break are not pinned. |
| `src/engine/values.ts:6` | Regex | `/^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d+)$/` | survived | open | Real gap, not tested after the first 10 tests: a date-time with no fraction, and a number with spaces around it, are not tried. |
| `src/engine/values.ts:10` | MethodExpression | `text` | survived | open | Real gap, not tested after the first 10 tests: a date-time with no fraction, and a number with spaces around it, are not tried. |
| `src/engine/values.ts:25` | ConditionalExpression | `false` | survived | equivalent | A month of 0 or 13 or more reads days[month - 1] as undefined, and "day <= undefined" is false, so it is rejected anyway. |
| `src/engine/values.ts:25` | LogicalOperator | `month < 1 && month > 12` | survived | equivalent | A month of 0 or 13 or more reads days[month - 1] as undefined, and "day <= undefined" is false, so it is rejected anyway. |
| `src/engine/values.ts:25` | ConditionalExpression | `false` | survived | equivalent | A month of 0 or 13 or more reads days[month - 1] as undefined, and "day <= undefined" is false, so it is rejected anyway. |
| `src/engine/values.ts:25` | ConditionalExpression | `false` | survived | equivalent | A month of 0 or 13 or more reads days[month - 1] as undefined, and "day <= undefined" is false, so it is rejected anyway. |

## Survivors killed since the baseline

350 mutants survived in the baseline run (commit ecf5506). 189 of them are killed now. Tests that killed them, with how many of those mutants each one killed (a mutant can be killed by more than one test):

| Test | Baseline survivors killed |
| --- | ---: |
| mutation-gaps.test.ts > tests added after the first mutation run > parish.ts: the counts of a group, its three launch-era parts, its causes, its GP epoch range and its order | 64 |
| mutation-gaps.test.ts > tests added after the first mutation run > gpz-table.ts: header, body and tag handling of the status table, and its rejection texts | 35 |
| mutation-gaps.test.ts > tests added after the first mutation run > csv.ts: CRLF, blank lines, header names, duplicate tie-breaks and the order of rejections | 24 |
| mutation-gaps.test.ts > tests added after the first mutation run > values.ts: numbers, integers and dates are matched whole, with an optional exponent sign and real calendar days | 18 |
| mutation-gaps.test.ts > tests added after the first mutation run > engine.ts: rejections from SATCAT, GP and the status table are all kept, and a source that is absent adds none | 14 |
| mutation-gaps.test.ts > tests added after the first mutation run > operator-owners.ts: Intelsat maps to ITSO and back, and nothing else maps | 10 |
| mutation-gaps.test.ts > tests added after the first mutation run > causes.ts: the cause line is read from the # Cause section only, whole line, and the story group is in NORAD order | 9 |
| mutation-gaps.test.ts > tests added after the first mutation run > census.ts: the six verdict names, in the order the register shows them | 6 |
| mutation-gaps.test.ts > tests added after the first mutation run > headline.ts: the disposal rate counts each verdict and each borderline payload once | 4 |
| mutation-gaps.test.ts > tests added after the first mutation run > orbit.ts: the semi-major axis is the mean altitude plus the Earth radius | 3 |
| invariants.test.ts > the CSV path and the JSON register agree > property: a GP CSV row classifies like the same mean motion and eccentricity given directly | 1 |

## Not counted

13 mutants in the all run were not counted (compile errors, runtime errors or ignored).

