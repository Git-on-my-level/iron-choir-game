# Ship Simulation and Damage Model

## Foundation

A ship is a connected physical system. Its combat value emerges from remaining structure, resource flow, geometry, information, and active modules.

The authoritative simulation must not contain a finite-state field such as:

```ts
ship.condition = "CRIPPLED";
```

It may contain facts such as:

```ts
ship.capabilities.forwardAcceleration = 0;
ship.capabilities.angularAcceleration = 0.08;
ship.resources.power.available = 41;
ship.resources.power.requested = 93;
ship.weapons.operational = 3;
ship.sensors.bestTrackQuality = 0.22;
```

UI and agents can derive descriptive summaries from these facts.

## Physical representation

### Hull sections

A hull template is discretized into many physical sections. A medium ship may contain hundreds of sections, most of which are structure or armor rather than individually interesting modules.

Each section can carry:

- position and shape,
- mass,
- structural integrity,
- material and armor layers,
- connectivity to neighboring sections,
- occupancy by a module or infrastructure node,
- thermal and signature properties later if required.

The player does not need to place each section manually.

### Structural graph

Sections form a connectivity graph. Structural damage can remove edges or nodes. When the graph separates:

- each connected component becomes an independent physical body,
- mass, center of mass, and inertia are recomputed,
- modules continue operating if the component retains required resources and control,
- powerless components drift as debris,
- a detached section with a battery, thruster, sensor, and weapon may remain combat-capable.

Structural splitting is a high-value feature, but it can be staged after the first damage prototype if performance or implementation risk is high.

### Modules

Modules occupy one or more physical sections and expose capabilities. Initial examples:

- reactor,
- capacitor/battery,
- power bus or distribution node,
- main engine,
- maneuvering thruster,
- kinetic weapon,
- beam weapon,
- missile launcher,
- point defense,
- shield emitter,
- sensor array,
- fire-control/targeting system,
- communication/data-link module.

No crew, oxygen, food, corridors, or individual ammunition-hauling simulation is required.

## Power model

Power is the main active resource for conventional ships.

### Supply

Sources can include:

- reactors: sustained generation,
- capacitors: high-rate burst discharge,
- batteries: limited reserve and emergency supply,
- external or exotic sources later.

### Demand

Active systems request power. Each module should generally have:

- minimum operational power,
- rated power,
- maximum useful power,
- a performance curve rather than a pure binary switch,
- optional startup, charge, or overdrive behavior.

Examples:

- Engine thrust scales with allocated power until saturation.
- Weapon charge rate scales with power; some weapons may gain damage or projectile velocity under overcharge.
- Shield strength or regeneration depends on power.
- Sensors trade power and emissions for range, resolution, and update rate.
- Point defense performance depends on both power and track quality.

### Allocation

Players and captains define:

- priority order,
- minimum reservations,
- target allocation percentages or weights,
- temporary postures,
- emergency shedding rules.

The power manager resolves exact distribution. Fleet play should not require manipulating every ship’s sliders continuously.

Example postures:

- **Pursuit:** engines high, sensors high, shields moderate, weapons charge opportunistically.
- **Brawl:** weapons and shields high, engines sufficient for facing control.
- **Break contact:** engines and rear/escape shield coverage high, weapons low.
- **Silent:** sensors passive, shields and active emitters reduced, capacitors reserved.

### Network topology

A single global power pool is too abstract for the eventual game, but manual wire placement is too cumbersome.

Provisional solution:

- Auto-generated local buses connect modules to distribution nodes.
- Major trunks connect hull regions.
- Advanced players or agents can add redundancy or isolate critical systems.
- Destroyed trunks can cut power to a region even when generation remains elsewhere.
- The power graph recomputes only when topology or allocation changes, not every frame.

## Propulsion and maneuver

A ship’s motion comes from surviving thrusters at their actual positions and directions.

Derived capabilities include:

- force envelope by direction,
- angular acceleration in each rotational direction,
- maximum sustainable acceleration under current power,
- current center of mass and moment of inertia,
- ability to maintain facing while translating,
- signature and power cost of maneuvers.

Consequences emerge naturally:

