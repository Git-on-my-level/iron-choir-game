# Implementation map · The Returning Call

## Voyages

Read paths below relative to `src/`. The entry in `web/main.ts` offers voyages first. `#training`, `#trials` and explicit scenario routes preserve direct access for drills, the sandbox and automated checks.

1. `core/voyage.ts` validates a versioned profile, replays the chosen seat's bounded orders and computes the next legal hand. The chart, signal choices, running log and physical deployments all read this state. `web/voyage-store.ts` owns browser persistence. `web/voyage.ts` requests transitions and renders pages.
2. `core/voyage-fits.ts` turns salvage into validated shipyard blueprints. `core/voyage-encounters.ts` chooses seeded sites and constructs ordinary worlds. `sail` applies wear and refreshes observations. `web/voyage-diagrams.ts` derives the hangar and refit comparisons from the same hardware.
3. `web/command-tour.ts` calls the normal simulation followed by `endTick` at each committed boundary. Existing objective types still decide control, extraction, survival and rendezvous. Voyage rules add a patrol quota, a marked hull and a deadline. The final check requires a surviving command ship. `commandSection` follows the powered section of each original hull. When the old section stops working, the Pilot can take over another section of the same ship with held keys and cooldowns intact. A courier or deployed wing cannot replace a vanished fleet.
4. `receipt` measures surviving roots once per result. `web/aftermath.ts` continues visual effects without advancing combat. The next page offers a signal choice, salvage, an ending or a restart. A reload during the visual coda lands on the resolved choice.
5. `web/voyage-hud.ts` owns the roster, instruments and automatic fleet camera. Its controls call the existing command and pilot APIs. `web/voyage-battery.ts` groups live mounts, reads their individual charge, power and reload state, and provides the same observations to the flight study. The marker and objective shortcut select the same recent contact when a hull splits. `web/firmament.ts` and `web/score.ts` supply the sky, heraldry and [music](SCORE.md). None may consume simulation randomness.

6. `core/hull-mods.ts` installs ranks and paired parts during construction. It shares the battery selection rule with `core/abilities.ts` and the plan survey. `fittedMount` checks the configured weapon type and excludes `supportMount` sockets. An auxiliary deck beam or defensive flak post keeps its ordinary automatic behavior even with a matching main battery. `pilotLoadout` sends contact and side banks through a timed reload change that leaves their ordinary line, power and reach checks intact. `web/fitting-preview.ts` renders selected changes and illustrative diagrams using ratings from actual ship construction.
7. `core/flight-recorder.ts` tracks the player's hulls outside the serialized simulation. One record follows a special volley. Another groups actual damage by cause and notes parts lost before the command section goes silent. The result order may include up to six of these groups. `web/voyage-hazards.ts` estimates closing time using only recent tracks and own-team material.

