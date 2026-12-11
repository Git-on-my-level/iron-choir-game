# Decisions and Open Questions

**Decision-log date:** 2026-09-21  
**Rule:** Foundations remain settled until evidence justifies a recorded change. Provisional decisions are implementation defaults, not promises.

## Foundation decisions

## D-001 — One simulation across all scales

**Status:** FOUNDATION

Single-ship, squadron, and grand-fleet play use the same authoritative simulation. Scale changes observation and command abstraction, not physics or damage rules.

**Why:** The emotional promise depends on understanding that every fleet icon is a real ship the player could inspect or command.

**Consequences:**

- simulation must run headlessly,
- rendering needs scalable levels of detail,
- commands need multiple abstraction levels,
- possession is a control lease, not a separate mode.

## D-002 — Flexible permission system; no rigid command roles

**Status:** FOUNDATION

“Captain,” “squad leader,” and “general” are convenient descriptions or presets. Actual authority is defined by observation grants, subject scope, command channels, priority ceilings, control mode, and delegation rights.

**Why:** Players should be able to use zero, one, or hundreds of agents and invent their own organizations.

**Consequences:**

- authority graph may overlap,
- command arbitration must be explicit,
- UI must expose who controls what,
- delegation cannot amplify authority.

## D-003 — No authoritative ship-condition state machine

**Status:** FOUNDATION

The simulation does not set `crippled`, `immobile`, `disabled`, or similar gameplay states. It records physical and functional facts. Labels are derived summaries.

**Why:** New modules and faction systems should automatically produce new failure combinations without updating centralized state logic.

**Consequences:**

- capability queries are first-class,
- UI and AI may derive different useful summaries,
- objectives should target capabilities rather than hidden status enums.

## D-004 — Hull and power are the central capability foundations

**Status:** FOUNDATION

A ship’s physical integrity/topology and its ability to generate, store, route, and allocate power jointly determine most combat capability.

**Why:** This creates intuitive engineering and tactical tradeoffs while supporting localized failure.

**Consequences:**

- power-to-mass ratio matters,
- surviving modules may be useless when isolated,
- loss of generation reduces possibility space rather than merely health,
- faction analogues may use bloodflow, heat, or distributed energy while mapping to common capability interfaces.

## D-005 — No individual crew simulation in the foundational game

**Status:** FOUNDATION

Do not simulate people walking through corridors, oxygen room by room, food, sleep, or crew assignments.

**Why:** The intended decision space is engineering, command, power, maneuver, information, and delegation. Crew simulation would add major complexity without proving the core.

**Consequences:**

- “captain” means decision policy, not a fully simulated character,
- life-support-like modules may exist as strategic flavor later but are not required for v0 combat.

## D-006 — Low-level combat remains deterministic and model-independent

**Status:** FOUNDATION

Physics, collision, damage, steering, target tracking, firing resolution, and power resolution do not require a live LLM or third-party model.

**Why:** This enables scale, replay, offline play, testing, and stable balance.

**Consequences:**

- LLMs interpret, author, advise, and issue commands at slower timescales,
- learned tactical models are optional backends behind stable interfaces,
- model outages do not break saved games or combat.

## D-007 — Automatic firing and execution by default

**Status:** FOUNDATION

Players generally choose position, facing, range, targets/capabilities, power, formation, risk, and mission. Controllers operate thrusters and weapons.

**Why:** The game should feel like command, not a click-speed or turret-aiming contest.

**Consequences:**

- target and fire policies must be rich enough,
- hero control remains captain-level by default,
- occasional direct signature-weapon actions may be tested but are not central.

## D-008 — Universal transport-neutral command protocol

**Status:** FOUNDATION

UI actions, touch, voice, text, scripts, built-in AI, external agents, and network clients enter through the same validated command path.

**Why:** This prevents divergent rules and makes AI-native interaction foundational rather than bolted on.

**Consequences:**

- commands must be serializable and versioned,
- UI cannot mutate simulation state directly,
- MCP is an adapter, not the internal game protocol.

