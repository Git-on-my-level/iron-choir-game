# IRON CHOIR — v0.14: Keystone

Version **0.14.0**. A standalone TypeScript/browser fleet-combat prototype: physically destructible ships, autonomous captains, permission-scoped player/agent orders, and a local simulation authority. Offline play requires no model, account, network asset, or API key.

## Play or hand off

Open **`PLAY.html`** in a desktop browser. `dist/index.html` is byte-identical. [Download the standalone game](https://raw.githubusercontent.com/Git-on-my-level/iron-choir-game/main/PLAY.html) and save it as HTML before opening it. No build step is required.

**Try one command.** Under *Laboratories & earlier operations*, choose *The Long Crossing* with seed 91. Protect Pilgrim’s cargo. Reset with the same seed, send only the three Wisps to Engage and see what changes. [Compare results](docs/playtests/2026-12-11-orders.md).

[Current CI](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) · [Decision log](docs/DECISIONS.md) · [Project history](docs/project-history/CONVERSATIONS.md). The original managed-runner reports in `test-results/` describe the tagged import. Check the workflow for fresh file and localhost browser results.

**Next agent: start with [HANDOFF.md](HANDOFF.md), then [AGENTS.md](AGENTS.md).** The current implementation and extension recipes are consolidated rather than appended to years of release notes. Historical design and release documents remain under `docs/foundation/` and `docs/archive/`.

The existing roster is retained: **32 hulls, 32 starting fittings, 15 weapon families, 11 utility packages, 17 doctrines and 35 authored scenarios**, plus custom battles. This is a correctness/extensibility release, not a new roster or a competitive-balance claim.

Start with **Ebb and Rend** for living melee/recovery, **Counterpoint** for specialist roles and allied service, **Twelve Little Suns** for carriers, and **Glass and Iron** for hollow-versus-solid budget comparisons. The original living, industrial, hollow, carrier and station content remains available.

## Foundation changes

- **Canonical command and grant boundaries.** Malformed payloads reject before command mutation. Valid transport data is detached and projected into supported fields; authority and observed-target checks remain separate.
- **Explicit fragment ownership.** New bodies transfer real surviving parts and share only their root morphology design/ID allocator. Orders, power objects, captain memory, routes, and service plans are not accidentally shared through a parent-object spread.
- **Local resource ceilings.** A charged capacitor cannot borrow the discharge rating of an empty neighbor. Neural eligibility and power use agree on source throughput. Regenerative work budgets cannot be spent repeatedly by consumers in the same phase.
- **Correct cache dependencies.** Allied maintenance caches wound ordering but rechecks live neural eligibility; losing brain supply does not leave a stale repairable casualty.
- **Validated content and typed operations.** Every build checks numeric ranges, hardware references, fleets and maps. A declarative operation's ID joins the scenario type automatically. The release audit adds and runs a temporary new operation without changing simulation code.
- **Inspectable, reproducible development.** Optional committed-state audits, canonical diagnostic witnesses, recorded fault-injection soaks, source-only rebuild checks, clean output publication and unified report visibility rules support the next agent's work.

See [foundation contracts](docs/FOUNDATION_V0_14.md), [extension cookbook](docs/EXTENDING.md), [release notes](RELEASE_NOTES.md), [verification](docs/VERIFICATION.md), and [known limitations](docs/KNOWN_LIMITATIONS.md).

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

The soak runner records build identity, inputs, ordinary outcomes, explicit interventions, and invariant failures. `--repeat` compares fixed-tick witnesses under different batching. It is not a save/resume or portable replay feature. See [TESTING.md](docs/TESTING.md) for bounds, evidence, and interpretation.

## Optional local agents

```sh
node server/bridge.cjs
```

Open the **private URL printed by the server**. Keep that browser open: it remains simulation authority. In **Agents → Delegation**, create an external actor with explicit units, observation scope, and channels; **Get MCP connection** supplies a scoped configuration for your client. Never give an ordinary agent the host token. A connected session is not automatically a continuously running officer. Real local bridge/MCP subprocesses are tested; an actual third-party model/client session is not certified here. See [MCP.md](docs/MCP.md) and [CAPTAIN_SDK.md](docs/CAPTAIN_SDK.md).

Five included captain examples can be compiled with `node scripts/compile-captain.cjs captains/kite.ts` and imported offline. The worker receives public observations, not a mutable world.

## Ownership

Edit **`src/`**, not generated HTML. `scripts/build.cjs` generates the bundle and SDK. `dist/build.json` binds source, version, and artifact; `MANIFEST.json` covers package contents. Every playable handoff must include corresponding complete source and current verification. Older evidence is history, not proof of this release.
