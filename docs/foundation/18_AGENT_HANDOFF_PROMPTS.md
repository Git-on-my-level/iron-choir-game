# Agent Handoff Prompts

These prompts are intended for future human-directed agents. Replace bracketed fields, attach or provide the entire design pack, and require the agent to cite the files it used.

## Universal preamble

Use this at the start of every task:

```text
You are working on the AI-native grand space opera game described in this design pack.

Read AGENTS.md and README.md first, then read the task-specific files named below. Treat FOUNDATION decisions in 14_DECISIONS_AND_OPEN_QUESTIONS.md as settled unless you produce concrete prototype evidence that justifies reopening one. Distinguish foundations, provisional recommendations, experiments, and deferred scope.

Do not introduce rigid officer roles, authoritative ship-condition enums, live-LLM dependencies in the simulation tick, UI-specific state mutations, omniscient agent observations, or mandatory tile-by-tile construction.

At the end, include:
1. files read,
2. assumptions,
3. proposed changes,
4. decision status for each change,
5. risks and tests,
6. any decision-log entry required,
7. exact artifacts/code changed.
```

# Design tasks

## Prompt: Command-system designer

```text
[UNIVERSAL PREAMBLE]

Task: Design and prototype the next version of the intent/command system.

Required reading:
- 05_COMMAND_INTENT_AND_CONTROL.md
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Focus on:
- the minimal primitive goal catalog,
- how goals compose with hard constraints and soft preferences,
- how impossible or partially feasible intents are reported,
- how group commands produce predictable local execution,
- how manual tactical setpoints suspend and resume persistent intents,
- semantic previews for UI, voice, text, and agents.

Deliver:
- proposed schema changes,
- at least eight concrete command examples from natural language to structured intent,
- conflict/arbitration examples,
- a gray-box test harness plan,
- failure cases and UX responses,
- a small executable prototype if the repository permits.

Do not add a bespoke DSL. Do not make each maneuver a special-case verb without proving it cannot be composed.
```

## Prompt: Ship-simulation designer

```text
[UNIVERSAL PREAMBLE]

Task: Specify and prototype the minimum physical ship model that creates rich engineering and damage decisions.

Required reading:
- 03_SHIP_SIMULATION_AND_DAMAGE.md
- 04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md
- 12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 14_DECISIONS_AND_OPEN_QUESTIONS.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Investigate:
- section/link granularity,
- armor and penetration,
- structural splitting,
- power generation/storage/buses/consumers,
- actual thrust and rotation from engine geometry,
- weapon arcs and target regions,
- shield topology,
- capability derivation and causal traces.

Deliver:
- a minimal component catalog,
- equations/algorithms with assumptions,
- at least six emergent failure examples,
- data layout recommendation,
- deterministic tests,
- performance budget estimates,
- experiment plan comparing at least two granularity models.

Do not introduce authoritative conditions such as crippled or immobile. Derive all summaries from capabilities.
```

## Prompt: Ship-builder UX designer

```text
[UNIVERSAL PREAMBLE]

Task: Design the accessible ship-construction workflow and its advanced/agent-driven expansion.

Required reading:
- 01_PRODUCT_VISION_AND_PILLARS.md
- 03_SHIP_SIMULATION_AND_DAMAGE.md
- 04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md
- 11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md
- 12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md

Deliver:
- Level 1 stock-ship flow,
- Level 2 hull-template configuration flow,
- Level 3 advanced structural editor flow,
- natural-language/agent modification flow,
- wireframes or structured screen descriptions,
- design-validity and auto-routing behavior,
- comparison/telemetry surfaces,
- onboarding test plan.

Show how a user can request: “Build a fast escort under this budget that protects carriers from missiles,” receive a preview, inspect tradeoffs, and refine it without placing hundreds of parts.
```

## Prompt: Balance-system researcher

```text
[UNIVERSAL PREAMBLE]

Task: Develop a balance model where small, high-power ships can outperform larger ships in some contexts without making size irrelevant.

Required reading:
- 03_SHIP_SIMULATION_AND_DAMAGE.md
- 04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 14_DECISIONS_AND_OPEN_QUESTIONS.md
- 16_PRIOR_ART_AND_REFERENCES.md

Model tradeoffs among:
- mass,
- volume,
- power generation and density,
- acceleration and rotation,
- armor thickness and exposed area,
- weapon range, tracking, penetration, and firing arc,
- shield surface/coverage,
- sensors and signature,
- cost and fleet support.

Deliver:
- candidate scaling laws,
- scenario matrix,
- counterexamples,
- Pareto-front analysis plan,
- dominant-strategy detection,
- parameters that should be content data versus engine rules.

Do not solve balance with arbitrary class bonuses or a fixed rock-paper-scissors table.
```

## Prompt: Fog-of-war and electronic-warfare designer

```text
[UNIVERSAL PREAMBLE]

Task: Design a legible information simulation for humans, captains, and external agents.

Required reading:
- 05_COMMAND_INTENT_AND_CONTROL.md
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md
- 09_MCP_EXTERNAL_AGENT_AND_SECURITY.md
- 11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Deliver:
- track lifecycle and merge/split/re-identification rules,
- uncertainty representation,
- sensor and signature model,
- communication/relay model,
- jamming and deception primitives,
- UI presentation,
- observation projections for SDK/MCP,
- test scenarios and balance risks.

Do not expose exact hidden component health through estimates. Preserve source, age, confidence, and uncertainty.
```

