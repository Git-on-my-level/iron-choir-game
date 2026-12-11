# Verification — IRON CHOIR v0.8

## What was actually verified

**369/369 checks passed in 96.33 seconds** in this shared Linux runner. Strict TypeScript and all five authoring examples passed. The gate makes no dependency downloads, paid model calls or external service calls once its one-time browser/compiler setup exists.

**The report explicitly says `gate:false`.** Direct file and HTTP navigation are blocked by the managed browser policy. Exact packaged HTML bytes were loaded into actual Chromium pages and pixels, input, lifecycle and recovery were tested. This is not proof that double-click/file or localhost navigation works on this machine. The normal pre-push gate requires both real navigation paths, does not silently fall back, and rejects the managed exception. A real Claude Code client/model session remains unverified; the actual local MCP subprocess/HTTP relay integration suite passed.

This is a regression suite, not a proof of all trajectories, all code sandbox attacks, all devices, or competitive balance.

| Suite | Passed / cases |
|---|---:|
| core | 35 / 35 |
| polish | 29 / 29 |
| foundations | 57 / 57 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| mcp | 15 / 15 |
| rendering | 67 / 67 |

The new 35-case endurance suite covers reciprocal grapple momentum/torque, power/range/occlusion, anchors and manual override, observed-only selection, detached reports, scoped Push commands, protected launch geometry and stock transfer, rotation, blocked ports, finite defender reserves, atomic clear-band arrivals, capacity backpressure, actual core failure, fortress counterfire, ion work, timed sector suppression, opening separation and deterministic ticks.

Real browser checks retain the black-canvas and missing-vessel/contact negative controls. They exercise zero-size startup/reveal, pause/resume, context-loss event recovery, real ship/minimap pixels, all 26 authored scenarios, 22 hulls/fittings, compact layouts, the actual two-click Push UI, and the new contribution inspector. Synthetic context-loss events are not certification of real GPU-driver recovery.

## Long behavioral rollouts

Environment: v22.16.0, AMD EPYC 9V74 80-Core Processor; 5 exposed logical CPUs, linux/x64. Fixed physics: 30 Hz. These are full simulation runs without rendering. Each has a 330-wall-second ceiling; objective resolution also stops a run. A truncation flag is not interpreted as a win or successful completion.

| Scenario / seed 42 | Requested simulation | Observed simulation | Wall time | End condition |
|---|---:|---:|---:|---|
| shapes | 60 s | 60.00 s | 4.61 s | Requested duration complete |
| halo | 120 s | 120.00 s | 9.19 s | Requested duration complete |
| carrier | 180 s | 180.00 s | 37.42 s | Requested duration complete |
| salvage | 180 s | 180.00 s | 6.89 s | Requested duration complete |
| reactorrun | 180 s | 48.10 s | 3.44 s | Physical objective resolved |
| endless | 480 s | 353.30 s | 330.02 s | Wall budget; incomplete |

### Meaningful battery and support work

In the 60-second School sample, **Velvet Eclipse** fired 43 primary and 202 secondary shots, performed 2553 MJ of shield work and 9209 units of actual structural work. In the 120-second ring sample, Siphon 1/2 fired 126 primary shots and performed 33027 MJ of shield work; actual capacitor drain totaled 953 MJ. Structural work may include collisions and is not a pure weapon-DPS score.

The separate 30-second fortress regression recorded six primary and 30 secondary shots and positive hull/shield damage. In the full Aperture run the actual core was destroyed at 48.1 seconds despite the stronger defensive response; this remains a deliberately exposed, relatively forgiving objective. Outer material is not deleted by a scripted win.

### Protected finite carriers

At 180 simulated seconds, both carriers together had launched **36 craft and formed 8 sorties**. One-second sampling observed 23 distinct launched roots firing; last sampled launch was at 161 seconds. Both mother hulls survived and still had stock. Counts of sampled ephemeral craft are lower bounds where a craft can disappear between samples.

The carriers themselves contributed main and close-defense fire, not just a spawn animation. The whole battle still recorded **7063 same-faction hull-damage units**. Opening departure tests passed, but the three-minute fight is not collision-free. Compare scenarios/fittings/seeds, not raw cross-version totals with changed combat rules.

### Wrecks as real ammunition

In the 180-second proving ground, powered tug work produced **23675 structural-damage units against the anchored receiver**, through actual pushed-material impacts. Coupling accumulated 65.73 ship-seconds. This is not a cost-efficiency study. The wreck keeps its original faction, so driving it into its old ally also contributes to the broad same-faction collision counter; attributed enemy debris damage is reported separately.

### Sustained siege — successful interactions, unfinished ending

The siege reached **353.3 simulated seconds**, the **seventh total wave group** (opening plus six subsequent arrivals), and **84 carrier-launched craft across both sides**. There were 9,792 weapon projectiles/shots, 222 structural splits and 1,112 under-shield hits. Lastlight itself fired 250 primary and 308 secondary shots by the final one-second sample.

