# Command, Intent, and Control

## Why this is a foundational system

The command model determines whether the game feels like grand space opera or an RTS with an AI chat box.

The player must be able to express a military idea—through mouse, touch, voice, text, code, or an external agent—and see the fleet attempt to carry it out. Orders must be powerful enough to reduce micro, precise enough to trust, and inspectable enough to debug.

The design should not begin with hundreds of verbs. It should begin with a compact model of **desired outcomes, relationships, constraints, and authority**.

## Intent rather than input playback

A low-level input says:

> Move to coordinate (420, 811).

An intent says:

> Screen the carrier against missile threats, remain within two kilometers, and do not pursue through the asteroid gap.

The latter persists as the world changes. A planner or captain continuously chooses actions that serve it.

The universal command protocol should support both:

- **Tactical setpoints:** immediate position, velocity, facing, target, or power commands for manual micro.
- **Persistent intents:** objectives and constraints interpreted over time.

## Anatomy of an intent

A normalized intent should include:

1. **Issuer** — human, script, built-in AI, or external agent.
2. **Subjects** — static IDs or a defined dynamic selection.
3. **Goal** — the condition to achieve or maintain.
4. **Target/reference** — entity, group, region, track, capability, or relation.
5. **Hard constraints** — rules that should not be violated absent emergency policy.
6. **Soft preferences** — weighted tradeoffs.
7. **Risk budget** — acceptable danger, losses, exposure, or resource use.
8. **Priority** — within the issuer’s authorized ceiling.
9. **Lifecycle** — start, expiration, completion, cancellation, and failure behavior.
10. **Authority channel** — which aspect of control it occupies.
11. **Provenance** — original command, parsed interpretation, delegations, and revisions.

## V0 goal catalog

The protocol is extensible, but the first catalog should remain small.

### Spatial goals

- move to or through a region,
- hold or deny a region,
- maintain distance or bearing,
- remain between two entities/groups,
- orbit or circle a target,
- follow or escort,
- intercept a projected path,
- withdraw toward an anchor,
- avoid a region or firing envelope.

### Engagement goals

- engage a target/group/category,
- suppress a capability,
- disable a capability,
- destroy if practical,
- harass without committing,
- screen against a threat category,
- protect a named asset,
- break contact,
- cover another force’s withdrawal.

### Information goals

- scout a region,
- classify contacts,
- maintain track quality,
- remain emission-silent,
- share or relay tracks,
- jam or deceive a sensor network.

### Resource goals

- conserve missiles or capacitor charge,
- reserve power for escape,
- favor engines, weapons, shields, or sensors,
- avoid overdrive except under a trigger,
- sustain a given combat posture.

These goals combine with constraints rather than becoming dozens of bespoke “maneuver abilities.”

## Constraints and preferences

Examples:

- remain within 2 km of the carrier,
- never cross region boundary Alpha,
- maintain frontal armor toward the heaviest threat,
- preserve at least 30% capacitor reserve,
- do not engage contacts below 40% classification confidence,
- accept high risk only if the artillery group is exposed,
- avoid friendly-fire probability above a threshold,
- retreat if estimated local threat exceeds support by 2:1,
- finish by a deadline,
- preserve a specific ship if feasible.

Hard constraints should be rare and explicit. Too many hard constraints produce paralysis. Most player preferences should be soft weights that allow the captain to choose the least-bad action.

## Command channels

Authority is divided into channels so multiple actors can collaborate without every order conflicting.

Provisional channel set:

- `mission`: broad objective and assignment,
- `movement`: position, path, velocity, facing, formation relation,
- `engagement`: whether and how to fight,
- `targeting`: target and subsystem/capability priority,
- `power`: allocation priorities, reserves, overdrive,
- `weapons`: fire policy and ammunition use,
- `sensors`: emissions, active/passive behavior, track priorities,
- `formation`: cohesion, shape, spacing, role slots,
- `delegation`: ability to issue sub-grants,
- `design` and `economy`: out-of-battle channels for later modes.

An agent can control movement while another controls targeting. A human can reserve power control while delegating the rest.

## Control modes

A permission grant can make an actor:

- **Advisory:** may propose intents; another actor or the player accepts them.
- **Shared:** may issue intents that are merged or arbitrated with other authorized actors.
- **Exclusive:** holds a lease on a channel for a subject set; other non-emergency commands are rejected or queued.

This is more flexible than a rigid hierarchy and more understandable than arbitrary “higher AI wins.”

## Conflict resolution

