# UI, UX, Grand Space Opera, and Art Direction

## Experience objective

The interface must let the player feel like fleet command without separating them from the machinery and people-sized drama of individual ships.

The defining transition is:

```text
strategic fleet overview
        ↓ continuous zoom
squadrons and maneuver geometry
        ↓ continuous zoom
individual ship intent and damage
        ↓ continuous zoom
modules, armor, power, and local failure
```

The game should not feel like switching among unrelated strategic, tactical, and engineering screens. The same battle remains visible while the player changes the level at which they think and act.

## Core UX principles

### 1. Intent before interface mode

The player should be able to express the same command through:

- direct manipulation,
- command palette,
- radial/context menu,
- keyboard shortcuts,
- touch gestures,
- typed natural language,
- spoken natural language,
- captain scripts,
- built-in agents,
- external agents through MCP.

All of these produce the same validated command or intent objects. The UI is not a second rules system.

### 2. Preview before commitment

High-level commands can have broad consequences. Before committing an ambiguous or destructive instruction, show a compact interpretation preview:

```text
ORDER PREVIEW
Subjects: Blue Wing (12 ships)
Goal: Screen Carrier Group A
Threats: missiles and bombers
Constraint: remain within 2.0 km
Pursuit: prohibited beyond screen radius
Priority: high
Duration: until cancelled or carrier exits sector
```

The player should be able to confirm, revise, or issue immediately when the interpretation is obvious and low-risk.

### 3. Legibility before simulation exposure

The underlying simulation may contain hundreds of components per ship. The normal interface should summarize consequences:

- thrust available,
- rotational authority,
- power generation and unmet demand,
- shield coverage,
- weapon coverage and readiness,
- sensor quality,
- communication quality,
- armor exposure,
- current mission feasibility.

The player can inspect the physical causes on demand. Do not make them read 300 component health bars to understand that a ship cannot turn left.

### 4. Uncertainty must remain visible

Fog of war is not represented by fake precision.

The interface should distinguish:

- confirmed contact,
- classified contact,
- probable identity,
- stale track,
- uncertain position envelope,
- inferred damage,
- suspected deception.

A target marked “engines damaged” may show confidence and source rather than a false exact percentage.

### 5. Automation must be inspectable

The player should always be able to answer:

- What is this ship trying to do?
- Which actor ordered it?
- Why is it behaving this way?
- Which permissions allow that actor to control it?
- What information did the actor have?
- Which constraints are blocking execution?
- How can I intervene without erasing the persistent mission?

### 6. Spectacle should reveal mechanics

Explosions, debris, shield effects, engine plumes, and weapon fire should not merely decorate the battle. They should communicate:

- direction and magnitude of thrust,
- weapon type and danger,
- shield coverage and overload,
- armor penetration,
- power failure,
- module destruction,
- structural separation,
- sensor or communication disruption.

## Continuous zoom design

### Strategic scale

At the widest scale, render the battle as a command map:

- groups and contact clusters,
- estimated threat envelopes,
- objectives and regions,
- sensor coverage,
- communication links,
- formation outlines,
- predicted maneuver paths,
- persistent intent ribbons,
- major battle events.

Individual ships remain selectable even if represented by simplified marks.

### Squadron scale

Expose:

- formation slots,
- members and stragglers,
- delegated actor,
- mission and constraints,
- local force balance estimates,
- target assignments,
- route and intercept geometry,
- cohesion and communication state.

This is the primary scale for grand tactical command.

### Ship scale

Expose:

- physical silhouette and orientation,
- firing arcs,
- desired and actual velocity,
- engine and rotation authority,
- armor zones,
- shield arcs,
- current target solution,
- power posture,
- active commands and leases,
- damaged modules and disconnected networks.

### Engineering scale

Expose:

- hull sections and structural links,
- armor layers,
- modules,
- power buses and local isolation,
- shield emitters and coverage,
- weapon mounts and ammunition/capacitor relationships,
- engines and thrust vectors,
- sensor and communication components,
- exact damage events.

Engineering overlays may pause or slow single-player, but the world should remain spatially continuous.

## Primary command surfaces

### Direct manipulation

Examples:

- drag a route or destination,
- drag a facing arrow,
- draw an area to hold or avoid,
- drag a range band around a target,
- draw a screen line between a threat and an asset,
- place a formation anchor,
- drag a power allocation posture,
- select a target region or exposed ship side.

Direct manipulation should create semantic commands rather than brittle coordinate macros.

### Command palette

