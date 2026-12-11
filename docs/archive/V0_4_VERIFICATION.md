# Verification record — v0.4.0

Measured in the build container, 21 September 2026. These reports are attached to the exact release source and artifact hashes below. Historical v0.1/v0.2 reports are archived, not reused as current evidence.

## Automated checks

**202/202 checks passed in 68.17 seconds**, including build and strict SDK checking. Node v22.16.0; pinned TypeScript 5.8.3; Python Playwright 1.57.0 with installed Chromium. The warm run used no LLMs, paid APIs, dependency downloads or external assets.

| Suite | Passed | What it covers |
|---|---:|---|
| core | 35/35 | Determinism, damage, power, conservation, observation/authority, compiler |
| polish | 29/29 | Contact continuity, navigation, reciprocal impact, hulls, formation, handoff |
| foundations | 44/44 | Generated content combinations, weapons, repairs, objective predicates, scenario deployment |
| scale | 37/37 | Mixed tiles/layers, energy/breaches, shield bypass, sensing/aim, fog fragments, stations, bounds, kinetic threat, yaw clearance |
| MCP | 15/15 | Real subprocess/stdio/HTTP protocol, scope, receipts, rejection, code installation boundaries |
| rendering | 42/42 | Shipping HTML pixels, missing-ship/black-canvas negative controls, lifecycle, all scenarios/fittings, compact UI and new controls |

Strict checking covers 22 application modules, three captain examples and generated public declarations. The normal navigation gate has one additional actual-localhost case (203 total), rather than the managed record's 202. See [TESTING.md](TESTING.md).

### Important browser boundary

The managed runner rejects actual file/HTTP navigation. Tests therefore explicitly used `IC_BROWSER_MODE=managed CHROMIUM=/usr/bin/chromium`, loading the exact standalone bytes into new real browser pages and exercising Canvas, input and lifecycle. This was not a silent fallback. **`gate` is intentionally false; `mechanicsAndRenderingVerified` is true.** The pre-push hook refuses managed mode. Run `npm run check` without that flag on an unrestricted development machine to certify both file and localhost launch.

No actual Claude Code client/model session, native package, Safari/Firefox, physical mobile hardware or subjective audio review was performed.

## Headless fixed-step timing

Environment: Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz, 5 exposed logical CPUs, linux, v22.16.0, shared container. Seed 42; warm 300 ticks, record 900 individual steps (simulation seconds 10–40). Physics budget at 30 Hz is 33.33 ms. Rendering, DOM, captain workers and agent network/model activity are excluded.

| Scene | Initial bodies | Initial pieces | Mean step ms | p95 ms | Max ms |
|---|---:|---:|---:|---:|---:|
| duel | 2 | 462 | 0.14 | 0.46 | 9.80 |
| skirmish | 36 | 7,532 | 3.12 | 8.60 | 18.94 |
| scale | 32 | 10,302 | 3.07 | 6.37 | 15.46 |
| station | 12 | 3,357 | 1.03 | 2.19 | 11.71 |
| metropolis | 22 | 6,045 | 1.01 | 2.28 | 8.74 |
| grand | 120 | 22,896 | 30.21 | 117.75 | 297.45 |

The mixed-scale case contains more initial material pieces than the 36-ship case yet avoids its dense fragment/contact pattern during this window. That is a workload observation, not a universal speed ordering. **120 ships is not a supported smooth workload:** its tail steps exceed budget substantially. No FPS is derived from these headless means.

The separate single-hull volatile breach fixtures run 150 subsequent ticks and record bounded queues, piece loss and step tails for Regent, Sovereign and Wayfarer. They exclude display work and neighboring fleets. Consult `test-results/scale-benchmark.json` for exact outcomes; they are not a worst-case cascade guarantee.

## Live browser sample

Chromium 144.0.7559.96; 1440 × 960 CSS pixels, DPR 1; headless shared runner; real wall clock, **not virtual time**. Each scene warms to 20 simulated seconds, then samples up to 150 animation callbacks. Managed transport limitation is unchanged.

| Scene | Mean render CPU ms | Render p95 ms | rAF interval p95 ms | Simulated / wall seconds |
|---|---:|---:|---:|---:|
| skirmish | 6.15 | 20.50 | 50.00 | 4.23 / 4.19 |
| scale | 17.04 | 23.50 | 33.40 | 3.37 / 3.40 |
| station | 2.59 | 9.10 | 50.00 | 3.77 / 3.80 |
| metropolis | 2.10 | 4.60 | 33.40 | 3.03 / 3.06 |