See [extension recipes](EXTENDING.md), [test procedures](TESTING.md) and [save compatibility](../HANDOFF.md#keep-saves-reproducible).

## Command Deck preview

The launcher in `web/trials.ts` loads ordinary worlds. Its five-second pause applies to order comparisons. `web/command-deck.ts` moves the same controls between the toolbar and Tactics. The captain uses a specific fresh observation for a Ram intercept. Contact loss brakes the ship. Targeting and power remain independent.

`web/pilot.ts` issues a short manual lease every simulation tick. When a turn axis is present the core applies thrust in the actual hull frame and preserves momentum on key-up. Commands without that axis retain the original heading controller. `core/abilities.ts` validates drive, mount and deck capabilities for both the HUD and the order pipeline. Special projectiles travel through normal collision resolution. Burst and Scramble alter the normal drive and carrier updates for a bounded number of ticks.

`core/passage.ts` builds stock deployments from draft picks and carries plate damage by location. `web/passage.ts` presents ports and persists victories under a separate key. The tour owns mission stepping, endings and the debrief transition.

The runtime remains a strict TypeScript core, a Canvas/DOM host, isolated captain workers, and an optional loopback MCP/HTTP bridge. No engine replacement, ECS migration, runtime plugin loader, or new service was introduced.

## Drift

The captain reads working primary mounts and dated contact surfaces. The approach controller accounts for range, relative speed and local material. Departure guidance follows the moving carrier frame while a surviving deck and its route exist. Captain behavior yields to explicit player movement.

The storm radius is fixed at world creation outside the farthest initial rim material. On half-second pulses, exposed part centers take damage according to depth. Rocks enter the same fracture path as impacts. The structural phase commits the resulting splits. The browser uses the shared chart for the map and a conservative envelope for warnings.

The [content pack](DRIFT_PACK.md) composes typed profiles and hardware. [Shipyard](SHIPYARD.md) validates JSON recipes and uses normal world construction and stepping.

## Campaign and presentation

`core/blackwake.ts` composes a sensor-limited battle and its two opening deployments. `scenarios.ts` reads an optional `afterControl` transition. The relay and rendezvous share a world and a clock. The objective changes at capture. The browser pauses then, while headless callers can keep advancing. `web/campaign.ts` presents the briefing, chart and personal record.

`web/order-preview.ts` projects accepted player intents and contact reports. `web/tactical-hud.ts` supplies selection and objective readouts. The renderer draws previews in screen coordinates at tactical pause. `web/aftermath.ts` advances copied effects after the final tick.

## Guided tour

`first-command.ts` composes encounters. `expedition.ts` turns drydock choices into a fresh world and salvage into the next checkpoint. `action-review.ts` samples observable milestones every half second and at the outcome. `web/command-tour.ts` owns local persistence and UI. See [HANDOFF.md](../HANDOFF.md) for reproduction and boundaries.

## Authority and phase flow

`createWorld()` validates and constructs a detached scenario. `step(world, n)` accepts nonnegative integral ticks. Each tick advances `time = tick / 30` and executes these existing phases:

| Phase | Main responsibility |
|---|---|
| arrivals | Reinforcements and initial spatial state |
| sensors-intent | Dated observations and captain planning at its bounded cadence |
| resources | Control/power derivation, mending/regrowth, allied service, flight decks, grapples |
| motion-contact | Bounded motion substeps, material collisions, structural commits |
| weapons | Actual firing solutions, delivery, projectile travel and impacts |
| structure | Finite breach processing, rock fracture and remaining structural commits |
| telemetry | Effects, objectives, victory and sampled diagnostics |

A phase-scoped spatial index is disposed in `finally`. Audit only at committed boundaries. This named ordering is an extension contract, not an invitation to register arbitrary callbacks at every stage.

## Source ownership

| Modules under `src/core/` | Owns |
|---|---|
| `types`, `content`, `catalog-validation` | Typed contracts, authored constants and cross-reference/range checks |
| `operation-packs`, `scenarios`, `operations` | Declarative encounters, older specialist encounters, objectives and reinforcements |
| `ships`, `lifecycle` | Physical construction, finite power/damage, structural splitting, explicit fragment initialization |
| `resources`, `power-allocation`, `components` | Per-bank energy throughput, demand-capped power allocation, separate neural dependencies |
| `metabolism`, `regeneration`, `fleet-support` | Rechargeable work, finite reconstruction, controlled allied repair and delivery |
| `ai-capabilities`, `tactical-planner` | Installed/usable/supplied affordances, scored roles, commitment, recovery, progress |
| `behaviors`, `engagement-motion`, `specialist-behaviors` | Intent adapters for physical melee, shielding, carriers, recovery and specialist stationing |
| `navigation`, `traffic`, `station-navigation`, `assault-navigation`, `strike-runs` | Arrival, local avoidance, persistent slots, public routes and bounded attack passes |
| `fire-control`, `weapon-primitives`, `close-defense` | Mount-relative solutions, charge-up, observed target geometry and local interception |
| `tiles`, `material`, `geometry`, `spatial`, `collisions` | Footprints, local material, narrow phase, hierarchical candidates, impacts |
| `carriers`, `salvage`, `asteroids` | Finite wing lifecycle, reaction-based wreck handling and mineral fracture |
| `commands`, `validation`, `permissions` | Canonical transport shape, scenario/blueprint validation, authority, leases and receipts |
| `observation`, `reporting` | Detached actor views, fog-limited exports and dated contact state |
| `invariants` | Opt-in audit and diagnostic-state witnesses; not simulation repair/save/restore |
| `simulation`, `math` | Fixed-step orchestration, physical actions, explicit lab controls, seeded math |

`src/web/main.ts` owns inputs, host clock, diagnostic downloads and UI synchronization. `panels.ts` owns menus/Foundry/inspection, not authoritative combat. `renderer.ts`, `organic-renderer.ts`, and `contact-model.ts` draw surviving/observed material; cosmetic caches never determine hits. `src/agents/` owns public captain contracts and worker isolation. `server/` mediates the browser's scoped protocol; it does not run a second simulation.

## Data lifetimes

**Catalog data** is trusted authored input checked at build time. **Transport input** is untrusted and canonicalized on admission. **World/Ship/Part** state is mutable authoritative simulation. **Derived capability and topology caches** have explicit invalidation dependencies. **Contacts/observations/reports** are detached views. **Controller memory** belongs to one physical body and is reconsidered after separation.

`fragmentBody()` is an allowlist constructor. Physical `Part` objects move to a single child, while a shared root morphology retains birth slots and a monotonically increasing physical ID allocator. Fresh child plans, power objects, navigation, leases, service state and caches do not alias the parent. The surviving main body retains its existing controller identity. Existing grants still follow root/fragment lineage.

`diagnosticState()` excludes disposable spatial/material query caches and host pause/speed/omniscience. `canonicalJSON()` supplies stable key ordering for same-build/runtime witnesses. Neither promises cross-engine bitwise identity, replay of async workers, or a restorable file format.

## Build and identities

`package.json` is the release version source. `scripts/build.cjs` compiles to an isolated staging directory, runs catalog validation, emits the SDK and browser artifact, checks source stability, and publishes only successful output. Old compiled modules are not traversed into the new bundle. Previous `dist/` and standalone bytes remain intact after compile/catalog/input-drift failure.

`dist/build.json` records version, source hash and playable hash. `scripts/fingerprint.cjs` binds runtime source, public HTML, server code, vendored compiler inputs, package metadata, compiler configuration and the actual build/fingerprint scripts. `MANIFEST.json` separately covers distributed source/docs/evidence. This is reproducibility evidence, not a cryptographic publisher signature.

See [foundation contracts](FOUNDATION_V0_14.md), [extension recipes](EXTENDING.md), and [testing](TESTING.md).
