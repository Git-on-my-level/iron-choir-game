# Counterpoint: content and extension contracts — v0.12

## Runtime boundaries

The simulation remains rendering-independent TypeScript. The browser owns the world; stock captains and scoped agents submit intent. New content uses the same physical construction, observation, movement, power, weapons, damage and structural-commit paths as old content.

| Layer | Owner | Extension contract |
|---|---|---|
| Static definitions | `src/core/content.ts`, `types.ts` | Typed IDs, authored defaults, paid material and numerical weapon/module traits. |
| Physical generation | `ships.ts`, `alien-hulls.ts` | Build real parts; route adjacent destructible power; preserve material voids. |
| Weapon solution | `fire-control.ts`, `weapon-primitives.ts` | Reach/arc/line, supplied traverse, continuous-solution windup, ordinary cooldown. |
| Delivery and damage | `simulation.ts` | Shared beam/contact/projectile path, physical shield and tile tests, local finite damage. |
| Allied service | `fleet-support.ts` | Need selection → clear material delivery → bounded work → finite charge spend → receipt. |
| Tactical selection | `tactical-planner.ts` | Feasibility and scored commitment, not hull-name special outcomes. |
| Specialist motion | `specialist-behaviors.ts` | Contact-only enemy inputs; persistent ally slots; ordinary arrival and traffic. |
| Authored operations | `operation-packs.ts` | Fleets, map, metadata and visibility; no scripted successful actions. |
| Inspection | `observation.ts`, `src/web/` | Detached own-ship receipts; observed enemy material only; physical visual effects. |

The resources phase updates electricity and local mending before allied service, carrier launches and grapples. Motion/contact and firing follow. Structural commits rebuild dependencies at the existing damage boundaries. Service cannot repair already-zero-HP parts during the gap before a structural commit.

## Weapon traits

`WEAPONS` implements `Record<WeaponKind, WeaponDefinition>`. Delivery defaults to projectile where omitted; explicit beam/contact delivery avoids kind-name branches. Guided and interceptable are independent properties. A sabot is a physical unguided projectile but is not interceptable by the current PD model. A bomb is interceptable without homing. Beam and contact delivery never enter projectile integration.

`pattern` expands one ready mount into independent pellets with unique IDs and seeded angle jitter. `damageType` selects energy versus kinetic armor affinity. `drainFactor` consumes only the physically struck power island's available charge, after shields permit the hit. `shieldDisruption` is applied only to a struck shield sector and expires normally. None of these implies energy theft, health theft or unlimited penetration.

`windup` is a continuous valid-solution prerequisite, not cooldown replacement. `chargeReady` receives simulation time and DT, tracks target identity and last valid tick, scales progress by actual supplied power/health, and clears on outage, control loss, cooldown, target change or a gap. Invalid firing geometry is caught by the same common solution path; missing ticks cannot quietly retain a charge. After firing, the normal caliber-scaled reload still applies.

| Family | Base range | Base hit | Base reload | Important cost/tradeoff |
|---|---:|---:|---:|---|
| Focused lance | 1,050 | 155 | 6.2 s | 1.1 s powered track; restricted arc; moderate field coupling. |
| Sabot driver | 1,320 | 225 | 8.5 s | Slow unguided projectile, 8 penetration, poor shield conversion. |
| Flechette fan | 390 | 16 per pellet | 1.55 s | Seven physical pellets; short reach curve and weak armor conversion. |
| Suppressor siphon | 560 | 20 | 1.5 s | Beam, strong shield conversion, weak armor damage, local charge destruction. |

These are unscaled content numbers, not each hull's effective reach, DPS or a balance tier. Mount caliber changes range/cadence/damage. The current code is authoritative for tuning.

## Modules and electrical islands

A **nanoforge** surface mount has authored rate, range and finite initial charges. Stock is game repair substrate, not spare complete ship parts. The shared 20% utility budget powers maintenance along with sensing and other utility consumers. A high demand can therefore brown out alongside other loads. Actual work per tick is the minimum of target deficit, remaining stock and supplied/health-scaled rate. HP restored equals charge spent. Multiple tenders cannot overfill a part or spend the same stock twice.

Delivery rays terminate at the first actual allied surface toward a candidate damaged section. Nanites then repair surviving controlled material on that body. Own material, a third hull or an asteroid can obstruct the external path. Target-part selection is bounded; there is no all-map heal, shield-pool transfer, missing-part resurrection, ammunition refill or biomass/energy transfer. Dead-brain living parts remain ineligible. The existing living gland remains the mechanism for paid anatomical regrowth.

