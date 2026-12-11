# Verification record — v0.2.0

Verified in the build container on 21 September 2026. Reports in `test-results/` are current v0.2 evidence. The earlier release record is preserved in `docs/archive/V0_1_VERIFICATION.md`; do not confuse its numbers or machine with this build.

## Automated checks

**113 passing checks: 35 core + 29 polish mechanics + 15 MCP/bridge + 14 original browser flows + 20 polish browser flows.** Strict TypeScript checking passes for 19 application modules, three supplied TypeScript captains, and generated public SDK declarations. All original suites were rerun, not assumed to pass from v0.1.

| Suite | Result | Scope |
|---|---:|---|
| `tests/core.cjs` | 35/35 | Reproducibility; damage, power, splits and conservation; perception; authority, delegation and handoff; bounded compiler/runtime behavior |
| `tests/polish.cjs` | 29/29 | Contact-age continuity; radio freshness; hidden-enemy steering isolation; hull envelopes; momentum/energy, locality and reciprocal impacts; substeps; arrival, range keeping, orbit and break-away; traffic/deployment clearance; JSON-safe telemetry |
| `tests/mcp.cjs` | 15/15 | Actual stdio/HTTP lifecycle, scoped observations/actions, delegation, compilation, isolated trials, credentials/origins and receipts |
| `tests/browser.py` | 14/14 | Standalone boot, battle progress, power/damage/fitting, actors, imported and hung captains, manual handoff, large scenario and mobile-emulated layout |
| `tests/polish_browser.py` | 20/20 | Actual bundled renderer contact snapshots; unseen movement/removal; ghost picking/expiry; visual-only sensor toggle; orbit/range/escape controls; preserved channel authority; helm and impact feedback; group spacing; pause and reset |

The exact assertions and fixtures are shipped. No unhandled page exceptions occurred in the completed browser runs. These are regression checks, not 113 independently established claims of fun, balance or production safety.

## Focused simulation measurements

In a weapons-safed two-frigate fixture starting with equal-and-opposite tangential velocity, both Engage controllers settled near the requested 600 m separation. At 60 simulated seconds the separation was 621.06 m and relative velocity was effectively zero. The deadband and quantized reports mean exact geometric convergence to 600.000 m is neither promised nor required.

In a deliberate 420 m orbit around a stationary target, the sampled late-run mean radius was 443.03 m. It continued moving tangentially. This distinguishes intentional circulation from incidental range-keeping drift.

Three ordinary matched-duel seeds resolved at 60, 42, 46 simulated seconds. This is a three-seed regression, not a balance survey or a guarantee that every ship design and mission terminates.

The weapons-safed capital collision range produced 3 physical impact receipts and 2898.95 recorded collision-related structural damage in five simulated seconds. Both hulls changed motion and sustained localized loss; guns fired zero shots. Disabled propulsion is part of initial scenario setup, so total removed-part counters also include those initial removals. Mechanical tests separately exercise low-speed shoves, glancing blows, no-damage overlap correction, friendly impacts, angular response, asteroid contact, and primary light-ram energy limits. Secondary reactor explosions remain possible.

## Headless performance

v22.16.0 on AMD EPYC 9V74 80-Core Processor (linux x64; shared container). Seed 2026; 60 warmup ticks followed by 900 timed ticks, representing 30 simulated seconds. Each tick has two movement/contact substeps. Budget at 30 Hz: 33.33 ms.

| Initial ships | Initial sections | Mean tick | 95th percentile | Max tick | Final physical bodies |
|---:|---:|---:|---:|---:|---:|
| 2 | 462 | 0.189 ms | 0.500 ms | 3.975 ms | 2 |
| 36 | 8,492 | 3.091 ms | 5.411 ms | 20.256 ms | 52 |
| 120 | 22,896 | 20.842 ms | 26.977 ms | 47.322 ms | 162 |

This measures the core only: no Canvas rendering, custom worker captains, bridge polling, external-model work or client display pacing. Use the 36-ship preset for the main fleet playtest. The 120-ship case is still a stress scenario: its maximum step exceeds the real-time budget even headlessly, its battle lasts longer than this sample, and aggregate browser work has no guaranteed margin. Timings are not consumer-device guarantees. Hardware and scenarios differ from the v0.1 record; do not claim an apples-to-apples speedup from these numbers.

## Browser evidence and limits

Playwright drove headless Chromium with real `PLAY.html` content injected via `page.set_content()`, accommodating the managed build environment's URL navigation restrictions. Main flows used 1500×1000; polish fixtures used 1600×1000; portrait touch emulation used 390×844. Screenshots include `battle.png`, `fog-memory.png`, `sensor-field.png`, `impact.png`, and the fitting/agent/mobile screens.

Fog regression fixtures deliberately move and remove an unseen enemy while retaining its observed history. Impact fixtures deliberately safe guns and disable drives. These controlled fixtures are disclosed so screenshots/tests are not mistaken for organically observed human play sessions. Collision audio synthesis and its toggle are implemented, but subjective sound quality was not listener-tested here.

Physical phones, Safari, Firefox, native wrappers, long human sessions, complete accessibility and a real Claude Code model/client session were not tested. MCP was tested through actual local processes and the graphical runtime separately, not through an available Claude Code session. Trusted-code watchdog tests are not a hostile-code security certification.

## Reproduction

```sh
npm test
node scripts/benchmark.cjs
# Optional Python Playwright + Chromium installation required:
python tests/browser.py
python tests/polish_browser.py
```

Set `CHROMIUM` to the browser executable when necessary. Build/core/MCP checks need no npm dependency download; the pinned compiler/license are included. Review `KNOWN_LIMITATIONS.md` and `POLISH_PASS_V0_2.md` before extrapolating these results.
