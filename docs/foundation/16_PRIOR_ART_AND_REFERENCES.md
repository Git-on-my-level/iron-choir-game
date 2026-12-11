# Prior Art and References

**Research snapshot:** 2026-09-21  
**Purpose:** Give future agents a shared reference set and a specific reason to study each item. These are inspirations and comparative examples, not a request to clone their interfaces, art, content, or rules.

## Reference strategy

No single prior game contains the complete target experience. The useful design space is fragmented across:

- physical modular ship construction and destruction,
- pre-battle fleet design and autonomous combat,
- cinematic fleet command,
- localized subsystem consequences,
- programmable behavior,
- automation/debugging loops,
- sensor and electronic-warfare tactics,
- AI-agent integration infrastructure.

The intended synthesis is roughly:

> **Gratuitous Space Battles’ fleet-design spectacle + Cosmoteer/Reassembly-style physical ships + Factorio’s build-observe-debug-scale loop + RoboCode/Screeps programmable behavior + cinematic fleet command and modern agent integration.**

This sentence is a compass, not a feature checklist.

# Game references

## Gratuitous Space Battles

- Official/primary page: https://store.steampowered.com/app/41800/Gratuitous_Space_Battles/

### Study

- pre-battle ship and fleet configuration,
- formations and broad orders,
- the pleasure of watching a designed force execute autonomously,
- large-battle spectacle,
- rapid diagnosis and redesign after a battle.

### Preserve from its appeal

The player should feel that the battle is revealing the quality of a plan and design rather than testing click speed.

### Deliberate departure

Our game permits live high-level command, flexible agent delegation, and manual intervention at any ship. Pre-battle design remains important, but the battle is not entirely locked after deployment.

## Cosmoteer

- Official site: https://cosmoteer.net/
- Steam: https://store.steampowered.com/app/799600/Cosmoteer_Starship_Architect__Commander/

### Study

- modules as physically placed and individually destroyable systems,
- structural separation and ships breaking into pieces,
- relationship between internal layout and combat consequence,
- readable top-down ship silhouettes,
- how thrust, weapons, shields, and mass interact.

### Avoid copying by default

- mandatory room-by-room/tile-by-tile construction,
- crew routing as the center of the simulation,
- exposing every low-level detail to all players.

Our default editor should operate on hull templates, zones, hardpoints, and generated infrastructure while retaining physical consequences.

## Reassembly

- Official site: https://www.anisopteragames.com/
- Steam: https://store.steampowered.com/app/329130/Reassembly/

### Study

- ships assembled from many destructible blocks,
- mass and thruster placement affecting handling,
- redundancy and protection of vital parts,
- designs naturally scaling from small craft to large fleets,
- strong visual feedback from physical breakage.

### Avoid

- letting arbitrary geometry make ships unreadable at fleet scale,
- allowing the editor’s freedom to overwhelm normal players,
- balance that depends on hidden construction exploits.

## Airships: Conquer the Skies

- Steam: https://store.steampowered.com/app/342560/Airships_Conquer_the_Skies/

### Study

- industrial/steampunk machinery and silhouette,
- modules, armor, resources, weapons, and internal layout,
- high-level fleet commands applied to destructible vehicles,
- fire, explosion, breakup, and terrain interaction,
- how construction decisions imply tactics.

### Avoid

- individual crew simulation as a mandatory layer,
- side-view assumptions that do not translate to top-down facing and maneuver.

## From the Depths

- Steam: https://store.steampowered.com/app/268650/From_the_Depths/

### Study

- extremely deep vehicle construction,
- per-block physical damage,
- user-authored AI behavior,
- weapons assembled from subsystems,
- test-driven engineering culture and community sharing.

### Avoid

- front-loading the full engineering complexity,
- requiring wiki-level knowledge for basic competence,
- making the most expressive editor the only editor.

This is a useful upper bound for system depth and a warning about onboarding.

## Children of a Dead Earth

- Steam: https://store.steampowered.com/app/476530/Children_of_a_Dead_Earth/

### Study

- engineering derived from interacting physical quantities,
- propulsion, armor, power, thermal, and weapon tradeoffs,
- designs whose strengths emerge rather than receive class bonuses,
- scenario testing as part of design.

### Avoid

- treating realism as an end in itself,
- requiring realistic orbital mechanics or material science,
- formulas that are impressive but not legible or fun.

Use this as inspiration for internally coherent tradeoffs, not for simulation fidelity targets.

## FTL: Faster Than Light

- Steam: https://store.steampowered.com/app/212680/FTL_Faster_Than_Light/

### Study

- power allocation as an immediate change in ship capability,
- localized subsystem loss producing tactical stories,
- clear system status under pressure,
- making a damaged ship interesting rather than merely low on health.

