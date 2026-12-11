# Ship Design, Construction, and Balance

## Design objective

Ship engineering must create deep tradeoffs without forcing most players to assemble hundreds of pieces manually.

The simulation can be granular while the authoring interface remains semantic.

## Three authoring levels

### Level 1 — Stock designs

Select a complete ship and use it immediately.

Useful for:

- tutorial onboarding,
- players focused on command,
- quick sandbox setup,
- reference baselines for balance.

### Level 2 — Configuration builder

Expected home for most players.

The player chooses:

- hull template,
- armor profile by zone,
- weapons on hardpoints,
- engine package,
- reactor/capacitor package,
- sensors, shields, and utility modules,
- power priorities,
- captain/doctrine.

Infrastructure such as power routing is auto-generated, with warnings and advanced overrides.

### Level 3 — Advanced and agent-assisted engineering

For expert players and agents:

- move modules among compatible bays,
- alter regional armor depth,
- add redundant power routes,
- tune thruster placement within mount regions,
- define custom hardpoint groups,
- later modify hull parameters or generate new hulls.

The advanced interface should expose the same structured model used by the agent API.

## Hull templates

A hull template defines:

- physical outline and section graph,
- module bays and their geometry,
- weapon hardpoints and arcs,
- engine/thruster mount regions,
- default structural and power topology,
- armor zones,
- mass and volume constraints,
- visual style anchors.

A hull label such as “frigate” or “cruiser” is descriptive content, not a source of hidden bonuses.

## Parametric custom hulls later

Freeform block placement is not the default direction. A later custom hull system should be agent-friendly and ergonomic.

A promising representation is a parametric hull grammar:

- center spine,
- ordered cross-sections,
- symmetry settings,
- bow/stern profiles,
- side pods or nacelles,
- armor zones,
- bay volumes,
- hardpoint anchors,
- structural reinforcement paths.

An agent could respond to:

> “Make a narrow escort hull with strong forward armor, six point-defense mounts, high roll/turn authority, and a protected rear reactor.”

by producing a valid structured `HullSpec`, which the game turns into hundreds of physical sections.

## Blueprint composition

A complete ship blueprint should contain separate, versioned layers:

1. **Hull:** immutable or parametric physical structure.
2. **Loadout:** modules, weapons, engines, armor choices.
3. **Infrastructure:** generated or customized resource/data routes.
4. **Power policy:** priorities, reserves, and postures.
5. **Captain policy:** doctrine or TypeScript package.
6. **Presentation:** name, livery, effects, optional narrative metadata.

This lets players swap captains without rebuilding hardware and compare hardware independently from behavior.

## Core engineering budgets

Balance should come primarily from constrained budgets:

- mass,
- occupied volume/bay capacity,
- structural area,
- power generation,
- peak discharge,
- thermal or signature budget later,
- hardpoint geometry and arcs,
- cost and technology availability,
- sensor and command bandwidth,
- ammunition where relevant.

Avoid balancing mainly through arbitrary “tier” multipliers.

## Why small ships can defeat large ships

Small ships need real advantages, not artificial evasion bonuses.

Potential advantages:

- higher power-to-mass ratio,
- lower rotational inertia,
- smaller sensor and targeting signature,
- cheaper concentration and redundancy across a fleet,
- ability to attack from unfavorable arcs,
- ability to saturate limited tracking or point-defense channels,
- easier concealment behind terrain,
- lower absolute loss when sacrificed.

Large ships retain advantages:

- deeper armor and more layers,
- greater redundancy,
- more sustained power and ammunition,
- larger weapons with superior penetration or range,
- stronger sensors and command/data-link capacity,
- ability to support multiple independent combat sections,
- better efficiency for some large modules.

The matchup should depend on weapon tracking, projectile speed, range, environment, sensor quality, and formation—not simply total cost.

## Power-to-mass as a central design axis

Two ships with equal mass can behave very differently if one spends its mass and cost on generation while the other spends it on armor or weapons.

