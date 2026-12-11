# Unit AI and paid regeneration — v0.11

## Design boundary

A captain chooses what to attempt. Modules, power, observation and physics decide whether the attempt succeeds. A ship name, race or role never deals damage, grants an invisible shield, restores a dead component or teleports a hull. The expansion seam is deliberately small TypeScript functions and typed content, not a new behavior language or general-purpose planner framework.

The seven deterministic simulation phases remain. Captains run at 5 Hz; movement/contact uses the existing fixed-step controller, with cached avoidance at about 10 Hz. Decisions use `Contact` reports and own-team assignments. Hidden enemy positions, velocities, module health and morphology are not consulted by the new policy layer.

## 1. Derive affordances, not damage-state enums

`ai-capabilities.ts / assessShip()` returns a local snapshot of usable capabilities. It separates:

- **Installed weapon:** surviving physical hardware.
- **Usable weapon:** hardware that can receive control and power through surviving dependencies. It does not require a cooldown to be complete or the current weapon slider to be nonzero.
- **Supplied weapon:** hardware with actual power now; the existing firing path uses this.

The same snapshot reports mobile propulsion, shielding, deck stock, repair work, biomass and a reachable growth frontier. A temporary brownout is not the same fact as losing every usable gun. Destroying a bus can make intact guns unusable; destroying an engine does not destroy the guns. Anchors and missing control remain real constraints.

`canRecoverOffense()` is a separate finite-recovery query used by battle continuation. It finds a biomass-affordable structural path from controlled surviving anatomy to a missing offensive component. It excludes absent brains and empty reserves. It is not permission to fire an absent weapon or an immortal-alive flag.

## 2. Enumerate, gate, score, commit

`selectTactic()` produces a `TacticalPlan` with a chosen role, target/ally, reason, commitment deadline, rejected alternatives and progress. Current roles are engage, melee, guard, launch-support, fire-support, recover, screen, ram, withdraw and ordered.

Selection is a documented heuristic, not an optimal utility theorem. Ordinary candidate scores currently include engage 40, melee 64, guard 60, launch support 76, fire support 67, recovery 90, screening 94, and ramming 79 plus aggression weighting. Feasibility gates are more important than scores: an immobile body cannot select a maneuvering job; a shield support job needs an armed own-team beneficiary; repair needs supplied glands, work and reserve. Threat-based ramming uses fresh reports, observed value and a simple pursuit-reachability estimate.

The default minimum commitment is 6 seconds with a 12-point switch margin. Invalid prerequisites can cancel immediately. The fixed recovery anchor cannot recede forever or be reset whenever a different target is reported. Recovery is bounded at 16 seconds, followed by a 14-second cooldown before another recovery selection. The Myriarch's default mauler role does not routinely withdraw to repair minor damage.

The progress watchdog distinguishes genuine closing or relevant firing from merely reaching a useless setpoint. Melee progress counts primary contact attacks, not unrelated spore shots. A stalled contact approach marks its mount as failed and requests another physical mount solution. These memories describe a policy attempt, not the ship's physical damage state.

## 3. Execute motion without inventing capability

### Contact engagement

`meleeMotion()` chooses a surviving controlled contact mount, transforms its physical offset, queries an observed target face and solves the required root pose. It commits the approach heading: continually turning the body toward the target center while sliding an off-axis claw caused self-induced orbiting. Target-velocity matching is local and bounded. Actual range, firing arc, own-hull occlusion, target material and damage are still resolved by ordinary fire control.

`contactApproachCost()` ranks autonomous threat targets using real mount-to-face gaps, turn time and observed receding/transverse motion. A nearby fast escort is not automatically a better melee target than a farther capital. Explicit target, Nearest and Finish policies retain their documented override. This is an instantaneous estimate, not a perfect long-horizon interceptor or omniscient pursuit model.

A deliberate contact attack accepts armed hostile bodies as combat contact rather than applying friendly-traffic avoidance to them. It still avoids own-team material, neutral/irrelevant wrecks, rocks and surveyed station walls. Physical collisions remain fully enabled. Guard stations move to exterior flanks when the ward commits a melee or ram approach. Small mobile escorts see reserved future material and receive a three-second yielding window before a much heavier body may exercise turning priority. Held or immobilized allies retain the capital's full turning-clearance protection.

### Shielding

`screeningMotion()` places the actual escort hull between an own-team ally and an observed threat, matches ally motion and faces an effective shield sector. Root-stable reservations separate several escorts. Normal shield crossings absorb incoming enemy fire; `screenAbsorbed` records that real work. No damage is redirected to a shield off the shot path, and the ally's own shield numbers are not increased. Reaching or holding an interposition point can fail under acceleration, enemy geometry or traffic limits.

