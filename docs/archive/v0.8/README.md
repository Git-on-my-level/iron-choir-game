# IRON CHOIR — v0.8: Under a Falling Sky

**Build the ship. Command the battle. Delegate what you choose.**

Version 0.8.0 · working title. Web-first, offline-playable TypeScript engineering and fleet-command prototype. This package includes the exact playable build, source, local MCP bridge, five captain examples, regression suite, optional long-battle benchmarks, and the design record. No hosted model, account, or external assets are required for ordinary play. This is not a finished campaign or a balanced competitive release.

## Play

Open **`PLAY.html` in a desktop browser**. The `dist/index.html` copy is byte-identical. Node 20+ is needed only for rebuilding, testing, compiling captains or running the local agent bridge; the game itself is standalone. Browser file/localhost navigation was blocked in the release-test runner, so those transport paths remain an explicit local acceptance step; real Chromium pixel/input tests did run on the exact packaged HTML bytes.

Start with **The Weight of the Dead** to see two powered wreck drivers use a spent capital as ammunition. Then run **Under a Falling Sky**, an open-visibility siege with finite defenders and external attacker waves. **The Last Aperture** now has meaningful fortress counterfire; **Twelve Little Suns** demonstrates protected launch courts, finite reserves, and grouped sorties.

There are **12 recommended operations and 14 earlier/laboratory presets**, plus the custom Foundry battle. All earlier scenario IDs remain available. The Foundry has **22 hull templates, 22 editable starting fittings, nine weapon families and seven utility options**, plus two carried-wing fittings.

## What changed in 0.8

Physical weapon mounts on open frames now seek free outward firing lanes rather than being buried in their own armor. Every battery considers its own arc, range, obstruction and actual traverse. Explicit focus binds primary weapons; secondary batteries retain close defense. The inspector exposes measured contribution instead of assuming a large silhouette means useful firepower.

Ion weapons retain a weak-versus-armor tradeoff, with better projectile reach and a local, short-lived shield-recharge interruption. Compact target assessment discourages wasting these shots on already depleted shields. No actor receives hidden enemy state.

Carriers with protected courts launch inside their material envelope, reserve swept exit lanes, stabilize heading during departure, and muster wings after they clear the gallery. A blocked court waits without consuming inventory or moving the launch to an exposed point. Ordinary solid carriers retain external ports. Recall still does not dock, repair or replenish.

**Mule wreck drivers** install heavy, power-hungry induction grapples. They move observed, non-anchored wrecks with reciprocal physical force, build velocity, and release them toward enemies. The towing ship must supply power and counter the reaction with its own thrust. Debris keeps its original material, mass, allegiance and collision rules.

The new siege has an actual exposed core, fixed defending capitals/carriers, finite hangar stock, and increasingly varied external waves. Later attackers bring pushers that use real battle debris. Waves wait for clear arrival space or the documented population budget; no existing wreck is erased to make room, and no timer kills the station.

Read [release notes](RELEASE_NOTES.md), [implementation findings](docs/ENDURANCE_V0_8.md), [known limits](docs/KNOWN_LIMITATIONS.md), and [measured verification](docs/VERIFICATION.md). The **120-ship fragmentation case remains unsupported**, and late endurance battles can exceed the fixed-step budget. Requested 10× remains best-effort; watch achieved speed, not only FPS.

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
| Read battery contribution | Ship inspector → Combat contribution (primary/secondary shots, shield/structural work, ion drain) |
| Carrier policy | Select carrier → Flight decks → Auto, Assault, Defend, Hold stock, Recall wing; Select deployed wing |
| Report a problem | Report button; save the generated diagnostic JSON |

Closing the inspector does not deselect the ship. Single-click preserves the relative scale of a fighter and capital ship instead of making every selection fill the screen. Weapons operate automatically, including during possession. Manual movement overrides preserve the underlying mission; release them to return to the captain.

The command box is a deliberately small offline grammar, not a built-in LLM. Examples include `all engage`, `broadside port`, `strike`, `power shields`, `launch`, `hold wing`, `recall wing`, and `move 400, -200`. Free-form language belongs to a connected agent.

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
