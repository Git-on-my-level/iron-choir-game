# v0.13 implementation delta

Read [BALANCE_V0_13.md](BALANCE_V0_13.md) for exact constants, resource ownership, recovery and contact contracts. `metabolism.ts` owns passive/surge eligibility, charge/delay and dt-bounded budgets; `regeneration.ts` owns wound work and finite adjacent fabrication. Physical gland stores survive splitting without duplication. `tactical-planner.ts` authors bounded recovery and credits actual contact work; `engagement-motion.ts`/`fire-control.ts` use observed material and kinematics. `collisions.ts` retains inclusive friendly damage and splits its attribution. `alien-hulls.ts` preserves armor beneath routed conductors; `ships.ts` derives shield strength from actual emitters, position and power. `types.ts`, SDK generation, validation and MCP include the separate regeneration power mode and detached own status.

There are now 47 strict TypeScript modules and 35 authored scenarios. The v0.12 notes below describe the preceding expansion; old counts and finite-only organic mending claims are superseded. Source identity and current proof live in [VERIFICATION.md](VERIFICATION.md).

# v0.12 implementation delta

Current additions and contracts are in [EXPANSION_V0_12.md](EXPANSION_V0_12.md). `weapon-primitives.ts` owns continuous-solution charge; `fleet-support.ts` separates allied need/delivery/work/receipts; `specialist-behaviors.ts` adapts triage/picket/crossfire/siege into shared movement. Weapon traits are in the typed content registry; fire-control/cooling/relay are physical island consumers. Material routing prefers backbone-only bypasses around terminal loads. Existing layers below remain in force; old roster counts describe their release, not the current catalogue.

# Retained implementation base — v0.11

The v0.10 core remains: seven deterministic phases, material-based collisions, separate structural/electrical/neural dependencies, observation-only enemy intelligence, scoped command channels and a self-contained browser host. Read [UNIT_AI_V0_11.md](UNIT_AI_V0_11.md) for current AI and anatomy contracts. Earlier implementation notes are preserved under `archive/v0.10/`.

## Module ownership

| Modules | Responsibility |
|---|---|
| `core/types.ts`, `content.ts`, `alien-hulls.ts` | Typed physical content, anatomy masks, drive/gland coefficients and public contracts |
| `core/ships.ts`, `components.ts` | Construction, power/control derivation, actual capabilities, damage and physical fragmentation |
| `core/power-allocation.ts` | Finite demand-capped channel waterfill; no zero-slider override |
| `core/ai-capabilities.ts` | Installed/usable/supplied affordances; finite route back to offensive anatomy |
| `core/tactical-planner.ts` | Role candidates, prerequisites, scores, commitment, recovery memory, progress and power intent |
| `core/engagement-motion.ts`, `behaviors.ts` | Actual mount-relative melee, physical shield interposition, carrier support, bounded recovery, exterior guards |
| `core/navigation.ts`, `traffic.ts` | Acceleration-aware motion, reservations, approach-corridor and right-of-way constraints |
| `core/fire-control.ts`, `close-defense.ts` | Observed target geometry/kinematics, mount fire solutions, contact approach estimates and local secondary defense |
| `core/strike-runs.ts`, `assault-navigation.ts`, `station-navigation.ts` | Existing bomber rearm/pass, reported-material entry and public station routing |
| `core/regeneration.ts` | Birth morphology, adjacent fabrication, paid material transfer, occupied-site deferral and conservation |
| `core/tiles.ts`, `material.ts`, `geometry.ts`, `spatial.ts`, `collisions.ts` | Actual material and reusable spatial/physical query seams |
| `core/carriers.ts`, `salvage.ts`, `operations.ts`, `asteroids.ts` | Finite wings, local services, salvage, operation rules and mineral fracture |
| `core/observation.ts` | Sensor reports, actor filtering, detached own decision/growth views |
| `core/permissions.ts`, `validation.ts` | Channel ownership, validated commands, scopes, leases and revocation |
| `core/simulation.ts`, `scenarios.ts`, `operation-packs.ts` | Deterministic orchestration, ordinary ship actions, victory, sandbox administration and typed encounters |
| `web/main.ts`, `panels.ts`, `style.css` | Inputs, Foundry, diagnostics, captain/growth inspector and explicit Systems Lab actions |
| `web/renderer.ts`, `organic-renderer.ts`, `contact-model.ts` | Canvas/cached material, cosmetic buds and birth flashes, brain-dependent pulses, historical contacts |
| `agents/`, `server/` | Existing isolated captain API, worker execution, loopback bridge and MCP adapter |

## Data and mutation boundaries

`World` stays private. `OwnShipView` includes detached `TacticalPlan`/`GrowthStatus` records; it does not give agents the live morphology, blocked-site memory or enemy graph. Public SDK declarations are generated from the authoritative types and type-checked with every included captain example.

Construction captures living birth morphology after ordinary part packing. Damage transfers each real surviving part/charge to one body. Regrowth creates fresh IDs in that root's shared allocator, never resurrects an old part ID, and spends only the producing body's controlled gland stock. Growth changes invalidate physical and power caches, then normal dependency derivation makes the new anatomy usable or inert.

Captain plans do not apply force, HP or shield credits. They return a mission/point/heading/velocity and power intent. The existing motion, energy, firing and collision systems execute it. Sandbox disarming/excision use actual damage/splitting and are deliberately outside the ordinary actor permission API. No scenario scripts force a success.

## Build identity

`npm run build` compiles the strict TypeScript modules with the vendored compiler, emits `dist/modules`, generates the SDK declaration, and writes byte-identical `PLAY.html`/`dist/index.html`. `dist/build.json` reads the package version and fingerprints runtime source/public/server plus the build script; the release manifest hashes all packaged files separately. The optional bridge is unchanged. Tests, browser artifact identity and clean rebuild checks are described in [VERIFICATION.md](VERIFICATION.md).
