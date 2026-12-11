# Product Vision and Design Pillars

## Product fantasy

The game should make the player feel like the command intelligence at the center of a vast space opera—not merely a cursor moving units and not merely a pilot firing guns.

The player can operate at any level:

- “All forces, hold this line.”
- “Agent Meridian, take the fast ships and attack their artillery from the sunward side.”
- “Third wing, screen the carrier and do not pursue.”
- “Resolute, rotate starboard armor toward the enemy and give engines priority.”
- Directly command a fighter’s heading, throttle, power posture, and target for a heroic moment.

The world should make those commands visibly consequential. Ships should not be abstract counters. The player should see formations stretch, engines fail, shield arcs collapse, ship sections break away, and damaged vessels continue fighting with whatever capability remains.

## Intended audience

Primary audience:

- Players who enjoy building, simulation, automation, logistics, and optimization games.
- Players who loved the pre-battle planning and spectacle of *Gratuitous Space Battles*.
- Players who enjoy diagnosing systems in games such as *Factorio*.
- Programmers and AI-agent users attracted to *RoboCode*, *Screeps*, or programmable autobattlers.
- Strategy players who want command expression without high actions-per-minute requirements.

Secondary audience:

- Space-opera fans drawn by visual spectacle and cinematic scale.
- Players who prefer direct ship control but may gradually learn delegation.
- Mobile or tablet players using a simplified command client while the same session runs elsewhere.

The game must not require programming knowledge. Programming and external agents deepen the game; they are not the onboarding gate.

## Pillar 1 — Grand scale grounded in individual machines

A fleet battle feels grand only if the player understands that each distant point is a real ship with the same physical systems they previously commanded up close.

Requirements:

- Same simulation from one ship to large fleets.
- Continuous camera scale from strategic overview to module inspection.
- No separate “fleet combat resolution” that replaces physical ships with statistics.
- Rendering may use level of detail; the logical consequences remain continuous.
- Tutorial begins intimate and ends with a major fleet engagement.

## Pillar 2 — Ships are capability graphs, not health bars

A ship is a physical arrangement of:

- structural sections,
- armor,
- modules,
- hardpoints,
- propulsion,
- resource networks,
- sensors and communications,
- weapon and shield coverage.

Damage modifies these systems. The game does not set `ship.state = crippled`. It derives facts such as:

- no positive forward acceleration,
- 18% remaining angular authority,
- 46 MW available against 92 MW requested,
- two intact weapons with no current targeting-quality track,
- disconnected aft section with an independent battery.

The UI may summarize these facts as “immobile” or “weapons only,” but those labels carry no gameplay authority.

## Pillar 3 — Power turns damage into decisions

Hull is the body; power is active capability.

Power should connect movement, offense, defense, sensing, and recovery. When supply is abundant, the ship performs near its designed envelope. When modules are damaged or demand spikes, the player or captain chooses what the ship is now capable of doing.

A damaged ship might become:

- a stationary gun platform,
- a fleeing shielded hulk,
- a fast but defenseless interceptor,
- a blind missile carrier relying on allied targeting data.

Power allocation should generally be expressed through priorities, reservations, and temporary postures—not constant slider babysitting across a fleet.

## Pillar 4 — Intent is the primary control language

At scale, the player communicates desired outcomes and constraints:

- occupy a region,
- protect an asset,
- keep a threat outside a boundary,
- disable a capability,
- maintain a relation to another group,
- retreat while covering another force,
- conserve missiles,
- accept or avoid a given risk level.

Low-level deterministic controllers execute movement and firing mechanics. Captains interpret tactical intent. Human or external commanders can revise or override orders.

Micro remains available and meaningful, but is an option rather than the tax required to make units competent.

## Pillar 5 — Intelligence is a buildable and delegable system

The player designs more than hardware. They choose or create behavior:

- stock captain presets,
- editable doctrine configurations,
- TypeScript captain programs,
- LLM-authored policies,
- optional learned decision backends,
- external agents connected through MCP.

The player can delegate by ship, group, region, task, command channel, time window, or budget. “Admiral,” “general,” “squad leader,” and “captain” are fiction-friendly presets over permissions, not hard-coded classes.

## Pillar 6 — Information is a resource

Commanders operate on tracks and estimates rather than authoritative truth.

Information has:

- source,
- age,
- confidence,
- precision,
- classification quality,
- sharing path.

Sensors, line of sight, emissions, communication links, jamming, deception, and allied reports determine what humans and agents know. A commander can possess authority over a force while having incomplete information about its battlefield.

## Pillar 7 — Design, observe, diagnose, improve

The core psychological loop should resemble an automation game:

1. Configure a machine and its behavior.
2. Give it a mission.
3. Watch it operate.
4. Identify a failure mode.
5. Improve the design, doctrine, delegation, or command.
6. Scale the solution up.

The game needs first-class observability:

- decision traces,
- order provenance,
- damage timelines,
- capability graphs,
- power histories,
- target-selection reasons,
- formation deviation,
- failure clustering across simulations.

“Debugging the fleet” should be enjoyable gameplay.

## Pillar 8 — Spectacle and legibility reinforce each other

The battle must look like a space opera without becoming unreadable.

- Large formations, volleys, shield impacts, broken ships, and debris create spectacle.
- Intent arrows, formation outlines, firing arcs, sensor uncertainty, and capability alerts preserve comprehension.
- Audio conveys scale and command: distant weapons, strained engines, concise acknowledgements, and major-event cues.
- Cinematic camera suggestions may exist, but never steal control or hide critical information.

## Anti-pillars and non-goals

The game is not primarily:

- a twitch twin-stick shooter,
- a crew-management simulation,
- a tile-by-tile corridor logistics game,
- a scientifically exact orbital mechanics simulator,
- a dialogue generator with a strategy game attached,
- an LLM benchmark disguised as entertainment,
- a full 4X game in the initial product,
- a game where larger hull automatically means higher level,
- a game where each new module requires new hard-coded ship states,
- a cloud service that stops functioning when a model provider changes.

## Product test

A successful session should produce statements such as:

- “My escort doctrine kept abandoning the carrier whenever it saw a damaged target.”
- “That small ship was too fast for the battleship’s guns, but one hit destroyed its power spine.”
- “I gave three agents overlapping control and one was fighting the others; the audit view made it obvious.”
- “The cruiser lost its engines but kept the center locked down for another two minutes.”
- “I took over one fighter during a giant battle and finally understood how terrifying the capital ships were.”

Those are the desired stories.