### Deliberate departure

No individual crew-routing game. Power, topology, and physical parts should produce the drama instead.

## HighFleet

- Steam: https://store.steampowered.com/app/1434950/HighFleet/

### Study

- tactile, heavy, industrial combat presentation,
- strong weapon/audio identity,
- weak points and physical damage,
- strategic map contrasting with close combat,
- the emotional weight of a damaged war machine.

### Avoid

- letting direct piloting dominate the grand-command identity,
- copying its exact dieselpunk visual language.

Use it as a reference for physicality, audio, interface texture, and dramatic machinery.

## NEBULOUS: Fleet Command

- Steam: https://store.steampowered.com/app/887570/NEBULOUS_Fleet_Command/

### Study

- tactical fleet combat with limited information,
- radar, electronic warfare, communication, and track quality,
- missile planning and point defense,
- ship subsystem damage,
- terrain/occlusion and threat envelopes,
- command at a scale where positioning and information matter.

### Deliberate departure

Our battlefield is top-down 2D and supports much larger fleets plus programmable multi-agent authority. Preserve the depth of information warfare without requiring naval-operations jargon for ordinary play.

## Nexus: The Jupiter Incident

- Steam: https://store.steampowered.com/app/6420/Nexus__The_Jupiter_Incident/

### Study

- cinematic real-time tactical command,
- a small number of large detailed ships,
- capital ships that feel massive and consequential,
- mission variety and authored space-opera presentation,
- zooming from fleet tactics to ship spectacle.

### Use as contrast

Nexus is strongest at a handful of capital ships. Our challenge is to retain that sense of importance when those ships exist inside a much larger fleet.

## Homeworld Remastered Collection

- Official site: https://www.homeworlduniverse.com/games/homeworld-remastered-collection/
- Steam: https://store.steampowered.com/app/244160/Homeworld_Remastered_Collection/

### Study

- grand fleet silhouettes,
- cinematic camera and music,
- formation identity,
- scale progression from fighters to carriers,
- strategic readability and spatial choreography.

### Deliberate departure

Our physical damage, power, actor permissions, and captain programming are much deeper. Do not let spectacle reduce battles to indistinct unit blobs.

## Istrolid

- Steam: https://store.steampowered.com/app/449140/Istrolid/

### Study

- compact and approachable ship-design UI,
- weapon arcs, energy, maneuverability, and specialization,
- custom AI support,
- rapid build-test iteration.

### Caveat

Availability and official documentation may be inconsistent. Use captured gameplay and community material only as supplementary evidence.

# Programmable-game references

## RoboCode

- Official repository: https://github.com/robo-code/robocode
- Home page: https://robocode.sourceforge.io/

### Study

- code-test-observe-improve loop,
- behavior as the player-created artifact,
- deterministic competition and tournaments,
- accessible examples followed by deep optimization,
- spectatorship of autonomous programs.

### Apply

The captain should be shareable, testable, versioned, and separable from the ship blueprint. Fixed-budget tournaments can hold hardware constant and compare intelligence.

## Screeps: World

- Steam: https://store.steampowered.com/app/464350/Screeps_World/
- Official site: https://screeps.com/

### Study

- real JavaScript as the gameplay interface,
- autonomous behavior that continues without direct input,
- external development tools,
- CPU/resource budgets for user code,
- community code and long-term optimization.

### Avoid

- making programming mandatory for basic play,
- turning the game into an IDE with graphics attached,
- allowing external tooling to bypass in-world information constraints.

## Gladiabots

- Steam: https://store.steampowered.com/app/871930/Gladiabots/

### Study

- visual behavior authoring,
- AI logic as the main design surface,
- observe-debug-iterate loop,
- tournaments and sandbox testing,
- making decisions inspectable to non-programmers.

### Apply

Our declarative doctrine and visual editor can cover common behavior, while TypeScript handles advanced cases.

## Factorio

- Official site: https://www.factorio.com/
- Steam: https://store.steampowered.com/app/427520/Factorio/

### Study

- build → observe → find bottleneck → revise → scale,
- systems that expose enough state to diagnose failure,
- automation replacing repetitive input rather than replacing decisions,
- designs that become more impressive as scale increases,
- strong blueprint/mod ecosystem.

### Apply

A battle is an experiment. The after-action system should make a failed fleet as productive and compelling as a congested factory line.

# Adjacent references worth selective study

## Starsector

- Official site: https://fractalsoftworks.com/

Study fleet persistence, salvage, refit, campaign-scale ship identity, and the contrast between fleet command and direct flagship control. Do not inherit its campaign scope for the PoC.

## Avorion

- Steam: https://store.steampowered.com/app/445220/Avorion/

Study scalable block construction, physical damage, and large-ship progression. Its 3D construction burden is a useful contrast to our accessible template approach.

