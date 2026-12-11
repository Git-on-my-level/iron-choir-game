# Verification record — v0.5.0

Measured in the build container on 21 September 2026. Every current benchmark below is attached to the exact source and standalone artifact fingerprint at the end. Historical reports are not reused as current evidence.

## Automated checks

**241/241 checks passed in 55.69 seconds.** The warm run used no models, paid services, dependency downloads or external game assets. Node v22.16.0, vendored TypeScript 5.8.3, pinned Python Playwright 1.57.0, installed Chromium.

| Suite | Passed | Coverage |
|---|---:|---|
| core | 35/35 | Determinism, physical damage/power, conservation, permissions, compiler |
| polish | 29/29 | Contact continuity, arrival/orbit/escape, reciprocal impacts, handoff |
| foundations | 48/48 | Generated fittings, weapons/repairs/objectives, scenario/physics contracts |
| scale | 37/37 | Tiles/armor, reactors/energy, shield geometry, fog fragments, anchors, turning clearance |
| capitals | 27/27 | Visibility, traversable habitat, actual combat progression, broadside, guidance, bomb passes, run-ups, cache invalidation |
| mcp | 15/15 | Real local subprocess, stdio/HTTP relay, scopes, commands and bounded SDK tools |
| rendering | 50/50 | Actual ship/contact/wall/minimap pixels, negative controls, lifecycle, all scenes/fittings and compact controls |

Strict TypeScript checking covers 24 application modules, generated public declarations, and all three captain examples. A clean build from a new temporary source tree, with no existing compiled modules, reproduced the packaged HTML exactly. `PLAY.html` and `dist/index.html` are byte-identical. The normal file/HTTP gate has one additional localhost navigation case (242 total).

