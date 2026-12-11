# Tutorial, Sandbox, and Proof-of-Concept Scope

## Purpose of the proof of concept

The first playable is not a small version of the eventual campaign. It is an experiment designed to prove that three loops are independently and jointly fun:

1. **Engineering:** configure a physical ship and predict its tradeoffs.
2. **Command:** issue expressive intents, intervene manually, and understand execution.
3. **Delegation:** divide authority among captains and external agents without losing agency or legibility.

The PoC should end in a battle large enough to produce the promised sense of scale, but it should begin with one ship so the player understands what each tiny fleet icon represents.

## Launch modes for the PoC

### Guided tutorial

A short sequence of authored scenarios that introduces one concept at a time and culminates in a fleet engagement.

### Sandbox battle

Configure opposing fleets, environment, information conditions, captains, permissions, and victory goals. Run, replay, and iterate.

### Design lab

Configure ships from hull templates, inspect derived capabilities, and test them in standardized scenarios.

### Command and AI lab

Create/edit doctrine, attach TypeScript captains, assign actors and permissions, connect MCP clients, and run repeatable behavioral tests.

A campaign economy, galaxy map, narrative branching, diplomacy, and production chains are deferred.

## Gray-box content budget

The following is a target for testing breadth, not a promised launch content count.

### Hulls

- light fighter/interceptor,
- corvette or patrol craft,
- destroyer/cruiser,
- capital ship or carrier,
- optional fixed station/objective.

Each hull should have multiple valid configurations rather than one intended build.

### Module families

- armor/structure,
- reactor or generator,
- capacitor/storage,
- power bus/relay,
- main engine,
- maneuvering engine,
- kinetic gun,
- beam or energy gun,
- missile launcher,
- point defense,
- shield emitter,
- sensor array,
- communication relay,
- optional jammer.

A small module catalog is sufficient if topology, power, facing, and damage make combinations meaningfully different.

### Environments

At least two:

1. open space with a clear objective,
2. obstructed space using asteroids, station geometry, sensor occlusion, or a nebula-like modifier.

### Fleet scale

The vertical slice should reliably support:

- one-ship scenarios,
- 5-versus-5 tactical tests,
- 20–50 ships in a normal fleet battle,
- a stress scenario that can grow toward 100+ ships as optimization permits.

Do not reduce ship physicality merely to hit an arbitrary ship count before profiling.

## Tutorial structure

## Mission 0 — Read the battlefield

**Purpose:** Teach camera, selection, intent display, and tactical time controls.

The player observes an automated duel before controlling anything.

Show:

- actual vs desired motion,
- weapon arcs,
- armor facing,
- power allocation,
- damage events,
- current captain intent.

Success condition: the player can identify which ship is faster, which side is damaged, and what each captain is attempting.

## Mission 1 — Command one ship

**Purpose:** Establish the captain fantasy rather than a twin-stick shooter.

Player controls:

- destination,
- facing,
- preferred range,
- power posture,
- target priority.

Firing and thruster resolution remain automatic.

Scenario: defeat or escape from a comparable enemy by using facing and power rather than reflex aim.

Required teaching event: player reallocates power and observes a measurable capability tradeoff.

## Mission 2 — Fight while damaged

**Purpose:** Demonstrate emergent capability loss.

An impact disables or isolates part of propulsion without destroying the ship. The player must:

- diagnose the physical cause,
- rotate using remaining authority or change posture,
- continue firing or disengage,
- understand that there is no scripted “crippled state.”

Alternative outcomes are acceptable. A stationary ship can win by using range/facing, be rescued, or be lost.

## Mission 3 — Configure a ship

**Purpose:** Introduce accessible engineering.

Start from a hull template. Ask the player to prepare for one known threat:

- missiles,
- heavy frontal fire,
- a faster opponent,
- long-range artillery.

The player changes armor zones, engines, power, weapons, or defenses. Then the game runs a quick test and explains observed tradeoffs.

Avoid a single puzzle solution. At least two materially different configurations should work.

## Mission 4 — Delegate to a captain

**Purpose:** Make automation a designed component.

The player configures or selects a captain doctrine:

- desired range,
- aggression,
- retreat behavior,
- target preference,
- power policy.

They run a duel, inspect a decision trace, change one behavior, and rerun.

The lesson is not “AI plays for you.” It is “behavior is another system you can engineer.”

## Mission 5 — Command a small squadron

**Purpose:** Introduce persistent intents and formations.

Player commands several ships using:

- protect/screen,
- intercept,
- hold region,
- maintain formation,
- focus a capability.

The game should be inefficient or overwhelming if the player manually waypoints every ship, but fully playable through high-level orders.

## Mission 6 — Fog, sensors, and communication

**Purpose:** Establish information as a simulated resource.

Scenario includes:

- uncertain contacts,
- one scout or relay,
- an occluding environment or jammer,
- a target whose apparent identity is initially wrong or incomplete.

The player learns that orders target known tracks and that an agent cannot act on hidden state.

## Mission 7 — Flexible multi-agent delegation

**Purpose:** Demonstrate the defining AI-native system without imposing a hierarchy.

The player can choose among examples:

- one agent controls all fighters,
- one agent handles movement and another targeting,
- each squadron has a separate agent,
- agents remain advisory while the player approves commands,
- no external agent; use stock captains only.

