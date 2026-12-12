# IRON CHOIR · Command Deck playtest

Order a fleet, take the helm or let your captains fight. Every ship is made of destructible parts. A severed engine, an exposed reactor or a disconnected weapon can change a battle.

**[Download the preview](https://github.com/Git-on-my-level/iron-choir-game/releases/download/v0.18.0-preview.2/PLAY.html)** and open it in a desktop browser. The single file works offline without an account, API key or build step. The same game is in `dist/index.html`.

## Playtest · Command Deck

Open **Playtest** on the briefing or top bar, or open `PLAY.html#trials`. The [stable Drift release](https://github.com/Git-on-my-level/iron-choir-game/releases/latest) remains available.

1. **Close the distance.** Pick Ram and press Space. At five seconds try Engage on the same opening. Try Orbit and Broadside next. Reopen Playtest to compare the runs. For a live order select a ship, choose Ram and click a hostile. Both ships risk serious damage.
2. **Take the controls.** Try Fighter, Heavy and Carrier. W thrusts along the gold bow marker. A/D turn, S reverses and Q/E strafe. Let go to coast along the cyan line. Shift brakes. Click an enemy to prioritize it while the crew fires. Press 1 for a drive burst. Line up the bow and press 2 for a heavy salvo, or launch a wing with Scramble on a carrier. Press C to compare with screen-relative steering.
3. **The Passage.** Fit Tern, fight for passage, escort a vault and face the Gnath. Each win locks in your current pick. A new run replaces the previous checkpoint on its first win. Keep the same browser and file location to continue locally.

**Playtest notes** saves your answers on this device. Export the file if you want to share it. [Trial data and open design questions](../../../docs/playtests/2026-12-11-command-deck.md).

## Play Drift

Choose **Sandbox → 36 · Breakwater** to command the six new designs. Send a Fulmar to suppress a shield sector as the heavy mortars charge. Right-click a rock to fire without changing course. The violet gas outside the belt eats through exposed hull.

For a duel choose **37 · The Narrows**. Take the helm with **P** and shelter behind the center rock while your racks reload. In **34 · Ebb and Rend**, let the captains run at seed 42 with full visibility to see the titan close on the Cathedral.

Open the **Foundry** with **B**. Pin a design, change the fitting and test it against your first choice. See [the six designs](../../../docs/DRIFT_PACK.md) and [Shipyard](../../../docs/SHIPYARD.md) to build fleets from JSON and run automated matchups.

## Campaign 01 · Blackwake

Choose **Campaign / Blackwake** at the top of the briefing or your completed tour record. Choose a deployment, then **Deploy fleet**. You can play immediately with or without a saved tour.

Four ships must open an evacuation corridor. Take control of the relay before your rival does. At capture the game pauses and marks the convoy beacon. Rally two powered ships there together within 45 seconds. For the secondary objective, keep Resolute mobile and armed.

**Space** pauses the battle. Shift-click to build a selection. Give an order and look for the route or maneuver marker immediately. A new helm order replaces the previous one for those ships. **Captain** releases player movement orders. Use **Move to relay** or **Join convoy** to order your selection to the current objective. At the end, inspect the battlefield for as long as you like. Choose **Debrief** or press **Space** for the report.

## The First Command · training tour

Choose **Deploy fleet** and press **Space** to start. Pause at any time. Select a ship and right-click to move or attack. Press **B** to preview a different deployment. Restart to apply changes or close to resume.

Take Resolute through **The Duel**, **The Crossing**, **The Broken Line**, **The First Hunger** and **Iron Choir**. Between battles, choose a fitting and captain, decide when to spend two repair kits, then assemble your final fleet under a 3,600-point limit. Wins save the next briefing locally when browser storage is available. Keep the same file location and browser.

Choose **Sandbox** for Flight Academy, the Foundry, 37 standalone scenarios and custom battles. The sandbox has 38 hulls, 18 weapon families, 14 utility packages and 17 doctrines.

[Release notes](../../../RELEASE_NOTES.md) · [Playtest results](../../../docs/playtests/2026-12-11-command-deck.md) · [Verification](../../../docs/VERIFICATION.md) · [Decision log](../../../docs/DECISIONS.md) · [Handoff](../../../HANDOFF.md) · [Project history](../../../docs/project-history/CONVERSATIONS.md)

## Controls

| Action | Control |
|---|---|
| Select and center without changing scale | Click a friendly ship; Shift-click adds selection |
| Inspect at a useful zoom | Double-click, Focus, or F |
| Move / attack observed hostile | Right-click; or choose an order then click |
| Fire on terrain | Right-click for 18 seconds of rock priority. Other guns keep fighting. Use automatic focus to cancel. |
| Camera | Wheel, arrow keys, right/middle drag; touch pan/pinch |
| Pause / speed | Space; 1×, 2×, 4×, 10× buttons (actual rate shown) |
| Pilot / return | P · W/S thrust and reverse · A/D turn · Q/E strafe · Shift brakes · T cycles targets |
| Pilot skills | 1 drive burst · 2 heavy salvo or carrier scramble |
| Switch control style | C · Switch between Ship (inertial) and Screen (automatic braking) |
| Ram / cancel targeting | Ram → click a hostile · Escape cancels selection of a target |
| Return movement to AI | Captain · keeps targeting and power orders |
| Specialist commands | Tactics → choose an order or Show all on bar |
| Break away / hold / move | R / H / M |
| Hull detail / sensor overlay / frame known map | X / G / V |
| Visibility rules | Lower-left visibility selector; scenario menu override |
| Orbit / Broadside | Orbit closes and circles while facing the contact. Broadside turns side-on and holds battery range. |
| Broadside / bomb pass | Broadside or Strike run order; Port/Starboard in Ship inspector |
| Mission fitting or sandbox Foundry / clear view | B / Tab |
| Hide/show components | Fleet, Ship, Map, Intel, Log buttons |
| Power and aiming policy | Open Ship inspector; select Normal/Charge/Burst and Threat/Nearest/Finish |
| Push a physical wreck | Select tugs → Tactics → Push wreck → click an observed wreck → click a destination; type `push` for autonomous salvage |
| Read battery contribution | Ship inspector → Combat contribution (primary/secondary shots, shield/structural work, defense acquisition/cooling, ballistic runway and ETA) |
| Carrier policy | Select carrier → Flight decks → Auto, Assault, Defend, Hold stock, Recall wing; Select deployed wing |
| Inspect autonomous decisions / regrowth | Ship → Captain decisions & regeneration |
| Living regeneration | Ship → Regenerative reserve → Auto surge / Hold reserve / Mend now |
| Exercise damage response | Ship → Systems Lab → Destroy all weapons / Excise distal tissue |
| Report a problem | Report button; save the generated diagnostic JSON |

Closing the inspector does not deselect the ship. Single-click preserves the relative scale of a fighter and capital ship instead of making every selection fill the screen. Weapons operate automatically, including during possession. Manual movement overrides preserve the underlying mission; release them to return to the captain.

The command box is a deliberately small offline grammar, not a built-in LLM. Examples include `all engage`, `target brain`, `broadside port`, `strike`, `power shields`, `launch`, `hold wing`, `recall wing`, and `move 400, -200`. Free-form language belongs to a connected agent.

## Build and verify

Node **20+** is required for build/test/bridge work. The TypeScript compiler and standard libraries are vendored. No `npm install` is needed for the runtime, build, or core suites.

```sh
npm run build
npm run typecheck
npm run test:contracts
npm run test:core
```

Browser setup is explicit and one-time:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
```

`CHROMIUM` selects an existing executable; `PYTHON` selects the interpreter. Normal `check` requires both file and localhost navigation, real ship pixels, negative rendering controls, mechanics, and local MCP subprocess tests. `IC_BROWSER_MODE=managed` is an explicit restricted-runner exception; it is never silently selected and never certified as a normal pre-push pass. `npm run hooks:install` installs the repository-local hook, which rejects that exception.

Optional release/deeper checks:

```sh
npm run verify:rebuild
npm run test:content:exhaustive
npm run test:soak -- --seconds=60 --scenarios=ebbandrend,counterpoint,carrier,glassandiron --name=natural
npm run test:soak -- --seconds=20 --scenarios=duel,ebbandrend --mutate --repeat --name=damage-repeat
```

The soak runner records build identity, inputs, ordinary outcomes, explicit interventions, and invariant failures. `--repeat` compares fixed-tick witnesses under different batching. It is not a save/resume or portable replay feature. See [TESTING.md](../../../docs/TESTING.md) for bounds, evidence, and interpretation.

## Optional local agents

```sh
node server/bridge.cjs
```

Open the **private URL printed by the server**. Keep that browser open: it remains simulation authority. In **Agents → Delegation**, create an external actor with explicit units, observation scope, and channels; **Get MCP connection** supplies a scoped configuration for your client. Never give an ordinary agent the host token. A connected session is not automatically a continuously running officer. Real local bridge/MCP subprocesses are tested; an actual third-party model/client session is not certified here. See [MCP.md](../../../docs/MCP.md) and [CAPTAIN_SDK.md](../../../docs/CAPTAIN_SDK.md).

Five included captain examples can be compiled with `node scripts/compile-captain.cjs captains/kite.ts` and imported offline. The worker receives public observations, not a mutable world.

## Ownership

Edit **`src/`**, not generated HTML. `scripts/build.cjs` generates the bundle and SDK. `dist/build.json` binds source, version, and artifact; `MANIFEST.json` covers package contents. Every playable handoff must include corresponding complete source and current verification. Older evidence is history, not proof of this release.
