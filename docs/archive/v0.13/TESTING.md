# v0.13 verification additions

The full gate includes `tests/balance.cjs` and actual browser regeneration controls. Dedicated invariants cover empty-store baseline, independent work/mass, recharge delay and supply, same-phase brain loss, empty new glands, fragmented reserve ownership, recovery deadlines, authority, physical contact budgets/blockers, actual-work progress, backed conduits, hardware-derived fields and collision-receipt attribution. `benchmark-balance.cjs` records explicit fitted one-on-one costs and can load a supplied baseline via `IC_ENGINE`; it clears the replaced battle's bounds/chart. `benchmark-polish.cjs` runs ordinary operations with finite-state/store checks, role transitions and explicit completion flags. Set `IC_BENCH_SECONDS`, `IC_BENCH_SEED` (operations) and `IC_REPORT_PREFIX` for reproducible studies.

Current evidence lives in [VERIFICATION.md](VERIFICATION.md). Prior verification is archived by release; pilot/obsolete files must not be cited as final proof. Managed Chromium rendering is explicitly not normal file/HTTP transport acceptance; neither the gate nor hook silently skips that requirement.

# Testing and pre-push — v0.12

## One-time setup, then a warm offline gate

Node 20+ is sufficient for game/build/core work. TypeScript 5.8.3 is vendored. Browser tests use Python and pinned Playwright 1.57.0:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
```

On Linux, the browser may need OS libraries; Playwright's `install --with-deps chromium` is an explicit one-time setup, not part of the push gate. `CHROMIUM=/path/to/chromium` selects an existing compatible executable; `PYTHON` selects the interpreter. No LLM, credentials, external game server, GPU service or paid API is needed.

`npm run hooks:install` installs the hook via repository-local `core.hooksPath` and refuses to overwrite a different existing hooks path. The hook runs the full check and disallows managed-mode exceptions. The GitHub workflow is an included template that sets up dependencies before the gate, caches the browser, runs checks and uploads evidence. It has not been executed in this user's repository.

## What the gate does

Build strict TypeScript and both identical standalone artifacts. Strict-check all five SDK examples. Run at most two CPU-heavy mechanics test processes concurrently, then the scale, capital-combat, alien/carrier, assault, endurance, tactics, living, unit-AI and expansion suites, then a shipping-artifact browser session. Each mechanics child is bounded to 90 seconds; the real-browser stage is bounded to 180 seconds. PNG compression is optional (`IC_TEST_SCREENSHOTS=1`); actual pixel assertions and negative controls are always required. Failed evidence is not reused as a pass: suite reports are cleared at the beginning. Core-only diagnostics are explicitly marked as not a full gate.

Current suites are core, polish, foundations/content, scale, capitals, alien/carrier, assault, endurance, tactics, living, unit-AI, expansion, local MCP, and rendering. Exact current counts and measured duration appear in [VERIFICATION.md](VERIFICATION.md) and `test-results/check.json`. Normal navigation mode adds the actual localhost-delivery check to the explicit managed-mode evidence. These are selected regression contracts, not a mathematical proof of all possible battles.

### Render invariants that catch the original black-screen regression

The main probe compares actual Canvas pixels with ship drawing present and suppressed. Another independently checks enemy-contact pixels. A background, FPS counter, HUD or nonzero canvas alone is not a pass. Deliberately disabling vessel drawing, contact drawing, or painting the canvas black must fail the same positive probes. Minimap content is also sampled independently.

Lifecycle checks initialize the game at zero container dimensions, reveal it without window resize, require actual movement and frames, pause/resume, resize/hide/reveal, inject a drawing failure, exercise the context-loss event path, and recover visibly. The synthetic context-loss event does not establish real GPU-driver recovery. Pixel probes use the same real presentation timestamp throughout and restore methods without accidentally invoking unbound callbacks.

The suite draws every scenario and every preset fitting, enumerates the built registries, including all 32 hull families and 32 fittings, checks compact UI and power/target-policy commands, and exports build-linked diagnostics. The default path tests actual `file://` and localhost navigation. External asset requests or unexpected page errors fail the appropriate checks. Screenshots are supplemental evidence; exact whole-screen golden matching is deliberately avoided.

### Physics, information and permission invariants

