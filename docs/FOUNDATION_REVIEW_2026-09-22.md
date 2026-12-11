# IRON CHOIR Foundation Meta-Review

Date: 2026-09-22

This document records the architecture-level conclusions from the meta-review pass after v0.9. It is intended to prevent future implementation agents from repeatedly fixing scenario-specific symptoms without addressing shared engine causes.

## Core conclusion

Many past defects came from different systems carrying different interpretations of the same ship: renderer geometry, collision geometry, navigation clearance, fire-control geometry, fog-of-war silhouettes, and AI capability assumptions could diverge. Future work should converge these onto shared physical and semantic contracts.

> Bounds identify candidates. Surviving physical material decides the interaction.

## 1. Shared physical truth

A ship's authoritative physical state is surviving material, connections, modules, mass, pose, velocity, and stored energy. Rendering, collision, navigation, targeting, sensing, and damage should query derived views of that same state rather than maintaining independent approximations where possible.

Large coarse bounds and spatial indexes are acceleration structures only. They must not become the final answer for whether a projectile, ship, or route intersects material. Hollow hulls, station streets, carrier galleries, destroyed sections, and fragments must preserve their actual gaps.

Geometry caches are disposable derived data. Moving an intact hull should not rebuild all local geometry; structural mutation must invalidate the relevant cached material representation.

## 2. Distinguish physical truth, capabilities, observation, and intent

These are separate layers:

1. **Physical truth** — what physically exists and how it is connected.
2. **Derived capabilities** — what the object can presently do: acceleration, available power, reachable firing arcs, sensor quality, shield coverage, etc.
3. **Observation** — what a particular actor is currently entitled and physically able to know.
4. **Intent/orders** — desired outcomes supplied by player, stock AI, scripts, or external agents.
5. **Controllers** — translate intent into bounded physical actions.

Do not collapse states such as `IMMOBILIZED`, `HARMLESS`, or `CRIPPLED` into authoritative gameplay modes. Those should be derived descriptions from capabilities.

## 3. Simulation phases

Keep the simulation update order explicit and testable. A useful conceptual ordering is:

1. ingest authorized orders
2. update observations/intelligence
3. choose tactical policies/targets
4. produce desired motion/fire/power actions
5. integrate power/resource constraints
6. integrate motion
7. resolve collisions/projectiles/damage
8. apply structural breakup and secondary effects
9. rebuild invalidated derived geometry/capabilities
10. emit events/telemetry

Where a collision destroys the material that created contact, structural failure should occur before applying the remainder of separation response so ships do not bounce off armor that no longer exists.

## 4. Performance architecture

Large late battles exposed repeated full-world work. Local questions must increasingly use local candidate sets.

Examples:

- nearby collision/traffic candidates from spatial indexing
- nearby sensor candidates rather than scanning every fragment
- projectile broad phase before material-level checks
- passive wrecks should not execute active-ship AI/sensor/controller work
- unchanged weapon statistics and geometry should remain cached
- one target-priority calculation should feed relevant banks rather than repeated full sorts per weapon

Optimization must preserve deterministic/gameplay behavior. Profiling and caches are not tactical state and should not consume gameplay randomness.

Requested simulation speed and achieved simulation speed must remain separate. 10x should request more fixed ticks, not larger physics timesteps or silently degraded offscreen combat.

## 5. Collision and structural response

Collision is part of the game, not merely penetration prevention.

For high-energy impacts:

- calculate local contact and momentum transfer
- fail/crush contacted material where warranted
- update geometry
- then resolve remaining overlap/contact against what still survives
- preserve equal-and-opposite momentum effects

This gives a discrete crumple/failure effect without requiring a soft-body solver. Ramming must continue using normal physical cost, mass, survivability, and opportunity cost rather than faction- or class-specific bonuses.

## 6. Navigation and traffic

Movement logic should separate:

- mission/intent
- persistent assignment (formation slot, carrier route, rally point)
- path/clearance planning
- local collision avoidance
- low-level thrust/turn control

Do not reassign every fighter's spatial slot merely because roster membership changed. Persistent traffic assignments reduce carrier swarming and unnecessary crossings.

Large ships need right-of-way behavior against tiny contacts in steering, without changing physical collision/damage rules.

Crowded fleets should not be optimized into one ball. Formation relationships, weapon arcs, collision risk, friendly-fire/occlusion, and tactical roles should naturally reward spatial distribution.

## 7. Combat targeting

A ship-wide target is not necessarily a valid target for every mount. Batteries should independently consider reachability, traverse, obstruction, role, and explicit player focus.

The AI should distinguish:

- threat priority
- finishing priority
- proximity/emergency defense
- explicit ordered target
- subsystem target where observation quality permits

A target with no remaining offensive/mobility capability can be deprioritized without hard-coding a destroyed-state enum.

Slow projectiles should use predictive aiming from observed motion and degrade with tracking quality. Guided projectiles should not continuously swerve toward a newly selected nearest surface point once their current local aim point remains viable.

## 8. Carrier architecture

Carrier gameplay needs persistent protected launch routes and sortie organization:

- finite stock
- launch capacity tied to physical modules and power
- preparation time
- protected departure corridors
- rally/muster positions
- wave/sortie batching
- stable escort slots
- recall as regrouping unless future docking is explicitly implemented

Carrier inventory and deployed craft must obey conservation: launch transfers mass/inventory; destruction of stocked bays destroys their remaining stock; deployed survivors do not vanish with the mother ship.

## 9. Observability and failure explanations

Diagnostics are part of the gameplay product. When a ship fails to execute an order, expose a useful reason where feasible:

- no current track
- route blocked
- insufficient turning authority
- requested bank cannot bear
- required power island disconnected
- launch corridor occupied
- higher-priority control lease

After-action command provenance should remain available for debugging both stock and user-provided agents.

## 10. Testing philosophy

Tests should assert contracts rather than incidental battle outcomes.

Good examples:

- a launched fighter clears its carrier without striking it
- a hollow opening remains traversable after rendering/physics optimizations
- optimized material query agrees with a brute-force reference
- a disabled weapon remains physically present but cannot fire without connectivity/power
- collision energy and momentum are conserved within defined approximations
- fragmentation does not duplicate stored energy or modules
- fog memory never updates from hidden world truth
- rendering tests prove actual vessel pixels exist, not merely a working HUD

Live battle tests are useful but should supplement controlled fixtures, not replace them.

## 11. Extensibility rule

New content should primarily compose existing mechanisms. A new hull, faction, reactor, shield, carrier, or station should not require its name/class to appear in navigation, targeting, damage, rendering, or victory logic.

If a content addition needs several engine-level `if (type === ...)` checks, consider whether a missing generalized capability or component contract should exist instead.

## 12. Remaining foundation work before aggressive content expansion

Priority items:

1. Finish measured late-battle performance work, especially debris-heavy scenarios.
2. Continue consolidating spatial/material query APIs and differential tests.
3. Stress persistent carrier/formation traffic across seeds and geometry types.
4. Establish supported workload targets on named hardware/resolution.
5. Validate direct file/localhost browser launch paths outside the restricted test environment.
6. Continue making tactical failure reasons inspectable.
7. Keep simulation determinism/replay and conservation invariants intact as optimization work proceeds.

The overall direction does not require an engine rewrite. It requires making the existing boundaries harder to bypass accidentally.