Conflicts are resolved by explicit authority, not fictional rank.

Recommended order:

1. Validate that each command is within the issuer’s grant.
2. Determine affected subjects and channels.
3. Check for active exclusive leases.
4. Merge compatible intents.
5. For incompatible intents, apply configured arbitration:
   - explicit manual intervention lease,
   - player-authored priority,
   - grant priority ceiling and intent priority,
   - recency only as a final tie-breaker,
   - safe fallback if no command can be selected.
6. Record the decision and rejected/suspended alternatives.

The player should be able to choose an arbitration policy for shared control. Examples:

- newest valid order,
- highest priority,
- require human approval on conflict,
- one actor owns movement while another owns engagement,
- local captain may violate an order only under defined survival policy.

## Direct manual intervention

Manual control temporarily acquires a high-priority lease over selected channels.

Example:

- Player clicks a damaged cruiser and drags a facing command.
- The game acquires `movement` for that ship for several seconds or until release.
- The delegated agent retains mission context but cannot overwrite facing during the lease.
- When the lease ends, the captain resumes the persistent mission using the ship’s new state.

The player may pin a manual order or explicitly return control.

This prevents the common frustration where an AI instantly cancels a human correction.

## Hero possession

Possession is a focused manual-control preset, not a separate physics mode.

It may acquire:

- movement,
- facing,
- power posture,
- target selection,
- optional weapon policy.

The ship’s deterministic controller still handles thrusters and weapon mechanics. The player feels immediate agency without turning the entire game into a high-frequency shooter.

## Formations

A formation is a set of desired spatial relationships, not a rigid animation.

A formation specification may contain:

- anchor entity or virtual center,
- slot geometry,
- spacing range,
- facing policy,
- reassignment rules,
- maximum stretch,
- breakup and rejoin behavior,
- role preferences based on capability.

If a ship is destroyed or immobilized, another compatible ship can occupy its slot. A captain can temporarily break formation if the mission or survival policy permits.

## Voice and text command flow

Example player command:

> “Blue wing, screen the carrier within two kilometers and don’t chase. Red wing, go wide left and disable the artillery ships’ drives. Keep the carriers out of missile range.”

The interpreter produces command cards:

```text
BLUE WING
Goal: protect Carrier Group
Method: interpose against missile/bomber threats
Constraint: remain within 2 km
Constraint: pursuit forbidden

RED WING
Goal: disable propulsion of enemy artillery contacts
Approach preference: left flank
Risk: high

CARRIER GROUP
Goal: maintain distance outside estimated hostile missile envelope
```

The orders can begin immediately while the cards remain visible for correction, cancellation, or refinement. Ambiguous destructive or strategic actions may require confirmation depending on user settings.

## Command acknowledgements

Acknowledgements should be concise and operational:

- accepted,
- accepted with degraded confidence,
- partially assigned,
- impossible with current capability,
- blocked by authority conflict,
- waiting for information,
- failed because conditions changed.

Example:

> “Red wing accepted. Two ships lack sufficient acceleration to join the flank and will hold reserve.”

This creates officer-like behavior without relying on generated personality dialogue.

## Orders can fail

Failure is important gameplay. A commander may be unable to satisfy an intent because:

- subjects lack capability,
- the target track is stale,
- constraints are contradictory,
- communications are lost,
- another actor holds the required channel,
- the route is blocked,
- risk tolerance forbids the plan,
- the situation changes faster than the plan can execute.

The game should explain failure using structured telemetry.

## Debug view

For any ship or group, the player should be able to inspect:

- active intents,
- source and authority path,
- current tactical task,
- suspended or rejected commands,
- constraints shaping the decision,
- relevant observations and their confidence,
- recent decision changes,
- predicted path and desired envelope.

Do not expose hidden model chain-of-thought. Expose game-state inputs, chosen outputs, declared policy factors, and constraint results.

## Fun criteria for the order model

The order system succeeds when:

- a player can express common tactics in one command,
- the interpretation is visually obvious,
- captains handle routine execution competently,
- unexpected behavior has a discoverable cause,
- manual correction is immediate,
- the same command scales from three ships to fifty,
- agents can compose and revise orders without privileged APIs,
- different doctrines produce visibly different interpretations of the same mission.

It fails when:

- the player must phrase commands like API calls,
- every useful tactic requires a bespoke verb,
- agents oscillate because intents are not persistent,
- hidden priorities make conflicts incomprehensible,
- micro is always superior because captains cannot preserve relationships,
- voice/text is slower than clicking for anything but novelty.