All samples completed without page/runtime errors. The static backdrop is cached and nominal sensor wash has lower-resolution bounded fills, but visible hitches remain. A 33–50 ms frame interval is not a locked 60 FPS result. The sample windows are short and occur early in capital engagements, not at every possible catastrophic endgame. Repeated samples can vary on shared hardware. Do not claim “no jank” from this evidence.

## Matched ramming / weapons experiment

Three seeds, **90 simulated seconds for each tactic**, identical starting attacker hardware and reference cost, identical station fit/defenses. Each side of the comparison has 12 fast Lancers. Ram variant safes guns, spends power on propulsion and requests impact; bomber variant uses torpedoes/stand-off and different allocation. Scenario resolution does not truncate the experiment.

| Tactic | Seed | Attacker reference cost | Station material HP removed | Station guns remaining | Attacker roots with guns or thrust |
|---|---:|---:|---:|---:|---:|
| ramming | 7 | 12,204 | 36,510 (0.74%) | 52/52 | 0 |
| bombing | 7 | 12,204 | 14,354 (0.29%) | 52/52 | 0 |
| ramming | 42 | 12,204 | 35,921 (0.73%) | 52/52 | 0 |
| bombing | 42 | 12,204 | 20,014 (0.41%) | 52/52 | 0 |
| ramming | 101 | 12,204 | 37,100 (0.75%) | 52/52 | 0 |
| bombing | 101 | 12,204 | 16,549 (0.34%) | 52/52 | 0 |

Ramming removes more surface material in this fixture, but **neither tactic disables a station gun and every attacker loses useful guns/thrust**. The station begins with roughly 4.935 million material HP. This is an overmatched assault/defense diagnostic, not proof that ramming is economically balanced. Larger bombers, weaker screens, armor layout, pulse charge at impact and equal-defense/cost variants still need exploration. Early stopping after gun loss previously understated rammer threat; the test now treats explicit viable kinetic attacks separately and uses a fixed observation window.

## Physical scale accounting

Default fittings. Length is the nominal template x-extent, not collision diameter or visual icon size.

| Hull | Length | Physical pieces | Occupied lattice cells | Initial acceleration |
|---|---:|---:|---:|---:|
| needle | 91 m | 51 | 51 | 52.92 m/s² |
| cormorant | 175 m | 231 | 231 | 47.84 m/s² |
| bastion | 259 m | 523 | 523 | 36.07 m/s² |
| leviathan | 357 m | 1,063 | 1,063 | 35.39 m/s² |
| lancer | 147 m | 101 | 101 | 78.50 m/s² |
| bulwark | 189 m | 455 | 455 | 37.32 m/s² |
| tender | 231 m | 389 | 389 | 41.16 m/s² |
| atlas | 819 m | 247 | 489 | 9.15 m/s² |
| regent | 2,310 m | 424 | 963 | 2.97 m/s² |
| dominion | 4,473 m | 751 | 1,711 | 1.39 m/s² |
| sovereign | 7,644 m | 1,140 | 2,799 | 0.75 m/s² |
| wayfarer | 7,686 m | 1,067 | 2,901 | 0.00 m/s² |
| district | 6,300 m | 528 | 1,257 | 0.00 m/s² |

These counts describe default templates. Armor layers/layout/tile style change counts, mass and acceleration. A piece is not an independently simulated rigid body until disconnected. A city district is one anchored body; the city is an assembly of districts rather than one huge connected hull.

## Artifact provenance

- Version: `0.4.0`
- Source SHA-256: `7961de836df8e6b5e07a9c6a6e6bc31fbb13fdfc0a094c82c792c4617b82c6cd`
- Standalone HTML SHA-256: `b5c322f1869ee330e9386489d33360f1bc5e41e7d67356b43b3a60efeabbe2be`
- `PLAY.html` and `dist/index.html`: byte-identical.
- Raw evidence: `test-results/check.json`, per-suite JSON, `scale-benchmark.json`, `browser-benchmark.json` and rendered screenshots.
- Release file inventory: root `MANIFEST.json`, excluding its own recursive hash.

Build and tested-artifact fingerprint checks fail when source or the HTML changes during the run. Documentation has separate release-manifest hashes. Local report export is bounded diagnostics, not a complete replay. The ZIP contains the complete updated source, not just patched HTML.