## D-009 — Intent plus tactical setpoints

**Status:** FOUNDATION

The command model supports persistent goals/constraints and immediate setpoints such as destination, velocity, facing, target, or power posture.

**Why:** Grand command requires persistent intent; satisfying micro requires precise temporary intervention.

**Consequences:**

- intent lifecycle and provenance are recorded,
- manual setpoints can temporarily lease channels,
- captains resolve intents into tactical actions.

## D-010 — Fog of war and information mechanics are core

**Status:** FOUNDATION

Actors receive observations/tracks, not authoritative world state. Sensors, communication, uncertainty, sharing, jamming, and deception affect decisions.

**Why:** Information creates scouting, coordination, electronic-warfare, and delegation gameplay.

**Consequences:**

- authority and knowledge are separate,
- SDK and MCP resources are observation-scoped,
- replays may expose truth only in post-battle or authorized observer modes.

## D-011 — Accessible construction first

**Status:** FOUNDATION

Default ship construction starts from prebuilt or parametric hull shapes with zones, hardpoints, module slots, armor choices, and automatically routed infrastructure. Tile-by-tile assembly is not required.

**Why:** The game needs physical ships without turning normal configuration into CAD work.

**Consequences:**

- advanced and agent-driven editors can expose more structure,
- stock designs remain viable,
- structural detail can be generated from higher-level design parameters.

## D-012 — TypeScript is the first-class captain language

**Status:** FOUNDATION

Provide a typed TypeScript SDK and an inspectable declarative doctrine/config format. Do not create a full proprietary programming language in v0.

**Why:** TypeScript is familiar, agent-friendly, toolable, and suitable for shared contracts.

**Consequences:**

- untrusted execution requires sandboxing and budgets,
- doctrine covers common behavior without code,
- a future DSL must be justified by repeated patterns observed in real captain programs.

## D-013 — Zero-agent play must be complete

**Status:** FOUNDATION

Stock captains, doctrine controls, ordinary UI, and manual commands must support the whole core game without external AI services.

**Why:** AI expands the game’s expressiveness; it must not become a fragile admission requirement.

**Consequences:**

- built-in deterministic behavior is production-quality,
- agent features degrade gracefully,
- external-agent value is measured against a playable baseline.

## D-014 — Web-first, portable architecture

**Status:** FOUNDATION

Begin with a web client and a pure deterministic TypeScript simulation that does not depend on DOM, renderer, network, or wall clock. Package desktop/mobile later and migrate hotspots only after profiling.

**Why:** Web maximizes iteration and accessibility while clean boundaries preserve future native options.

**Consequences:**

- simulation packages must run in browser, worker, server, and tests,
- desktop packaging can add local files/MCP/mod support,
- Rust/WASM remains an optimization path rather than an initial requirement.

## D-015 — Tutorial and sandbox before full campaign

**Status:** FOUNDATION

The PoC contains a guided progression and configurable sandbox/design labs. Full campaign/4X systems are deferred.

**Why:** The battle, engineering, and delegation loops must prove fun before metagame investment.

**Consequences:**

- tutorial can imply progression without campaign infrastructure,
- sandbox scenarios double as regression tests,
- economy and persistence designs remain open.

## D-016 — Auditability is part of gameplay

**Status:** FOUNDATION

Record command provenance, delegation, observations used, intent changes, damage events, and concise decision traces.

**Why:** Debugging autonomous systems is a core pleasure and a requirement for trust.

**Consequences:**

- event schemas need stable identifiers,
- after-action analysis is a primary screen,
- do not rely on private model chain-of-thought; log game-relevant reasons and scores generated by the system.

## Provisional implementation decisions

## P-001 — Fixed-timestep simulation

**Status:** PROVISIONAL

Use a fixed logical tick and deterministic command/event ordering. Rendering interpolates independently.

**Revisit when:** performance or networking experiments show a better deterministic approach.

## P-002 — 2D top-down battlefield

**Status:** PROVISIONAL, strongly preferred

