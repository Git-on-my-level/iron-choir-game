# Verification — v0.10: The First Hunger

The final package passed **444/444 checks** in **147.74 seconds**. This includes strict build/type checks, real local MCP integration and **75 real Chromium browser checks**, not just a headless simulation.

**Transport exception remains:** `gate:false`, `mechanicsAndRenderingVerified:true`, `browserMode:managed`. This runner rejects actual file and localhost HTTP navigation with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. The exact standalone HTML was loaded into fresh Chromium pages. The normal pre-push gate still requires both real navigation paths and rejects the managed exception. There is no claim that those transports were certified here.

## Exact release identity

- Version: `0.10.0`
- Source SHA-256: `9782a72cc4414338ad3ab366eb844ead06cf168b14e2e6ff1c00bc7f0014402a`
- Standalone SHA-256: `41f9746df19480e55f224755968387fb4d3cacb06135e5bb6bf96f9e6652e2bb`
- `PLAY.html` and `dist/index.html` must be byte-identical. `release-rebuild.json` records the clean-source rebuild check.

The headless studies below ran immediately before a renderer-only optimization. Their original source/artifact hashes are retained, not rewritten. `core-equivalence.json` independently checks every compiled core module and establishes byte-for-byte identity with the final tested core. The final full gate and the current browser timing reports use the final artifact. `*-before-cache.json` preserves superseded renderer timings.

## Regression coverage

| Suite | Passed / total |
|---|---:|
| core | 35 / 35 |
| polish | 29 / 29 |
| foundations | 62 / 62 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| tactics | 32 / 32 |
| living | 30 / 30 |
| mcp | 15 / 15 |
| rendering | 75 / 75 |

The 30 living/foundation cases cover brain/power independence, actual source energy, brownout recovery, same-volley neural failure, fragment ownership, finite healing, contact reach and penetration, rock occlusion, explicit movement/Engage precedence, immutable observed brain focus, stable traffic, spatial/material brute-reference equivalence and batch-independent replay.

The actual browser draws all 29 operations and all 26 fittings. The live-body pulse probe changed **700 pixels** between sampled times, with engine exhaust disabled. After the actual Systems Lab brain-destruction action, **0 pixels changed** while **130,726 body pixels remained**. The brain was not replaced by an invisible/deleted ship. An additional sprite fixture proves cosmetic repair coalescing, timed refresh, immediate material invalidation and immediate neural invalidation.

The browser also completes a 30-second First Hunger battle with real shots, repair, fragmentation and brainless wrecks still drawn. Missing-friendly, missing-enemy and black-canvas negative controls remain mandatory. Page/runtime errors and unexpected external requests were absent in the passing suite. The deliberate graphics-loss/error-injection fixtures remain explicitly handled tests, not unreported crashes.

## Dogfooding: nine 60-second living battles

The optional headless runner completed all three new operations at seeds **42, 7 and 120**, each for **60 simulated seconds**, without wall-limit truncation. It checked finite physical state and zero active capability in neurally disconnected tissue at each 120-tick block boundary. These were bounded ongoing battles, not a requirement for a scripted winner.

| Operation | Total shots, across seeds | Total HP mended, across seeds | Brainless surviving bodies at 60 s |
|---|---:|---:|---:|
| firsthunger | 1,270–1,326 | 16,526–18,394 | 22–25 |
| nervecut | 309–332 | 9,254–11,084 | 4–11 |
| sporegarden | 596–686 | 3,637–4,363 | 6–8 |

“Across seeds” is a min–max range, not a sum. HP mended is a world metric and includes conventional repair modules where fitted; it is not all attributed to the living faction. In The First Hunger, the Myriarch recorded 9, 12 and 16 primary mandible discharges, and the hunters also discharged contact weapons. Spores were intercepted, biomass was consumed, and severed tissue remained inert. Some hunters lost their mandibles before making useful contact. These outcomes demonstrate mechanic participation, not competitive balance. Raw root/hull participation and final brain/control/stock state are in `living-rollouts.json`.

## Serial headless comparison

Environment: AMD EPYC 9V74 80-Core Processor; 5 logical CPUs exposed; linux/x64; Node v22.16.0. This is a shared runner, not a supported-device target. No concurrent local benchmark/test was run during the serial timing sequence. External host contention is not controlled.

