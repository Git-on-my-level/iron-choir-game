# Testing and evidence — v0.18 preview

## Command Deck

Run `node scripts/command-deck-study.cjs` after the build for four matched orders and nine helm variations. Run `node scripts/passage-study.cjs` for four draft routes. The comparison data includes build, runtime and script hashes. `python3 tests/command_deck_browser.py` captures the real offline playtest journey under `test-results/command-deck`. It uses game steps for longer battles and the normal animation loop for direct input and comparison timing. See [trial notes](playtests/2026-12-11-command-deck.md).

## Warm local gate

Node 20+, the vendored compiler, Python and an installed Playwright Chromium are sufficient. No runtime game account, cloud agent, model call, install or download occurs during the warm gate. Set up browser dependencies explicitly once (`requirements-test.txt`, then `playwright install chromium`). `CHROMIUM` and `PYTHON` select existing executables.

`npm run check` builds, strict-checks source/generated SDK/five captain examples/extension type fixtures, then runs mechanics and local MCP integration plus real shipping-HTML rendering. Child stages have explicit time bounds; evidence is cleared first. Core-only is diagnostic, not acceptance. Normal navigation mode requires both file and HTTP launch. The repository hook rejects the explicit managed exception.

A repeated validation exposed a clock-install/pause race before game load. The harness now installs its blank-page clock before the fixed epoch, pauses at that exact epoch, and asserts the epoch before gameplay. The failed evidence is retained under `test-results/v014-clock-race/`; no gameplay assertion was removed.

The browser tests require actual Canvas ship and enemy-contact pixels. Suppressing vessel drawing, suppressing contact drawing or painting a blank surface must make the same positive probes fail. Zero-layout startup, reveal, pause, resize, synthetic context loss, runtime-error recovery, selection, Foundry, scenario cards, live fire, living pulses, regenerative controls, carrier waypoints, support, report downloads and command boundaries remain covered. A HUD-only render is not a pass. PNGs are optional supplemental evidence (`IC_TEST_SCREENSHOTS=1`), never a substitute for assertions.

Run `python3 tests/first_command_browser.py` for the separate offline tour, order and campaign tests. After building, run `node scripts/blackwake-study.cjs` for the evacuation trials and `node scripts/helm-study.cjs` for the motion comparison. Run `node scripts/first-command-study.cjs` to record outcomes with stock captains. See [VERIFICATION.md](VERIFICATION.md). The tracked reports under `test-results/` are historical. For clean comparisons run in a disposable checkout.

Run `python3 tests/drift_browser.py` for comparisons, fire on terrain and storm exposure. Use `node scripts/pursuit-study.cjs` for the unassisted 49-second reproduction, `node scripts/decks-study.cjs` for controlled launches and `node scripts/drift-study.cjs` for 12 autonomous openings. The deck study accepts a built baseline directory as a positional argument. These scripts emit JSON to stdout. See [trial notes](playtests/2026-12-11-drift.md).

## Focused commands

```sh
npm run test:contracts       # existing dist; rebuild after source changes
npm run test:balance
npm run test:expansion
npm run test:core            # build + all non-browser suites; not a full gate
npm run lint:content         # existing dist catalog; build also validates it
```

`tests/contracts.cjs` covers malformed payloads, authority projection, bank-local energy, repeated work use, neural-cache transitions, fragment ownership, catalog negative controls, committed-state negative controls, deterministic witnesses and report isolation. `tests/contracts.types.ts` uses checked `@ts-expect-error` cases to make missing type restrictions fail compilation.

Retain all older physical/authority/fog/melee/carrier/scale tests. Their passing counts do not imply cost-balanced fleets or perfect AI. The exhaustive hull × weapon × utility audit is construction coverage, not every resulting behavior in every battlefield.

## Source-only publication audit

```sh
npm run verify:rebuild
```

The runner copies build inputs, not `dist` or `PLAY.html`, to a disposable directory. It compares all emitted JS, SDK/catalog/metadata and standalone bytes. It poisons old compiled output and verifies removal; injects invalid content, a TypeScript error and a source change during build; verifies publication refusal and preservation; adds/runs a new declarative operation without editing the simulation/union; and restores/reproduces the original output. Destructive probes never modify the active source tree. Evidence is `test-results/release-rebuild.json`.

## Recorded integration soaks

```sh
node scripts/soak.cjs --seconds=60 --scenarios=ebbandrend,counterpoint,carrier,glassandiron --seeds=42 --name=natural
node scripts/soak.cjs --seconds=20 --scenarios=duel,ebbandrend --mutate --repeat --name=faults
```

Options: integral `--seconds=1..600`, up to 12 uint32 `--seeds`, named authored `--scenarios`, bounded `--wall-ms`, safe output `--name`, explicit `--mutate` and optional `--repeat`. Defaults are 30 seconds, seed 42 and four representative operations. Each run samples `assertWorld()` once per simulated second and records canonical witnesses every ten seconds and at the end. The wall bound is checked after a one-second integration batch; it is not a separate hard process watchdog.

Ordinary mode makes no sandbox changes. Mutation mode records eligible interventions at 5s (tissue excision), 10s (disarm), and 15s (structural cut). If the battle ends or no eligible body survives, a later action is not fabricated. Repetition reruns the same seed and intervention schedule with 3-tick rather than 30-tick batches and compares witnesses. A run completes at its requested time or an actual declared end. Time-limited and failed runs stay incomplete; invariant failures save paths and, where serializable, a diagnostic state witness.

The report includes build identity, harness hash, runtime, CPU, inputs, metrics, checks, interventions and completion. These are deterministic integration studies on the current build/runtime, not FPS, portable replay, save/resume, or general balance proof. Async worker decisions are not exercised by these stock-captain soaks.

## Evidence separation

`test-results/v014-baseline/` contains v0.13 baseline probes, not current passes. Older `v010-*` through `v013-*` reports are historical studies. Only files explicitly named in current VERIFICATION.md support this release. Keep pilots/failures labeled. Do not overwrite a fast-gate report with an exhaustive study and then present the aggregate as a single run; the exhaustive runner now preserves the normal report separately.

Longer existing benchmark scripts remain available for fitted-cost studies, tactics and actual browser timing. Record configuration/hardware/sample window and include failed or aborted outcomes. Never equate requested 10× with achieved speed or headless ticks with display FPS.

## Handoff hook installation

`node tests/handoff-tools.cjs` is an optional Git-dependent packaging test, separate from the runtime gate. It verifies permission repair after archive extraction, actual Git invocation of the managed-mode rejection, preservation of an existing custom local hook path, and explicit refusal outside a repository. The current source archive preserves executable bits for `.githooks/pre-push` and `Start.command`; the installer also repairs the hook bit on POSIX systems. It changes no global Git settings.
