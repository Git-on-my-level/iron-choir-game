# Captain SDK, Doctrine, and AI Execution

## Decision

Use a real TypeScript SDK as the advanced behavior interface. Do not invent a full custom programming language for v0.

Provide three authoring surfaces over the same captain contract:

1. **Presets and UI controls** for normal players.
2. **Declarative doctrine configuration** for inspectability, sharing, and common behavior.
3. **TypeScript captain code** for arbitrary logic and external agent editing.

An LLM can author or revise both doctrine and TypeScript.

## Execution layers

```text
Human / external strategic agent
        ↓  event-driven; seconds to minutes
Mission and intent planning
        ↓  on order or major event
Captain policy
        ↓  provisional target: 2–5 Hz
Deterministic tactical controller
        ↓  provisional target: 30–60 Hz
Physics, weapons, damage, and resource simulation
```

Exact rates are experimental. The separation is foundational.

## Captain responsibility

A captain chooses tactical behavior such as:

- desired position/velocity/facing or relation,
- target and capability priority,
- engagement and pursuit posture,
- power posture and reserve policy,
- formation adherence,
- local response to damage and hazards,
- when to request clarification or support.

A captain does not normally:

- set individual thruster forces,
- calculate collision impulses,
- aim every turret frame,
- directly mutate module state,
- access hidden world state,
- call arbitrary network or filesystem APIs.

An advanced low-level “pilot league” can be explored later as a separate sandbox contract if desired.

## Declarative doctrine

Doctrine covers common policies without code.

Illustrative shape:

```yaml
name: Knife Fighter
engagement:
  preferredRangeMeters: [250, 500]
  targetPriority:
    - probable_bomber
    - artillery
    - fighter
  capabilityPriority:
    - propulsion
    - weapons
  pursuit:
    maxDistanceFromAnchorMeters: 2200
    allowAgainstCrippledTarget: true
power:
  approach:
    engines: 0.50
    shields: 0.30
    weapons: 0.20
  firing:
    engines: 0.20
    shields: 0.25
    weapons: 0.55
  withdrawal:
    engines: 0.65
    shields: 0.35
    weapons: 0.00
risk:
  retreatWhen:
    ownSurvivalEstimateBelow: 0.22
    propulsionCapabilityBelow: 0.30
formation:
  adherence: 0.55
  maxSeparationMeters: 1800
```

This is a schema, not a bespoke language with loops and syntax.

## TypeScript captain contract

Illustrative API:

```ts
export interface CaptainModule {
  metadata: CaptainMetadata;
  decide(context: CaptainContext): CaptainDecision;
}

export interface CaptainDecision {
  tacticalGoal?: TacticalGoal;
  targetPreference?: TargetPreference;
  powerPosture?: PowerPosture;
  weaponPolicy?: WeaponPolicy;
  request?: CommandRequest;
  trace?: DecisionTrace;
}
```

The exact contracts are expanded in `15_CANONICAL_TYPESCRIPT_CONTRACTS.md`.

## Captain context

The context contains observations, not authoritative truth:

- own-ship capability summary and selected detailed telemetry,
- active intents and constraints,
- authorized allied state,
- local and shared contact tracks,
- environment and hazards,
- current formation relation,
- recent events,
- deterministic clock/tick and seeded random source,
- SDK helper functions.

It does not contain:

- hidden enemy module health,
- exact undetected positions,
- unrestricted global state,
- browser APIs,
- wall-clock time,
- nondeterministic randomness.

## Determinism

For reliable replays and testing:

- captain inputs are deterministic for a given recorded battle,
- captain code receives a seeded RNG from the SDK,
- no network, filesystem, system time, or ambient randomness,
- execution result and timeout behavior are recorded,
- external-agent outputs are recorded as commands rather than regenerated during replay.

A live learned model may be nondeterministic. Its chosen structured decision is captured in the event log so the battle can still replay.

## Sandboxing

### Browser prototype

Provisional path:

