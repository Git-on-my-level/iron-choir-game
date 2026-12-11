# Fog of War, Sensors, Communications, and Information

## Foundation

The authoritative world contains truth. Players, captains, and external agents receive **observations** derived from sensors, communications, permissions, and time.

No agent-facing API should casually expose authoritative enemy state.

## Contact tracks

An observed entity is represented as a track with fields such as:

- track ID distinct from hidden entity ID,
- estimated position and velocity,
- uncertainty region or covariance,
- last update tick,
- confidence,
- probable class/category,
- estimated size and signature,
- visible damage or capability estimates,
- source sensors and relays,
- hostile/friendly/unknown classification,
- correlation history when tracks merge or split.

A commander may know that “a large hostile contact is near the station” without knowing its exact hull, loadout, or position.

## Sensor properties

A sensor can differ by:

- active or passive operation,
- range,
- angular and range resolution,
- update rate,
- classification capability,
- power demand,
- emissions/signature,
- susceptibility to jamming,
- line-of-sight and environmental interaction,
- number of tracks it can maintain or resolve.

The first prototype does not need full real-world radar equations. It needs consistent tradeoffs that support stealth, scouting, targeting, and deception.

## Observation quality ladder

A useful progression:

1. **Possible signal:** something may be present in a broad region.
2. **Track:** position/velocity estimate sufficient for navigation decisions.
3. **Classified contact:** approximate hull/role or threat category.
4. **Weapon-quality track:** precision and freshness sufficient for a weapon system.
5. **Damage assessment:** inferred capability losses with confidence ranges.
6. **Positive identification:** exact design may be known through close observation, prior intelligence, or visual confirmation.

Different weapons can require different track quality.

## Information sharing

Ships can share tracks through a simulated data network.

A shared track should retain provenance:

- original sensor,
- relay path,
- age,
- transformations or fusions,
- confidence degradation.

A scout can provide targeting data to a blind artillery ship. Destroying or jamming the relay can remove that advantage without damaging the weapon itself.

## Communications

### V0 recommendation

- Commands and telemetry are effectively immediate while a valid friendly communication path exists.
- The game simulates connection loss, jamming, bandwidth/track limits, and stale information before adding noticeable command latency.
- Isolated ships continue their last persistent intent and local captain doctrine.

This preserves usability while making the command network tactically meaningful.

### Later possibilities

- command delay over extreme distances,
- limited communication windows,
- relay ships,
- directional links,
- transmission interception,
- spoofed orders under specialized scenarios.

These should be added only when they create fun decisions rather than frustration.

## Electronic warfare

Potential mechanics:

- broadband noise reduces detection or track quality,
- deceptive jamming creates false or duplicate tracks,
- emissions control reduces detectability at capability cost,
- active illumination improves weapon-quality tracks but reveals the emitter,
- communication jamming isolates groups,
- decoys imitate signatures,
- cyber/electronic attacks may disrupt data but should not become unbounded magic.

The PoC should start with:

- active/passive sensor posture,
- environmental occlusion,
- simple jamming field,
- allied track sharing,
- stale tracks after contact loss.

## Terrain and information

Environment should shape the information battle:

- asteroids and stations create radar/line-of-fire shadows,
- nebulae reduce range or classification quality,
- high-emission regions create noise,
- objectives may require close scanning,
- debris can create clutter.

This gives maneuver meaning before weapons are fired.

## Information as command bandwidth

High-level actors should receive summaries appropriate to scope.

A fleet-level agent may see:

- contact groups,
- threat envelopes,
- objective status,
- major capability losses,
- requests from subordinate actors.

A ship captain may see:

- local tracks,
- assigned target,
- nearby hazards,
- own ship telemetry,
- shared tracks reachable through its data link.

This is not merely optimization for context size. It is part of the game’s command fantasy.

## Uncertainty in orders

An intent can refer to:

- exact friendly entities,
- known enemy tracks,
- categories such as “probable artillery contacts,”
- regions where a threat is suspected,
- future contacts matching a filter.

The planner must account for uncertainty. Example:

> “Intercept probable bombers approaching the carrier”

can remain valid as track confidence and membership change.

## Track identity and deception

Because contacts may be uncertain:

- a track can split into two,
- two tracks can merge into one entity,
- a decoy can be reclassified,
- an old track can become stale without being confirmed destroyed,
- a captain can waste weapons on bad information.

Agents need stable track IDs plus explicit correlation events so they do not assume every ID maps permanently to one ship.

## Player presentation

The UI should show uncertainty rather than merely hide units:

- blurred or expanding position ellipses,
- confidence bars,
- stale-track age,
- probable class labels,
- dashed predicted paths,
- source and relay indicators,
- weapon-quality thresholds,
- jamming and occlusion overlays.

Do not present estimates with false precision.

## Damage and intelligence

Damage assessment is also uncertain.

The player may observe:

- engine plume lost,
- shield arc collapsed,
- weapon stopped firing,
- ship drifting,
- reactor signature unstable.

From this, sensors or agents infer capability estimates. The exact hidden module integrity remains unavailable unless the scenario grants it.

## Permission interaction

An actor receives only information allowed by both:

1. the physical information network, and
2. the actor’s observation grant.

Examples:

- An agent controlling Blue Wing may receive Blue Wing telemetry and shared enemy tracks, but not the flagship’s private design details.
- An intelligence advisor may inspect all contact tracks but possess no command channels.
- A public tournament spectator may receive delayed, sanitized information.

## External-agent safety

Player-generated names, chat, blueprint descriptions, and mod text are untrusted data. They can contain prompt-injection attempts aimed at external agents.

Agent-facing observations should:

- separate untrusted text from system/tool instructions,
- avoid embedding raw community text in tool descriptions,
- label origin and trust level,
- permit users to suppress external text,
- prefer stable IDs and structured fields,
- sanitize or truncate content where appropriate.

## Information-related fun tests

The system is successful when:

- scouting changes the outcome before damage begins,
- a player can understand why a weapon could not fire accurately,
- destroying a relay changes enemy coordination,
- agents make different but defensible decisions from incomplete information,
- deception can work without becoming arbitrary,
- uncertainty is readable at fleet scale,
- the game remains enjoyable with simple sensors before adding deep electronic warfare.