**Navigation limitation:** this runner rejects direct file and HTTP browser navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`. Tests explicitly used `IC_BROWSER_MODE=managed CHROMIUM=/usr/bin/chromium`, loading the exact standalone HTML bytes into fresh real Chromium pages. Pixels, scripts, lifecycle, interaction, error handling and worker behavior were tested. Double-click/file and localhost browser navigation were **not certified**. The report deliberately retains `gate:false`; there is no automatic fallback, and the developer pre-push hook rejects managed mode. A live Claude Code client/model session also remains unverified.

The fixtures include missing-vessel, missing-contact and black-canvas negative controls, hidden/zero-size startup, pause/resume/resize/recovery, symmetric visibility changes and cache reset, public-survey detachment, actual station-wall pixels with empty interior pixels, real port/starboard commands, bomb configuration, and large-map escape. Synthetic context loss is not proof of recovery from every GPU-driver failure. These are selected regression invariants, not a mathematical proof over all possible battles.

## Headless simulation timing

Environment: AMD EPYC 9V74 80-Core Processor; 5 logical CPUs visible; linux; v22.16.0. Shared runner, not a consumer-device certification. Seed 42; 150 warmup ticks then up to 450 measured ticks (5–20 simulated seconds), bounded to 25 wall seconds per measured scene. Core runs at 30 ticks/second, so a tick has a 33.33 ms real-time budget **before rendering and UI**.

| Scene | Initial bodies | Initial pieces | Mean step | p95 step | p99 step | >33.33 ms ticks |
|---|---:|---:|---:|---:|---:|---:|
| duel | 2 | 462 | 0.23 ms | 0.55 ms | 1.74 ms | 0/450 |
| skirmish | 36 | 7,532 | 4.43 ms | 11.47 ms | 15.60 ms | 1/450 |
| scale | 32 | 10,342 | 9.43 ms | 15.11 ms | 17.92 ms | 0/450 |
| broadside | 18 | 6,002 | 3.00 ms | 4.69 ms | 7.29 ms | 0/450 |
| strike | 11 | 2,488 | 0.78 ms | 1.59 ms | 2.86 ms | 0/450 |
| metropolis | 16 | 3,781 | 1.40 ms | 3.00 ms | 3.82 ms | 0/450 |
| trench | 13 | 3,575 | 1.02 ms | 2.14 ms | 2.40 ms | 0/450 |
| grand | 120 | 22,896 | 36.20 ms | 133.88 ms | 146.60 ms | 150/450 |

Short headless windows are not whole-battle guarantees. In particular, the 120-ship `grand` scenario remains unsupported for smooth play: fragmentation/contacts can produce very expensive tail steps. Empty initial city geometry is not labeled as an intense-combat physics workload. The later live browser samples below deliberately advance farther into station scenarios.

### Optimization check

The initial v0.5 target-per-mount sorting regression measured about 26.87 ms mean / 41.66 ms p95 in the same 32-ship mixed-scale fixture. Lazy per-ship ranking and immutable derived weapon-stat caching reduced that workload without reducing AI frequency or changing physical rules. A 600-tick seed-42 comparison retained identical RNG, metrics, ship positions/headings, and every surviving part’s HP/cooldown/aim angle. See `optimization-equivalence.json` for the compared fields and its pre-scenario-revision build hash. That equivalence check is narrow evidence, not a universal floating-point guarantee.

## Actual live-browser sample

Chromium 144.0.7559.96, headless Linux, 1440×960, DPR 1, real wall clock (not a virtual test clock), explicit managed loading. Each scene records up to 150 rAF intervals, usually approximately 2.5 seconds. There is no hardware-display or physical-laptop certification. Render CPU excludes simulation; rAF intervals and simulated/wall-time progress are therefore listed separately.

| Scene | Warmup | Render CPU mean / p95 | rAF p95 / p99 | Simulated / wall seconds | End projectiles |
|---|---:|---:|---:|---:|---:|
| skirmish | 20 s | 2.05 / 9.20 ms | 16.70 / 16.80 ms | 2.50 / 2.53 | 28 |
| scale | 20 s | 10.76 / 16.00 ms | 33.40 / 33.40 ms | 2.90 / 2.95 | 194 |
| broadside | 20 s | 1.32 / 1.90 ms | 16.70 / 16.80 ms | 2.47 / 2.49 | 38 |
| strike | 20 s | 1.30 / 3.30 ms | 16.70 / 16.80 ms | 2.50 / 2.52 | 17 |
| metropolis | 60 s | 1.75 / 3.80 ms | 16.80 / 16.80 ms | 2.53 / 2.55 | 0 |
| trench | 120 s | 1.39 / 3.10 ms | 16.70 / 16.80 ms | 2.50 / 2.52 | 8 |

All sampled pages reported no unhandled page errors or recorded runtime errors. The short samples do not cover every reactor cascade, driver, viewport, long-session memory pressure or device. In later city samples, recorded cumulative shots/hits distinguish active combat from a quiet map render. Inspect `browser-benchmark.json` for counts, full tails and scene state rather than inferring that every station frame contains a dense missile barrage.

## Matched long-run-up tactic experiment

Each tactic has the same twelve attack blueprints, placements and reference cost: **12,204**. Seeds 7, 42 and 101 run for **120 simulated seconds**. The station begins with 4,934,997 structural HP and 52 connected weapons. The committed ramming setup safes guns and allocates propulsion; the control uses stand-off torpedoes. This is a doctrine/power comparison, not a claim that the two tactics are equally optimal.

| Seed | Tactic | Station structure lost | Station connected guns remaining | Attackers with guns or thrust | Peak body speed |
|---|---|---:|---:|---:|---:|
| 7 | ramming | 3.72% | 52/52 | 0 | 1191 m/s |
| 7 | bombing | 1.49% | 52/52 | 0 | 1076 m/s |
| 42 | ramming | 5.16% | 52/52 | 0 | 1241 m/s |
| 42 | bombing | 1.54% | 52/52 | 0 | 1076 m/s |
| 101 | ramming | 3.92% | 52/52 | 0 | 1500 m/s |
| 101 | bombing | 1.52% | 52/52 | 0 | 1182 m/s |

**Interpretation:** rammers removed more material in these fixtures, but neither tactic disabled a station weapon, and all original attackers lost useful weapons/propulsion. This is evidence that surface erosion and disabling a fortress are different objectives—not evidence that ramming or the station is balanced. The sandbox reference budget is not an enforced economy. Peak speed includes surviving detached bodies, not exclusively an intact bomber; first-impact telemetry can include friendly contact. Damaged armed attackers can coast into the station, so the control is not a collision-free weapon-only experiment.

## Remaining acceptance work

Run the normal gate on an unrestricted local machine; play the actual downloaded file and local bridge; connect a real Claude Code session; dogfood slow-bank commitment, bomber ingress and station routing; compare several station defensive layouts and attacker budgets; profile full-length battles and cold-cache reactor/breakup spikes on target devices. Safari, Firefox, physical mobile, hostile-code tournaments, hundreds of broad-observation agent sessions, and arbitrary station size are not certified.

## Reproduce

```sh
npm run build
npm run check
npm run bench:capitals
npm run bench:browser
```

Browser dependencies are an explicit one-time setup, documented in [TESTING.md](TESTING.md). The extended benchmarks do not run in pre-push. The local hook requires real file and HTTP navigation and does not permit the managed exception.

## Exact release fingerprints

- Version: `0.5.0`
- Source SHA-256: `871b69b6643c282b1fdf5328ea2c3de22437d45dcad8036af2a59ebcd323373a`
- Standalone HTML SHA-256: `331dfb0a8549c47561a4cc0bf43e4215101a9401d625d04f883622c44b47fd27`

`test-results/check.json`, individual suite reports, current benchmark JSON, screenshots, clean-rebuild evidence and per-file `MANIFEST.json` are included in the source ZIP.
