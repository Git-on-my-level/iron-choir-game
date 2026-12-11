# IRON CHOIR — v0.12: Counterpoint

Version 0.12.0 · standalone TypeScript fleet-command and engineering prototype. Ships are physical systems; players, captains and external agents express intent through scoped channels. Offline play needs no account, inference service or external asset.

## Play

Open **`PLAY.html` in a desktop browser**. `dist/index.html` has identical bytes. Node 20+ is needed only for building, tests, compiling captains and the optional local bridge. This runner can exercise the exact HTML in real Chromium but cannot certify direct file/localhost browser navigation; see [verification](docs/VERIFICATION.md).

Start with **Counterpoint**, a mixed-fleet battle that includes all six new blue hulls. **Many Hands** gives repair tenders and interceptors a smaller escort engagement. **The Oblique Hunger** pits shieldless flank predators against an industrial siege line in a sensor-limited garden. There is no scripted opening damage, forced repair, free reinforcement or successful hit in these three operations.

The catalogue now has **32 hull templates, 32 starting fittings, 15 weapon families, 11 utility packages, 17 stock doctrines and 33 authored scenarios**, plus custom Foundry battles. Twelve operations remain on the main menu; older scenes stay under Laboratories and retain their IDs. Open Foundry to mix the new components with old hulls. Choosing a starting fitting loads its intended weapon/module/doctrine defaults; every field remains editable.

## What changed

| New hull | Distinct job |
|---|---|
| Saros | Split-boom lance destroyer; commits a continuous powered track before a focused shot. |
| Moraine | Heavy siege arsenal; long-range physical sabot penetrators, weak against intact shields. |
| Hospice | Armed maintenance tender; finite surface-delivered allied repairs, casualty prioritization and service stations. |
| Bellwether | Electronic picket; shield/charge disruption, a local jammer and a long-range report relay. |
| Censer | Interception escort; seven-pellet fans, physical PD and powered heat exchangers. |
| Veilfin | Living ray predator; shield suppression, committed crossfire, finite anatomical regrowth and a vulnerable brain. |

**Four weapon primitives.** Focused lance, sabot driver, flechette fan and suppressor siphon use shared firing, tracing, shielding, power and damage paths. Delivery, guidance, interception, spread, damage affinity, charge time and disruption are typed content traits instead of a growing list of weapon-name branches. The siphon destroys struck stored charge; it does not transfer that energy to the attacker.

**Four modules.** Nanoforges perform finite, in-range, unobstructed allied work. Fire-control computers improve powered same-island traverse/acquisition. Heat exchangers accelerate actual defense cooldown without removing heat locks. Relays extend communication, not sensors. All are destructible paid hardware, not hull-class auras.

**Four captain doctrines.** Triage allocates casualties and follows exterior service stations. Pickets protect a heavier ally's near flanks. Crossfire keeps an observed target-relative bearing instead of endlessly orbiting. Siege cycles approach, brace/track and bounded relocation using real volleys and timeouts. All still use ordinary traffic, arrival, power and permission primitives. A disarmed tender can remain useful when its service paths survive.

**Dogfood fixes.** Compound-hull wiring now prefers real backbone bypasses around terminal loads rather than routing an unrelated service organ through a gun. Fragmentation clears per-body support and maneuver memory. Live inspection preserves expanded decision panels through forced refreshes. Tests cover all content pairs in the fast gate and retain a separate exhaustive triple sweep.

Select a ship and open **Ship → Captain decisions & regeneration** for role choices, rejected alternatives, growth and service receipts. **Combat contribution** records actual shots and damage. **Systems Lab → Destroy all weapons** still exposes shielding/ramming/maintenance responses; **Excise distal tissue** exercises paid biological regrowth. These are explicit sandbox interventions, not ordinary agent permissions.

See [release notes](RELEASE_NOTES.md), [expansion and extension contracts](docs/EXPANSION_V0_12.md), [verification](docs/VERIFICATION.md), and [limits](docs/KNOWN_LIMITATIONS.md). Earlier foundation work is retained, not replaced.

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
