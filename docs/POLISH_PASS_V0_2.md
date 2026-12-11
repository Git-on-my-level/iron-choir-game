# v0.2 — information, helm control, and consequential impacts

21 September 2026. Implementation response to the first player feedback: contact popping, pursuit loops, and weightless ship collisions. Read alongside the preserved foundation pack. This is a tested playable iteration, not a claim that competitive balance or subjective feel has been settled.

## The design rule emerging from this pass

A simulated mechanic needs four player-facing pieces: a visible cause, a legible current condition, a useful response, and feedback on that response. Higher-fidelity art alone would not solve these reports. “My ship disappeared,” “my helm is ignoring me,” and “that collision did nothing” are failures of simulation presentation, control semantics, or both.

## 1. Fog is information uncertainty, not an existence switch

### Problems found

The old renderer iterated live enemy bodies before deciding whether to draw their sensor contacts. It culled by the true current position. An unseen ship moving outside the view or disappearing could therefore erase its remembered contact. A fixed 350 ms boundary also abruptly replaced the hull drawing with an icon; quality thresholds introduced another abrupt transition. The minimap and pointer hit testing had similar live-body dependence.

### Implemented

Rendering and picking now iterate the player's contact reports separately from actual hostile bodies. Fresh observations capture a visual hull snapshot; loss of sensing freezes that snapshot rather than continuing to repaint unseen damage. Identification blends in; confidence changes blend between hull and contact symbol. As the report ages, the hull fades toward a dashed historical silhouette, an uncertainty ring grows, and a LAST SEEN age appears. An explicitly dashed forecast vector is bounded to three seconds; it never turns the contact marker into a falsely live extrapolated ship.

Memory lasts 12 simulated seconds. Its opacity fades during seconds 9–12, so expiry removes an already-faded mark. Ghosts remain selectable at their reported position. The minimap follows the same report history. Hidden movement or destruction does not erase the remembered marker.

A shaded sensor overlay shows **nominal reach**, with feathered boundaries and asteroid shadows. Sensor strength at the observer and nebula attenuation affect the field. Target-side attenuation and hostile jammers can still reduce actual tracking inside that field; the on-screen legend says this explicitly. It is not a perfect binary “everything illuminated is detected” guarantee, and does not change observations. `G` toggles the overlay without revealing enemies. Spectator reveal remains a separate explicit debug control.

A direct-radio merging bug was also corrected: a newer weak report now beats an older high-quality report. Quality breaks ties between equally recent reports, not between different timestamps.

### Deliberate limits

This is readable historical information, not a probabilistic sensor-fusion engine. The uncertainty radius and fade timings are presentation tuning. Freshly observed hull imagery uses a client-side visual snapshot, not an actor API with hidden module records. Camera smoothing never feeds back into simulation or permissions. No new omniscient input is granted to captains or external agents.

## 2. Separate range keeping, orbiting, flanking, and escaping

### Problems found

The previous controller chased a point offset sideways from a moving target. Following a permanently sideways-moving waypoint created incidental tangential motion even when the player merely wanted an engagement range. Two such controllers could sustain a chase loop. Heading control and arrival also lacked a sufficiently smooth braking envelope.

### Implemented

`Engage` explicitly keeps range and tracks/faces the target. It matches the observed target velocity, then adds radial correction outside a deadband. It does not inject orbit velocity. A stock autonomous fighter can still choose an orbit through its doctrine; an explicit player Engage is distinct from that choice.

`Orbit` intentionally adds bounded tangential velocity. The bound considers available acceleration as well as maximum speed and orbit radius. `Flank` holds an attack-bearing reference for that intent/target/side rather than endlessly rotating the desired destination around the enemy. Minimum combat range respects combined hull size.

Fixed-point arrivals use a continuous acceleration-aware speed envelope. Heading controllers brake as they approach the requested heading. Predictive local avoidance checks closest approach, nearby hull geometry, and observed hostile motion; oncoming ships use a consistent side-passing convention. Unseen hostile bodies do not influence avoidance. It remains local steering, not a complete pathfinding or optimal-control system.

New controls:

- **Break away / R:** a fixed escape vector away from an observed threat, with a modest current-motion bias. Only the movement channel changes. Automatic weapons and existing power/targeting directives continue. Using it while possessed releases manual helm and retains the newly issued escape mission.
- **Close range / Stand off:** set preferred range to 55% / 90% of maximum weapon range, preserving an explicit orbit/flank choice when applicable.
- **Reverse orbit:** reverse the requested tangential direction without teleporting heading or cancelling inertia.

The selected ship now shows speed, estimated stopping distance, observed versus requested range, closing speed, and what it is avoiding. Its visible drive plumes distinguish forward thrust from braking/lateral correction. A drift with no functioning propulsion does not gain invisible braking. In agent telemetry, an unavailable stopping distance is `null`, not a non-finite JSON number.

### What this does not prove

Some tactically even engagements can still stalemate. A slower ship cannot necessarily escape a faster pursuer. Damage, inadequate thrust, sensor loss, competing commands, and blocked local routes still matter. A break-away button is not invulnerability or an instant retreat. Dense fleets can still form traffic jams; explicit regrouping, routability, and richer blocked-order reporting remain valuable next work.

## 3. Collisions are reciprocal physical events, not free damage skills

### Problems found

The old collision radius was only about 46% of the displayed hull bound. Visible ships could substantially overlap before responding. Its response separated positions and blended velocity, but applied no structural damage or collision feedback. Increasing visual explosions without changing that model would have misrepresented the game.

