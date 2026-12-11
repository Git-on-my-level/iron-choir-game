# v0.9 — The Long Throw: implementation findings

## Three failures which looked like balance

**A side without its guns.** `makeShip` honored broadside mounting only on non-shaped hulls. The Seraph captain presented a flank while its supposed bank was still an axial fitting. Removing that exception creates actual side-facing modules. Added guns replace selected material, so they pay hardware mass/demand and cost but need not make the final hull heavier. Generic bank placement/line-of-fire tests cover the builder rather than a named ship special case.

**Velocity copying before engagement.** A distant charging enemy's velocity could outweigh a slower ship's desired closing velocity. `combatVelocity` now fades that feedforward outside the requested envelope, while preserving matching and deliberate orbit near range. `batteryEnvelope` measures usable reach from connected primary muzzles and selects a weighted lower quartile so most of the chosen bank can fire. Target commitment suppresses inconsequential changes; explicit targets and non-threat policies remain immediate overrides. Isolated opposing capitals and full scenario rollouts measure later volleys separately from the opening.

**A weak shield as a projectile deletion plane.** The old shield branch consumed a shell after the shield crossing even when the shell retained damage and the hull was beyond that frame's segment. Residual shots now continue from inside the field and use ordinary subsequent raycasts/penetration. Full absorption is unchanged. This makes some older duels materially different; a navigation-cycle fixture now safes the defender to separate weapon destruction from the expected repeat-cycle contract. Actual defensive fire remains tested independently.

## Salvage policy, not a scripted laboratory trick

The planner sees fresh contacts, approximate mass and observed material. Neutral structures, anchors, armed or still-mobile hulls are not automatic ammunition. It evaluates force-to-load ratio, useful runway, travel/acceleration/coast time and bounded cooperation. It ignores rubble already almost at the target and loads too heavy to accelerate. Two or three tugs may cooperate on sufficiently large cargo; a small scrap does not attract a fleet.

A tug retrieves the load's rear face, matches velocity, couples with its normal induction modules and builds a shot. The release criterion includes both a nominal speed and alignment; a ray crossing an observed material area is sufficient, rather than requiring the center of an arbitrary plate. An off-axis fast load is not automatically ready. After release, the tug clears the lane and excludes that root for a bounded predicted flight interval. This fixed a separate stale-local-variable bug which could reselect the just-cleared plan immediately.

The physics is unchanged: finite power/range, reciprocal linear and angular impulse, line obstruction, relative-speed limits, and normal collisions. Planning can be wrong because observations or motion change. Telemetry includes initial runway, requested release speed and estimated coast time; it is not a guaranteed hit probability. Manual leases and explicit waypoints still take precedence.

The laboratory now has approximately 19 km between cargo and receiver centers, with more than 14 km available before surface/clearance deductions. Tugs start several kilometers ahead and to the sides of the load, forcing retrieval before acceleration. It is intentionally a clear teaching range; other maps can obstruct the shot.

## Fortress: depth instead of arbitrary invulnerability

The central volatile reactor retains normal component HP. An actual collar blocks the old straight centerline; an offset opening remains routable by suitable small craft. Service piers and four separate perimeter reactor installations give the base internal structure and local power failure points. Destroying the designated core still resolves the physical objective, including after fragmentation. Outer material is not automatically deleted.

Eight deep magazines hold 36 interceptors or 24 bombers each. This is 288 or 192 stored ships, not simultaneous deployment. Per-bay useful active limits are 3 interceptors / 2 bombers; the side-wide limit remains 36. Preparation is slower than a standard deck, stock carries mass/cost and a destroyed magazine loses its own remaining inventory. The live simulator does not construct every stored fighter each tick.

Adding armor initially blocked the old straight launch lanes. Gallery departures now have multiple body-local waypoints, and every leg is checked at the departing craft's width. This applies through the general protected-launch mechanism. All eight ports are tested, including launch mass conservation. Congestion may postpone a launch; the game never spawns a craft through armor to satisfy a timer.

## Anti-fighter counterplay

Large hollow hulls gain physically placed inner posts. A close-defense mount's practical reach is capped at 1,250 m and per-shot damage at 42. It must traverse, obtain a sensor-quality-dependent track, and use actual supplied power. Repeated fire heats the mount, which cools before it resumes. Damage still comes from real beams/flak/projectiles, not a proximity aura.

This gives distinct ways to contest a defended void: cross quickly, draw a tracking switch, saturate a local post, attack during cooling, or destroy its hardware/power path. Static camping should accrue damage. The exact coefficients are provisional; a few bounded fixtures cannot establish competitive balance.

## Compatibility and empirical limits

No new rigid actor role or fixed ship-damage state is added. The same movement/targeting/power channels and TypeScript SDK apply. The build still has no docking/resupply, enforced campaign economy, full replay save or learning AI. Late fragmentation remains expensive. See current [verification](VERIFICATION.md) for measured durations, full-build hashes, truncated runs and browser-transport limitations; historical v0.8 evidence is not a current performance claim.
