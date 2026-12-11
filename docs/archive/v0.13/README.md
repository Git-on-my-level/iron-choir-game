# IRON CHOIR — v0.13: Ebb and Rend

Version 0.13.0 · standalone TypeScript fleet-command and engineering prototype. Ships are physical systems; players, captains and external agents express intent through scoped channels. Offline play needs no account, inference service or external asset.

## Play

Open **`PLAY.html` in a desktop browser**. `dist/index.html` has identical bytes. Node 20+ is needed only for building, tests, compiling captains and the optional local bridge. This runner exercises the exact HTML in real Chromium but cannot certify direct file/localhost navigation; see [verification](docs/VERIFICATION.md).

Start with **Ebb and Rend**: a Myriarch, spore stalkers and mandible hunters face a shielded industrial fleet. It exercises sustained pressure, regenerative retreat and return without scripted damage or successes. **Glass and Iron** compares two hollow Lyras with three solid Atlases at fitted fleet budgets within 1.3%, using the same weapon, utility and reactor choices. It is a balance laboratory, not a claim of equal win rates.

The catalogue contains **32 hull templates, 32 starting fittings, 15 weapon families, 11 utility packages, 17 stock doctrines and 35 authored scenarios**, plus custom Foundry battles. Twelve operations remain on the main menu; all older scenario IDs remain accessible through Laboratories. Counterpoint and its six specialist hulls, the living race, carriers, siege stations and earlier foundations remain included.

## What changed

**Living durability has three separate resources.** Surviving brain-controlled tissue always has slow intrinsic mending, even with empty glands. Powered glands supply much faster regenerative surges from a rechargeable work reserve. Only fabricating missing anatomy consumes finite biomass. Destroyed brains never regrow, and disconnected brainless tissue remains inert. The inspector separates intrinsic rate, burst rate, charge, recharge delay and fabrication stock.

**Attack–retreat–return is a real captain cycle.** Wounded depleted maulers can withdraw to recharge, then return at authored integrity/reserve thresholds or a hard deadline. Stalkers use the same recovery primitive. Cooldowns prevent immediate retreat loops and target changes do not renew the deadline. This is local unit adaptation, not a scripted or synchronized fleet-wave controller. Your explicit movement and power orders still win.

**Mandibles reach actual surfaces.** Faster articulation, short prediction from observed motion, velocity-matched approaches and bounded three-ray cuts make close attacks more reliable. One swing splits one damage budget across real traces; it cannot cut through a gap, rock, friendly hull or beyond its reach. Progress watches actual contact damage rather than just attempted swings. No hidden latch, teleported attack or collision immunity was added.

**Hollow ships retain their structural backing.** Routing a power bus through armor no longer replaces it with an unarmored fragile tile. Shields are stronger, with additional physical mass and power demand; exposed rim placement and same-island resonators provide better coupling. These rules apply to every hull. Hollow ships retain lower material mass/HP and vulnerable struts/projectors, not a hidden class bonus.

**Regression receipts are clearer.** Friendly collision totals now distinguish separate fleet roots from pieces of the same broken ship recontacting. All old inclusive damage remains counted and all physical impacts remain enabled. Fast regression checks, actual battle rollouts and the source extension guide cover the changed resource, steering and hardware contracts.

Select a ship and use **Ship → Regenerative reserve** for Auto surge, Hold reserve and Mend now. Use **Captain decisions & regeneration** for recovery reasons and deadlines. **Systems Lab → Excise distal tissue** removes real anatomy; **Destroy brain** demonstrates the hard limit. Those are explicit sandbox interventions, not ordinary agent permissions.

See [release notes](RELEASE_NOTES.md), [balance mechanisms and extension contracts](docs/BALANCE_V0_13.md), [verification](docs/VERIFICATION.md), [playtest plan](docs/PLAYTEST_PLAN.md) and [limits](docs/KNOWN_LIMITATIONS.md). Earlier expansion documentation is retained as historical implementation context.

## Controls

| Action | Control |
|---|---|
| Select and center without changing scale | Click a friendly ship; Shift-click adds selection |
| Inspect at a useful zoom | Double-click, Focus, or F |
| Move / attack observed hostile | Right-click; or choose an order then click |
| Camera | Wheel, arrow keys, right/middle drag; touch pan/pinch |
| Pause / speed | Space; 1×, 2×, 4×, 10× buttons (actual rate shown) |
| Possess / return | P; W/S thrust, A/D heading, Q/E strafe |
| Break away / hold / move | R / H / M |
| Hull detail / sensor overlay / frame known map | X / G / V |
| Visibility rules | Lower-left visibility selector; scenario menu override |
| Broadside / bomb pass | Broadside or Strike run order; Port/Starboard in Ship inspector |
| Foundry / clear view | B / Tab |
| Hide/show components | Fleet, Ship, Map, Intel, Log buttons |
| Power and aiming policy | Open Ship inspector; select Normal/Charge/Burst and Threat/Nearest/Finish |
| Push a physical wreck | Select tugs → Push → click an observed wreck → click a destination; type `push` for autonomous salvage |
| Read battery contribution | Ship inspector → Combat contribution (primary/secondary shots, shield/structural work, defense acquisition/cooling, ballistic runway and ETA) |
| Carrier policy | Select carrier → Flight decks → Auto, Assault, Defend, Hold stock, Recall wing; Select deployed wing |
| Inspect autonomous decisions / regrowth | Ship → Captain decisions & regeneration |
| Living regeneration | Ship → Regenerative reserve → Auto surge / Hold reserve / Mend now |
| Exercise damage response | Ship → Systems Lab → Destroy all weapons / Excise distal tissue |
| Report a problem | Report button; save the generated diagnostic JSON |

Closing the inspector does not deselect the ship. Single-click preserves the relative scale of a fighter and capital ship instead of making every selection fill the screen. Weapons operate automatically, including during possession. Manual movement overrides preserve the underlying mission; release them to return to the captain.

The command box is a deliberately small offline grammar, not a built-in LLM. Examples include `all engage`, `target brain`, `broadside port`, `strike`, `power shields`, `launch`, `hold wing`, `recall wing`, and `move 400, -200`. Free-form language belongs to a connected agent.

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
npm run bench:polish
npm run bench:balance
npm run bench:expansion
npm run test:content:exhaustive
node scripts/benchmark-unit-ai.cjs
npm run bench:foundation
npm run bench:tactics
npm run bench:endurance
npm run bench:capitals
python3 scripts/benchmark-browser.py
node scripts/compile-captain.cjs captains/kite.ts
```

Five compiled `.captain.json` examples are already included for offline import through Agents. Full semantic checking is separate from lightweight in-game transpilation.

## Source and handoff

Read **[AGENTS.md](AGENTS.md)** first. The current code map is [IMPLEMENTATION.md](docs/IMPLEMENTATION.md), the next playtest is [PLAYTEST_PLAN.md](docs/PLAYTEST_PLAN.md), and [docs/foundation/](docs/foundation/README.md) preserves the original design pack. Historical reports are explicitly under `docs/archive/` or titled by their old version; they are not current verification.

`src/core/` has the rendering-independent simulation. `src/web/` has Canvas/DOM presentation. `src/agents/` has the SDK and worker isolation. `server/` has the local agent bridge. `tests/` and `test-results/` contain executable checks and measured evidence. `MANIFEST.json` records release file hashes.

No public license is assigned to original project code. Third-party licenses/notices are included in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). No native desktop/mobile package, multiplayer server, save/resume system or complete campaign ships in this prototype.