### Carrier support

A carrier protects launch lanes during muster. A committed wing can switch the hull to fire support while finite replacement stock remains aboard. Supporting motion uses the actual fitted battery's envelope, not an arbitrary home point. Carrier primary armament is deliberately limited to two added medium mounts; the wing remains the main offensive asset.

### Withdrawal

Recovery chooses a fixed anchor 180–850 world units away, based on current drive capability, rather than continuously placing a new destination behind the ship. The captain continues to face the observed threat. Completion/deadline/capability changes return it to another job. This is a bounded tactical respite, not a pathfinding guarantee of safety.

## 4. Power intent and energy accounting

`tacticalPower()` requests channel weights appropriate to transit, contact acceleration, support, repair or shields. An explicit power order overrides these weights independently of movement authority. A normal Move/manual transit uses a strong engine allocation even for a carrier.

`allocatePower()` is a capped three-channel weighted waterfill. It does not exceed available energy or demand, and never turns on a zero-weight channel. A saturated/unused channel can give unused share to enabled unsatisfied channels. Empty deck magazines create no weapon demand. Actual bus-island, throughput, capacitor and life-support rules still apply. More vigorous Myriarch/Eidolon motion comes from larger authored engine/thruster components as well as better allocation; their mass and demand are increased.

## 5. Regrow anatomy, never revive a dead part

`initializeMorphology()` captures the authored birth lattice after ordinary construction/packing. Each slot has an immutable template, original adjacency and original wiring. A physical part records its anatomy slot separately from its unique physical ID. Fragments share the birth template and root ID allocator, but **do not share control or biomass**.

`repairAndRegrow()` requires surviving brain-enabled, electrically supplied glands. Endangered brains/hearts/glands receive stabilization first. Otherwise most work goes to missing adjacent anatomy while some continues mending wounds. A growth frontier must touch surviving controlled tissue. A removed nerve bridge can be rebuilt, allowing the new material beyond it to function through ordinary dependency refreshes.

A bud accumulates work equal to 20% of the template's maximum HP, then fabricates a new part at 40% HP. Its mass is transferred out of actual gland inventory at the gland's material density; further repair consumes finite reserve. The new part gets a fresh physical ID, its ordinary shape, control/power links, an empty magazine/capacitor, and a visible birth time. Regrown stores do not replenish the supply that created them. A missing brain is never eligible. There is no salvage feeding or infinite biomass conversion loop.

Placement checks actual nearby material and mineral polygons. An occupied frontier is deferred for two seconds while another affordable adjacent slot may be attempted. Deferred work is not material expenditure. The new collider becomes real only on fabrication, never while the cosmetic bud is pulsing. Geometry, neural and electrical caches refresh at the structural boundary, including the phase-scoped spatial index. Internal mass redistribution preserves world center of mass, linear momentum and angular momentum; later ordinary thrust/collision remains separate.

The four living profiles have stronger glands/larger reserves than v0.10. This changes their carried mass and is deliberately a balance starting point. A creature can remain dangerous after losing a limb; it can still die to brain destruction, total control/power loss, exhausted stock or continued incoming damage. A severed brainless limb is not remotely animated or reattached by a template reference.

## 6. Author another behavior

1. Add the relevant physical capability to typed part/content data; derive it once in the capability layer. Do not infer ability from hull names.
2. Add a role candidate with clear prerequisites, score, commitment/completion and cancellation rules. Use only own capabilities and authorized reports.
3. Implement a small motion/power adapter or compose an existing one. Keep firing, shielding, contact and resource use in their ordinary systems.
4. Add isolated failure/authority/resource tests and a live rollout where the behavior must actually do useful work. Add ordinary content to `operation-packs.ts` rather than scripting success.

Examples now composed from the same core: a gunless lancer becomes a kinetic attacker; a gunless shield escort becomes a screen; a damaged living hull regrows missing weapon paths; a carrier supports its committed wing. Coordinated sacrificial fleet plans, arbitrary user-authored role graphs, surrender and feeding behaviors are not implemented.

## Verification references

`tests/unit-ai.cjs` covers decisions, power, player precedence, physical outcomes and growth invariants. `tests/rendering.py` drives real UI actions and checks pixels. `scripts/benchmark-unit-ai.cjs` records five longer fleet runs and invariant checks. Existing mechanics, fog, scope, collision, carrier and bomber suites remain in `scripts/check.cjs`. Read the current report rather than relying on old release counts.