Later-wave pushers coupled to actual battle-generated defender fragments. The collision audit recorded **437.15 structural-damage units against an anchored enemy**, not merely an accepted Push order or cosmetic beam. This is a small contribution, not a dominant strategy; most pusher time was still approach/repositioning. The proving ground demonstrates larger impacts under cleaner conditions.

**The station core survived. The requested 480-second run stopped after 330.02 wall seconds at its explicit budget.** No eventual overrun or final siege win is established. Defender stock stayed finite (the carrier exhausted its reserve, the fortress retained some). The scene accumulated a peak 364 ship records, including fragments/empty remnants, 17,595 recorded parts, and 127 projectiles. The wave guard counts nonempty physical bodies, not every historical record. Existing wrecks were not deleted for timing.

## Simulation performance: late fragmentation is a real limit

Each measurement below samples individual 1/30-second simulation steps, not averaged multi-step batches. The final-window column is the last 900 steps (30 simulated seconds), or the available shorter remainder. All simulation subsystems remain active; no hidden fidelity reduction or camera-dependent physics is used.

| Scene | Mean step | p95 step | p99 step | Final-window p95 |
|---|---:|---:|---:|---:|
| shapes | 2.55 ms | 5.73 ms | 9.62 ms | 5.03 ms |
| halo | 2.55 ms | 5.21 ms | 7.50 ms | 5.53 ms |
| carrier | 6.92 ms | 23.98 ms | 30.62 ms | 30.51 ms |
| salvage | 1.27 ms | 2.55 ms | 3.31 ms | 2.04 ms |
| reactorrun | 2.38 ms | 5.22 ms | 7.45 ms | 5.62 ms |
| endless | 31.12 ms | 114.61 ms | 184.24 ms | 209.52 ms |

**A 33.33 ms physics tick budget is not met in late siege tails.** The simulation is on the browser main thread; long ticks can visibly stall drawing and lower achieved simulation speed. Short early-frame samples below do not contradict or solve that. The 120-ship stress case remains unsupported, and arbitrary long infinite-wave fights are not certified smooth.

The per-refresh earned-geometry cache reduces duplicate allocation, but does not solve collision/observation growth. A during-development 900-tick cached/uncached comparison preserved its checked state digest (`de49ec76f46ef3c1c0e53f017a2d05ee49a26a6a94a7d2356ea02a34436c4719`). This isolated development comparison is not counted as an additional release test or statistical speedup study.

## Short real-browser timing

Chromium 144.0.7559.96, headless, 1440 × 960 CSS pixels, device scale factor 1. Four scenes were warmed for 25 simulated seconds and measured over 150 real animation frames at requested 1×. Actual wall time was used, not the virtual clock of the fast invariant suite. Managed artifact-byte loading was recorded explicitly. No concurrent headless benchmark was running during these samples.

| Scene | p95 render CPU | p95 frame interval | Simulated / wall seconds |
|---|---:|---:|---:|
| reactorrun | 2.30 ms | 16.80 ms | 2.50 / 2.51 |
| carrier | 1.50 ms | 16.80 ms | 2.50 / 2.52 |
| salvage | 0.70 ms | 16.70 ms | 2.50 / 2.49 |
| endless | 3.40 ms | 33.30 ms | 2.73 / 2.85 |

No page errors or runtime faults were recorded. These short samples are not long-battle frame certification, a real display-device benchmark, Safari/Firefox coverage, or a promise of 60 FPS. Requested 10× retains the fixed step and bounded scheduler, but no new v0.8 accelerated-speed performance trial was run. Prior v0.7 10× timing is historical only.

## Reproduce and verify the package

One-time setup and the standard unrestricted pre-push path are documented in [TESTING.md](TESTING.md). The explicit release-run exception was `IC_BROWSER_MODE=managed CHROMIUM=/usr/bin/chromium npm run check`. The pre-push hook rejects this exception.

Optional long study: `npm run bench:endurance`. Select cases with `IC_ROLLOUTS=salvage:42:120,endless:42:480`, `IC_WALL_LIMIT=330`, and `IC_BENCH_OUTPUT`. It is intentionally excluded from pre-push. Short frame study: `IC_BENCH_SCENES=reactorrun,carrier,salvage,endless IC_BENCH_WARMUP=25 npm run bench:browser` with browser environment only when required.

Current evidence: `test-results/check.json`, suite JSON/logs, `endurance-benchmark.json`, `browser-benchmark-v08.json`, `screenshots-v08.json`, and `release-rebuild.json`. All current scene screenshots are actual application captures. Prior release evidence is labeled as archived and is not silently reused. A clean source rebuild is checked against the exact standalone bytes; `MANIFEST.json` hashes every packaged file except itself.

Version: `0.8.0`  
Source SHA-256: `a107e233082d83f7cbc68773e29b66b13f582d2ce43955acfe8addf699686e82`  
Standalone SHA-256: `175f84e7363f8fd981a0b7471b9ea01d9b44569e5b0d56a38492bcbf46a5e948`