Ships translate and rotate in a plane. Visual height and effects may imply depth, but tactical geometry remains readable in 2D.

**Revisit when:** never for v0; a later sequel/major mode would require separate evidence.

## P-003 — Physical section graph with generated mundane detail

**Status:** PROVISIONAL

A ship consists of structural sections/nodes and links. Hull templates generate many armor/structure pieces, while the player configures zones and key modules.

**Revisit when:** damage legibility or performance testing favors a continuous field, coarser cells, or another representation.

## P-004 — Power network uses buses/zones, not every wire

**Status:** PROVISIONAL

Power generation, storage, buses, relays, and consumers are physical, but v0 does not route individual cables through every cell.

**Revisit when:** topology is too shallow or too burdensome.

## P-005 — Command channels

**Status:** PROVISIONAL

Initial channels:

- mission,
- movement,
- engagement,
- targeting,
- weapons,
- power,
- sensors,
- formation,
- delegation,
- later design/economy.

**Revisit when:** real conflicts repeatedly cross or fragment these boundaries.

## P-006 — Advisory/shared/exclusive grant modes

**Status:** PROVISIONAL

Actors may propose, share, or exclusively lease command channels.

**Revisit when:** players need finer arbitration concepts.

## P-007 — Tauri as likely desktop wrapper

**Status:** PROVISIONAL

Tauri is the leading wrapper candidate because it can reuse the web frontend and add native filesystem/process integration. This is not a dependency of the core.

**Revisit when:** Steam integration, platform performance, or mobile requirements favor another wrapper.

## P-008 — MCP surface is semantic and compact

**Status:** PROVISIONAL

Expose observation resources and a small number of high-level tools such as inspect, propose/issue order, delegate, edit doctrine, and run simulation.

**Revisit when:** real agents require different batching or event delivery.

## P-009 — Voice/text interpretation uses previewed structured intents

**Status:** PROVISIONAL

Natural language is translated into the same intents as UI commands. Ambiguous/broad actions are previewed before commit.

**Revisit when:** low-risk commands can safely use confidence-based auto-commit.

## P-010 — Manual control is a temporary channel lease

**Status:** PROVISIONAL

Direct manipulation acquires selected channels for a short or explicit duration while persistent mission context remains.

**Revisit when:** playtests reveal a clearer handoff model.

## Experiments not yet decided

## E-001 — Exact section granularity

Questions:

- 50, 200, or 1,000+ physical sections per ship?
- Are armor plates separate entities or fields over structure?
- At what scale can ships split while preserving performance?

Decision evidence: damage legibility and fleet-scale benchmarks.

## E-002 — Projectile versus analytic weapon resolution

Questions:

- Which weapons require simulated projectiles?
- Can beams/hitscan remain physically legible?
- Can mass fleet fire be aggregated without changing tactics?

Decision evidence: spectacle, dodge/interception mechanics, and performance.

## E-003 — Shield topology

Questions:

- directional arcs, local bubbles, projected surfaces, or combinations?
- does shield damage consume power, overload emitters, or both?
- can shield holes be targeted and understood?

Decision evidence: positioning and power experiments.

## E-004 — Heat

Questions:

- Is heat a core conserved resource or deferred faction mechanic?
- Does it add a distinct decision beyond power?
- Can it create weapons/engine burst windows without constant micromanagement?

Current bias: defer from the minimum core unless power alone lacks temporal texture.

## E-005 — Ammunition and logistics depth

Questions:

- finite ammunition per battle for missiles only or all physical weapons?
- are magazines physical explosive modules?
- does reload rate require power and feed paths?

Current bias: missiles finite; other ammunition simplified until tests justify more.

## E-006 — Structural splitting behavior

Questions:

- do detached sections remain simulated debris, independent ships, or both based on capability?
- how are identity, ownership, orders, and sensors assigned after a split?
- can a detached powered segment continue its current mission automatically?

Current bias: connected components remain simulated; a component with control/power/thrust or weapons can act under a derived child entity policy.

## E-007 — Exact intent goal algebra

Questions:

