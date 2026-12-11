# IRON CHOIR — v0.10: The First Hunger

Version 0.10.0 · working title. A standalone TypeScript fleet-command and engineering prototype. Ships are physical systems; controllers express intent through the same scoped protocol as human and external-agent commands. This package includes source, the exact playable HTML, five captain examples, the local MCP bridge, tests, and measured evidence. No account, model call or external asset is needed for offline play.

## Play

Open **`PLAY.html` in a desktop browser**. `dist/index.html` is byte-identical. Node.js 20+ is only needed for rebuilding, tests, captain compilation and the local bridge. The release runner blocks direct file/HTTP browser navigation: actual Chromium graphics and input were tested using the exact packaged HTML bytes, but those two navigation paths still need local acceptance. The normal pre-push gate does not silently substitute the managed exception.

Start with **The First Hunger**: a conventional fleet meets **the Threnody**, unshielded living vessels with destructible ganglia, finite biomass repair, contact mandibles, and guided spores. **A Thought Severed** puts the living fleet under your control for anatomy experiments. **Where the Spores Sleep** tests regeneration and observed-only targeting in a nebula/rock garden.

The catalogue contains **12 recommended operations, 17 earlier operations/laboratories and a custom Foundry battle**: 26 hull templates, 26 editable starting fittings, 11 weapon families, seven utility options and two carried-wing fittings. All previous scenario IDs remain available.

## The new foundation

All hull contacts now use surviving material, not a solid convex silhouette. Contacted plates can fail before residual separation, producing discrete crumpling rather than bouncing off erased armor. Hierarchical body queries, local material candidates, phase-scoped caches, passive-wreck gating and reduced repeated tactical work support larger fights without increasing the fixed physics timestep. Stable root-based traffic reservations keep carrier and guard slots from reshuffling when a neighbor is lost.

The new **control graph is separate from the power graph**. A living organ needs both delivered power and surviving conductive tissue back to an energized brain. A detached limb keeps its material, momentum and stored energy, but cannot propel, aim, sense or mend itself. A brain-bearing fragment can remain operational if its other required hardware survives. Independent organisms do not die with a larger creature.

Four new content profiles compose these shared mechanisms: **Gnath** mandible hunter, **Vespermaw** spore stalker, **Bastionleaf** guard and **Myriarch** ganglion titan. Three captain policies provide close-contact pursuit, bounded withdraw/mend/return and persistent perimeter guarding. Life-support power has priority, repair consumes finite biomass, and contact attacks cannot penetrate beyond their actual reach. The same mechanisms can be fitted to other hulls; there is no Threnody-only damage or victory branch.

Tissue plates, vascular fibers, pulsing sacs and contracting gills make the fleet visibly organic. Severed tissue loses its pulse. Visual animation does not move colliders or fill empty space. **Ship → Systems Lab → Destroy brain** is an explicit sandbox test; ordinary combat must hit the physical component. **Ganglion** targeting uses a sufficiently detailed observation and does not shoot through intervening armor.

See [release notes](RELEASE_NOTES.md), [foundation contracts and extension recipe](docs/FOUNDATION_V0_10.md), [verification](docs/VERIFICATION.md) and [known limits](docs/KNOWN_LIMITATIONS.md). Improved query structure does not constitute a guarantee of 10× throughput; measured results and limits are recorded separately.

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
