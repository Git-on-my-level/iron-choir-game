# Implementation map — v0.2

## Architecture and data ownership

A fixed-step TypeScript simulation has no browser, network, UI or provider imports. `World` is simulation truth. `Observation` is a filtered actor view. `OrderRequest` is the shared input language. The Canvas/DOM client, stock policies, custom captain outputs, and external-agent commands converge on the same validated order function. Sandbox damage/refit tools are explicitly administrative mutations; they are not regular combat orders.

The browser is the single-player authority. The Node bridge relays scoped snapshots, commands, and receipts; it does not independently simulate the same live world. Headless trials create separate worlds and cannot alter the live battle. There is no multiplayer anti-cheat claim.

Simulation runs at 30 fixed ticks/second, with two movement/contact substeps in each tick. Stock planning and sensors update every six ticks. Local delegated policies update approximately every two simulated seconds. Custom worker captains are requested approximately twice per simulated second. External agents operate at command timescale; they are never asked to activate thrusters at frame rate. Under frame pressure the client slows relative to wall time instead of dropping physics steps. Modal tools pause the battle; bridge commands can still be accepted while paused.

## v0.2 module map

`core/geometry.ts` builds surviving-cell hull envelopes and convex contact manifolds. `core/collisions.ts` resolves reciprocal impulse/friction, local crush, terrain contacts and impact receipts. `core/navigation.ts` contains range/orbit velocity control, arrival, local avoidance and stopping estimates. `web/contact-model.ts` is the pure report-age/confidence presentation model. The renderer layers nominal sensing, historical contacts, hull imagery and impact feedback without changing perception rules. Detailed decisions and limitations are in `POLISH_PASS_V0_2.md`.

## Physical model

Hull templates generate 7 m cells with mass, HP, position, and module properties. Collision with weapon trajectories is spatial/cell-based. Armor reduces incoming part damage; rail shots can penetrate destroyed cells with diminishing damage. Beams resolve a swept line immediately. Missiles are guided physical projectiles with local blast damage and point-defense interception. Asteroids block fire and sensing; impacts can damage a section.

Structural connectivity is four-neighbor cell adjacency. Destruction triggers connected-component extraction. Detached groups of at least three cells become independent ships, carrying their actual surviving parts, charges, power links, and inherited motion. Tiny fragments become temporary visual debris. No damage-state enum or hit-point pool makes a ship “crippled.”

Power uses explicit physical nodes and edges: buses, reactors, capacitors and consumers. Connected islands can use only their own generation and storage. A capped utility reserve feeds sensing/comms/jamming; the remainder is divided by engine/weapon/shield weights. Unused category allocation is not automatically redistributed. Output degrades with module health. Storage discharges to cover shortfalls, with per-capacitor discharge limits. Splitting a hull does not duplicate capacitor or shield energy.

Main-drive output produces aggregate forward acceleration. Maneuvering modules separately provide rotation; reverse/lateral authority are simplified fractions of main-drive acceleration. This is not a full force-at-position rigid-body model: loss of an asymmetric engine does not yet produce physically derived torque or a recomputed inertia tensor. Contacts now compute a scalar planar inertia estimate and angular impulse, separately from the aggregate propulsion model. Engage matches observed relative velocity and regulates radial error; Orbit adds explicit bounded tangential velocity. The controller brakes and avoids predicted local contacts, but is not an optimal trajectory planner.

Four directional shield sectors have independent charge, capacity and recharge. An emitter/power failure can remove its sector; at zero delivered shield power that sector cannot retain a magical active field. Mounted weapons and powered/connected weapons are separate capabilities. An intact but disconnected gun does not count as offensive capability; temporarily allocating zero weapon power does not by itself end the battle.

A main sensor array provides long range. Surviving powered weapon fire-control systems provide a weaker local sensing capability. This fallback is a measured prototype refinement: it prevents early array loss from turning every otherwise working single ship into an entirely blind object. Destroying its weapons or power can still remove that fallback.

## Information and communication