### Implemented model

Each ship has a convex envelope generated from surviving physical cell corners. A spatial broad phase feeds convex overlap tests. Contact resolution uses mass, a planar inertia estimate, relative velocity at the contact point, low restitution, and tangential friction. Off-center contact can rotate both hulls. Positional de-overlap is separate: it cannot manufacture damage or kinetic velocity.

The 30 Hz simulation uses two movement/contact substeps per tick. This reduces tunneling at intended game speeds, but is not full continuous collision detection for every possible tiny fragment or arbitrary modded velocity.

Crush damage is based on dissipated **normal** contact energy, not absolute speed. The effective contact mass includes angular leverage; it cannot simply borrow the larger target's mass. The game conversion is currently 0.9 structural damage units per modeled MJ, a provisional tuning constant. Normal approach speeds below 10 m/s produce shoves instead of structural damage.

The primary crush budget is shared by both hulls. Damage begins near the contact patch and works inward through local parts, with armor resisting crush. It does not seek out the weakest remote subsystem. Destroying a nearby reactor can still cause the existing secondary explosion, so measured total damage can exceed the primary kinetic crush budget. Asteroids are static bodies and can damage the local impact region.

Friendly and hostile hulls obey the same collision law. Weapon friendly fire remains disabled in this prototype. Shields intercept weapons but do not make physical hull contact safe. There is no special ram bonus, faction exception, or invincible collision cooldown. Sound/text effects are briefly deduplicated; the physics and damage are not disabled during that presentation cooldown. Newly separated sibling fragments get 0.8 seconds of contact grace to avoid an artificial immediate self-collision cascade.

### Feedback

Localized shock rings, impact flashes, thrown debris, an impact caption, and own-ship event receipts expose the collision. The inspector shows closure and structural damage alongside resulting drive or power failures. Sound is optional and remains off by default; enabling sound includes synthesized impact transients. A separate impact-frame-flash toggle honors reduced-motion preference. No camera shake or involuntary zoom was added.

**When Titans Collide** is a new repeatable impact-range scenario. Two dreadnoughts drift into an offset encounter, drives disabled and weapons safed. Momentum change, rotation and damage can be inspected without gunfire obscuring causality. The scenario begins with disabled propulsion, so initial removed-part counters are not all collision casualties; `collisionDamage` and impact events are the relevant measurements.

### Anti-kamikaze position

The implemented safeguards make a light hull pay for a ram, limit the energy it can transfer, and give the target maneuvering/avoidance options. Low-speed traffic is forgiving. These are sound prototype constraints, **not proof that an optimized suicide fleet can never be cost-effective**.

Do not balance ramming by silently turning off damage to friendly ships, giving the victim arbitrary immunity, or weakening player control. The next proper study needs enforced equal-cost fleets, ram-specialist versus gun-specialist controllers, different approach angles and speeds, and multiple targets. Because campaign budgets are not enforced yet, this release does not establish that economic meta.

## 4. Additional player-facing problems found and fixed

Physical hull contact exposed overlapping initial formations in the 120-ship preset. Group spacing now uses hull dimensions, and a regression test checks every initial hull pair. The UI's mixed-size multi-ship move also used different per-ship slot scales, making destinations overlap. It now uses one group clearance spacing. This is a simple safe layout, not a sophisticated formation planner; an external agent issuing the exact same destination to many ships still needs to plan its formation or rely on local avoidance.

Contact labels now declutter at fleet zoom while retaining priority-target/hover detail. Tactical pause is explicitly marked on the battlefield. Derived warnings explain unavailable thrust, lost turn authority, disconnected versus merely power-starved guns, and recent impacts. Scenario changes clear old order notices as well as visual caches. These are descriptions of current capabilities, not hard-coded ship-condition states.

Full-size hull testing also exposed the cost of repeated observation-sharing scans. Same-tick contact reuse and lighter avoidance data reduced redundant work. The measured 120-ship scenario remains a stress test, not a production performance guarantee; see the current verification report.

## 5. Remaining design questions, now better isolated

First, should zero shield allocation instantly collapse the active field, or should stored field energy decay with a time constant? The existing immediate behavior was retained; changing it is a combat-economy decision, not just a visual fade.

Second, commands need an explicit accepted/running/blocked/satisfied presentation. The new helm telemetry helps diagnose physical limitations, but an accepted order can still be suspended by a higher-authority lease without a complete visual explanation.

Third, threat and weapon-arc previews, damage direction, and stale-target pursuit deserve player testing before more art detail. The core question is whether the player can predict a consequence and identify an available response.

Fourth, mixed-fleet avoidance needs crowd/path planning before much larger battles. Hull envelopes are convex, forces are aggregate, and the main surviving body's origin is not fully recentered on its new center of mass. Do not mistake this implementation for an engineering-grade rigid-body simulator.

## Sources and provenance

The player feedback and inspected v0.1 source are the requirements and evidence for these changes. New regression fixtures and raw reports are included under `tests/` and `test-results/`; screenshots are captured from the actual bundle.

Conceptual primary references: [Craig Reynolds, Steering Behaviors for Autonomous Characters](https://www.red3d.com/cwr/steer/) for separating goals/steering/locomotion and arrival/avoidance vocabulary; [Box2D simulation documentation](https://box2d.org/documentation/md_simulation.html) for contact, restitution, friction and substep concepts. **Box2D is not a dependency and was not integrated.** The prototype uses its own small TypeScript contact solver and regression fixtures.
