# Foundation v0.10 — The First Hunger

This implements the supplied 2026-09-22 foundation review, then exercises the new interfaces with the Threnody. It is an incremental engine consolidation, not an ECS rewrite or a new mod scripting language. The original review is preserved in [FOUNDATION_REVIEW_2026-09-22.md](FOUNDATION_REVIEW_2026-09-22.md).

## 1. Material is authoritative; bounds are candidates

`material.ts` provides mixed-size surviving-part AABBs, conservative grid candidates, local/world transforms and nearest actual edge points. `geometry.ts` uses a cached convex envelope only to reject impossible pairs. **Every ship/ship contact**, including a formerly ordinary solid hull with a newly blasted gap, then tests the surviving tile union. The `compound` flag no longer grants exclusive access to accurate physical collision. Moving an intact hull reuses local geometry; pose changes transform its envelope. Structural mutation invalidates the material revision.

`BodyIndex` in `spatial.ts` places bodies in hierarchical bucket levels sized to their physical/shield bounds. Queries return stable insertion-order candidates, not a tactical ranking. Very large queries scan populated entries rather than millions of empty buckets. A phase index has conservative movement padding where needed. Outside a bracketed phase, queries read current world state, so editor interventions cannot accidentally use a stale global index.

Broad-phase bounds are never projectile or ship hit tests. Navigation still uses conservative projected envelopes for some spacing reservations, and ordinary observed aim surfaces retain their earlier convex heuristic. Those are documented steering/aim approximations—not authority to hit through a gap. Compound observed face selection remains a nearest observed tile-bound heuristic, followed by real weapon/material intersection. There is not yet a single exact continuous clearance solver for every planning question.

## 2. Damage before residual separation

`collisions.ts` computes contact and incident motion, damages local candidate material, rebuilds surviving geometry, then asks what contact remains. Destroyed plates cannot provide the old separation response. A fully consumed contact transfers a reciprocal, energy-bounded impulse without reflecting bodies off erased material. Surviving high-energy contact uses low restitution. Rocks use their actual mineral polygons through the same residual-contact interface rather than accidentally rebuilding an empty ship proxy.

This is **discrete crumpling by material failure**, not elastic skin deformation or a finite-element material solver. Momentum is exchanged through ordinary mass/inertia; neither the living race nor a hull name receives a ram bonus. Existing finite breach, capacitor and fragment accounting remains in place.

## 3. Physical control is distinct from power

The new optional part traits are `controlSource`, `controlConductor` and `controlRequired`. `components.ts` finds powered control sources and walks surviving structural adjacency through conductors. `controlled` is derived output, not permission from a ship name, team, root or arbitrary global “alive” flag. This capability also works on a conventional industrial fixture in the regression suite.

The Threnody builder composes these traits into ordinary parts. A ganglion is a real destructible module. Tissue conducts its signal; actuators and metabolic organs require that signal. Power still follows the independent existing bus graph. A powered but neurally severed island is therefore inert, even with a healthy reactor and charged storage. Brain life support reserves actual power before discretionary actuator/utility allocation. An intact browned-out brain can recover when a valid power order restores supply; missing brain material cannot recover.

Fragmentation follows connected physical material. The component containing a surviving brain may remain active if it also retains the necessary power/hardware. The largest piece or original ship ID has no special right to control. Detached brainless parts retain mass, linear/angular momentum, their remaining charge and collision geometry, but cannot thrust, turn actively, fire, sense or mend. A smaller independent creature retains its own brain; killing the Myriarch does not trigger a faction-wide wipe.

`hasActiveSystems`, `canAct` and `capabilityReason` distinguish a passive wreck from an immobile armed battery, a launch-capable carrier, or a powered control island. Passive bodies skip active policy/resource work while continuing ballistic integration and collision. Brownout recovery is an explicit exception for intact control sources, not a general way to reactivate dead tissue.

## 4. Explicit update phases and disposable caches

The exported `SIMULATION_PHASES` order is:

`arrivals → sensors-intent → resources → motion-contact → weapons → structure → telemetry`

Authorized commands remain validated when issued; the intent phase resolves current winners. Sensor/policy cadence is unchanged at six fixed ticks. Resources update each tick. Motion uses the existing bounded 2–12 substeps. Damaged structure commits at motion boundaries as well as after weapon/secondary effects. A weapon-phase check refreshes a dirty ship before firing, so an earlier instantaneous volley cannot kill its brain while leaving a later volley active on stale capabilities.

Ticks remain 1/30 simulated second at every speed. Requesting 10× schedules more ticks; it does not enlarge timestep, replace offscreen battles or delete large wrecks. Diagnostics expose the phase list, active/passive counts and body-query candidate versus brute-world counts. Query caches and presentation consume no gameplay randomness.

Target scoring and target-load accounting now avoid repeated all-ship/all-contact work. Traffic prediction can query projected radii at a forecast angle without copying a complete ship object for every neighbor. Hostile avoidance rejects distant reports conservatively before detailed observed-face work. These are measured optimizations, not an all-device speed guarantee.

## 5. Stable traffic and composable captain policies

`traffic.ts` owns persistent root/anchor slot reservations in a world-local weak cache. Removing a neighbor does not renumber surviving ships; new arrivals may reuse vacant slots. Carriers, escorts and living guards use these reservations. Protected departure, finite deck stock and ordinary collision consequences remain unchanged. Large friendly surfaces are queried as material for close clearance, regardless of authored hull family.

`behaviors.ts` adds three small motion policies through the existing doctrine data:

| Doctrine | Behavior | Ordinary mechanisms used |
|---|---|---|
| `mauler` | Close to an observed surface, match motion and use mandibles | Contact mount reach, observed geometry, acceleration-limited arrival |
| `stalker` | Withdraw to mend, then return | Surviving repairable damage, finite stock, hysteresis, maximum 22-second rest and 12-second return interval |
| `broodguard` | Occupy a persistent forward perimeter around a larger armed friendly | Friendly capabilities, root-based slot, ordinary velocity/heading control |

Explicit Move, Hold and Manual helm orders override these policies. Ordinary Engage without an explicit range preserves the fitted melee policy; a specified standoff range remains an intentional override. Losing mandibles falls back to remaining hardware rather than pretending the creature can still bite. Guarding is based on relative physical capability, not the name “Myriarch.”

These policies are heuristics, not perfect tactics. A crippled stalker does not regenerate missing organs. A mauler can be kited, disarmed or killed before reaching contact. Long crowded fights can still generate friendly collision damage.

## 6. Weapons and consumables

`weaponDelivery` distinguishes contact, beam and projectile delivery. **Mandibles** use a bounded immediate material ray: no invisible travelling claw projectile. Penetration is clamped to the original contact reach, including after a surface plate is destroyed. Intervening rocks, shields where relevant, and surviving armor are real obstacles.

**Spore cysts** use the existing guided, interceptable projectile pipeline. Their trajectory requires earned reports and bounded guidance; they are not guaranteed hits or invisible proximity damage. Existing point defenses can intercept them. Distinct sprite, impact and blood presentation does not alter damage authority.

Organic repair composes the existing repair module with a content multiplier and finite biomass capacity. Healing spends stock one-for-one on surviving damaged controlled tissue. It never recreates destroyed parts, copies biomass across fragments or revives a disconnected limb. “Self-healing” does not mean perpetual sustainability. Foundry refits are still explicit restorative sandbox administration.

## 7. The expansion is content, not scenario damage scripting

Four new hull records and four starting fittings:

| Hull | Role | Initial biomass capacity |
|---|---|---:|
| Gnath | Small mandible hunter | 500 |
| Vespermaw | Guided-spore stalker | 1,800 |
| Bastionleaf | Heavy perimeter guard | 4,500 |
| Myriarch | Large branched ganglion titan | 14,000 |