- Which goals are primitives versus macros?
- How are multiple goals optimized?
- How are impossible intents reported?
- What should remain deterministic versus planner-driven?

This is the highest-priority game-design experiment.

## E-008 — Captain planner architecture

Candidates:

- authored utility system,
- behavior tree/statechart,
- goal-oriented action planner,
- constrained optimization,
- TypeScript policy directly selecting tactical setpoints,
- optional fast structured model backend.

Current bias: deterministic utility/planning core with TypeScript hooks and explicit reason scores.

## E-009 — Small-versus-large balance

Questions:

- how much should power density, acceleration, hit probability, armor, weapon range, and cost scale with size?
- what prevents small-ship swarms from always dominating?
- what prevents capital ships from invalidating maneuver?

Decision evidence: scenario-specific Pareto frontiers, not a universal rock-paper-scissors chart.

## E-010 — Environmental physics

Questions:

- collision and cover behavior,
- sensor occlusion,
- gravity or currents,
- hazards and objectives,
- debris persistence.

Current bias: environments should modify existing movement, information, and firing systems rather than add isolated minigames.

## E-011 — Communication model complexity

Questions:

- binary connected/disconnected versus bandwidth/latency/degradation,
- line-of-sight relays,
- delayed orders,
- autonomous fallback doctrines,
- jamming and authentication/spoofing.

Current bias: begin with reachability, delay class, and track-sharing quality; add bandwidth only if it creates distinct play.

## E-012 — Learned tactical model such as Jev

Questions:

- Does a structured fast model outperform or complement authored policies?
- Can it be deterministic/replayable enough?
- Can it run locally or be snapshotted/versioned?
- Does it expose calibrated and useful confidence?

Current bias: optional research backend only. Do not make it foundational until independently evaluated.

## E-013 — Multiplayer and competitive integrity

Questions:

- authoritative server versus lockstep,
- pause/slow rules,
- allowed captain code and external agents,
- reproducible model versions,
- information leakage,
- tournament budgets.

Current bias: optimize v0 for single-player, asynchronous tests, and spectated tournaments before real-time competitive multiplayer.

## E-014 — Campaign structure

Questions:

- contract-based progression, linear story, roguelite expedition, territorial war, or combinations?
- ship persistence and repair cost,
- salvage and capture,
- research and faction acquisition,
- consequences of retreat.

Current bias: contract/operation loop centered on battle, salvage, repair, refit, and larger hull access.

## E-015 — Fiction and character layer

Questions:

- named captains versus behavior-only identities,
- generated acknowledgements,
- persistent agent reputations,
- narrative consequences of autonomous decisions.

Current bias: behavior creates character first; narrative flavor follows after the policy is mechanically meaningful.

## Prioritized next questions

Work in this order unless implementation reveals a blocker:

1. **Intent semantics:** What exactly can a player ask a force to accomplish?
2. **Ship representation:** What physical granularity yields legible local failure at fleet scale?
3. **Capability model:** Which minimal quantities create rich ship design and size tradeoffs?
4. **Permission/arbitration UX:** Can arbitrary delegation remain understandable?
5. **Observation model:** What does each actor know, at what confidence, and through which network?
6. **Captain execution:** How are intents converted into deterministic movement/target/power setpoints?
7. **After-action causality:** Can players diagnose failures quickly?
8. **Scale:** Which optimizations preserve behavior while supporting grand battles?
9. **External-agent ergonomics:** Which resources/tools let agents help with minimal context and risk?
10. **Campaign:** Which metagame best amplifies proven battle/design loops?

## Decision-change template

Future agents should append a record rather than silently overwrite a foundation.

```markdown
## D-XXX — Decision title

**Previous status/design:**

**New status/design:**

**Evidence:**
- prototype/build version,
- scenario,
- behavioral findings,
- comprehension findings,
- technical findings.

**Alternatives considered:**

**Why this decision:**

**Migration impact:**
- data/contracts,
- simulation,
- UI,
- content,
- SDK/MCP,
- saved games/replays.

**Date and author/agent:**
```