- compile TypeScript to a restricted JavaScript bundle,
- execute in a dedicated Web Worker,
- expose only serialized context and validated decisions,
- enforce wall-time and message-size limits,
- terminate and fall back on timeout or invalid output.

A Web Worker is process separation for responsiveness, not a complete hostile-code security boundary.

### Stronger isolation for shared/multiplayer code

Evaluate:

- embedded restricted JavaScript runtimes such as QuickJS compiled to WASM,
- instruction/fuel limits,
- memory limits,
- no host capabilities except explicit SDK functions,
- signed or content-addressed packages,
- server-side validation and execution for competitive modes.

Do not execute arbitrary Workshop code in the authoritative server or main UI context.

## Resource budgets

Captain packages should have explicit budgets:

- maximum CPU/instruction time per decision,
- maximum memory,
- maximum serialized state size,
- maximum decision frequency,
- maximum persistent private state,
- maximum log/trace output.

These limits are part of game fairness and scalability.

## Captain memory

A captain may hold small deterministic internal state, for example:

- chosen flank direction,
- previous target,
- phase of a maneuver,
- cooldown on changing posture,
- local estimates accumulated from observations.

State must be serializable for save, replay, migration, and headless simulation.

Long-term fleet or campaign memory belongs in a different agent layer, not the per-tick captain contract.

## Stock behavior

The game must ship competent deterministic captains so it remains playable offline and without programming.

Initial presets:

- balanced line ship,
- aggressive interceptor,
- defensive escort,
- cautious artillery,
- missile kiter,
- scout/spotter,
- hold-position battery,
- emergency fallback.

Presets should use the same public doctrine/SDK capabilities where practical.

## LLM role

LLMs are well suited to:

- interpret natural-language orders,
- generate or edit doctrine,
- generate or edit TypeScript captain code,
- explain telemetry,
- propose experiments,
- compare simulation results,
- command at event timescales.

LLMs should not be required to:

- steer every ship every frame,
- resolve physics,
- provide deterministic replays,
- keep a disconnected ship functional.

## Optional fast decision models

A Jev-like typed decision model may eventually be useful for bounded tactical choices, such as selecting among legal maneuvers or power postures from structured state.

Treat this as an optional backend behind a stable `DecisionEngine` interface. Jev was newly introduced in September 2026 and public claims should not be treated as independent proof of game suitability. Benchmark latency, cost, calibration, determinism, and quality against deterministic policies and local models before adoption.

## Decision trace

Captains should return a bounded, structured trace:

```ts
{
  selected: "flank_left",
  factors: [
    { key: "target_port_armor_exposed", contribution: 0.42 },
    { key: "friendly_support_nearby", contribution: 0.21 },
    { key: "missile_threat", contribution: -0.18 }
  ],
  constraints: [
    { key: "max_anchor_distance", satisfied: true }
  ]
}
```

This is not hidden chain-of-thought. It is declared game telemetry used for debugging and presentation.

## Behavior testing lab

Players and agents can run:

- one-versus-one matchups,
- escort scenarios,
- missile-defense scenarios,
- pursuit/escape tests,
- damaged-ship tests,
- fog-of-war ambushes,
- repeated seeded fleet battles.

Compare revisions on:

- objective success,
- survival,
- damage and capability loss,
- formation cohesion,
- power efficiency,
- ammunition use,
- command violations,
- common failure events.

## Sharing and competitions

A shareable behavior package includes:

- metadata and version,
- doctrine config,
- optional code bundle,
- SDK/protocol version,
- required capabilities,
- content hash,
- declared resource budget,
- test results or compatible benchmark IDs.

Possible community modes:

- fixed ship, submit captain,
- fixed budget, submit ship plus captain,
- fleet doctrine tournaments,
- human-plus-agent cooperative challenges,
- asynchronous challenge battles with recorded command streams.

The game should make the intelligence an asset that can be inspected, forked, benchmarked, and discussed.
