# Glossary

This glossary defines project-specific meanings. Prefer these terms in design docs, code, UI, telemetry, and agent prompts unless a deliberate decision changes them.

## Actor

Any human, script, policy, model-backed agent, network player, or test harness that can observe or propose/issue commands. An actor has no authority merely because it exists; authority comes from permission grants.

## Advisory mode

A grant mode in which an actor may analyze and propose actions but may not commit them without acceptance by another authorized actor or the player.

## Agent

Usually an actor backed by an LLM, learned model, or external autonomous system. “Agent” does not imply rank, omniscience, or broad permission.

## Agent Game Service

The internal transport-neutral service for authorized observations, events, command previews/submission, and headless simulations. MCP is one adapter over this service.

## Armor zone

A player-facing region of a hull whose material, thickness, or reinforcement can be configured as a unit. It may generate many physical armor sections in the simulation.

## Audit trail

The persisted record of commands, intent changes, permission/delegation changes, observations referenced, arbitration, and relevant decision factors. It supports trust, replay, debugging, and storytelling.

## Authority

The ability to perform specific actions over a defined subject set and command channels, within priority and temporal limits. Authority is separate from information access.

## Blueprint

A versioned ship design: hull geometry/template, armor configuration, modules, infrastructure rules, metadata, and compatible behavior references. A blueprint does not necessarily include a captain.

## Capability

A derived quantitative ability produced by physical ship state, such as forward thrust, rotation, power generation, shield coverage, weapon reach, targeting, sensors, or communication. Capabilities replace authoritative condition labels.

## Capability graph

A causal representation connecting structure, modules, networks, and environmental conditions to derived capabilities. Example: reactor → power bus → engine → forward thrust.

## Captain

A decision policy with authority over one ship or a selected subject scope. It converts observations, doctrine, and active intents into tactical setpoints or proposals. It need not be a fictional person or LLM.

## Captain SDK

The typed TypeScript interface and runtime through which advanced users or agents implement captain behavior. It provides authorized observations and accepts bounded decisions.

## Channel

A separable dimension of command authority, such as movement, targeting, power, weapons, sensors, formation, mission, or delegation. Channels allow multiple actors to collaborate without each controlling everything.

## Command

A validated request submitted by an actor. A command may create/cancel an intent, issue a tactical setpoint, grant/revoke permission, or acquire/release a control lease.

## Command graph

A UI or data view showing actors, grants, delegated relationships, active leases, and intents. It is not necessarily a tree or military hierarchy.

## Command protocol

The versioned, serializable internal vocabulary through which every control surface affects the game. It is independent of UI, voice provider, MCP, network transport, or agent vendor.

## Communication network

The simulated connectivity through which ships or actors share tracks, orders, and status. It may be degraded, delayed, jammed, isolated, or restored.

## Component

A physical or logical part of a ship, such as a hull section, structural link, module, power link, engine, weapon mount, shield emitter, sensor, or relay.

## Connected component

A physically connected subset of a ship after structural analysis. When a hull breaks apart, each connected component may become debris or a separately simulated entity depending on its remaining capabilities.

## Constraint

A condition applied to an intent. Hard constraints should not be violated except under explicit emergency policy; soft preferences influence tradeoffs but may be sacrificed.

## Control lease

Temporary authority over specified subjects and channels, usually exclusive at a priority. Manual intervention commonly uses a short lease so automation pauses rather than being erased.

## Controller

High-frequency deterministic logic that executes tactical setpoints: thruster allocation, steering, turret tracking, fire mechanics, collision avoidance, shield operation, and related functions.

## Decision trace

A bounded game-facing explanation of a captain or planner decision: selected option, scores/factors, binding constraints, and observation references. It is not private model chain-of-thought.

## Delegation

Creation of a child permission grant by an authorized actor. Delegation can only narrow authority and observations; it cannot amplify them.

## Derived label

A human-readable summary such as “immobile,” “power-starved,” or “sensor-blind,” computed from current capabilities and context. It is never the authoritative simulation state.

## Design lab

The out-of-battle workspace for configuring blueprints, assigning behavior, running standardized scenarios, comparing results, and diagnosing failures.

## Deterministic simulation

A simulation whose supported inputs, seed, content versions, and engine version reproduce the same authoritative results within a defined platform/numeric boundary.

## Doctrine

Inspectable, declarative behavior configuration covering priorities, engagement preferences, emergency rules, power policy, target weights, and related common behavior. Doctrine is simpler than arbitrary captain code.

## Dynamic selector

A subject query whose membership can change over time, such as “all fighters protecting Carrier A.” It differs from a snapshot selection whose members are fixed when issued.

## Entity

A world object with identity, such as a ship, detached section, station, objective, region, track-owning network, or other simulated object.

## Event

An immutable record emitted by the simulation or command system, such as damage, component failure, track update, permission denial, intent completion, or structural split.

## Exclusive mode

A grant or lease mode in which one actor controls specified channels for the subject scope; conflicting commands from other non-overriding actors are rejected, suspended, or queued according to policy.

## External agent

An actor connected through MCP or another supported API rather than running as a built-in game policy. It receives only authorized observations and tools.

## Faction architecture

A distinct physical/resource/control model for a faction—such as industrial power buses, biological bloodflow, distributed machine cells, or thermal systems—mapped to comparable high-level capabilities.

## Fog of war