Contacts have last-observed position, quantized velocity/heading, quality, approximate hull identification, and age. Stale reports retain historical values and expire after 12 simulated seconds. Weapons cannot fire at arbitrarily old ghosts. Captains can navigate toward a last report to reacquire it; they do not read an enemy's unobserved true position.

A nebula attenuates sensing at both endpoints. Asteroids occlude line of sight. Jamming locally reduces hostile detection range. Ship-local captains share direct sensor reports with in-range, powered friendly communicators. Multi-hop radio routing, propagation delay, interception, decoys, and distributed sensor fusion are deferred.

External actor `observe: fleet` is an explicit permission to the faction intelligence aggregate. `observe: scope` receives its assigned ships and their local reports. Permission visibility and physical ship-local radio access are therefore distinct in this prototype. There is not yet a simulation of every external command/telemetry transmission traversing a physical radio graph. This is important when interpreting communications-damage experiments.

The UI has an explicit spectator reveal; it does not widen agent observations. Single-player local debug access is not a competitive security boundary. Live global combat counters are hidden behind fog in the after-action panel; their export is omitted until resolution or explicit spectator reveal.

## Intent and authority

Movement, targeting, power and doctrine have independent arbitration. Orders carry issuer, tick, priority, duration and notes. Only valid, unexpired grants participate. Higher priority wins; a stable issue order breaks ties. A lower-priority order can be accepted while suspended by a higher-priority lease. Acceptance is not fulfillment.

A persistent move, hold, engage, orbit, flank, escort or retreat intent yields navigation setpoints. In v0.2, explicit Engage does not inherit a doctrine orbit; Flank anchors its attack bearing, and a fixed retreat waypoint does not move around its target. Range, point, target, facing, side and leash supply bounded parameters. Escort positions are relative to an anchor and threat direction, not teleported formation slots. Fixed generic strategic goals, fleet objective allocation and full constraint solving are not implemented.

Hero possession issues short movement-only leases; automatic weapons and unrelated power/targeting policies continue. Releasing possession resumes valid older missions. “Release my overrides” removes only the player's orders, not delegated orders. Temporary doctrine changes fall back to the fitting's original doctrine when their leases expire.

Actors are permission records, not role classes. There can be overlapping movement, targeting, power, advisory, or code-authoring actors. Each record currently has one provenance parent; the overlap graph is flexible, but arbitrary multi-parent authority unions are deferred. Nested grants cannot increase channels, unit scope, observation scope, priority, lifetime or trusted-code rights.

## Authoring and agent execution

`src/agents/sdk.ts` exports TypeScript types. A captain implements `decide(CaptainContext): CaptainDecision`. Only observations cross the runtime boundary. There are no runtime package imports. The three example captains are strict-checked against the shipped SDK and precompiled for offline import.

Worker isolation uses an opaque-origin sandboxed iframe, restrictive CSP, and a dedicated worker. A 100 ms wall-time watchdog terminates a non-returning policy; output is bounded to 24 KB, persistent memory to 8 KB. The game validates all returned orders. `canInstallCode` and doctrine authority are separately required for external deployment. This is trusted-code prototype isolation, not proof against a hostile adversary.

The MCP adapter implements stdio JSON-RPC lifecycle, eight tools, and two read-only resources. A local HTTP bridge binds credentials to one actor and publishes no raw World to agents. Orders return queued acknowledgments followed by actual game receipts. Revocation/reset invalidates existing credentials. Host/origin checks, body limits, command limits, expiry, and owner-scoped receipts are tested. No hosted LLM is bundled.

## Extensibility boundary

A new module adds a part definition and an explicit contribution to the capabilities it affects. Existing systems continue to inspect quantities rather than named ship conditions. This is a typed extensible catalog, not yet an arbitrary data-driven simulation plugin system: entirely new physics still requires code.

The pure simulation can move to a worker/server/native kernel later. Canvas can be replaced independently. Desktop/mobile packaging is possible through a web wrapper, but neither a wrapper nor a service worker/PWA install flow is part of this delivery. MCP can be replaced or complemented without changing physical rules or order semantics.