- Losing port engines induces asymmetric acceleration.
- A ship can rotate but not translate, or translate but turn slowly.
- A detached bow may spin because its remaining thruster is off-center.
- A small high-power ship can outmaneuver a larger ship despite having less total output.

The deterministic flight controller receives a tactical setpoint—desired position, velocity, facing, or relation—and decides thruster commands.

## Weapons and targeting

Weapons fire automatically according to captain policy, fire-control availability, target tracks, arcs, readiness, and ammunition/energy rules.

The player or commander controls:

- target or target category,
- desired capability to disable,
- fire policy,
- ammunition conservation,
- engagement range and geometry.

“Target engines” is a bias, not a magical guarantee. Accuracy depends on track quality, firing solution, weapon characteristics, target orientation, and obstruction.

Initial weapon families:

1. **Kinetic cannon:** finite projectile travel, armor penetration, strong localized damage.
2. **Beam:** immediate or near-immediate line attack, sustained dwell, excellent precision, high power demand.
3. **Missile:** autonomous projectile, long reach, vulnerable to point defense and deception.
4. **Point defense:** automatic defense using sensor tracks and limited engagement channels.

## Damage resolution

The first implementation should be understandable before it is exhaustive.

### Kinetic impact

A projectile carries impact energy and penetration capability.

On collision:

1. Intersect the first hull/armor section.
2. Reduce projectile energy by material resistance and angle effects.
3. Apply structural and module damage based on remaining energy.
4. Continue through additional sections if energy remains.
5. Transfer impulse where useful for visual and physical feedback.

### Explosive effect

- Apply local impact damage.
- Propagate radial energy with occlusion and distance falloff.
- Damage exposed neighboring sections and modules.
- Potentially sever multiple structural connections.

### Beam effect

- Apply energy over time to the contacted surface.
- Ablate armor or damage modules after penetration.
- Reward tracking and sustained line of sight.

### No arbitrary critical-hit table in v0

Critical events should initially come from hitting critical physical systems. Randomized secondary failures can be explored later only if they improve drama without undermining diagnosis.

## Shields

Shields should be spatial rather than one global extra health bar.

A shield emitter provides:

- coverage region or arc,
- capacity,
- regeneration,
- power demand,
- overload behavior.

Destroying an emitter or starving it of power creates a local defensive gap. A ship can rotate intact coverage toward incoming fire.

## Sensors and fire control

A weapon may be mechanically intact yet ineffective because the ship lacks a sufficient target track.

Possible relationships:

- Local sensors generate tracks.
- Allied data links share tracks.
- Fire control converts tracks into weapon-quality solutions.
- Jamming and occlusion reduce confidence or precision.
- A blind ship can fire on externally supplied tracks if communications remain available.

## Derived capability summaries

The UI can generate labels for humans and high-level agents:

- **No forward thrust** when maximum forward acceleration is below a threshold.
- **Power deficit** when sustained demand exceeds supply.
- **Blind** when no track source meets minimum quality.
- **Weapons ineffective** when operational weapons cannot acquire or reach a valid target.
- **Separated section** when structural connectivity splits.

These are views, not simulation states. New module types automatically influence capabilities without requiring a new state machine.

## Example damage story

1. A kinetic round penetrates aft armor.
2. It destroys a regional power trunk and two engine sections.
3. Remaining engines are intact but the aft region is isolated from the reactor.
4. The captain redirects capacitor power to maneuvering thrusters.
5. Forward acceleration falls to zero; rotation remains possible.
6. The ship turns its intact flank toward the enemy.
7. Weapons retain power from a forward bus and continue firing using allied targeting data.
8. The UI describes the ship as “immobile, weapons operational,” but no such state exists in the sim.

This is the target level of emergent storytelling.

## Environment integration

Environmental mechanics should modify existing systems:

- Asteroids provide weapon and sensor occlusion, collision risk, and cover.
- Nebulae attenuate sensors, alter emissions, or interfere with shields.
- Stations and wrecks create cover, objectives, and navigation constraints.
- Gravity or current-like fields can modify trajectories in specific maps without requiring full orbital simulation.
- Battle debris can gradually become tactical terrain if performance allows.

Avoid isolated environmental minigames that do not interact with movement, weapons, sensing, or power.