Both versions ran the same driver, scenario defaults, seed 42 and 720 fixed ticks (24 simulated seconds). The rules changed, so this is a like-configured battle comparison, not an identical physical instruction trace. Startup/cold behavior is included.

| Scene | v0.9 wall seconds | v0.10 wall seconds | v0.9 p95 step | v0.10 p95 step |
|---|---:|---:|---:|---:|
| grand | 26.57 | 20.46 | 135.36 ms | 96.99 ms |
| carrier | 2.32 | 2.36 | 6.94 ms | 6.02 ms |

The Iron Choir (`grand`) sample used **23.0% less wall time**. The small-carrier sample was essentially unchanged/slightly slower in total wall time. This is not a universal speedup claim. Grand's p95 remains well over a 33.33 ms tick budget; the active-fleet/fragment tail is still a stress failure.

## Longer fragmentation windows

| Scene / seed | Requested / completed simulation | Wall seconds | Final bodies / parts | Last-quarter p95 step | Truncated |
|---|---:|---:|---:|---:|---|
| grand / 42 | 90 / 56 s | 47.06 | 242 / 19,700 | 87.20 ms | yes |
| endless / 42 | 90 / 90 s | 32.57 | 121 / 8,730 | 27.16 ms | no |

The 45-wall-second limit is checked at 120-tick block boundaries, so a run can finish its current four-simulated-second block beyond that wall limit. The truncated grand run is not represented as a completed 90-second test. No large wreck deletion, variable physics timestep or offscreen battle simplification was introduced to hide this cost.

## Actual-browser wall-clock samples

Chromium 144.0.7559.96, headless Linux, 1440 × 960 CSS pixels, DPR 1. Each sample starts after 20 simulated seconds of warmup, then observes up to 150 animation frames / 15 wall seconds. There is no virtual clock in the timing sampler. Drawing CPU, animation-frame interval, and simulation progress are distinct quantities. Managed transport mode is explicit.

| Requested speed | Scene | p95 drawing CPU | p95 frame interval | Simulated / wall seconds | Achieved rate |
|---|---|---:|---:|---:|---:|
| 1× | firsthunger | 29.20 ms | 33.40 ms | 3.13 / 3.16 | 0.99× |
| 1× | grand | 33.60 ms | 133.30 ms | 7.73 / 10.86 | 0.71× |
| 10× | firsthunger | 53.60 ms | 83.40 ms | 14.53 / 7.41 | 1.96× |
| 10× | grand | 39.60 ms | 150.10 ms | 7.80 / 13.13 | 0.59× |

These samples **do not certify 60 FPS or 10× throughput**. Frame scheduling on this headless shared host can be poor independently of drawing cost. The final sprite change coalesces nonstructural health-color refreshes for at most 150 ms while preserving immediate material/control invalidation; it does not reduce physical fidelity. Before-cache samples are retained for comparison, not presented as current measurements. No browser/runtime errors were recorded in the final timing samples.

## Reproduce

```sh
npm run check
npm run bench:foundation
IC_BENCH_SCENES=firsthunger,nervecut,sporegarden IC_BENCH_SEEDS=42,7,120 IC_BENCH_SECONDS=60 IC_BENCH_OUTPUT=living-rollouts.json npm run bench:foundation
IC_BENCH_SCENES=grand,endless IC_BENCH_SECONDS=90 IC_WALL_LIMIT=45 IC_BENCH_OUTPUT=foundation-late.json npm run bench:foundation
IC_BENCH_SCENES=firsthunger,grand IC_BENCH_SPEED=1 npm run bench:browser
IC_BENCH_SCENES=firsthunger,grand IC_BENCH_SPEED=10 npm run bench:browser
```

One-time browser setup is in `TESTING.md`. The release-only exception was `IC_BROWSER_MODE=managed IC_TEST_SCREENSHOTS=1 CHROMIUM=/usr/bin/chromium node scripts/check.cjs`. Do not use that exception as an unrestricted pre-push certificate. The same managed variable was explicit in these browser benchmarks. Run timing jobs serially.

## Remaining acceptance gaps

Actual file/localhost browser navigation, Safari/Firefox, physical mobile devices, a real hosted-agent client session and named-hardware supported workload targets remain unverified. No campaign, regrowth, dynamic soft-body solver or balanced-economy claim is made. See `KNOWN_LIMITATIONS.md` and `PLAYTEST_PLAN.md` for the next human acceptance pass.
