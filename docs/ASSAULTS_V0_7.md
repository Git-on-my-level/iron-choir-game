# v0.7 — Through the Breach

This is the implemented behavior record, not a list of future promises. Read `VERIFICATION.md` for build-linked results and `KNOWN_LIMITATIONS.md` for boundaries. v0.6's carrier counts and passive-rock assumptions are superseded.

## Player problem → general mechanism

Small ships were choosing the nearest outer hull face, even when a visible gap led to exposed machinery. A carrier's ordinary stand-off policy could steadily push it toward the boundary. A completed launch cycle was treated as permission to feed a single craft into battle. The boundary also inflicted damage independently of actual rocks. Fixing only scenario waypoints would have concealed these causes.

The new rules apply to generated/custom ships and both teams. The battle-moon scenario uses them; it does not supply attackers with a special collision exemption, guaranteed hit, hidden damage multiplier, or scripted reactor failure.

## Observed-material assault planning

`core/assault-navigation.ts` constructs a bounded clearance grid from a current contact snapshot. Only sufficiently resolved compound targets at least four craft-radii across qualify. A single search has at most 10,000 nodes. Full craft clearance, blocked cells and diagonal corner cutting are checked before accepting a route.

Candidates are observed reactors, hangars, capacitors, shield emitters, propulsion and weapons. Reachable interior systems are valuable; an unexposed reactor behind solid material is not a valid firing solution. Reactor focus restricts the hardware goal, but does not disclose unseen coordinates. Plans use the target's local frame, so translation and turning do not immediately invalidate the route.

A run is **ingress → release → egress**. Bombs wait for the release phase. Gun craft make a short firing pass. Ingress speed is reduced for clearance and braking; a narrow passage is not flown at maximum cruise. Selected craft show their planned path and weak-point marker. Plans are revalidated periodically and abandoned on stale contacts or obstruction. When a valid interior plan is unavailable, existing external strike behavior remains the fallback.

This is not globally optimal multi-agent pathfinding. The conservative rectangle-based clearance grid can reject a physically possible narrow/wedge opening. Its report contains observed coarse hardware geometry; sensors are not a per-room visibility solver. Damage and weapon hits still use the actual physical hull, not the planning grid.

## Counterplay and command authority

Secondary banks prefer observed close intruders even when their ship's main maneuver target remains a large enemy. Main batteries retain their own role. An explicit focus-fire order overrides the default target fallback. Small craft therefore benefit from weak inner coverage, but do not acquire immunity to local beams, flak, escorts or collisions.

A `strike` mission and `focus:'reactors'` are normal permission-checked commands. Manual movement remains superior to stock planning. This adds useful default intelligence, not mandatory intelligence that players cannot replace.

## Carrier service and coordinated sorties

A carrier holds a service point, moving only when its launch envelope or local threats warrant it. Requested service points leave room for the entire hull inside the operation envelope. Weapon-bus power is preserved for launch work. A larger inertial friendly has right of way; local avoidance also respects actual material inside hollow friendly envelopes. Very small observed intruders no longer induce an impossible full-capital sidestep or move its service point. They remain fully damaging physical collision partners; this is a steering decision, not immunity. A later long-fight test caught this distinction: a safe requested waypoint was insufficient while local avoidance continually pushed the actual carrier outward.

A three-deck Eidolon now loads **36 interceptors with up to 12 useful roots active**, or **24 bombers with up to 9 useful roots active**. Per-deck preparation is 12 or 17 seconds at unit supply, modified by power and damage. These reserves have real mass and reference cost. The side-wide limit remains 36 useful carried craft. A split craft counts as one root, not several replacement-blocking squadmates. Gunless/powerless debris does not occupy a useful slot.

Fresh craft muster at separate points. Nominal groups of six interceptors or three bombers commit together; nearby emergencies and final reserves permit smaller groups. New replacements wait for the next commitment. Sorties have an attack/recovery cycle, an observed target, and a bounded leash. This is policy state, not a ship damage-state enum.

- **Auto wing:** observed-target selection and coordinated commitments.
- **Assault:** coordinated offensive wing use; explicit targets are honored when available.
- **Defend:** a short protection envelope around the carrier.
- **Hold stock:** stop further launches; existing committed ships retain behavior.
- **Recall:** regroup surviving craft; never refunds stock, heals or replenishes energy.

Manual orders on individual craft bypass the default wing mission. Permission scopes inherit material descendants without amplification. Destroyed decks lose their unlaunched inventory exactly once; launched survivors are independent ships. Volumetric hangar packing, docking, resupply and a replacement economy remain deferred.

## Dynamic mineral outskirts

Every asteroid uses finite mass, HP, linear velocity and angular velocity. `core/asteroids.ts` adapts a one-piece mineral body to the same impulse and material-damage functions used by ships, without putting scenery into captain, fleet-permission or victory lists.

Ships push rocks and take reciprocal damage; rocks collide with each other. Projectiles and reactor breaches damage mineral material. Explosion energy is shared among all nearby material recipients rather than copied for each rock. Shattered rocks produce smaller moving bodies. Fracture conserves mass and linear momentum; spin and detailed fracture-energy mechanics are approximations. Tiny fragments or excess bodies become explicitly accounted inert dust, not invisible colliders. There is a 420-body mineral/debris safety cap.

Outskirts are seeded clumps at varying depths and sizes. They are not an equally spaced bead ring, and destroyed rocks do not respawn to seal an escape. Their envelope still informs normal navigation, but there is no invisible edge damage or artificial boundary drag. A disabled hull can drift through a physically clear gap. The broader universe is not generated beyond the operation.

## The Last Aperture

Umbra is an approximately 11 km hollow fortress: outer armor, an actual western opening, a connected eastern backbone, inward and outward weapons, shields, and an exposed volatile core. Its core is explicitly fitted at the exposed socket rather than silently moved behind armor by the generic socket-selection heuristic.

Six initial small craft approach under symmetric full visibility; two ordinary defensive sentries cover the trench. Four finite waves of four bombers can reinforce at 45-second intervals. Obstructed reinforcement lanes postpone the whole wave without consuming reserve or IDs. Orders can use only current authorized target information.

Victory is the destruction of the exact reactor part, even if that part has separated into a fragment. The surviving outer station is not deleted. Failure occurs when the six-minute strike window closes with the core intact. The operation is a demonstration, not equal-budget competitive balance.

## Time control

The UI adds requested **10×** speed. The simulation still advances fixed 1/30-second ticks and uses the same physical contact subdivision. Rendering gets a bounded per-frame simulation budget rather than freezing until all requested time is processed. An actual-speed readout and diagnostic fields distinguish requested rate from achieved rate. Under load 10× may run slower; no physics or unseen battle resolution is skipped to pretend otherwise.

## Regression changes

New `tests/assault.cjs` checks causal behavior, not only new field values. Browser checks exercise the shipping 10× control, wing commands, physical rock pixels/removal, and a visible fortress with an empty approach. The enemy-pixel probe now handles both sensor-memory drawing and full-visibility vessel drawing, while preserving its negative controls.

Old carrier reserve/cycle assertions are updated to the intentional new inventory rules. Their mass, finite-stock, authority and zero-friendly-damage opening checks remain. The old invisible boundary-abrasion assertion is replaced by a free-drift/no-hidden-damage assertion after actual rocks have been cleared. Extended fights are measured separately, not added to every pre-push.