A searchable palette provides explicit, fast access to verbs and parameters:

```text
/hold region Delta
/screen Carrier A threats=missiles,bombers radius=2km
/disable target=Contact 41 capability=propulsion
/delegate subjects=Blue Wing channels=movement,targeting actor=Agent-Kite
```

The palette doubles as discoverable documentation for the command model.

### Natural-language command bar

The command bar accepts text or voice and uses current selection, camera context, and recent references.

It should:

1. transcribe or receive text,
2. resolve references against visible/known entities,
3. translate the request into structured intents,
4. present uncertainty or conflicts,
5. commit through the normal command validator,
6. provide concise acknowledgement.

Do not force chat-style conversation for routine commands. The ideal exchange is often one sentence and one confirmation card.

### Context menus and presets

Provide ordinary RTS accessibility:

- attack,
- move,
- hold,
- escort,
- screen,
- disengage,
- conserve ammunition,
- power posture,
- formation presets,
- autonomy presets.

A player should be able to enjoy the game without writing code or talking to an AI.

## Selection and context

Selections may represent:

- one ship,
- an explicit set,
- a saved group,
- all entities matching a capability query,
- a formation,
- a region’s current occupants,
- ships delegated to an actor,
- a dynamic selector such as “all interceptors protecting Carrier A.”

The UI must clearly distinguish a frozen selection from a dynamic selector. Broad dynamic commands require stronger previews because their subjects can change over time.

## Intent visualization

Persistent orders should be visible as objects in the world and command UI.

Suggested visual vocabulary:

- **arrows:** destination or intercept direction,
- **bands:** preferred distance,
- **wedges/cones:** facing and firing preference,
- **corridors:** authorized route,
- **regions:** hold, deny, scout, avoid,
- **tethers:** escort or formation relationship,
- **shields/halos:** protection responsibility,
- **dashed intent ribbons:** planned behavior rather than physical trajectory,
- **solid paths:** currently selected low-level route.

Avoid turning a large battle into unreadable spaghetti. Filter by selection, actor, command channel, and priority.

## Agent and delegation interface

Do not present a mandatory military org chart. Present a flexible **control graph**.

For each actor, show:

- identity and backend,
- active session status,
- authorized observations,
- controlled subjects,
- authorized channels,
- priority ceiling,
- delegation rights,
- active leases,
- current intents,
- recent decisions and failures.

Players may choose an org-chart view when they create a hierarchy, but the underlying visualization must also support:

- overlapping specialist agents,
- one agent controlling the whole fleet,
- hundreds of per-ship agents,
- advisory-only agents,
- agents that control only sensors, power, or targeting.

### Delegation interaction

A delegation should be creatable by dragging an actor onto a selection, followed by a compact scope editor:

```text
DELEGATE TO: Agent-Kite
Subjects: Blue Wing
Observations: own ships + shared tactical tracks
Channels: movement, targeting
Mode: shared
Priority ceiling: 60
May delegate: no
Expires: end of battle
```

The UI should flag overly broad, conflicting, or information-leaking grants.

## Manual intervention and hero control

### Temporary command lease

When the player directly manipulates a delegated ship, the UI should show which channels are temporarily controlled:

```text
PLAYER CONTROL
Movement: acquired
Facing: acquired
Power: still controlled by Captain-Lark
Targeting: still controlled by Agent-Kite
Release: automatic after 3 seconds without input
```

This prevents invisible control fights.

### Hero possession

Possession should emphasize captain-level control, not necessarily arcade aiming:

- desired heading and velocity,
- facing,
- boost/overdrive posture,
- power allocation,
- target and subsystem priority,
- emergency maneuver,
- optional direct trigger for a limited signature weapon.

The surrounding battle does not become a separate mode. The player can zoom back out and authority returns according to the lease policy.

## Power-control UX

Power allocation should support three depths:

1. **Posture:** engines / offense / defense / sensors / balanced.
2. **Priority stack:** satisfy systems in order and reserve a percentage.
3. **Detailed routing:** advanced per-bus or per-module policy when supported by the ship.

When supply is insufficient, show both request and delivery. Example:

```text
AVAILABLE: 68 MW
REQUESTED: 103 MW

Engines       30 / 45
Shields       22 / 25
Weapons       10 / 25
Sensors        6 /  8
```

The player should understand what was sacrificed and why.

## Damage and capability UX

Never make a derived label the sole source of truth.

Useful summary phrases:

- `IMMOBILE — no functioning thrust path`
- `TURNING LIMITED — port maneuvering cluster offline`
- `WEAPONS EFFECTIVE — 5/7 mounts operational`
- `POWER-STARVED — demand exceeds generation by 38 MW`
- `SENSOR-BLIND — no local track above low confidence`
- `ISOLATED — command relay unavailable`

Clicking a phrase reveals the causal chain:

```text
No forward thrust
└─ Main engine cluster has no power
   └─ Aft power bus severed at sections A17–A18
      └─ Penetrating rail impact at 04:21.33
```

## Battle timeline and audit trail

A unified timeline should combine:

- major damage events,
- detections and track changes,
- issued and delegated intents,
- permission changes,
- actor decisions,
- failures and constraint violations,
- manual takeovers,
- objective changes.

The player can scrub a replay and ask an agent questions such as:

> Why did Blue Wing leave the carrier at 04:12?

The answer should cite game events and observations, not fabricate private chain-of-thought.

## After-action analysis

The post-battle interface is part of the primary game loop, not an optional statistics screen.

It should support:

- replay from any scale,
- compare planned and actual routes,
- power and capability graphs,
- damage entry and propagation maps,
- weapon effectiveness,
- target-selection history,
- agent decision traces,
- formation cohesion,
- communication outages,
- recurring failure clustering,
- direct transition to ship or doctrine editor.

A useful flow:

```text
failure event
  → inspect causal chain
  → open responsible design/doctrine
  → make or request revision
  → rerun scenario
```

## Grand-space-opera presentation

### Visual tone

The preferred tone is **ornate industrial space opera**, not sterile hard-science minimalism and not generic glossy science fiction.

Potential ingredients:

- exposed mechanical mass,
- oversized radiators, armor bands, engines, and weapon housings,
- brass/copper/iron accents where readable,
- ceremonial fleet markings,
- luminous energy systems contrasted against battered material hulls,
- faction-specific construction logic,
- imposing silhouettes at strategic scale,
- dramatic but mechanically legible destruction.

“Steampunk” is an inspiration for texture and theatrical machinery, not a requirement to reproduce Victorian technology literally.

### Silhouette hierarchy

At every zoom level, a player should distinguish:

- ship size and mass,
- approximate role/capability,
- facing,
- faction,
- damage severity,
- active propulsion,
- shield state.

Ship geometry should communicate engineering choices. A high-thrust interceptor should look materially different from a broadside fortress even before labels appear.

### Faction readability

Faction identity should derive from system architecture:

- industrial ships: armor plates, reactors, buses, drives,
- biological ships: tissue, bloodflow, organs, regeneration,
- distributed machine ships: redundant cells and networking,
- thermal/exotic ships: radiators, phase structures, heat sinks.

Effects and UI terminology can adapt, but common capability concepts must remain comparable enough for command and balance.

## Audio direction

Audio carries scale and command authority.

Use:

- restrained acknowledgements for ordinary orders,
- differentiated voices or tones for delegated actors,
- spatialized weapon and impact signatures at ship scale,
- compressed strategic soundscape at fleet scale,
- low-frequency capital-ship events,
- alarms tied to actual capability loss,
- silence or distortion during sensor/communication disruption.

Agent acknowledgements should be concise. Long generated dialogue during combat will obscure the command loop.

## Mobile adaptation

Mobile should preserve strategic command and inspection, not imitate desktop density.

Recommended adaptations:

- gesture-first selection and camera,
- context-sensitive bottom sheet,
- voice/text command as primary complex-order path,
- simplified power postures,
- temporary pause/slow options in supported modes,
- agent delegation and after-action analysis optimized for portrait panels,
- direct ship possession with virtual heading/velocity control when appropriate.

The authoritative simulation and commands remain identical across platforms.

## Accessibility

Plan from the beginning for:

- scalable UI,
- complete keyboard navigation,
- remappable controls,
- color-independent faction and status coding,
- reduced flash and camera shake,
- text equivalents for audio cues,
- speech-to-text correction and command preview,
- variable simulation speed in single-player,
- clear distinction between uncertain intel and visual impairment artifacts.

## UI acceptance tests

A successful early interface should let a new player:

1. select a group and order it to protect another group without a tutorial on coordinate micro,
2. understand why one ship stopped moving while still firing,
3. see which actor currently controls movement and targeting,
4. manually rotate a delegated ship and then return it to automation,
5. distinguish confirmed enemy information from estimates,
6. trace a loss from visible battlefield event to design or doctrine cause,
7. move from fleet overview to module damage without opening a disconnected screen.