High power-to-mass enables:

- acceleration,
- turn authority,
- rapid weapon recharge,
- strong active defenses,
- high sensor output.

Costs and risks can include:

- larger reactor volume,
- weaker passive protection,
- stronger detectable signature,
- catastrophic centralization,
- dependence on vulnerable resource networks.

This axis supports the fantasy of an advanced small ship outclassing a larger but underpowered hull.

## Armor and geometry

Armor configuration should operate by zone rather than cell-by-cell painting for normal users.

Example zones:

- bow,
- port flank,
- starboard flank,
- dorsal/central core in a 2D abstraction,
- stern/engine region,
- module-local reinforcement.

Choices can include:

- material,
- thickness,
- spacing or ablative layer,
- reinforcement around specific bays.

Geometry creates tactics:

- strong bow armor encourages frontal engagement,
- broadside weapons create facing tradeoffs,
- vulnerable stern engines reward flanking,
- distributed systems reduce single-point failure but increase infrastructure mass.

## Module performance and damage

Modules should generally degrade through physical damage and power starvation rather than RPG debuffs.

A module occupying several sections can lose output as sections are destroyed. Exact curves can differ:

- Engine thrust may scale with intact chamber/nozzle sections.
- Sensor resolution may fall smoothly with array damage.
- Reactor output may degrade until a containment section fails.
- Weapon accuracy may remain stable while charge rate falls.

Avoid excessive bespoke internal sub-simulation until it produces visible decisions.

## Roles emerge; presets explain

The game may classify a design for UI and discovery:

- interceptor,
- escort,
- artillery,
- brawler,
- scout,
- carrier,
- command ship.

These are generated descriptions or player tags. They do not grant capabilities.

A ship is an escort because its sensor, point-defense, mobility, and doctrine make it effective at escorting—not because `role = escort` adds a bonus.

## Faction resource architectures

The initial PoC should use conventional electrical power. The architecture should later support genuinely different resource networks.

Examples:

### Industrial ships

- hull/armor,
- electrical power,
- capacitors,
- physical data links.

### Biological ships

- tissue integrity,
- blood flow,
- organs,
- neural signaling,
- regeneration consuming biomass.

### Distributed machine ships

- modular power,
- compute and consensus links,
- no single command core,
- degraded coordination when network partitions occur.

### Heat-dominant faction

- abundant generation,
- heat storage and radiator capacity,
- weapons and engines compete for thermal headroom.

Do not force these into cosmetic renames of identical mechanics. Define shared interfaces such as supply, transport, storage, consumption, and failure, then permit different rules.

## Balance methodology

Balance should be measured through scenario surfaces, not one global combat score.

A design can be tested against:

- equal-budget duel,
- swarm attack,
- missile saturation,
- pursuit and escape,
- defense of a fixed asset,
- battle in sensor-poor terrain,
- long sustained engagement,
- surprise attack from an exposed arc.

Track:

- objective success,
- survival and recoverability,
- damage dealt by capability type,
- time on objective,
- resource use,
- sensitivity to starting position,
- common structural and behavioral failure modes.

A ship that dominates one scenario should expose weaknesses elsewhere.

## Avoided complexity

Not in the initial design:

- individual crew routing,
- food and life support logistics,
- manual placement of every wire,
- detailed chemistry or thermodynamics,
- hundreds of near-identical weapon tiers,
- mandatory freeform hull CAD,
- hidden class modifiers.

## Initial loadout content target

Enough content to create meaningful interactions without drowning the prototype:

- 3–4 hull templates across a large size range,
- light/standard/heavy armor options,
- 2 reactor types and a capacitor,
- 2 engine packages and maneuvering thrusters,
- kinetic, beam, missile, and point-defense weapons,
- shield emitter,
- short-range/high-resolution and long-range/low-resolution sensors,
- communication/data-link module,
- several stock captains.

The point is to validate tradeoffs, not content volume.
