# Prototype Experiments and Metrics

## Why prototype by risk

The concept contains several attractive systems that could each become expensive before they are fun. Development should proceed by reducing the largest design and architecture risks, not by building content in campaign order.

The highest-risk assumptions are:

1. high-level intent can feel expressive and trustworthy,
2. ship engineering can be deep without burdensome construction,
3. physical damage can be complex yet legible,
4. arbitrary multi-agent delegation can remain controllable,
5. fog of war can enrich agents rather than merely starve them,
6. the same simulation can support intimate control and large battles,
7. external agents can add fun without becoming a latency or security dependency.

## Evidence categories

Use four types of evidence:

- **Behavioral:** what players actually do.
- **Comprehension:** what players can correctly explain.
- **Preference:** what players report enjoying or disliking.
- **Technical:** performance, determinism, error, and reliability measurements.

Do not promote a hypothesis to a foundation based only on stated preference.

## Experiment A — Command expressiveness

### Question

Can players communicate tactical intent faster and more naturally than per-unit micro while predicting what ships will attempt?

### Minimal setup

- rectangles or simple ship sprites,
- movement and facing,
- a few threat types,
- protect, intercept, hold, withdraw, and maintain-range goals,
- visible intent preview,
- deterministic captain planner.

### Scenarios

1. protect a moving carrier against attackers from two directions,
2. keep artillery outside an enemy threat envelope,
3. withdraw damaged ships while healthy ships cover them,
4. attack from two directions without crossing a hazardous region.

### Measures

- time from scenario start to complete command plan,
- number of low-level corrections,
- command cancellation/reissue rate,
- difference between predicted and actual interpretation,
- percentage of players who can explain why a unit moved as it did,
- frequency with which players choose intent commands over waypoint micro.

### Success signal

Players use persistent intents for most group behavior and reserve micro for exceptional moments.

### Failure signal

Players repeatedly cancel high-level orders, distrust them, or revert to selecting every ship.

### Likely pivots

- reduce goal catalog,
- improve previews,
- expose stronger constraints,
- separate mission assignment from tactical method,
- make captain execution more deterministic,
- add visual intent geometry.

## Experiment B — Ship engineering tradeoffs

### Question

Can a small module set create multiple viable designs whose advantages arise from mass, power, geometry, and topology rather than arbitrary class bonuses?

### Minimal setup

One hull template with configurable:

- armor by zone,
- two engine choices,
- reactor/capacitor choices,
- three weapon families,
- shield and sensor options,
- a constrained internal layout.

### Scenarios

- duel at open range,
- chase/escape,
- missile defense,
- frontal assault,
- flanking attack,
- damage endurance.

### Measures

- design diversity among players given the same objective,
- number of viable Pareto tradeoffs,
- ability to predict effects before testing,
- gap between stock and optimized designs,
- frequency of dominant configurations,
- recurrence of understandable failure modes.

### Success signal

Players produce different working solutions and can articulate what each sacrifices.

### Failure signal

One configuration dominates across scenarios, or results are determined by obscure formulas rather than visible construction.

### Likely pivots

- strengthen conserved budgets,
- adjust power-to-mass effects,
- reduce redundant stats,
- make weapon geometry more important,
- change template constraints,
- remove modules that do not create decisions.

## Experiment C — Damage legibility

### Question

Can ships contain many damaged parts while players understand the important causal chains?

### Minimal setup

- local armor and structure,
- engines,
- reactor and power path,
- weapons,
- shield emitters,
- event log and causal inspector.

### Scripted and unscripted tests

- engine mount destroyed directly,
- power bus severed while engine survives,
- one-sided maneuvering loss,
- shield hole created,
- weapon isolated from power,
- ship split into connected components.

### Measures

- time to correctly identify why a capability was lost,
- accuracy of player diagnosis,
- number of UI layers opened,
- whether players can propose a useful response,
- proportion of damage events that look surprising but explainable versus random.

### Success signal

A player can identify the functional consequence immediately and inspect the physical reason within seconds.

### Failure signal

The simulation is technically rich but players perceive it as arbitrary health loss.

### Likely pivots

- improve derived capability summaries,
- simplify network topology,
- exaggerate visual effects,
- reduce component granularity,
- aggregate mundane armor pieces while retaining local geometry.

