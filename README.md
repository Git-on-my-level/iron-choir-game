# IRON CHOIR · The Returning Call

**1.2.0-playtest.7 · Feeding frenzy**

Open [PLAY.html](PLAY.html) in a desktop browser to start a voyage or use the sandbox. This branch includes the matching offline game, compiled modules and source. See the [cloud handoff](HANDOFF.md#cloud-handoff) for build commands, isolated practice modes and test evidence.

In the Thorn drill (`release/LIVING.html`), press 1, then Space. Press 2 at the first bite. The helm now helps keep the jaws clear during the four seconds of rapid bites. Keep steering. [Practice and measurements](docs/playtests/2026-12-12-frenzy.md)

## Earlier playtests

The paths under `playtests-local/` below describe earlier local sessions. They are excluded from Git.

**Private playtest 1.2.0-playtest.6 · Spring back**

Open `playtests-local/spring/LIVING.html`. Press 1, then Space. A bite lights up a two-second escape. Press 1 again to spring back or stay close and use 2. A faster leap means less time to dodge an incoming ship. [Practice and measurements](docs/playtests/2026-12-12-spring.md)

**Private playtest 1.2.0-playtest.5 · Tide**

Start with the helm drill. It opens paused on Thorn. Tap 1 for a short leap, steer during the stroke or use Q/E + 1 to sidestep. When **Bite range** lights up, use 2. Switch to Fathom to compare banks, watch the two side shields and flip the fresh side toward the target. Restart resets only the drill. For voyages use PLAY.html or ALL-SHIPS.html in the same folder.

Keep the faster turning response and shorter stroke specific to living propulsion. The old straight charge remains on Arc. See [measured differences and limits](docs/playtests/2026-12-12-tide.md).

**Private playtest 1.2.0-playtest.4 · Crosswinds**

Open `playtests-local/crosswinds/PLAY.html` for normal progression. Try `ALL-SHIPS.html` in the same folder for all 16 starting crews and a separate archive. It opens on Arc, route 1. Choose **Bus 13**, sign **Double fare**, and try to win both risky forks. The first key commits the bow and then brakes. Use Shift to cut the rush.

Choose a different story to change the route, guardians and job offers. Completing a job lets you request it with another compatible crew. The **New route** button favors a different, less explored story. The numerical seed still reproduces the original chart. See the [playtest notes and evidence](docs/playtests/2026-12-12-crosswinds.md).

**Private playtest 1.2.0-playtest.3 · Clear signals**

Open `playtests-local/clear-signals/PLAY.html` on the playtest machine. Start a fresh voyage for the new salvage, dialogue and route tables. To try Votive immediately, open `VOTIVE.html` beside it. The practice copy starts at the first wreck, uses a temporary profile and resets on reload. Build both in an isolated copy with `npm run build`, `npm run package:game` and `node scripts/carrier-practice.cjs`. The practice copy goes to `release/` and stays out of the store and offline ZIPs.

Inspect a module by pointing at the hull or choosing its name in Ship plans. A second aircraft type unlocks five free loadouts in **Edit wing**. A new paid hand offers upgrades alongside refits before the next jump. Prices, retained parts and losses appear before purchase. The four shield readings and the flight log now identify the exposed side. [Playtest evidence and known limits](docs/playtests/2026-12-12-clear-signals.md).

**Private playtest 1.2.0-playtest.2 · Flight log**

Start a fresh Pilot or Admiral voyage for the expanded chart. Existing voyages keep their routes. The local preview lives in `playtests-local/PLAY.html` on the playtest machine. Build from source with `npm run build` in a separate checkout to recreate it. At the time of this test the root HTML still contained the previous playtest.

**Settings → Flight log** keeps the last six battles in this browser. Export a JSON file at any time, or choose **Save to folder…** in a supporting desktop browser for one file per completed battle until reload. Nothing is uploaded. Read [the playtest record](docs/playtests/2026-12-12-flight-log.md) for the scope and inspection command.

**1.2 playtest · Visible choices**

Open this branch’s **PLAY.html** for the playtest. Pilot highlights a change of fighting style alongside upgrades. Admiral can spend a whole wreck on fleet gear or fit an escort without changing command. See [playtest evidence](docs/playtests/2026-12-12-visible-choices.md). The public downloads below are for 1.1.

**1.1 · Tempered**

**Your distress call arrived nine years before you sent it.**

Fly one ship or command a fleet through nine jumps. Follow the signal, decide which wrecks are worth a fight, and put their parts to work before the next crossing. A severed power bus can silence a battery. A carrier can launch its own cover. A creature cut in half can keep fighting.

[**Download the offline game**](https://github.com/Git-on-my-level/iron-choir-game/releases/download/v1.1.0/IRON-CHOIR-offline.zip) · [Single HTML file](https://github.com/Git-on-my-level/iron-choir-game/releases/download/v1.1.0/PLAY.html) · [Gameplay preview](https://github.com/Git-on-my-level/iron-choir-game/releases/download/v1.1.0/IRON-CHOIR-preview.mp4) · [Release notes](RELEASE_NOTES.md)

Extract the ZIP and open **PLAY.html** in a desktop browser. Or open the same file in this checkout. Use a keyboard and mouse. The standalone game works offline without an account, installation or API key.

![Tern with five guns in Twin Mirrors](docs/playtests/tempered/flight.png)

## Choose your command

| Pilot | Admiral |
| --- | --- |
| One ship. Keep your bow on a target, slip past incoming fire and rebuild your ship between fights. | Start with three ships. Keep the captains together, recruit up to six ships and promote a survivor to refit it. |
| **W/S** thrust and reverse. **A/D** turn. **Q/E** strafe. Release to coast. **Shift** brakes. | Drag to select a group. Shift-click to change the selection. **1** selects your fleet. Right-click a destination or target. |
| Click a contact or cycle with **T**. Your crew fires automatically. Press **1** for a drive maneuver and **2** for your fitted special. Check both at deployment. | Pause to preview orders. Try **Ram** on a damaged opponent, or open **Tactics** to orbit, flank or present a broadside. **P** takes the helm or returns command. **V** frames the battle. |

Start with **New voyage → Pilot → Tern** for a forgiving first ship, or **Admiral → Night Watch** to try fleet command. A route seed of **42** starts at the Rust Toll. Every encounter opens paused. **Space** starts or pauses time. **Esc** opens the battle menu. The final impact stays on screen until you request the result.

## Try a build

- **Tern** · Take Heavy bore after the first fight, then Vector jets. Watch four rail guns become five. Point your bow at the lead circle and press **2**. When a wreck is closing, hit **1** to back away while keeping it in your sights. **Shift** cuts the burn.
- **Rook** · Close to beam range. Hold **Q** or **E** when you hit **1** to dodge sideways. Release the strafe key to let the jets bring you back to your original drift on a straight heading. Press **2** from close range to land the whole fan.
- **Votive** · Launch the wing. Use **2** again when the fighters are attacking to accelerate their reloads for five seconds. Pair Flight control with Dynamo for faster launches. Each launch spends one craft from the finite reserve.
- **Night Watch** · Open **Change flagship & repair** above the salvage cards to choose which ship gets the upgrade. Upgrade and recruit at the same wreck for one scrap total. Take the helm with **P**. Turn a broadside toward a target and press **2** for Rolling barrage. If you recruit Thorn, save **2** for a close bite.

## What travels with you

The Red Wake, the Glass Sea and the Throat draw from 27 encounters. Each sector ends at a guardian. Three strange transmissions can be heard along the way.

- Take one free salvage pick after each of the first eight wins. **Upgrades** keep your hardware and last for this voyage. Take at most one per wreck and two ranks of each on a ship. Watch the power budget and mass. **Refits** change equipment and call out anything you lose. Click a card to preview and use its separate button to commit.
- One scrap redraws both hands, two repair a ship’s armor and three usually buy a second pick. Pairing a recruit with an upgrade costs just one. Spare parts expire when you jump.
- Systems are rebuilt between fights. Armor wear carries over. Lost fleet members stay lost. A surviving escort can take over when your flagship goes down.
- Four starting commands are available immediately. Six more and eight rare fittings or recruits can be discovered. Victory opens a carrier command for that seat. The **Archive** shows unlock conditions, your last twelve voyages and the endings you have found.
- The archive survives defeat. A new crew starts with its normal hardware. Choose **Fly again** for another seed or change ships and try a different approach.

One voyage per seat saves locally in this browser. Continue returns to your last choice or restarts an interrupted encounter from its deployment. Use **Settings → Export archive** before moving the file, clearing browser data or switching editions. Restore the file from the main menu in the new copy. Some embedded or private windows restrict saving. Watch for the on-screen warning.

![Night Watch in Nursery Drift](docs/playtests/tempered/command.png)

## Sandbox and training

**Sandbox** opens 37 standalone scenarios, 38 hulls, 18 weapon families, 14 utility packages, 17 doctrines and custom battles. No voyage unlocks are required. Press **B** for the Foundry and pin a design to test a refit against it.

- Try **36 · Breakwater** for fleet tactics, **37 · The Narrows** for a duel with destructible cover or **34 · Ebb and Rend** for a living titan against a carrier. See [Drift designs](docs/DRIFT_PACK.md) and [Shipyard](docs/SHIPYARD.md).
- **How to play → Flight school** opens The First Command and the Blackwake evacuation. **Command drills** has matched maneuver trials, hands-on piloting and The Passage. The older checkpoints remain separate.
- Open [the playtest record](docs/playtests/2026-12-12-tempered.md), [verification](docs/VERIFICATION.md), [decision log](docs/DECISIONS.md), [handoff](HANDOFF.md) or [project history](docs/project-history/CONVERSATIONS.md). The [publishing guide](docs/PUBLISHING.md) covers the browser upload and store kit.

## Sandbox controls

| Action | Control |
|---|---|
| Select and center without changing scale | Click a friendly ship; Shift-click adds selection |
| Inspect at a useful zoom | Double-click, Focus, or F |
| Move / attack observed hostile | Right-click; or choose an order then click |
| Fire on terrain | Right-click for 18 seconds of rock priority. Other guns keep fighting. Use automatic focus to cancel. |
| Camera | Wheel, arrow keys, right/middle drag; touch pan/pinch |
| Pause / speed | Space; 1×, 2×, 4×, 10× buttons (actual rate shown) |
| Pilot / return | P · W/S thrust and reverse · A/D turn · Q/E strafe · Shift brakes · T cycles targets |
| Pilot skills | 1 drive maneuver · 2 fitted salvo, barrage, bite or carrier scramble |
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

The command box understands a small set of offline orders. Try `all engage`, `target brain`, `broadside port`, `strike`, `power shields`, `launch`, `hold wing`, `recall wing`, and `move 400, -200`. Free-form language belongs to a connected agent.

## Build and verify

Node **20+** is required for build/test/bridge work. The TypeScript compiler and standard libraries are vendored. No `npm install` is needed for the runtime, build, or core suites.

```sh
npm run build
npm run typecheck
npm run test:contracts
npm run test:core
```

Set up the browser test tools once.

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
```

`CHROMIUM` selects an existing executable; `PYTHON` selects the interpreter. Normal `check` requires both file and localhost navigation, real ship pixels, negative rendering controls, mechanics, and local MCP subprocess tests. `IC_BROWSER_MODE=managed` is an explicit restricted-runner exception; it is never silently selected and never certified as a normal pre-push pass. `npm run hooks:install` installs the repository-local hook, which rejects that exception.

Use the longer checks for release verification.

```sh
npm run verify:rebuild
npm run test:content:exhaustive
npm run test:soak -- --seconds=60 --scenarios=ebbandrend,counterpoint,carrier,glassandiron --name=natural
npm run test:soak -- --seconds=20 --scenarios=duel,ebbandrend --mutate --repeat --name=damage-repeat
```

The soak runner records build identity, inputs, ordinary outcomes, explicit interventions, and invariant failures. `--repeat` compares fixed-tick witnesses under different batching. It is not a save/resume or portable replay feature. See [TESTING.md](docs/TESTING.md) for bounds, evidence, and interpretation.

## Optional local agents

```sh
node server/bridge.cjs
```

Open the **private URL printed by the server**. Keep that browser open because it runs the simulation. In **Agents → Delegation**, create an external actor with explicit units, observation scope, and channels; **Get MCP connection** supplies a scoped configuration for your client. Never give an ordinary agent the host token. A connected session is not automatically a continuously running officer. Real local bridge/MCP subprocesses are tested; an actual third-party model/client session is not certified here. See [MCP.md](docs/MCP.md) and [CAPTAIN_SDK.md](docs/CAPTAIN_SDK.md).

Five included captain examples can be compiled with `node scripts/compile-captain.cjs captains/kite.ts` and imported offline. The worker receives public observations, not a mutable world.

## Ownership

Edit **`src/`**, not generated HTML. `scripts/build.cjs` generates the bundle and SDK. `dist/build.json` binds source, version, and artifact; `MANIFEST.json` covers package contents. Every playable handoff must include corresponding complete source and current verification. Older evidence is history, not proof of this release.