A **fire-control computer** adds capped supplied/healthy benefit to mounts on its electrical island. It improves traverse and defense acquisition, not damage, range or hidden target knowledge. Multiple computers saturate at 1.75×. A **heat exchanger** improves defense heat decay on its island, capped at 2.2×. Heat locks are retained; ordinary PD now uses them too. Neither module supplies free power. A **relay** extends communications; sensor reach and report acquisition remain unchanged.

Power construction first routes backbone sources and prefers loads as leaf branches. A material-only path around a weapon is selected when available. A narrow hull can still force a shared hardware junction, so catastrophic damage remains meaningful. Fallback routing never jumps across an empty court. New power paths can alter which specific fragments survive compared with v0.11; this is a topology change, not an invulnerability fix.

## Captain behavior

**Triage** scores actual own-fleet casualties by useful damaged hardware, work, distance, current assignments and modest commitment preference. It distributes tenders rather than forcing all to the same unit. A healthy heavy ally supplies a standby station. Stations are aft and outside both material envelopes. The service executor can help a different nearby casualty when the assigned one lacks a valid delivery line. Tenders keep normal local weapons and can continue useful triage after all guns are lost, provided maintenance hardware, stock and power survive.

**Picket** chooses a heavier armed or stocked ally and uses persistent near-forward flank stations. Around a melee/ramming ward it moves to the sides rather than occupying the attack corridor. Different stations account for real hull radii. Protection is only the effect of actual interception, shielding, weapons and earned reports. A jammer is local to its carrying ship; it is not an ally-protection aura.

**Crossfire** reserves a target-relative bearing per observed target, uses a bounded nearby weak-shield correction only from a sufficiently good report, and holds that bearing rather than updating it from its own movement every decision. Target changes create a new commitment. Other flankers get distinct lanes. It can still be kited, blocked or have to close further to fire.

**Siege** approaches a range/bearing from the normal battery envelope, braces/tracks after arriving or actually firing, then makes a bounded lateral displacement after a volley or timeout. It returns to approach after reaching that displacement or a bounded no-progress interval. This is a maneuver cycle, not a stationary accuracy or damage buff. Primary-shot telemetry is a real firing receipt; defense fire does not fake a siege volley.

All four are candidates in the existing tactical selector. Explicit Move, Hold, manual and power ownership remain decisive. Installed versus usable versus currently supplied weapons retain distinct meanings. Support/maneuver state is cleared on newly detached bodies, and own-view service receipts are copied rather than shared mutable references.

## Adding another thing

### A new hull using existing mechanisms

Add its typed `HullId` and a `HULLS` row with geometry and ordinary defaults. Add a normal `FITTINGS` entry; do not put hull-ID checks in damage or captain selection. Existing shapes are reusable; add a `shapeContains` branch only for genuinely new material geometry. A living anatomy definition reuses brain gating, paid regeneration and organic drawing. Add a declarative operation to exercise it with allies and enemies. Validate connectivity, thrust, material holes and fitting round trips.

### A new weapon in an existing delivery family

Add its `WeaponKind`, `PartKind`, paid `PARTS` row and typed `WEAPONS` row. Use the traits rather than editing every firing branch. Update rendering only when a genuinely distinct presentation is needed. Test both positive delivery and the costs that should prevent it: power, cooldown, arc, tracking, blockers, shield, inventory where applicable. A new physical mechanism still needs a shared simulation primitive and focused causal tests; data tables do not manufacture new physics automatically.

### A new module or behavior

Add a paid module and its island-derived capability in `resolvePower`; keep module effects downstream of surviving control and supplied energy. Select a role from current capabilities in the tactical planner and implement a motion adapter using Contact reports, arrival and traffic primitives. Separate work selection from physical execution as maintenance does. New mutable per-body state must be cleared or deliberately transferred on fragmentation and copied in observations. Add explicit order-precedence and hidden-state tests.

There is no public runtime mod-loader ABI in this release. These are source-level extension contracts with strict compilation and regression checks.

## Test expansion without combinatorial lockup

The fast gate uses a deterministic covering matrix and asserts complete hull×weapon, hull×utility and weapon×utility pair coverage. It does not pretend to cover every triple. `npm run test:content:exhaustive` separately exercises the full hull×weapon×utility matrix under a ten-minute bound. It reuses a read-only world shell instead of constructing two irrelevant test ships for every fitting. Browser tests enumerate the built registries and preview every preset rather than relying on stale fixed counts.

`tests/expansion.cjs` adds component, power, finite service, obstruction, control, weapon timing, actual fire, role commitment, station spacing, explicit-order, observation-copy, map deployment and deterministic replay fixtures. `scripts/benchmark-expansion.cjs` runs six default 60-second battles and records actual contributions and truncation. A failed role, blocked lane or depleted reserve is a diagnostic, not a reason to inject a successful action into a scenario.