Conserved part IDs, material mass and capacitor energy through packing/splitting; multi-edge adjacency and wedge hits; armor layouts and finite repairs; local bus supply; finite charge and discharge; single accounting of capacitor failure; bounded nonrecursive blast budgets; shield crossing versus under-shield shots; predictive intercept mathematics; threat policy and neutral exclusion; near-surface sensing; immutable historical fragment geometry; agent observation filtering; bounded lost-track search; anchoring and its loss; a continuous traversable neutral habitat with hostile occupants; equal-hardware ramming fixtures; public bounds; seeded repeatability; kinetic threat after gun loss; and swept friendly turning clearance.

MCP checks use real local subprocesses/stdio JSON-RPC/HTTP boundaries, receipts and authorization rejection. They are not a Claude Code client/model test. Scope, channel, priority and code-installation rights remain separate.

Some earlier tests assumed a 12-second memory TTL; the current documented rule is 40 seconds. Their expiry checks were updated to the new rule, not deleted. Positive contact continuity and hidden-state exclusion are both retained.

## Restricted build-runner exception

This package was verified with `IC_BROWSER_MODE=managed CHROMIUM=/usr/bin/chromium`. The runner blocks direct file and HTTP navigation by policy. Managed mode injects the exact packaged HTML into a fresh real Chromium page and still checks pixels, scripts and lifecycle. There is **no automatic fallback**. The report intentionally says `gate:false` and records the unverified transports. The developer pre-push hook rejects this mode.

This is a remaining acceptance task on an unrestricted developer machine, not a reason to relabel the evidence as a complete shipping-browser gate.

## Cost and performance studies

See [VERIFICATION.md](VERIFICATION.md) for the measured warm duration and build fingerprint. Normal check runs do not install packages, perform inference or run long balance searches.

`npm run bench:capitals` is separate: warmed fixed-step distributions for eight scenes and matched 120-second ram/bomber trials across three seeds. `python3 scripts/benchmark-browser.py` separately measures short real-wall-clock browser samples with rendering, rAF interval and simulation progress. Both write build-linked JSON. Neither manufactures display FPS from a headless physics average. Keep these studies out of the cheap pre-push path.

## v0.5 regression additions

`tests/capitals.cjs` asserts symmetric open vision, clearing privileged memory, physically powered civic transmitters, detached survey geometry, authentic habitat voids in ship/terrain/fragment collisions, clear-path routing and an actually flown gate transit. It checks real broadside mount costs, slower heavy tracking/cadence, lateral fire, damaged-bank selection, opposite-bank local targets and permission-checked side/strike orders. Guidance has positive collision-course and rate-limit fixtures. A 60-second seeded bomber run must actually release, withdraw, rearm and attack again. The ram lab must reach cruise while still well clear of its target. The city sandbox must actually enter combat and cross the station gate instead of leaving opposing small wings permanently staged outside firing range. These are targeted regressions, not global proofs.

Browser checks additionally toggle live visibility rules, select real port/starboard orders, retain Foundry battery/bomb configuration, and verify that a habitat contributes visible wall pixels but no filled pixels or false click target in its nave. Immediate minimap repaint is included in forced UI refresh. The large-map escape fixture prevents reintroducing the old +/-14 km clamp.

`npm run bench:capitals` measures current scene step distributions and 120-second matched run-up trials; `npm run bench:browser` measures wall-clock rendering and simulation progress. Neither runs in pre-push. Older scale scripts remain available but their historical report files are not current evidence.

## v0.6 regression additions

`tests/alien.cjs` covers connected hollow construction and genuinely adjacent power routes, ring gates and material collisions, physical armor/truss tradeoffs, lower-mass capital handling, outboard emitter coupling, locally powered resonance and failure. Carrier fixtures check loaded mass and reference cost, reduced primary mounts, real spawned ships, mass transfer without damage, blocked ports, unpowered decks, observed-target requirements, per-deck/per-side useful-craft caps, finite stock, no stock duplication on destruction/split, and independent launched descendants. Hold and Recall preserve focus policy; regrouping does not repair/refund; manual movement still wins. Authorized observations are detached copies and do not reveal exact enemy inventory.

Ion tests use real connected energy islands and armor insulation. Shard tests count five independently identified/spread projectiles. The compound face-selection optimization is compared with an independently implemented brute-force `hypot` oracle. An actual 601-tick carrier encounter must launch both beam interceptors and bombers, fire weapons, and avoid friendly collision damage during that opening. It does **not** guarantee all longer battles are collision-free. A status regression prevents an empty bay from falsely labeling the entire carrier exhausted.

The renderer's positive vessel probe now fits the selected hull's physical envelope. Sampling only the center failed on a legitimate empty court; the comparison still removes all actual vessel drawing as its negative control. New browser cases inspect real carrier controls and deployed selection, ring material versus void hit-testing, fitting persistence, and the curated/expandable scenario catalogue. Every preset is still drawn.

