> Historical v0.2 release document, retained for provenance. This is not the current README or test status.

# IRON CHOIR — v0.2 playable polish pass

**Build the ship. Command the battle. Delegate what you choose.**

Version 0.2.0 · 21 September 2026 · working title, not a settled product name.

This is a playable implementation of the AI Space Game design pack. It includes the actual simulation, visual client, TypeScript source, three example captains, a local MCP bridge, reproducible tests, and implementation findings. It is not a finished campaign, a balanced competitive game, or a claim that every design-pack feature has shipped.

## What changed in v0.2

This iteration addresses the first playtest: jarring fog, involuntary circling, and weightless collisions. Contacts now blend into dated silhouettes with growing uncertainty; a shaded sensor field makes coverage legible. Range keeping is separate from intentional orbit, braking is smoother, and **Break away [R]** escapes along a fixed vector. Collisions use hull geometry, reciprocal momentum, localized damage, and audiovisual receipts. A new **When Titans Collide** impact range isolates their feel.

The inspector adds stopping distance, observed/requested range, closing speed, avoidance, and derived failure warnings. Initial formations and mixed-size group-move destinations now leave physical hull clearance. All existing offline, fitting, tutorial, captain and MCP paths remain.

Read [the design and implementation findings](../POLISH_PASS_V0_2.md) and [current verification](V0_2_VERIFICATION.md). Collision tuning is provisional; economic ramming balance has not been proven.

## Play immediately

Open **`PLAY.html` in a desktop browser**. Everything needed for offline play is in that one file. No account, API key, npm install, or external asset service is required. Download the file first; a chat application's HTML preview may not execute it.

Start with **The First Exchange** (matched frigates), **Dead in the Water** (engine-loss experiment), then **The Iron Line** (36 ships). **When Titans Collide** safes weapons and drifts two capital hulls into a repeatable impact. **A Hundred Burning Suns** starts 120 ships and is a performance stress scenario. The Flight Academy is a seven-step guided walkthrough, not a campaign progression system.

Desktop keyboard/mouse is the primary test target. Touch selection, move orders, pan, pinch zoom, and responsive layouts are implemented. Physical iOS/Android hardware, Safari, Firefox, and native desktop/mobile wrappers have not been verified in this build.

## Play with Claude Code or another MCP client

Install Node.js 20 or newer if it is not already available. Extract this entire folder, open a terminal in it, and run:

```sh
node server/bridge.cjs
```

Open the **private URL printed by the server**. Keep that graphical game window open. In the game, select ships, open **Agents → Delegation**, choose **External agent / MCP**, and grant only the desired units, observation scope, and control channels. Create the actor, then click **Get MCP connection**. The game generates a complete `claude mcp add` command with the real local script path and a token scoped to that actor.

Connect separate agent sessions to separate actors. For example: one movement-only agent for a fighter wing, a power-only agent over the fleet, and an observer advising you. Nested delegation is available when explicitly granted. You retain player priority and can possess any ship while agents command others.

The local bridge and stdio protocol are implemented and integration-tested. **An actual Claude Code model/client session was not available for end-to-end validation.** See [MCP setup](../MCP.md) for permissions, connection recovery, a generic client configuration, and a suggested first prompt. The browser runs the authoritative single-player simulation; this is not a cloud game server.

## Controls

| Action | Control |
|---|---|
| Select / add to selection | Click / Shift-click; drag to box-select |
| Move / attack a known contact | Right-click; or Move then click |
| Camera | Right/middle drag, arrow keys, wheel; two-finger pan/pinch |
| Pause / speed | Space; 1×, 2×, 4× buttons |
| Select fleet / size group | 1 / 2–5 |
| Move / hold / focus | M / H / F |
| Break away / sensor field | R / G |
| Fine combat range / orbit side | Close range, Stand off, Reverse orbit in the inspector |
| Possess / return | P; W/S thrust, A/D heading, Q/E strafe |
| Physical systems / ship fitting | X / B |

Weapons are automatic. Possession changes movement authority, not damage or ship statistics. “Release my overrides” returns channels to valid pending agent intents and stock captains. The built-in command line supports a small offline grammar, for example `all engage`, `fighters orbit r1`, `power shields`, and `move 400, -200`. It is **not** a built-in LLM. Free-form interpretation comes from your external MCP agent.

## What is implemented

Four generated hull templates; physical armor and structural cells; reactors, capacitors, bus islands, engines, maneuvering drives, weapons, four shield sectors, sensors, communications, jammers and point defense. Hull damage can remove individual modules, disconnect healthy consumers, and separate independently simulated fragments. Power and mounted hardware jointly determine current capabilities.

Persistent move/hold/engage/orbit/flank/escort/retreat orders, target-region preference, manual channel leases, six stock doctrines, multiple overlapping scoped actors, permission-preserving delegation/revocation, imperfect sensor contacts and expiring ghosts, direct radio sharing between ships, nebula attenuation, asteroid occlusion/collision, fitting import/export, custom scenarios, a damage lab, and after-action telemetry.

Custom captains are authored in TypeScript and executed in isolated browser workers behind an opaque-origin iframe. The game validates their decisions; a watchdog falls back after a hung policy. This is experimental isolation for **trusted code**, not a hostile-code security certification. External agents can observe, order, delegate, compile/install authorized captains, and run bounded headless stock-doctrine design trials.

## Build, test, and change it

No package download is required: the pinned TypeScript compiler and its license are included.

```sh
node scripts/build.cjs                 # Rebuild PLAY.html and dist/
node scripts/typecheck.cjs             # Strict source and example checks
npm test                              # Build, strict checks, core + polish + MCP tests
node scripts/benchmark.cjs             # Headless 2/36/120-ship performance study
node scripts/compile-captain.cjs captains/kite.ts
```

Import the generated `.captain.json` through **Agents → TypeScript captains**. Three precompiled examples are included, so importing a captain also works in standalone mode without Node. Compilation through the game requires the local server. The lightweight transpilation endpoint does not perform semantic type checking; `typecheck.cjs` does.

Optional visual tests: install Python Playwright and Chromium, then run `python tests/browser.py` and `python tests/polish_browser.py`. Set `CHROMIUM` to the browser executable if needed. The test suite uses HTML injection to accommodate managed navigation restrictions in the build environment. It does not alter browser security policy.

## Source map and design record

- `src/core/`: rendering-independent simulation, permissions, observations, content, contracts.
- `src/agents/`: authoring SDK and browser execution isolation.
- `src/web/`: Canvas 2D renderer, DOM UI, input, fitting tools, browser bridge.
- `server/`: loopback HTTP bridge, stdio MCP adapter, bounded trial worker.
- `captains/`: strict TypeScript examples and ready-to-import packages.
- `tests/`, `test-results/`: executable tests, measured results, screenshots.
- `docs/foundation/`: original agreed design pack, preserved as design context.
- [Implementation map](V0_2_IMPLEMENTATION.md), [findings](../PROTOTYPE_FINDINGS.md), [limitations](V0_2_KNOWN_LIMITATIONS.md), [verification](V0_2_VERIFICATION.md).

Future agents should read **[AGENTS.md](V0_2_AGENTS.md)** before making architectural changes. The game ships as source for this private project; no public open-source license is assigned to the original game code here. Third-party notices are in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).
