# Agent Entry Point

**Project:** AI-native grand space opera game  
**Document set date:** 2026-09-21  
**Status:** Working design foundation. Preserve settled principles; challenge provisional mechanics through prototypes.

## One-minute brief

This is a top-down space-combat engineering game that uses one continuous simulation from a single fighter to a huge fleet engagement. Ships contain many destructible physical parts and functional modules. Damage removes capabilities rather than subtracting from a single abstract health bar. A ship can lose propulsion and continue fighting, lose sensors while retaining weapons, split into pieces, or become power-starved without entering a hard-coded gameplay state.

The player is fleet command, but can zoom into and directly command any ship. They can issue high-level orders through UI, text, or voice, manually micro individual ships, or delegate arbitrary slices of authority to zero, one, or hundreds of AI agents. There are no rigid officer classes. A “squad leader” is simply an actor with a particular observation scope, command scope, and delegation grant.

The AI-native proposition is:

> **Build the ship. Build or select the intelligence. Delegate the battle. Intervene anywhere. Diagnose the result.**

The game is web-first, with a deterministic headless TypeScript simulation, a universal command protocol, a TypeScript captain SDK, and an MCP adapter so Claude Code and other agents can inspect and play an active graphical game session.

## Non-negotiable foundations

Future work must preserve these unless playtest evidence clearly justifies a recorded decision change:

1. **No rigid command-role hierarchy.** Use capability-based permissions and delegation.
2. **No hard-coded ship condition states.** “Crippled,” “immobile,” and “combat-capable” are derived descriptions of remaining capabilities.
3. **One simulation at every scale.** Single-ship and fleet play are different command perspectives, not separate combat systems.
4. **Low-level control is deterministic.** Physics, steering, firing mechanics, damage, and power resolution do not depend on an LLM call.
5. **LLMs author, interpret, advise, and command at human timescales.** They are not required in the high-frequency simulation loop.
6. **All control surfaces use the same protocol.** Mouse, touch, voice, text, captain scripts, built-in AI, MCP agents, and multiplayer clients issue validated commands through shared interfaces.
7. **Authority and knowledge are separate.** Permission to command a ship does not grant omniscient information. Agents receive only authorized observations produced by the fog-of-war system.
8. **Ships are physical capability graphs.** Hull geometry, modules, power, thrust, sensors, weapons, shields, and connectivity determine behavior.
9. **Construction is accessible by default.** Start with hull templates, zones, hardpoints, module choices, and auto-routed infrastructure. Do not require tile-by-tile construction.
10. **TypeScript is the first-class captain language.** Provide an inspectable declarative doctrine schema for common behavior; do not invent a full custom programming language in v0.
11. **Web first, portable later.** Core simulation cannot depend on DOM, renderer, network, or wall-clock APIs.
12. **PoC scope is tutorial plus sandbox.** Do not build a full 4X or campaign metagame before the core battle/design/delegation loops are proven fun.

## Read order

1. `README.md`
2. `01_PRODUCT_VISION_AND_PILLARS.md`
3. `05_COMMAND_INTENT_AND_CONTROL.md`
4. `06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md`
5. `03_SHIP_SIMULATION_AND_DAMAGE.md`
6. `04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md`
7. `07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md`
8. `08_CAPTAIN_SDK_DOCTRINE_AND_AI_EXECUTION.md`
9. `09_MCP_EXTERNAL_AGENT_AND_SECURITY.md`
10. `10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md`
11. Remaining product, PoC, contract, and reference files.

## Rules for future agents

- Treat `14_DECISIONS_AND_OPEN_QUESTIONS.md` as the decision log.
- Distinguish a **settled foundation**, a **provisional design**, and an **experiment**.
- Do not reopen settled foundations merely because an alternative is conventional.
- Do reopen them when a prototype produces concrete evidence, then document the evidence and migration impact.
- Prefer systems that compose over lists of special cases.
- Prefer derived telemetry over hidden labels.
- Prefer semantic, transport-neutral commands over UI-specific actions.
- Keep agent-facing interfaces compact, typed, versioned, and auditable.
- Never expose authoritative hidden world state through the captain SDK or MCP observation tools.
- Never execute untrusted captain code in the renderer or authoritative server process without isolation and resource limits.
- Do not make a particular model vendor essential to combat, replays, offline play, or saved games.
- Avoid adding mechanics merely because they are realistic. Add mechanics that create legible engineering or command decisions.

## Current phase

The next phase is a gray-box vertical slice proving three kinds of fun:

1. **Engineering fun:** configurations produce understandable strengths, weaknesses, and failure modes.
2. **Command fun:** high-level intents are expressive, predictable enough to trust, and still produce surprises worth diagnosing.
3. **Delegation fun:** human and multiple agents can divide authority creatively without losing control or understanding.

Graphics should initially serve legibility and spectacle testing, not content production.