## Gratuitous Tank Battles

- Steam: https://store.steampowered.com/app/205530/Gratuitous_Tank_Battles/

Study how Positech extended “design then observe” into another combat context, especially doctrine and counter-design. It is secondary to the original Gratuitous Space Battles.

# Technical and agent-integration references

## Model Context Protocol

- Introduction: https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro
- Build a server: https://modelcontextprotocol.io/docs/2026-07-28/develop/build-server
- Official TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk

### Relevance

MCP provides a standard way for agent clients to access resources and invoke tools. For this game it should expose an adapter over the universal observation/command service.

### Design guidance

- resources for observations and documents,
- tools for bounded actions,
- compact schemas,
- explicit authorization,
- no raw authoritative world-state leak,
- no MCP-specific types in the simulation core.

## Claude Code MCP

- Documentation: https://code.claude.com/docs/en/mcp

### Relevance

Claude Code can connect to local stdio and remote network MCP servers. This supports both a desktop-local bridge and a hosted browser-session workflow.

### Security lesson

The game must assume external content and tools can be adversarial or prompt-injected. Permissions, previews, rate limits, idempotency, and audit logs are not optional.

## TypeScript

- Documentation: https://www.typescriptlang.org/docs/

### Relevance

TypeScript is the first-class captain language and shared contract language. Use strict typing, runtime validation at boundaries, deterministic APIs, and versioned packages.

## Tauri

- Overview: https://tauri.app/start/

### Relevance

A likely path for packaging the web client as desktop software while adding local filesystem, process, mod, and MCP integration. Keep it replaceable until platform testing.

## Capacitor

- Documentation: https://capacitorjs.com/docs

### Relevance

A possible mobile packaging path for the web frontend. Mobile interaction design still requires dedicated work; packaging does not make a desktop UI mobile-ready.

## WebAssembly

- Overview: https://webassembly.org/

### Relevance

A possible target for profiled simulation hotspots or sandboxed user code. Do not move the core to Rust/WASM before TypeScript profiling identifies a real need.

## PixiJS

- Official site: https://pixijs.com/

### Relevance

A candidate 2D rendering layer for web-first prototyping. It is not a settled engine decision; compare against custom WebGL/WebGPU and other renderers using fleet-scale benchmarks.

## Jev / TypeSafe System One

- TypeSafe documentation: https://docs.typesafe.ai/introduction
- Independent integration overview: https://www.langchain.com/blog/building-a-harness-with-jev

### Potential relevance

Jev is presented as a model that consumes state and typed questions and returns structured choices/scores/probabilities rather than open-ended text. That interface is conceptually relevant to lower-frequency tactical decisions.

### Current decision

Treat as an optional experimental captain backend only. Do not anchor architecture or balance to vendor performance claims. Require independent tests for latency, cost, calibration, determinism, model-version stability, replay behavior, offline availability, and decision quality against authored policies.

# What to record while studying prior art

Future agents should not submit generic summaries. For each reference, capture:

1. What player decision is the system trying to create?
2. What information does the player receive before that decision?
3. What is automated and what is manual?
4. What makes failure understandable?
5. What UI interaction expresses the command or design?
6. How does the mechanic scale from a few units to many?
7. What behavior becomes tedious with extended play?
8. What assumptions conflict with this project’s foundations?
9. Which experiment would validate adapting the idea?

## Recommended comparative test sessions

### Ship physicality session

Play/watch:

- Cosmoteer,
- Reassembly,
- Airships,
- From the Depths.

Record how each represents structure, modules, connectivity, breakup, power/resources, and construction burden.

### Fleet command session

Play/watch:

- Gratuitous Space Battles,
- NEBULOUS,
- Nexus,
- Homeworld.

Record command vocabulary, formation behavior, camera, battle pacing, information visibility, and how often micro becomes necessary.

### Programmable behavior session

Use:

- RoboCode,
- Screeps,
- Gladiabots.

Record authoring workflow, runtime constraints, debugging tools, tournament formats, and onboarding for non-programmers.

### Engineering-loop session

Use:

- Factorio,
- Children of a Dead Earth,
- FTL.

Record how the game exposes bottlenecks, makes tradeoffs legible, and turns failure into a reason to iterate.

# Reference guardrails

- Do not use a prior game’s mechanic as proof that it will work at our scale.
- Do not copy terminology when our abstractions differ.
- Do not let simulation-detail references override accessibility.
- Do not let AI-programming references make code mandatory.
- Do not let cinematic references hide causality.
- Do not cite community descriptions as authoritative when a primary source is available.
- Date any claim about active tools, protocols, prices, model capabilities, or platform support.
- Preserve screenshots/video timestamps and build versions when a conclusion depends on observed behavior.
