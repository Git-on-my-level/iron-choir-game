# Testing and evidence · The Returning Call

## Two ways to fly

Build once. Run the following from the repository root with Python, Playwright Chromium and Node 20 or newer. The three browser tests answer different questions.

```sh
python3 tests/voyage_browser.py
node tests/packaging.cjs
node scripts/package-game.cjs
python3 tests/package_browser.py
python3 tests/voyage_live.py
```

- `voyage_browser.py` uses a fixed browser clock. It checks the menus, flight controls, ship plans, fitting comparisons, both checkpoints, archive export and restore, terminal decisions and the escape route back to Sandbox. It **injects terminal flags** to visit hard-to-reach screens. Two other assisted cases cut a ship and fail its original engines to exercise helm transfer, and damage an escort to verify repair costs. It also checks that the training saves and synthetic worn-plate checkpoints produced by the previous preview survive.
- `package_browser.py` extracts and verifies both ZIPs. It plays the upload in an iframe served by a different local origin and opens the offline download on disk. It exercises real focus transfer and the animation loop. Set `IC_PACKAGE_ENGINE=firefox` or `webkit` to try the other Playwright browsers. All three block external HTTP and socket requests. Chromium and Firefox additionally emulate an offline connection for the disk run.
- `voyage_live.py` takes the extracted download through the first encounter in each seat at 1×. It uses normal clicks, key events and animation frames. The game decides the result. The test reads the saved decision before opening the debrief, leaves the impact visible for two seconds, then checks that the following chart survives reload. Frame intervals belong to that headless runner only.

The fast voyage suites in `npm run check` also run individually as `node tests/voyage.cjs`, `voyage-store.cjs`, `voyage-encounters.cjs`, `voyage-fits.cjs`, `voyage-diagrams.cjs`, `voyage-upgrades.cjs`, `voyage-hazards.cjs`, `flight-recorder.cjs` and `abilities.cjs` under `tests/`. They check the decision log, compatibility and physical handoff at the boundaries of the existing simulation.

## Reproduce two full voyages

These commands generate the featured trailer routes. Save the JSON in a fresh directory. To reproduce the release regression, download `growth-tern` and `voyages-watch` from the [balance workflow](../.github/workflows/voyage.yml) into a separate folder called `evidence`. Run `python3 tests/voyage_replay.py evidence --reference`. That command requires Tern with upgrades on the mixed route at 42 and Night Watch on the higher-risk route at 7104. It fails if either trace is missing or loses. Without `--reference`, the harness can select a successful trace per seat from a hand-picked folder.

```sh
mkdir -p test-results/featured
node scripts/voyage-helm-study.cjs --starter tern --seeds 42 --strategy mix --upgrades > test-results/featured/keys-tern-upgrades.json
node scripts/voyage-study.cjs --mode admiral --starter watch --seeds 7104 --strategy brave > test-results/featured/watch-brave.json
python3 tests/voyage_replay.py test-results/featured --reference
python3 tests/store_kit.py test-results/voyage-replay
```

The two independent Chromium contexts for each seat must agree on the battle measurements and complete all nine jumps. Check the report for any differences from Node. The harness sends held-key changes, activates skills, issues fleet orders, clicks the chart and chooses salvage. Batching the actual fixed ticks lets browser speed vary without granting a side extra actions. The test also reloads the archive and flies a newly unlocked carrier. It never sets a combat result. These runs give evidence of reachability and repeatability on that browser build.

For a balance pass, keep losses and incomplete trials. Compare identical seeds and policies across builds. `--strategy safe`, `brave` and `mix` change the route, the signal policy and the yard. `--archive` supplies a complete collection as a starting fixture. `--direct` adds deliberate group orders to Admiral. `--skirmish` in the held-key study crosses the line of fire and preserves the original battery and deck. The control scripts use the same player commands as the game. Post-battle diagnostics include readings that never feed the controls. Report combat time separately from elapsed human play time.

The additional `--battery` trials repeat those eight routes per earned Pilot ship. They use the shorter bank's reach, the salvo lead and the gun charge shown in the cockpit. They keep the original battery and utility and avoid swapping a fusion plant for a pulse bank. These policies change several choices together. They test viable ways to play a ship and cannot isolate the effect of a single fitting.

To audit the sample, download the 15 study folders from a single successful run. Preserve the artifact names. Run `python3 scripts/voyage-summary.py evidence/` with their parent directory as the argument. The tool rejects missing or duplicate trials, mismatched builds or study scripts, inconsistent tick totals and incomplete runs. It recomputes the `measurements` artifact, including wins by starter and policy, causes of defeat and exposure to each encounter. Times in that file are minimum, median and maximum winning combat seconds at 1×.

Separately, `growth-*` holds 30 pairs at seeds 42, 7104 and 1551680385. Compare the same starter and seed with the same controls and route policy. One policy chooses ordinary fittings. The other pursues workshop upgrades and can spend its remaining scrap on equipment or a recruit. A different ending may change later exposure, so compare the full outcome and the number of jumps as well as individual encounters.

`node scripts/audit-workshop.cjs` constructs the starting rosters, available recruits and every compatible single refit. It checks both ranks of each eligible upgrade, then stacks ranks to test pair activations, reserve conservation and the two helm keys in both modes. `--sample` covers Tern, Votive and Thorn. The browser tests use a synthetic old draft, a staged approach and a collision at equal and opposite starting speeds. Evasion, impact and reactor damage use the ordinary simulation. The layout checks include mouse and keyboard flagship changes from salvage, laptop and desktop footer placement and the second and fifth reward hands in full voyages.

See [the measured release runs](playtests/2026-12-12-tempered.md) and [publishing instructions](PUBLISHING.md).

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
