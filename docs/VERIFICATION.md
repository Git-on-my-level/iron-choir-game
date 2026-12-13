# Verification · IRON CHOIR

## Branch handoff · 1.2.0-playtest.7

[Feeding frenzy](playtests/2026-12-12-frenzy.md) passed 1,150 checks across 77 suites with browser navigation, strict type checking and 62 contract checks. The separate offline Chromium drill passed. Both archive entry points match the tested HTML. The [gate report](playtests/frenzy/check.json) records the source and HTML hashes. The [offline drill report](playtests/frenzy/practice.json) records the separate practice hash. The branch now tracks this build in `PLAY.html` and `dist/`. Earlier notes describe the state at each playtest.

## Private preview · 1.2.0-playtest.6

[Spring back](playtests/2026-12-12-spring.md) passed 1,146 checks and a separate offline Chromium practice run. The private folder contains the gate report and checksums. The root HTML remains unchanged.

## Private preview · 1.2.0-playtest.5

[Tide](playtests/2026-12-12-tide.md) includes an eight-pair collision comparison, full private build checks, four-ship practice coverage and review of a sampled flight export. Compare artifacts with the SHA-256 values for the private preview. The root HTML remains an earlier distribution.

## Private preview · 1.2.0-playtest.4

The [Crosswinds report](playtests/2026-12-12-crosswinds.md) covers the separate preview directory, paired playthroughs, reference replays, earlier failures and browser captures. Match evidence against the candidate in that directory. Generated files at the checkout root still describe the earlier distribution.

## Private preview · 1.2.0-playtest.3

[Clear signals](playtests/2026-12-12-clear-signals.md) covers the new and legacy journals, mixed deck inventories, shield sharing, editable ship plans, dialogue and route checks. Verify the fingerprint and archive hashes against the isolated preview. The root HTML and manifest still describe an earlier build.

## Private preview · 1.2.0-playtest.2

[Flight log](playtests/2026-12-12-flight-log.md) identifies the isolated build, navigation reconstruction, carrier tests and browser coverage. The repository-root HTML, manifest and published files remain at their previous revisions.

## Previous playtest · 1.2.0-playtest.1

See [Visible choices](playtests/2026-12-12-visible-choices.md) for the candidate hash, explicit assisted fixtures, failure and correction, deployment checks and actual movement trials. The 1.1 evidence below is historical.

The [build](../dist/build.json) identifies source and standalone HTML by SHA-256. The [release playtest record](playtests/2026-12-12-tempered.md) links the corresponding runs and captures. The starting point was [1.0.0](playtests/2026-12-11-returning-call.md), following the earlier verification of Keystone, Drift and Command Deck. Committed files in `test-results/` are historical snapshots. Use the workflow artifacts for current results.

## Verify a release

1. Compare `PLAY.html` with `dist/index.html`. Check the two hashes in `dist/build.json` against the validation report, the natural replays, the preview report and the release receipt. Use [the test procedures](TESTING.md) to reproduce the measurements.
2. Check the [mechanics and rendering gate](../.github/workflows/check.yml) and its `validation-evidence` artifact. Require `gate: true`, a normal browser pass, a source-only reproduction and successful unassisted scenarios. Inspect `voyage-screens` for both large and compact views. The menu checks inject damage for the helm and repair fixtures and use assisted outcomes. `voyage-live/report.json` records actual 1× play and reload from the offline ZIP.
3. Review all five groups of [voyage studies](../.github/workflows/voyage.yml), including incomplete runs and defeats. Match the `measurements` artifact to the build and confirm all 162 trials are accounted for. Check the separate `growth-*` artifacts for the 30 pairs that compare upgrades with refits. The independent `natural-voyage-replays` artifact has two full offline Chromium playthroughs per seat. Verify nine wins in each replay and identical measurements within the same browser. Different engines can resolve a long battle differently. Do not add together repeated runs and distinct trials.
4. Check the [packaged launch jobs](../.github/workflows/package-platforms.yml), including both `launch-firefox` and `launch-webkit`. These use Linux automation builds. The full Chromium runs remain the best-tested target.
5. The [preview job](../.github/workflows/preview.yml) records real fights, renders the game's synthesizer on an offline audio clock, encodes a trailer and decodes it again. Inspect the overview and listen before publishing. Follow [the distribution checks](PUBLISHING.md) for all files, including the root-level HTML inside each archive.
6. Check the [release audit](../.github/workflows/release-audit.yml) for the release build. Trigger it manually for a candidate if it did not run on push. The `fitting-sweep` reports must cover the full hull × weapon × utility matrix and the starter, escort and recruitment workshop sweep. In `damage-and-natural`, compare the two assisted damage repeats across step batches separately from the unassisted Glass and Iron battle. Match each report to the release fingerprint.

## Earlier modes and core contracts

- `npm run check` runs the strict build, captain examples, mechanics, integration and real file and HTTP rendering checks. Rendering includes negative controls and intentional recovery faults.
- `python3 tests/first_command_browser.py` plays through the offline tour and campaign, checks order previews and aftermath, and verifies that campaign outcomes preserve tour progress. It uses fixed steps, direct selection helpers and separate assisted transitions.
- `python3 tests/drift_browser.py` checks a pinned Foundry duel, a paused right-click order, shot-driven rock fracture, and safe versus exposed hulls. These use assisted placement. The mineral trial lowers the rock to one HP and checks for zero hostile contacts before firing.
- `python3 tests/command_deck_browser.py` exercises Ram targeting, cancellation, comparison pauses, specialist orders, all three helm trials, skill reuse, notes, a full three-win run and checkpoint reload. It drives the UI with a controlled clock and advances the long campaign battles using the game’s step API.
- The eight study scripts in [testing](TESTING.md) exercise the training route, campaign, maneuvers, pursuit, launches, new designs, skill activation and draft combinations. The release workflow also checks five unassisted scenarios for 60 simulated seconds or a declared result, runs `npm run verify:rebuild` and compares the committed build byte for byte.

See [v0.17](archive/v0.17/VERIFICATION.md) for earlier results. These tests cannot determine how a human will read a battle or establish balance across seeds.