All four force `defense: 'none'`; they have zero shield modules and zero shield capacity. Their silhouettes come from authored material masks in `alien-hulls.ts`, with narrow necks/limbs and physically placed ganglia. Armor, biomass and installed organs determine advantages and vulnerabilities. The shapes are original procedural artwork, not imported franchise assets.

`operation-packs.ts` contains three reusable map records and three encounter records:

- **The First Hunger / Chorus Rift:** industrial combined arms against all four Threnody types, including a Myriarch and eight hunters; open intelligence.
- **A Thought Severed / Nerve Reef:** player-controlled living anatomy against a conventional patrol; open intelligence and easy Systems Lab access.
- **Where the Spores Sleep / Spore Garden:** player-controlled regeneration/skirmishing among rocks and nebulae; sensor-limited intelligence.

Maps compose existing finite moving rock and nebula components. Deployment conservatively clears real hull/terrain extents. Victory uses ordinary surviving offensive capability. No timed brain death, health bar substitution, faction-wide switch, teleport attack or hidden damage assistance was added. Earlier scenario IDs remain registered.

## 8. Living presentation and observation boundaries

`organic-renderer.ts` paints surviving tiles with rounded tissue/chitin, vascular fibers, cysts, pale mandibles and ribbed gills. A bounded organ pass adds travelling pulse and contraction on top of cached body imagery. Vascular highlights are sparse rather than drawing every microscopic bus each frame. Cosmetic health/repair texture changes coalesce over at most 150 ms; material revision and neural-control loss invalidate immediately. Damage consequences, physics and inspector values are not delayed. No animation changes collision geometry or paints a filled court. Brain-disconnected tissue loses its pulse; internal view marks disconnected organs. Bites, blood and spores are visual effects of ordinary events.

Observed organic snapshots copy their presentation state. Hidden brain loss cannot update an old image or hidden enemy pulse state. Agent observations continue stripping detailed renderer snapshots. **Ganglion focus** is a validated targeting option; it chooses a brain position only from a sufficiently detailed report. The shot still has to traverse every intervening physical obstacle.

The inspector shows neural control, brain count, nutrient energy and biomass, not a fabricated shield pool. The Systems Lab can destroy the actual ganglion or cut the actual hull. Those interventions are labelled sandbox administration and are not agent combat privileges. New doctrine options come from the same content registry in the UI and MCP schema.

## 9. Add the next organism without another engine branch

To add a variant, start with a `HULLS` record and anatomy/default fitting data in `content.ts`. Reuse an existing generated shape or author one new mask in `alien-hulls.ts`; update the narrow `HullId` type. The normal builder installs the physical brain, conductor traits, repair stock and organs. Add an ordinary `FITTINGS` entry, then reference that blueprint from an operation pack. To make another map, add a map record and reference it from the pack. Register a new scenario key in the type union; runtime validation reads the registry.

Existing types therefore still require compile-time registration: this is a typed content seam, not hot-loaded arbitrary JSON. No navigation, collision, victory or weapon-damage branch should mention the new hull name. A truly new mechanism belongs in a generic capability/weapon/policy module with a causal fixture, followed by content that exercises it. A recolor alone is not that fixture.

Minimum tests: connected initial build; meaningful powered capability; no shield if anatomy forbids it; physical cut and source loss; finite stock; player-order precedence; immutable fog memory; real pixels at practical zoom. Run the complete shipping-artifact gate, not just a headless battle. The current suite and optional rollouts are documented in [VERIFICATION.md](VERIFICATION.md).

## Review closure and remaining work

Shared material contacts, explicit phases, generic capability/control separation, phase-scoped local queries, discrete contact failure, persistent traffic slots, independent mount targeting and explanatory diagnostics are implemented and regression-covered. The living expansion exercises them through normal construction, command, observation, damage and rendering paths.

Not closed: named-device workload certification, unrestricted file/HTTP navigation in this environment, guaranteed 10× late-battle throughput, a general congestion/path solver, continuous soft-body deformation, or competitive faction balance. Measured late windows and truncation are reported honestly; remaining work is not disguised as a completed performance foundation.
