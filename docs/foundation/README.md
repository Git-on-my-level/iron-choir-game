# AI-Native Grand Space Opera — Design Pack

**Version:** 0.1  
**Date:** 2026-09-21  
**Product name:** Not chosen  
**Purpose:** Preserve the foundational design discussion and give future human or AI contributors a shared source of truth.

## Elevator pitch

A top-down grand space-opera engineering and command game where every ship is a destructible physical machine and every command structure is programmable.

Players can configure ships, define captain behavior, issue cinematic high-level orders by voice or text, micro individual ships, temporarily “possess” a fighter or flagship, or delegate arbitrary responsibilities to their own AI agents. The same simulation supports one ship or a massive fleet. The central loop is to design, delegate, observe, diagnose, and improve.

A concise positioning statement:

> **Gratuitous Space Battles × modular physical ship simulation × Factorio-style iteration × RoboCode-style programmable behavior, presented as a grand space opera.**

This is a directional comparison, not a feature checklist.

## What makes it AI-native

AI is not decoration or generated dialogue. Intelligence itself is a player-configurable system:

- Natural-language commands compile into structured intents.
- Captains and doctrines can be created or edited by agents.
- Players can bring existing agents through MCP.
- Multiple agents can simultaneously control different ships, command channels, regions, or responsibilities.
- Agents can run simulations, inspect telemetry, revise designs, and redeploy.
- Human and AI control coexist; manual intervention can temporarily override delegated authority.
- Every important agent action is inspectable in an audit trail.

## Core identity

The player should experience all of the following in one battle:

- Command a fleet from a strategic view.
- Tell two agent-controlled wings to execute different missions.
- Notice a flagship’s engines fail from localized damage.
- Zoom into that flagship, redirect power, rotate intact armor toward the threat, and order a retreat.
- Jump into a fighter for a brief heroic intervention while the delegated fleet battle continues.
- Return to fleet view and understand why the battle changed.

The contrast between intimacy and scale is not a side feature. It is the emotional engine of the game.

## Document map

| File | Purpose |
|---|---|
| `AGENTS.md` | Compact entry point and non-negotiable rules for future agents |
| `01_PRODUCT_VISION_AND_PILLARS.md` | Audience, fantasy, pillars, anti-pillars, product identity |
| `02_GAMEPLAY_MODES_AND_CORE_LOOPS.md` | Battle, design, tutorial, sandbox, and future campaign loops |
| `03_SHIP_SIMULATION_AND_DAMAGE.md` | Physical ship model, power, damage, modules, and emergent capabilities |
| `04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md` | Accessible construction, parametric expansion, tradeoffs, size balance |
| `05_COMMAND_INTENT_AND_CONTROL.md` | Universal order semantics, intent lifecycle, conflict resolution, micro |
| `06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md` | Flexible authority, scopes, leases, delegation, zero-to-hundreds of agents |
| `07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md` | Perception, uncertainty, intel sharing, jamming, communication isolation |
| `08_CAPTAIN_SDK_DOCTRINE_AND_AI_EXECUTION.md` | TypeScript SDK, doctrine schema, sandboxing, tick layers, testing |
| `09_MCP_EXTERNAL_AGENT_AND_SECURITY.md` | Claude Code workflow, MCP surface, sessions, permissions, threat model |
| `10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md` | Monorepo, deterministic sim, rendering, replay, desktop/mobile path |
| `11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md` | Continuous zoom, command UX, spectacle, legibility, industrial-space aesthetic |
| `12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md` | Initial playable scope and tutorial sequence |
| `13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md` | Risk-driven experiments, benchmarks, and acceptance evidence |
| `14_DECISIONS_AND_OPEN_QUESTIONS.md` | Settled decisions, provisional choices, and prioritized unresolved topics |
| `15_CANONICAL_TYPESCRIPT_CONTRACTS.md` | Illustrative contracts for actors, observations, intents, ships, and captains |
| `16_PRIOR_ART_AND_REFERENCES.md` | Games and technical references with lessons to take and traps to avoid |
| `17_GLOSSARY.md` | Shared vocabulary |
| `18_AGENT_HANDOFF_PROMPTS.md` | Ready-to-use prompts for future design and implementation agents |
| `MANIFEST.md` | File inventory, checksums, and validation record |

## Decision status legend

- **FOUNDATION:** Treat as settled absent strong playtest evidence.
- **PROVISIONAL:** Implementable current recommendation; expect refinement.
- **EXPERIMENT:** A hypothesis that must be tested before becoming architecture or content commitment.
- **DEFERRED:** Deliberately excluded from the current proof of concept.

## North-star questions

Every mechanic should improve at least one of these:

1. Does this make ships meaningfully different because of engineering rather than labels?
2. Does this produce understandable consequences when a ship is damaged?
3. Does this make commanding at fleet scale expressive without requiring excessive micro?
4. Does this let the player delegate authority creatively while retaining agency?
5. Does this create useful telemetry for redesign and iteration?
6. Does this make a huge battle feel larger because the player understands the individual ships inside it?
7. Does this remain playable without a live third-party model service?

## Summary of settled foundations

- 2D top-down combat.
- Modular, physically damaged ships with many parts and key subsystems.
- Hull integrity and power are the two central capability foundations.
- No individual crew simulation.
- Automatic targeting and firing by default; player focuses on positioning, facing, power, priorities, and delegation.
- High-level command plus optional per-ship micro and hero control.
- No rigid officer roles; permissions define control.
- Zero, one, or many external agents.
- Fog of war, uncertain observations, sensor sharing, and electronic warfare.
- TypeScript captain SDK, declarative doctrine, no bespoke full DSL initially.
- Universal command protocol and MCP adapter.
- Web-first deterministic simulation, with desktop/mobile packaging later.
- Tutorial and sandbox first; campaign later.
- Ship condition labels are derived, never authoritative states.

## Design philosophy

> **Hard-code physics, permissions, and interfaces. Let roles, tactics, ship conditions, and stories emerge from composition.**
