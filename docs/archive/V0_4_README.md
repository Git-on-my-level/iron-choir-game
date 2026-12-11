# IRON CHOIR — v0.4: A Measure of Empires

**Build the ship. Command the battle. Delegate what you choose.**

Version 0.4.0 · 21 September 2026 · working title.

A playable web-first engineering and fleet-command prototype. This complete package contains the standalone game, TypeScript source, local MCP bridge, captain examples, tests, measured results and design record. No hosted AI or account is required to play. This is not a finished campaign or a competitively balanced release.

## Play

Download/open **`PLAY.html` in a desktop browser**, not an attachment preview. It contains its own scripts, styles and procedural assets and makes no external asset requests. The ZIP's `dist/index.html` is byte-identical. Node is needed only to rebuild, run source tests, compile captains or use the local agent bridge.

Start with **A Measure of Empires** for fighters through a 7.6 km dreadnought. Try **The Wayfarer Gate** for an anchored small station, **Suns in Their Cages** for reactor architectures, and **The City Between Stars** for an eight-sector settlement with separate neutral and hostile districts. The paired **Price of Momentum / Price of Distance** scenarios use identical station defenses and attacker fittings with different tactics, so ramming can be compared with actual weapons rather than an unrelated fleet.

The original tutorial, matched duel, subsystem-damage laboratory, collision range, convoy extraction, relay control, torpedo siege, nebula battle and 36-ship fleet battle remain. There are **16 presets**, **13 hull templates**, **11 editable fittings**, **6 weapon families** and **4 utility configurations**.

**120 ships remains an unsupported stress scenario.** Large mixed-scale scenes use coarse physical pieces to remain tractable, but fragment-heavy battles still produce expensive tail frames. Consult [measured verification](docs/VERIFICATION.md), not the on-screen smoothed FPS counter alone.

## What changed

- Real geometry and inertia from fighters/corvettes to frigates, cruisers, battleships, dreadnoughts, small stations and independent settlement sectors.
- Mixed-size plates, beams, wedge edges and lightweight trusses. Physical armor layers with uniform, armored-prow, internal-citadel and spaced layouts.
- Stable fission, heavy fusion, volatile antimatter and pulse-storage installations; Normal, Charge and Burst controls. Reactor/capacitor breaches can split hulls and damage nearby vessels.
- Expanded shield perimeters trade power and recharge for coverage/capacity. Shots fired underneath can reach armor without crossing the field.
- Near-surface sensing of enormous objects, coarse contacts versus fire-control quality, longer dated memory, bounded reacquisition, and predictive projectile aiming.
- Threat/nearest/finish target policies exposed to players and agents; neutral districts excluded from automatic hostile targeting.
- Predictive friendly clearance includes the swept space needed to rotate a long hull. Public debris-belt bounds discourage runaway pursuit without teleporting ships.
- Fragment imagery uses surviving geometry rather than cloning the original whole hull into every fog ghost.
- Collapsible panels, a compact selected-ship strip, clear-view mode, click-to-center and scale-aware focus. No floating HULL IMPACT text.
- Mandatory rendering-pixel invariants, negative controls, source/artifact fingerprints, a fast local check runner, opt-in pre-push hook and CI template.

Read [release findings](docs/SCALE_AND_POWER_V0_4.md) and [limitations](docs/KNOWN_LIMITATIONS.md) for precise boundaries.

## Controls

| Action | Control |
|---|---|
| Select and center without changing scale | Click a friendly ship; Shift-click adds selection |
| Inspect at a useful zoom | Double-click, Focus, or F |
| Move / attack observed hostile | Right-click; or choose an order then click |
| Camera | Wheel, arrow keys, right/middle drag; touch pan/pinch |
| Pause / speed | Space; 1×, 2×, 4× buttons |
| Possess / return | P; W/S thrust, A/D heading, Q/E strafe |
| Break away / hold / move | R / H / M |
| Hull detail / sensor overlay | X / G |
| Foundry / clear view | B / Tab |
| Hide/show components | Fleet, Ship, Map, Intel, Log buttons |
| Power and aiming policy | Open Ship inspector; select Normal/Charge/Burst and Threat/Nearest/Finish |
| Report a problem | Report button; save the generated diagnostic JSON |

Closing the inspector does not deselect the ship. Single-click preserves the relative scale of a fighter and capital ship instead of making every selection fill the screen. Weapons operate automatically, including during possession. Manual movement overrides preserve the underlying mission; release them to return to the captain.

The command box is a deliberately small offline grammar, not a built-in LLM. Examples include `all engage`, `power shields`, and `move 400, -200`. Free-form language belongs to a connected agent.

## Local multi-agent play

With Node.js 20+ available, run from this extracted directory:

```sh
node server/bridge.cjs
```

Open the **private URL printed by the server**, not a separately opened offline file. Select ships, open **Agents → Delegation**, and create an **External agent / MCP** actor. Choose its units, observation scope and control channels. **Get MCP connection** supplies an actor-scoped configuration command for your own client.

Create multiple actors for different sessions: a movement-only fighter commander, a power officer, an observer, or another organization. Do not give ordinary agents the graphical host token. The browser remains the simulation authority and must stay open. An idle agent session does not automatically become a continually running officer.

The real local MCP/HTTP subprocess boundaries are integration-tested. An actual Claude Code client/model session is **not verified in this environment**. See [MCP setup and permissions](docs/MCP.md).

## Build and verify

The TypeScript compiler is pinned and vendored. Runtime play, building and core tests require no `npm install`.

```sh
npm run build
npm run typecheck
npm run test:core
```

Set up browser-test dependencies once, outside the push gate:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
```

`npm run check` builds, strict-checks, runs mechanics and MCP checks, then renders the shipping HTML in a real browser. It must observe actual vessel pixels, not just a working HUD. It performs no downloads or model calls during the warm run. Use `PYTHON` to choose your Python executable, or `CHROMIUM` to use an already installed Chromium executable.

Inside your Git repository, enable the repository-local hook with:

```sh
npm run hooks:install
```

The hook requires actual file and localhost browser navigation. It rejects the managed-environment exception used to produce this package's browser evidence. See [testing details](docs/TESTING.md) and the report's explicit `gate` field. The GitHub workflow is included as a template; it has not been run in your repository.

Optional longer experiments, deliberately excluded from pre-push:

```sh
npm run bench:scale
python3 scripts/benchmark-browser.py
node scripts/compile-captain.cjs captains/kite.ts
```

Three compiled `.captain.json` examples are already included for offline import through Agents. Full semantic checking is separate from lightweight in-game transpilation.

## Source and handoff

Read **[AGENTS.md](AGENTS.md)** first. The current code map is [IMPLEMENTATION.md](docs/IMPLEMENTATION.md), the next playtest is [PLAYTEST_PLAN.md](docs/PLAYTEST_PLAN.md), and [docs/foundation/](docs/foundation/README.md) preserves the original design pack. Historical reports are explicitly under `docs/archive/` or titled by their old version; they are not current verification.

`src/core/` has the rendering-independent simulation. `src/web/` has Canvas/DOM presentation. `src/agents/` has the SDK and worker isolation. `server/` has the local agent bridge. `tests/` and `test-results/` contain executable checks and measured evidence. `MANIFEST.json` records release file hashes.

No public license is assigned to original project code. Third-party licenses/notices are included in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). No native desktop/mobile package, multiplayer server, save/resume system or complete campaign ships in this prototype.