`npm run bench:alien` separately runs bounded five-scene headless measurements, hull-envelope diagnostics and a 60-second seeded carrier action. The live browser benchmark can focus on this iteration:

```sh
IC_BENCH_SCENES=shapes,carrier,halo,alienfleet IC_BENCH_WARMUP=20 npm run bench:browser
```

These optional measurements are excluded from pre-push. They are not competitive balance optimization or a whole-device performance certificate. Current authoritative evidence is linked from [VERIFICATION.md](VERIFICATION.md); previous version reports remain historical, not new measurements.

## v0.7 regression additions

`tests/assault.cjs` has 37 bounded causal cases. They check finite moving asteroids, reciprocal impulses, real projectile/blast damage, fracture mass and linear momentum, dust accounting, body limits, observed-only clearance planning, gap closure, local-coordinate covariance, stale-intel abort, hardware-only release aim, and manual/permission precedence. Carrier cases check deeper finite reserves, batch commitments, waiting replacements, useful-root accounting, Defend range, service-point clearance, and a capital not fleeing a tiny observed intruder. As of v0.8, secondaries retain local defense; explicit focus binds primary batteries.

The reactor objective follows a real part through fragments. Finite reinforcement waves cannot spawn in blocked material or spend inventory on failed deployment. The original v0.7 end-to-end fixture required an early core kill. In v0.9 the new physical collar and defense deliberately change difficulty: the bounded regression requires real counterfire and no scripted early victory, alongside separate reachable-gap, exact-core-destruction, and fragment-following objective fixtures. Longer stock assaults are reported as experiments rather than required victories. Identical physical tick counts must give identical outcomes at 1× and 10×. These are behavioral invariants on selected fixtures, not a general proof of optimal tactics.

Browser cases exercise the actual 10× control, pause/reset and achieved-rate bounds, Assault/Defend/reactor-focus orders, physical moving-asteroid pixels/removal, visible enemy station material and a truly empty aperture. Full-visibility enemy rendering and remembered-contact rendering use different paths; the negative pixel probe suppresses both. Rendering a backdrop or HUD still cannot satisfy it.

`npm run bench:assault` is optional: four warmed 600-step profiles and seeded reactor, 180-second carrier and 120-second ring encounters. It records actual shots, launch times, sorties, under-shield hits, damage, and sampled whole-hull boundary clearance. This is excluded from pre-push. `IC_PROFILE_SCENES` and `IC_ROLLOUTS` select smaller studies; rollouts are wall-time-bounded and explicitly marked when truncated.

The optional live renderer sampler supports `IC_BENCH_SCENES`, `IC_BENCH_WARMUP`, `IC_BENCH_SPEED` (1, 2, 4 or 10), and `IC_BENCH_OUTPUT`. It measures actual frame intervals and simulated/wall-time progress rather than reporting the requested speed as achieved performance. No long fight runs at lower physics fidelity simply because it is offscreen.


## v0.8 regression additions and long rollouts

`tests/endurance.cjs` has 35 causal cases for grapples, scopes, momentum/torque, power/line/range checks, observed-only wreck selection, protected launch clearance and stock transfer, rotating mothers, clear alternative wave entry, finite defense reserves, no timer death, actual fortress counterfire, useful ion escorts, sector suppression recovery, School opening separation, and deterministic stepping.

Browser checks exercise the actual two-click Push command, its resulting mission and capability report, the contribution panel, new scenarios, and all 26 authored presets. They retain real pixels and negative controls. The version check is tied to the tested build metadata, not a stale hard-coded release number.

The original full-battle turn-clearance test mixed unrelated gunnery/destruction changes into its damage threshold. The replacement uses a safed capital/escort geometry to test yaw reservation causally. It does not claim friendly-damage-free long battles; the extended report records those separately. The carrier muster unit fixture explicitly completes departure because it tests batching, while separate fixtures test the real departure.

```sh
npm run bench:endurance
IC_ROLLOUTS=salvage:42:120,endless:42:480 IC_WALL_LIMIT=330 npm run bench:endurance
IC_BENCH_SCENES=carrier,salvage,endless IC_BENCH_WARMUP=20 npm run bench:browser
```

The endurance runner defaults to a 330-wall-second ceiling per rollout, records truncation and achieved simulation duration, and measures individual fixed steps. Do not run competing heavy jobs when comparing performance. It is deliberately absent from pre-push. Source/artifact-linked results, not this document, determine which measurements were actually made for the release.


