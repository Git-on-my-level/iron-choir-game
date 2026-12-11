# Verification · v0.15.0

The playable identity is in [dist/build.json](../dist/build.json). The [release study](playtests/2026-12-11-first-command.json) and [18 paired trials](playtests/2026-12-11-v015-orders.json) record the same source and standalone hashes. [Findings and limitations](playtests/2026-12-11-first-command.md) distinguish authored battles from controlled tests.

- A strict build and typecheck cover 57 TypeScript modules, five example captains, the SDK and extension restrictions.
- Twenty additional focused checks cover mission composition, checkpoint handling, damage carry, repair, budget, escort spacing, debrief attribution and objectives. They run under `npm run check` alongside the existing suites.
- The separate Chromium test `tests/first_command_browser.py` runs the actual offline artifact. It covers a natural opening, synthetic transition fixtures for wear, reload and budget controls, and a separate five-mission run through defeat, fleet change and victory. The natural sequence advances fixed ticks with the public browser stepping helper. It measures neither rendering throughput nor human response.
- The normal gate also requires file and localhost navigation, visible ship and contact pixels, negative rendering controls, console and runtime checks, and local bridge subprocess tests. CI compares emitted output to the committed game and performs the source-only rebuild probes.

See [Actions by revision](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) for the exact job results. Download the matching run’s `validation-evidence` artifact for `check.json`, `rendering.json`, `first-command/` screenshots, `first-command-study.json` and `release-rebuild.json`. A failed job can include previously tracked reports, so check the build hashes and job steps before citing a result.

The original [Keystone report](archive/v0.14/VERIFICATION.md) and tracked files under `test-results/` document earlier releases. They do not establish v0.15 acceptance. There has been no human playtest of this release as part of the automated verification.
