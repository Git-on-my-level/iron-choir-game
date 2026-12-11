# Verification record — v0.1.0

> Historical release record. Its referenced raw files belonged to the v0.1 archive; current `test-results/` files describe v0.2.

Verified in the build container on 21 September 2026. The JSON reports are the machine-readable evidence; this document describes their scope rather than claiming production readiness.

## Automated checks

**64 passing checks: 35 core + 15 MCP/bridge + 14 browser.** Strict TypeScript compilation also passes for 15 application modules, three supplied captain examples, and generated public SDK declarations.

| Suite | Result | Coverage |
|---|---|---|
| `tests/core.cjs` | 35/35 | Fixed-step reproducibility, damage and splits, energy/part conservation, generated hulls, power allocation/isolation, capability-derived outcomes, sensor degradation, fog, leases, delegation, revocation, and validation |
| `tests/mcp.cjs` | 15/15 | Real stdio JSON-RPC and loopback HTTP, lifecycle, observations, accepted/rejected orders, token identity, delegation boundaries, resources, compilation and bounded trials |
| `tests/browser.py` | 14/14 | Standalone boot, advancing combat, viewport sizing, power controls, damaged engines, structural breakup, fitting changes, imported captain execution, hung-captain recovery, hero handoff, large scenario, and mobile-emulated overflow |

Read the exact names/results in `test-results/core.json`, `mcp.json`, and `browser.json`. No unhandled desktop page exceptions were observed in the exercised browser flows. Screenshots in that directory record rendered output, not design mockups.

### Browser method and limits

Python Playwright drove headless Chromium. The HTML was loaded with `page.set_content()` because the container has a managed navigation restriction. No browser administration/security policy was changed. Tests exercised a 1500×1000 desktop viewport and a 390×844 touch-emulated viewport. This verifies these flows under Chromium; it does not certify all browser behavior, file-launch behavior on every OS, real touch ergonomics, Safari, Firefox, or native iOS/Android packaging.

### Agent method and limits

The MCP test harness starts the actual stdio adapter and HTTP bridge, and applies queued commands to an actual headless game core. These are not mocked tool descriptions. Separately, the visual client and isolated captain workers were tested in Chromium. A real Claude Code client/model session was not available. Full Claude Code → bridge → graphical browser acceptance remains an explicit user/next-agent test. No claim is made that an idle agent session runs autonomously without further tool calls.

## Headless performance experiment

Node v22.16.0 on INTEL(R) XEON(R) PLATINUM 8573C (Linux x64; shared container). Seed 2026, 60 warmup ticks, then 900 measured fixed steps representing 30 simulated seconds. Physics step budget at 30 Hz: 33.33 ms.

| Initial ships | Initial physical sections | Mean step | 95th percentile | Maximum step | Headless speed versus real time |
|---|---:|---:|---:|---:|---:|
| 2 | 462 | 0.263 ms | 0.668 ms | 5.477 ms | 126.50× |
| 36 | 8,492 | 2.273 ms | 4.823 ms | 81.176 ms | 14.66× |
| 120 | 22,896 | 24.292 ms | 51.836 ms | 127.847 ms | 1.37× |

The 36-ship scenario is the recommended fleet playtest. The 120-ship case is a stress scenario: its tail latency already exceeds the step budget before rendering. Do not advertise guaranteed smooth 120-ship gameplay from the average alone. Rendering, custom workers, bridge polling, model latency and memory pressure from external clients are excluded. Shared-container timings vary between runs and are not consumer-device performance guarantees.

The measured 36-ship run ended with 49 physical bodies after 13 splits; the 120-ship run ended with 181 bodies after 61 splits. Particles/small visual debris are distinct from independently simulated bodies. See `test-results/benchmark.json` for shots, hits and lost parts.

## Reproduction

```sh
npm test
node scripts/benchmark.cjs
# Optional, after installing Python Playwright and Chromium:
python tests/browser.py
```

No npm package download is required for build/core/MCP verification. Browser test dependencies are not bundled. The pinned TypeScript compiler and license are included. `tests/browser.py` accepts `CHROMIUM` for the executable path.

## Not established by these tests

Fun or competitive balance; long campaign stability; hundreds of simultaneous external models; hostile third-party captain safety; physical-device touch usability; cross-engine bitwise floating-point determinism; public-network hosting security; production-scale frame pacing; an actual Claude Code session. Review `KNOWN_LIMITATIONS.md` and `PROTOTYPE_FINDINGS.md` before extending the game.