## Prompt: Grand-space-opera UX director

```text
[UNIVERSAL PREAMBLE]

Task: Translate the simulation and command model into a coherent grand-space-opera interface.

Required reading:
- 01_PRODUCT_VISION_AND_PILLARS.md
- 02_GAMEPLAY_MODES_AND_CORE_LOOPS.md
- 05_COMMAND_INTENT_AND_CONTROL.md
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md
- 12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md

Deliver:
- continuous-zoom information hierarchy,
- selection and command interactions,
- text/voice preview flow,
- agent delegation/control graph,
- damage and power inspection,
- hero-possession handoff,
- after-action analysis,
- art/audio direction board description,
- mobile adaptations,
- clickable or code prototype if tools permit.

Prioritize legibility and causal understanding. Spectacle must communicate mechanics.
```

# Engineering tasks

## Prompt: Simulation-kernel implementer

```text
[UNIVERSAL PREAMBLE]

Task: Implement the deterministic headless simulation kernel for [specified milestone].

Required reading:
- 03_SHIP_SIMULATION_AND_DAMAGE.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Requirements:
- no DOM, renderer, network, system clock, or model dependency,
- fixed tick and stable ordering,
- seeded deterministic randomness,
- explicit content/simulation versions,
- property and regression tests,
- event output sufficient for causal inspection,
- profiling hooks.

Deliver:
- code and tests,
- determinism boundary statement,
- benchmark results,
- serialization choices,
- deviations from the illustrative contracts,
- next performance risk.

Do not prematurely migrate to Rust/WASM without measured evidence.
```

## Prompt: Captain SDK implementer

```text
[UNIVERSAL PREAMBLE]

Task: Implement or refine the TypeScript captain SDK and runtime.

Required reading:
- 05_COMMAND_INTENT_AND_CONTROL.md
- 07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md
- 08_CAPTAIN_SDK_DOCTRINE_AND_AI_EXECUTION.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Requirements:
- observation-scoped context only,
- deterministic clock/random APIs,
- execution/memory/command budgets,
- safe fallback on timeout/exception/invalid output,
- concise decision traces,
- fixture-based scenario testing,
- version negotiation,
- examples for beginner and advanced captains.

Deliver:
- SDK package,
- sandbox/runtime design,
- threat model,
- sample captains,
- test runner,
- benchmark output,
- documentation for agents editing captain code.
```

## Prompt: Permission and arbitration implementer

```text
[UNIVERSAL PREAMBLE]

Task: Implement the actor, grant, delegation, lease, validation, and arbitration subsystem.

Required reading:
- 05_COMMAND_INTENT_AND_CONTROL.md
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 09_MCP_EXTERNAL_AGENT_AND_SECURITY.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Test at minimum:
- zero-agent human control,
- one broad agent,
- subject-split agents,
- channel-split agents,
- nested delegation,
- overlapping shared grants,
- exclusive leases,
- manual override and resume,
- revocation,
- expired grants,
- attempted authority amplification,
- attempted observation leak.

Deliver code, formal invariants, property tests, command-rejection taxonomy, audit events, and a visualization/debug output.
```

## Prompt: MCP and Claude Code integrator

```text
[UNIVERSAL PREAMBLE]

Task: Build a secure MCP adapter so a user can play or assist an active graphical session through Claude Code or another compatible client.

Required reading:
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md
- 09_MCP_EXTERNAL_AGENT_AND_SECURITY.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Use the current official MCP and client documentation; verify transport/auth assumptions at implementation time.

Deliver:
- local desktop flow,
- remote browser-session flow,
- resource and tool schemas,
- pairing/auth UX,
- propose/preview/commit workflow,
- idempotency and rate limiting,
- event-summary/pagination strategy,
- prompt-injection and data-leak threat model,
- example Claude Code setup and session,
- integration tests against the internal Agent Game Service.

MCP must not bypass the universal command validator or expose truth state.
```

## Prompt: Web renderer and UI implementer

```text
[UNIVERSAL PREAMBLE]

Task: Implement the web-first battle renderer and command UI for [milestone].

Required reading:
- 05_COMMAND_INTENT_AND_CONTROL.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md
- 12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md

Requirements:
- renderer consumes snapshots/events; it does not mutate sim state,
- continuous zoom with scale-dependent detail,
- intent and uncertainty visualization,
- selection and direct-manipulation commands through protocol,
- damage/power causal inspection,
- control-lease visibility,
- performance instrumentation,
- accessibility basics.

Deliver code, frame-time benchmarks, interaction tests, and screenshots/video for the target scenarios.
```

## Prompt: Performance engineer

