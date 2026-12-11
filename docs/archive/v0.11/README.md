# IRON CHOIR — v0.11: Second Nature

Version 0.11.0 · standalone TypeScript fleet-command and engineering prototype. Ships are physical systems; players, captains and external agents express intent through scoped channels. Offline play needs no account, inference service or external asset.

## Play

Open **`PLAY.html` in a desktop browser**. `dist/index.html` has identical bytes. Node 20+ is needed only for building, tests, compiling captains and the optional local bridge. This runner could exercise the exact HTML in Chromium but not certify direct file/localhost browser navigation; see [verification](docs/VERIFICATION.md).

Start with **Second Nature**, a mixed-fleet dogfood operation in the Nerve Reef. Blue has a Myriarch, an Eidolon carrier, shield escorts and unshielded lancers. No opening damage or successful attack is scripted. Also replay **The First Hunger**, **A Thought Severed** and **Twelve Little Suns**.

Select a friendly ship and open **Ship → Captain decisions & regeneration** to see its selected role, alternatives, reasons, progress and anatomy growth. **Ship → Systems Lab → Destroy all weapons** exposes damage-driven shielding or ramming. **Excise distal tissue** removes a real section from a living ship; resume to watch paid regrowth. **Destroy brain** still leaves an inert physical body. These buttons are labeled sandbox interventions, not ordinary captain permissions.

The catalogue has **30 authored scenarios**, including 12 recommended operations, plus custom Foundry battles; all earlier IDs remain. There are still 26 hulls and 26 starting fittings. This release concentrates on making existing units useful, not another large roster expansion.

## What changed

**Captain foundations.** Surviving hardware affordances, utility-scored task selection, commitment/progress memory, motion execution and power intent are distinct layers. Installed, controllable and currently supplied weapons are different facts. Damage can cause a captain to recover, interpose real shields, or commit propulsion to a valuable reachable enemy. Cooldowns and an intentionally zero weapon-power allocation do not cause suicidal replanning. Explicit movement/manual/power orders retain their channel priority.

**Myriarch and melee.** A contact attacker commits an actual mandible and an approach axis, not a hull-center radius. It considers estimated approach and turn cost, avoids futile autonomous pursuit of fast crossing/receding escorts, and can try another mount when progress stalls. Contact combat does not yield to armed hostile traffic as though it were friendly traffic. Guards leave the forward contact corridor open. The Myriarch also has larger real drives, with greater mass and demand; there is no class-only thrust bonus.

**Carrier usefulness.** Loaded carriers get transit-oriented power for Move/manual helm. Unused category power is redistributed only among enabled loads. A carrier begins supporting its deployed wing even when replacement craft remain in reserve; an empty deck no longer drains weapon allocation. Carrier fittings add two modest medium beams while retaining much less primary firepower than a combat-only sister hull. The Eidolon's real engines and maneuvering hardware are strengthened, with physical costs.

**Paid anatomy regrowth.** Living ships can rebuild missing hull, nerve bridges and organs outward from surviving brain-controlled tissue. New sections have fresh physical IDs, collision material and ordinary power/control dependencies. Biomass and fabrication work are finite; material mass transfers from surviving glands. Rebuilt stores start empty. A blocked site yields to another available frontier. A destroyed brain cannot regrow, and detached brainless tissue cannot repair itself. Buds and new tissue are visibly animated.

See [release notes](RELEASE_NOTES.md), [unit-AI contracts and extension recipe](docs/UNIT_AI_V0_11.md), [implementation](docs/IMPLEMENTATION.md), [verification](docs/VERIFICATION.md), and [limits](docs/KNOWN_LIMITATIONS.md). Older foundation contracts remain; historical claims of repair-only biology are superseded by this release.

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