## v0.9 additions

`tests/tactics.cjs` is part of the normal full gate: hollow-bank construction, real range acquisition, later opposing volleys, residual shield crossing, remote-load selection, ballistic release and recapture exclusion, fortress magazine mass/departure routes, local power survival and bounded anti-fighter acquisition/cooling. The real browser suite also exercises the new inspector fields. Existing physics, scope, deterministic stepping, hidden-container recovery and black-canvas/missing-ship negative controls are retained.

`npm run bench:tactics` is deliberately optional. It runs longer stock scenarios with an explicit wall-time cap and reports truncation. Individual runs can be selected with `node scripts/benchmark-tactics.cjs salvage`; environment variables `IC_BENCH_SECONDS` and `IC_BENCH_SEED` control that selected run. Concurrent workloads invalidate direct timing comparisons; use an otherwise idle machine for local benchmarking.


`node scripts/benchmark-defense-wings.cjs` is an additional optional stock-assault participation check. It follows the original objective part ID through destruction and records distinct launched roots that actually fire, not just the count of ships spawned. It is not part of the push gate.

## v0.10 foundation and living regression additions

`tests/living.cjs` covers generic neural wiring on both living and industrial hulls, severed powered islands, brain-bearing fragments, same-phase brain death, inert ballistic tissue, independent brains, finite repair, bounded withdrawal, player/Engage precedence, bounded melee penetration and rock occlusion. Differential tests compare hierarchical body bounds and mixed-pose material collision against brute references; traffic slots, immutable fog snapshots, replay chunking, actual brain life-support energy and brownout recovery are also checked.

The real-browser suite draws all 29 operations and 26 fittings. New causal pixel tests isolate living pulses from engine exhaust and compare live versus brainless anatomy; the actual Systems Lab button must remove active capability without erasing the body. A 30-simulated-second First Hunger battle must still draw real vessels after repair, damage and fragmentation. The MCP schema exposes all new doctrines and brain focus through the existing permission boundary.

`npm run bench:foundation` is optional and serial. Variables: `IC_BENCH_SCENES`, `IC_BENCH_SEEDS`, `IC_BENCH_SECONDS`, `IC_WALL_LIMIT`, `IC_BENCH_OUTPUT`; `IC_COMPARE_ROOT` points to a baseline with already built modules. It records individual fixed-step distributions, a last-quarter tail, body/part counts, active/passive counts, completed duration and truncation. It checks finite state and brainless inactivity at block boundaries, but does not certify balance or hardware support.


## v0.11 additions

`tests/unit-ai.cjs` adds capability/role/authority, bounded pursuit/recovery, actual carrier movement, physical shield/ram outcomes, finite anatomy fabrication, fresh IDs, occupied-site deferral and conservation checks. The browser now draws 30 operations and drives the new inspector, disarm/excision lab actions and a loaded-carrier clicked waypoint. The normal gate still requires both real navigation transports.

`node scripts/benchmark-unit-ai.cjs` is an optional five-run live study (First Hunger seeds 42/17/93, Second Nature 42, Twelve Little Suns 42). It records detached timelines, actual attacks, finite physical state, brainless inactivity, resource expenditure, completed duration and explicit truncation. Select one scene/seed with positional arguments; use `IC_BENCH_SECONDS` and `IC_WALL_LIMIT` for durations. It is not a cost-matched balance test.

## v0.12 expansion verification

`npm run test:expansion` runs the focused mechanics/AI extension cases after a build. `npm run bench:expansion` runs the three new operations at seeds 42 and 17 for 60 seconds each. `IC_BENCH_SECONDS`, `IC_BENCH_SEED` and a mode argument support bounded follow-up trials. The report includes actual primary/secondary fire, damage, service stock/spend, role samples, siege cycles and whether each run completed.

The fast content matrix covers every hull–weapon, hull–utility and weapon–utility pair, with a checked covering-array construction. `npm run test:content:exhaustive` retains the complete triple sweep in `test-results/content-exhaustive.json`; it is not silently counted as part of the fast gate. Browser catalogue counts and scenario loops come from the built source registries. Adding content must not require weakening a hard-coded previous-count assertion.

New pixel checks launch Counterpoint through its visible card, render a mixed new Foundry fitting, observe real lance windup before a shot, and compare an actual allied repair beam with the same scene after that effect is suppressed. The negative power fixture removes generation and charge and requires HP work and delivery effects to stop. Expanded inspection state is checked through refreshes.