```text
[UNIVERSAL PREAMBLE]

Task: Profile and optimize the simulation/rendering stack without changing observable gameplay semantics.

Required reading:
- 03_SHIP_SIMULATION_AND_DAMAGE.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Benchmark the standard ladder:
- 1v1,
- 5v5,
- 20v20,
- 50v50,
- 100+ stress.

Report:
- simulation time per tick by subsystem,
- render frame time,
- allocations and memory,
- event volume,
- replay size,
- captain/runtime cost,
- worst-percentile behavior.

Propose optimizations in order of lowest semantic risk. Require evidence before Rust/WASM migration and document determinism effects.
```

# Research and evaluation tasks

## Prompt: Prior-art researcher

```text
[UNIVERSAL PREAMBLE]

Task: Research [specific mechanic] across relevant games and technical systems.

Required reading:
- 16_PRIOR_ART_AND_REFERENCES.md
- relevant design files for the mechanic.

Use current primary sources and captured gameplay where necessary. Date all sources and distinguish direct observation, official claims, and inference.

For every reference answer:
1. player decision,
2. information presented,
3. automation boundary,
4. failure legibility,
5. scaling behavior,
6. tedious or brittle aspects,
7. compatibility/conflict with our foundations,
8. a concrete experiment rather than a recommendation by analogy.

Do not return a generic list of games.
```

## Prompt: Playtest analyst

```text
[UNIVERSAL PREAMBLE]

Task: Analyze playtest data for [build/scenario].

Required reading:
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 14_DECISIONS_AND_OPEN_QUESTIONS.md
- design files for tested mechanics.

Inputs:
- telemetry,
- recordings,
- player comments,
- scenario/build version,
- intended hypotheses.

Deliver:
- behavioral findings,
- comprehension findings,
- preference findings,
- technical findings,
- conflicting evidence,
- failure clusters,
- recommendation by decision status,
- proposed next experiment,
- draft decision-log update only when evidence crosses the promotion threshold.

Do not over-weight verbal preference when behavior contradicts it.
```

## Prompt: Security reviewer

```text
[UNIVERSAL PREAMBLE]

Task: Threat-model and review [captain runtime / MCP adapter / multiplayer authority / mod system].

Required reading:
- 06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md
- 07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md
- 08_CAPTAIN_SDK_DOCTRINE_AND_AI_EXECUTION.md
- 09_MCP_EXTERNAL_AGENT_AND_SECURITY.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 15_CANONICAL_TYPESCRIPT_CONTRACTS.md

Cover:
- authority escalation,
- observation leakage,
- prompt injection,
- malicious captain code,
- resource exhaustion,
- replay/save tampering,
- tool confusion,
- session hijacking,
- idempotency/replay attacks,
- supply-chain and mod risks,
- competitive integrity.

Deliver prioritized findings, exploit path, impact, proposed mitigation, tests, and residual risk. Preserve usability through scoped permissions and previews rather than assuming total trust or disabling integration.
```

# Product synthesis tasks

## Prompt: Vertical-slice producer

```text
[UNIVERSAL PREAMBLE]

Task: Turn the PoC design into an executable milestone backlog without expanding deferred scope.

Required reading:
- 02_GAMEPLAY_MODES_AND_CORE_LOOPS.md
- 10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md
- 12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md
- 13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md
- 14_DECISIONS_AND_OPEN_QUESTIONS.md

Deliver:
- dependency-ordered milestones,
- vertical slices rather than component silos,
- acceptance tests tied to hypotheses,
- content budget,
- technical risk spikes,
- cut list,
- owner/agent interfaces,
- definition of done for the final set piece.

Do not schedule a full campaign, large art catalog, or broad multiplayer before the core loops pass their experiments.
```

## Prompt: Design critic / red team

```text
[UNIVERSAL PREAMBLE]

Task: Red-team the design without discarding its identity.

Read the full pack.

Identify:
- contradictions among documents,
- mechanics likely to become tedious,
- hidden assumptions about AI quality,
- performance cliffs,
- permission/UX complexity,
- balance degeneracy,
- places where “emergence” merely hides missing rules,
- features that do not reinforce the core loop,
- strongest simpler alternative.

For each issue provide:
- exact cited design statement,
- concrete failure scenario,
- severity and likelihood,
- smallest experiment that would resolve uncertainty,
- mitigation preserving the foundations when possible.

Do not reopen foundations based only on taste or convention.
```

## Prompt: Documentation reconciler

```text
[UNIVERSAL PREAMBLE]

Task: Reconcile new decisions or implementation findings back into this design pack.

Inputs:
- current pack,
- changed code/artifacts,
- playtest/research evidence,
- decision notes.

Deliver:
- contradictions found,
- exact files/sections requiring changes,
- revised text,
- decision-log additions,
- contract/schema migration notes,
- glossary updates,
- source/reference updates with dates,
- changelog summary.

Preserve historical decision rationale. Do not silently convert experiments into foundations.
```

# Required output format for future agents

Use this template unless the task requires a stronger artifact:

```markdown
# Result

## Files read

## Scope and assumptions

## Findings or implementation

## Proposed decisions

| Decision | Status | Evidence | Affected files/contracts |
|---|---|---|---|

## Risks and failure cases

## Tests and evidence

## Decision-log delta

## Artifacts changed

## Remaining uncertainties
```