The player creates or edits at least one permission grant and sees a denied out-of-scope action.

## Mission 8 — Grand battle and hero intervention

**Purpose:** Deliver the space-opera promise.

A large set piece contains:

- multiple formations,
- capital and small ships,
- persistent objectives,
- sensor uncertainty,
- environmental geometry,
- localized damage,
- delegated actors,
- an opportunity to possess or manually rescue one ship.

The player issues high-level fleet commands, delegates a flank, zooms into one critical ship, intervenes, and returns to strategic view.

The battle should support success, partial success, and retreat. Total destruction is not the only meaningful conclusion.

## Sandbox configuration

The sandbox should expose:

### Forces

- fleet blueprints,
- ship counts,
- starting positions,
- formation presets,
- captain/doctrine assignment,
- actor and permission assignment.

### Battlefield

- map dimensions,
- objectives,
- obstacles,
- sensor modifiers,
- communication modifiers,
- reinforcements,
- environmental hazards.

### Information

- initial track knowledge,
- shared or isolated sensor networks,
- identification difficulty,
- optional omniscient observer for debugging only.

### Simulation

- deterministic seed,
- speed,
- pause policy,
- replay recording,
- event verbosity,
- performance diagnostics.

### Victory and scoring

Use composable objective conditions rather than only annihilation:

- hold/deny a region,
- protect an asset,
- escape,
- disable a capability,
- survive for a duration,
- gather intelligence,
- force withdrawal,
- preserve fleet value.

## Design lab workflow

```text
choose hull template
  → configure armor/modules/infrastructure
  → inspect mass/power/thrust/arcs/cost
  → assign captain/doctrine
  → choose test suite
  → run one or many seeded simulations
  → inspect failure clusters
  → revise
```

The LLM assistant may explain and modify a design, but the same workflow must work manually and offline.

## AI lab workflow

```text
select captain or actor
  → inspect permissions and observations
  → edit doctrine or TypeScript
  → run behavioral scenario
  → inspect intent and decision trace
  → compare against baseline
  → publish/save revision
```

## Required standardized scenarios

These become early regression tests and later community benchmarks.

1. **Intercept:** stop a fast bomber before it reaches an asset.
2. **Escort:** protect a slow carrier against mixed threats.
3. **Range control:** fight a slower but stronger opponent.
4. **Break contact:** withdraw while preserving damaged ships.
5. **Missile defense:** survive a saturation attack.
6. **Propulsion kill:** disable an enemy’s movement without requiring total destruction.
7. **Sensor ambiguity:** classify and respond to uncertain contacts.
8. **Communication loss:** continue or fall back when isolated.
9. **Formation pressure:** preserve a line while replacing disabled members.
10. **Grand engagement:** mixed fleet and environmental geometry.

## In-scope foundations

The PoC should include:

- deterministic fixed-tick simulation,
- physical ship sections and functional modules,
- localized damage and structural connectivity,
- power production, allocation, and starvation,
- translation and rotation from actual engines,
- automatic firing and target solutions,
- basic shields,
- sensors, tracks, uncertainty, and communication sharing,
- universal intents plus manual setpoints,
- stock deterministic captains,
- declarative doctrine,
- TypeScript captain SDK or a safe equivalent prototype,
- permission grants and leases,
- at least one MCP path for external observation and commands,
- replay and audit events,
- continuous strategic-to-ship camera,
- tutorial and configurable sandbox.

## Explicitly deferred

Unless required to test the foundations, defer:

- full campaign economy,
- galaxy conquest or 4X systems,
- diplomacy,
- individual crew,
- boarding,
- detailed logistics chains,
- procedural narrative,
- large catalog of factions,
- live-model calls per ship tick,
- ranked competitive multiplayer,
- user-generated monetization systems,
- realistic orbital mechanics,
- complete mobile UI,
- final art pipeline.

## PoC acceptance criteria

The proof of concept succeeds only if playtests demonstrate all of the following:

### Ship simulation

- An engine or power path can be destroyed while weapons remain functional.
- Remaining thrust geometry produces understandable asymmetric motion.
- Two configurations of the same hull have materially different strengths and failure patterns.
- A larger ship is not automatically superior in every context.
- Capability labels are derived from physical state.

### Command

- A player can express protection, interception, withdrawal, range, and facing goals without per-ship waypoint spam.
- The result of a command is previewed and inspectable.
- Manual intervention does not cause invisible fights with automation.
- A player can recover from an unexpected situation through high-level commands or micro.

### Delegation

- Zero-agent play is complete and functional.
- One agent can command a broad scope.
- Multiple agents can control non-identical, overlapping responsibilities.
- Unauthorized actions are rejected visibly.
- The player can revoke or narrow control immediately.

### Information

- Agents and captains operate only on permitted observations.
- Sensor or communication damage changes available decisions.
- The player can distinguish uncertainty from known facts.

### Technical

- The same seed, inputs, and build produce a deterministic replay within the supported determinism boundary.
- Headless simulation runs without the renderer.
- UI, captain SDK, and MCP commands enter through the shared validation path.
- A fleet battle remains debuggable through event and intent traces.

### Experience

- At least some players voluntarily rerun a scenario to improve a ship or captain.
- Players can explain a loss in terms of design, information, command, or delegation—not merely opaque AI behavior.
- The final set piece feels larger because the player previously learned the single-ship mechanics.