## Experiment D — Power as the central tactical resource

### Question

Does reallocating power create consequential decisions in design and battle without becoming repetitive meter management?

### Scenarios

- normal operation at full supply,
- one generator lost,
- temporary weapon overcharge,
- escape under fire,
- sensors and communications competing with combat systems,
- capacitor burst followed by recovery.

### Measures

- number of meaningful posture changes,
- decision diversity,
- comprehension of unmet demand,
- whether players use presets or detailed allocation,
- whether power choices change outcomes,
- attention cost during large battles.

### Success signal

Power creates moments of identity—attack, survive, escape, see—without requiring constant per-ship adjustment.

### Failure signal

Optimal play is repetitive slider manipulation or power decisions rarely matter.

### Likely pivots

- move most decisions into posture policies,
- make allocation event-driven,
- increase capacitor/overdrive importance,
- reduce the number of simultaneous consumers,
- delegate per-ship allocation by default.

## Experiment E — Flexible multi-agent control

### Question

Can zero, one, or many actors share control through permissions and channels without unpredictable conflict?

### Configurations

1. human only,
2. one agent controls all non-manual actions,
3. agents split by subject group,
4. agents split by control channel,
5. hierarchy formed through delegation,
6. overlapping shared authority,
7. advisory agents only,
8. hundreds of lightweight per-ship actors in headless stress tests.

### Measures

- unauthorized-action rejection accuracy,
- conflict frequency by configuration,
- time to understand who controls a unit,
- time to revoke or override authority,
- number of hidden control fights,
- duplicated or contradictory orders,
- event/audit volume and usefulness.

### Success signal

Players create different command organizations and can explain control at any point.

### Failure signal

The permission system becomes more difficult than simply assigning fixed roles, or control conflicts remain invisible.

### Likely pivots

- simplify channels,
- add ownership presets,
- make leases more explicit,
- require advisory mode for overlapping grants,
- improve control graph visualization.

## Experiment F — Fog of war and information hierarchy

### Question

Does uncertain, permission-scoped information generate meaningful scouting, communication, and deception decisions?

### Scenarios

- long-range uncertain contacts,
- relay ship enabling a distant squadron,
- jammer degrading classification,
- communication break isolating an agent,
- decoy producing plausible but inconsistent observations,
- two actors with different observation scopes.

### Measures

- frequency and value of scouting commands,
- decisions changed by track confidence,
- false certainty errors,
- communication-relay value,
- player understanding of source and staleness,
- agent behavior when data is incomplete.

### Success signal

Players protect sensors and relays, reason about uncertainty, and make different decisions from different information sets.

### Failure signal

Fog is perceived as arbitrary concealment or agents secretly rely on authoritative state.

### Likely pivots

- reduce uncertainty dimensions,
- improve track-source UI,
- use bounded position envelopes,
- create stronger information objectives,
- simplify communication topology.

## Experiment G — External agent workflow

### Question

Can an external agent such as Claude Code meaningfully assist or command without needing high-frequency access or excessive context?

### Required tasks

- inspect the active battle,
- diagnose a recurring loss,
- issue a squadron intent,
- modify doctrine,
- run a headless comparison,
- request a bounded permission grant,
- receive event summaries rather than full state dumps.

### Measures

- tool calls per useful action,
- context volume,
- command validation failure rate,
- latency tolerated at command timescale,
- proportion of agent actions requiring correction,
- security prompts and permission-denial clarity,
- player-rated usefulness versus distraction.

### Success signal

An agent can act as a useful delegated commander or engineer while the real-time simulation remains independent.

### Failure signal

The agent requires raw frame-level state, constantly interrupts, or issues broad dangerous commands that are difficult to audit.

### Likely pivots

- expose stronger summaries,
- improve semantic tools,
- introduce plan/propose/commit phases,
- narrow default permissions,
- add simulation-specific analysis resources.

## Experiment H — Scale and spectacle

### Question

Does increasing ship count amplify the emotional impact rather than collapse into noise?

### Test ladder

- 1 versus 1,
- 5 versus 5,
- 20 versus 20,
- 50 versus 50,
- 100+ stress scenario.

### Measures

- simulation milliseconds per tick,
- render frame time,
- event volume,
- command legibility,
- ability to identify major turning points,
- number of individually memorable events,
- player use of zoom levels,
- perceived scale and control.

