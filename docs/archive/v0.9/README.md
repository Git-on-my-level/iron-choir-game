# IRON CHOIR — v0.9: The Long Throw

Version 0.9.0 · working title. A standalone TypeScript fleet-command and engineering prototype. Ships are physical systems; controllers express intent through the same scoped protocol as human and external-agent commands. This package includes source, the exact playable HTML, five captain examples, the local MCP bridge, tests, and measured evidence. No account, model call or external asset is needed for offline play.

## Play

Open **`PLAY.html` in a desktop browser**. `dist/index.html` is byte-identical. Node.js 20+ is only needed for rebuilding, tests, captain compilation and the local bridge. The release runner blocks direct file/HTTP browser navigation: actual Chromium graphics and input were tested using the exact packaged HTML bytes, but those two navigation paths still need local acceptance. The normal pre-push gate does not silently substitute the managed exception.

Start with **The Weight of the Dead** for remote retrieval and ballistic release. **The Architecture of War** demonstrates the corrected hollow-capital broadside behavior. **The Last Aperture** now has a real containment collar, separate power plants, inner defenses and protected fighter galleries. **Under a Falling Sky** exercises them under recurring external waves; late debris-heavy siege performance remains a stress case.

The catalogue remains **12 recommended operations, 14 laboratories/earlier operations and a custom Foundry battle**. There are 22 hull templates, 22 editable starting fittings, nine weapon families, seven utility options and two carried-wing fittings. This is a polish release, not another collection of near-duplicate scenarios.

## What changed in 0.9

**Working broadside designs.** The hollow-hull builder previously ignored broadside layout. It now installs the intended lateral primary mounts. Added hardware has mass, power demand and reference cost; because sockets replace material, total finished-hull mass need not increase. A bank-aware firing envelope, target commitment and distance-limited velocity matching stop slow capitals copying a distant charging enemy's velocity and backing away without firing.

**Actual long throws.** Wreck drivers rank observed cargo by mass, installed force, travel cost and acceleration runway. They retrieve remote hulls, get behind them, build momentum, release on a predicted material-crossing trajectory, and stand clear. Recently released roots are excluded from immediate recapture. The salvage laboratory starts with a 19 km center-to-center range and a load several kilometers behind the tugs. The same policy applies to wreckage created during other battles.

**A guarded fortress.** The core retains normal reactor HP behind a physical, offset containment collar. Four auxiliary plants power perimeter facilities. Eight protected launch galleries hold 288 finite interceptors (192 with the bomber fitting), but the initial station's deployed interceptor limit is 24 and the existing per-side active-wing limit is still 36. Launches use material-checked dogleg routes rather than appearing through the new armor. Stock, mass, demand, damage and clearance all remain real.

**Local defenses with counterplay.** Large hollow hulls have inner-facing posts as well as external batteries. Close-defense guns have short reach, bounded damage, finite traverse, sensor-dependent acquisition and burst cooling. Camping is punishable; switching targets, crossing quickly, saturating a post or destroying its power/structure can create an opening. No invisible defensive aura or class-wide invulnerability is added.

**Shield crossing correction.** A depleted shield previously could delete the unabsorbed remainder of a shell if the hull was beyond that tick's travel segment. Residual energy now keeps travelling normally. This is a physics bug fix and changes some older balance outcomes.

See [release notes](RELEASE_NOTES.md), [implementation findings](docs/TACTICS_V0_9.md), [verification](docs/VERIFICATION.md) and [known limits](docs/KNOWN_LIMITATIONS.md). Deterministic fixtures are regression evidence—not proof of every trajectory, optimal balance, or all-device performance.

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