The system that limits and distorts observations according to sensors, environment, communication, deception, time, and permissions. It includes uncertainty, not only visible/hidden state.

## Formation

A set of desired spatial relationships, slot rules, facing policies, and cohesion limits. It is an intent structure, not a rigid animation.

## Grant

A versioned permission object defining grantee, subjects, observations, channels, actions, mode, priority ceiling, duration, constraints, and delegation rights.

## Grand space opera

The intended emotional presentation: cinematic scale, imposing fleets, dramatic machinery, consequential command, individual hero moments, and factional spectacle. It does not imply a specific campaign or narrative format.

## Hardpoint

A hull-defined location or zone where compatible weapons, engines, shields, sensors, or utility modules can be installed.

## Headless simulation

Running the authoritative simulation without graphics or UI for tests, AI evaluation, batch comparisons, servers, tournaments, or performance benchmarks.

## Hero possession

Temporary direct command of one ship during the ongoing fleet battle. It acquires selected control channels but uses the same simulation and does not become a separate game mode.

## Hull integrity

The surviving physical structure and connections of a ship. It is not necessarily one health number; summaries may aggregate many sections and links.

## Hull template

A prebuilt or parametric shape defining structural geometry, zones, hardpoints, internal volume constraints, and generated infrastructure rules. It makes construction accessible while preserving physical simulation.

## Information source

The origin of an observation or track update, such as local sensor, ally-shared track, inference, scenario intelligence, or unknown/deceptive source.

## Intent

A persistent desired outcome, relationship, or mission with subjects, goal, constraints, preferences, risk, priority, lifecycle, channels, and provenance. It is continually interpreted as the world changes.

## Intent resolver

The system that validates, merges, arbitrates, suspends, and routes intents according to permissions, leases, priorities, compatibility, and current feasibility.

## Jev-like backend

A possible optional model backend that consumes structured state/questions and returns bounded choices, scores, or probabilities. It is not a foundational dependency or synonym for captain AI.

## Manual micro

Precise human commands to individual ships or small groups, usually through tactical setpoints and temporary leases. It remains optional and coexists with persistent intents.

## MCP

Model Context Protocol. A standard integration surface through which compatible AI clients can read authorized resources and call bounded tools. MCP adapts the game service; it does not define game rules.

## Module

A functional physical component such as reactor, capacitor, engine, weapon, shield emitter, sensor, relay, or jammer. Modules can be damaged, disconnected, power-starved, or destroyed.

## Observation

Actor-specific information projected from world truth through fog of war, communication, permissions, and requested detail. An observation may include uncertainty and may be stale.

## Observation scope

The subjects, fields, detail, history, and intel sources an actor is authorized to receive.

## Order

Player-facing general term for a command or intent. In precise technical contexts, use `Intent` for persistent objectives and `TacticalSetpoint` for immediate control.

## Permission graph

The directed graph of actors and grants, including overlapping scopes and delegated child grants. It need not form a strict hierarchy.

## Physical section

A simulated portion of hull/armor/structure with local position, mass, integrity, and connections. Hull templates may generate many sections automatically.

## Power bus

A physical or logical network segment that transports generated/stored power to consumers. Damage can isolate otherwise functional modules.

## Power posture

A coarse policy prioritizing engines, defense, weapons, sensors, escape, or balance. It is a high-level interface over detailed allocation.

## Preference

A weighted objective used to choose among feasible actions, such as preserving formation, minimizing risk, favoring frontal armor, or exploiting an exposed target.

## Provenance

Metadata describing where a command came from, its original text or UI action, parent intent, delegation path, interpretation version, and request ID.

## Replay

A reproducible record of initial content/version/seed plus authoritative commands and events sufficient to reconstruct or inspect a battle within the determinism boundary.

## Risk budget

The amount of loss, exposure, mission risk, or resource expenditure an intent permits. It guides planning without acting as a fictional personality stat.

## Sandbox

A configurable battle/design environment without full campaign progression. It supports custom forces, maps, actors, permissions, objectives, seeds, and diagnostics.

## Shared mode

A grant mode in which more than one actor may issue commands over the same scope/channels. Compatible intents merge; conflicts use explicit arbitration.

## Ship condition

Informal description of a ship’s current capabilities. There is no canonical finite set of conditions in the simulation.

## Ship graph

The combined topology of physical sections, structural links, modules, networks, and derived capability dependencies.

## Stock captain

A built-in deterministic captain available without coding or external AI. Stock captains must be sufficient for complete zero-agent play.

## Subject scope

The entities a grant or command applies to, represented by fixed IDs, groups, descendants, or validated dynamic capability queries.

## Tactical setpoint

A precise short-lived target for a controller, such as desired pose/velocity/facing, target, power posture, fire policy, or sensor state.

## Track

A fog-of-war estimate of a contact. It has its own ID, confidence, uncertainty, classification probabilities, capability estimates, sources, and age. It is not direct access to the hidden entity.

## Truth state

The authoritative simulation state before observation filtering. Normal agents and players do not receive truth state merely because an API exists.

## Universal command API

The internal validated service accepting commands from all control surfaces. The term emphasizes semantic equivalence among UI, voice, scripts, agents, and network clients.

## World truth

Synonym for truth state when contrasting authoritative facts with observations.

## Zero-agent play

Playing entirely with stock deterministic captains, ordinary UI, doctrine, and human commands. No live model or external agent is required.