### Success signal

Players can command the whole while recognizing important individual stories.

### Failure signal

Large battles become visual noise, performance requires removing core physicality, or high-level commands cannot summarize the action.

### Likely pivots

- level-of-detail simulation for dormant detail only when behavior-preserving,
- spatial event aggregation,
- stronger group summaries,
- reduced projectile count through analytic resolution for selected weapon classes,
- battle-size limits by platform,
- better cinematic event surfacing.

## Prototype sequence

This is an evidence sequence, not a calendar estimate.

### Stage 1 — Pure simulation kernel

- fixed tick,
- one physical ship representation,
- power, thrust, weapon, and damage primitives,
- headless deterministic tests.

Exit evidence: capability loss emerges from component/network damage.

### Stage 2 — One-ship command

- renderer,
- camera,
- heading/range/power controls,
- damage inspector,
- replay.

Exit evidence: one damaged ship is fun to command and understandable.

### Stage 3 — Small skirmish and captain contract

- multiple ships,
- deterministic captain API,
- target and movement goals,
- doctrine presets.

Exit evidence: autonomous behavior is useful and inspectable.

### Stage 4 — Intent and group command

- persistent missions,
- formations,
- command channels,
- manual leases.

Exit evidence: 5–20 ships are easier and more expressive through intent than micro alone.

### Stage 5 — Permissions and multi-agent

- actors, grants, delegation, arbitration,
- built-in test actors,
- control graph and audit trail.

Exit evidence: multiple control organizations are possible without hidden conflict.

### Stage 6 — Information simulation

- sensors, tracks, sharing, communication, jamming,
- observation-scoped SDK and tools.

Exit evidence: information changes tactics and no agent uses hidden state.

### Stage 7 — MCP and design automation

- local or remote MCP adapter,
- inspect/order/simulate/edit-doctrine tools,
- external-agent security flow.

Exit evidence: a real external agent can productively participate through bounded tools.

### Stage 8 — Fleet scale and tutorial set piece

- larger battle,
- environmental geometry,
- continuous zoom,
- hero intervention,
- tutorial sequence.

Exit evidence: the product promise is present in one coherent experience.

## Technical benchmarks

Exact targets should be platform-tested, but record at minimum:

- fixed-tick frequency,
- simulation time per tick by ship/part/projectile count,
- memory per ship and per component,
- event-log throughput,
- replay size,
- state snapshot size,
- captain execution budget and violations,
- MCP observation payload size,
- render CPU/GPU frame time,
- deterministic replay mismatch rate,
- save/load round-trip integrity.

Use percentile measurements, not only averages.

## Playtest instrumentation

Capture:

- commands issued and source surface,
- interpretation previews accepted/edited/cancelled,
- manual intervention leases,
- zoom level over time,
- selected entities and inspection paths,
- power posture changes,
- delegation grants and revocations,
- agent tool calls and denials,
- ship design revisions,
- simulation reruns,
- replay scrub points,
- failure explanations chosen or written by players.

Instrumentation must not expose private external-agent prompts beyond what the player explicitly agrees to log.

## North-star behavioral metrics

These are directional rather than commercial KPIs:

- percentage of players who voluntarily revise and rerun a design,
- percentage who use both high-level command and manual intervention,
- percentage who can correctly explain a ship’s failure,
- diversity of valid ship configurations,
- diversity of delegation structures,
- frequency of meaningful post-battle inspection,
- ratio of intentional command changes to correction-of-misinterpretation changes,
- proportion of large-battle time spent at more than one zoom scale.

## Avoid vanity metrics

Do not mistake these for proof of fun:

- total model tokens consumed,
- number of agents connected,
- number of modules in the catalog,
- maximum theoretical ship count,
- lines of captain code,
- quantity of generated dialogue,
- realism of formulas without player comprehension,
- one spectacular scripted battle that cannot be iterated upon.

## Decision promotion rule

A provisional mechanic becomes a foundation only when:

1. the hypothesis and alternatives were written down,
2. a playable or measurable experiment was run,
3. results include behavioral and comprehension evidence,
4. technical costs are understood,
5. the decision and migration consequences are recorded in `14_DECISIONS_AND_OPEN_QUESTIONS.md`.
