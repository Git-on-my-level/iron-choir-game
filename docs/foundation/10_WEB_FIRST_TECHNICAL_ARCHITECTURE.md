# Web-First Technical Architecture

## Architecture goals

- Launch a playable web prototype quickly.
- Preserve a path to desktop, mobile, headless simulation, multiplayer, and tournaments.
- Support deterministic replays and accelerated simulation.
- Keep rendering, networking, agents, and model vendors outside the core simulation.
- Permit selective migration of performance-critical code to Rust/WASM without changing game semantics.

## Provisional monorepo

```text
/apps
  /web                 graphical browser client
  /headless            CLI simulation runner and benchmarks
  /server              authoritative hosted sessions and multiplayer
  /desktop             later Tauri shell
  /mobile              later platform shell or responsive client

/packages
  /sim-core            deterministic world step and systems
  /physics             collision, movement, projectile kernels
  /ship-model          hull, module, resource, capability calculations
  /protocol            versioned commands, observations, events
  /permissions         actors, grants, leases, validation
  /intent              normalization, arbitration, planning contracts
  /captain-sdk         public TypeScript types and helpers
  /captain-runtime     isolated execution adapters
  /content             hulls, modules, weapons, scenarios
  /replay              event log, snapshots, content hashes
  /telemetry           metrics, traces, after-action analysis
  /renderer-2d         battlefield renderer abstraction
  /ui                   reusable panels and command surfaces
  /mcp-adapter         MCP resources/tools over internal API
  /test-scenarios      deterministic fixtures and benchmarks
```

Names are provisional; dependency boundaries are the important choice.

## Core simulation constraints

`sim-core` must not depend on:

- DOM or browser globals,
- React or rendering libraries,
- network clients,
- MCP,
- wall-clock time,
- unseeded randomness,
- a particular storage backend,
- a particular model provider.

Core step shape:

```ts
nextWorld = stepWorld(previousWorld, acceptedCommands, fixedDelta, rngState);
```

The implementation can mutate internal data for performance; externally the result must remain deterministic and testable.

## Fixed timestep

Use a fixed simulation step. Rendering interpolates between states.

Benefits:

- reproducible tests,
- stable physics,
- replay from seed plus command log,
- headless acceleration,
- easier multiplayer authority,
- consistent captain tick scheduling.

Provisional starting point:

- simulation: 30 Hz,
- rendering: display refresh rate,
- captain decisions: 2–5 Hz or event-triggered,
- external strategic agents: event-driven with rate limits.

Profile and adjust rather than treating these as product promises.

## Deterministic event log and replays

A replay package records:

- initial world/scenario snapshot,
- content and protocol version hashes,
- random seed/state,
- accepted normalized commands and simulation tick,
- grant/lease changes,
- external model decisions as resolved outputs,
- captain package hashes,
- periodic snapshots for seeking and validation.

Replays should not call external models again.

This supports:

- after-action analysis,
- bug reproduction,
- tournament verification,
- asynchronous challenges,
- visual battle sharing,
- model/captain comparisons.

## Authoritative execution modes

### Local single-player

The browser or desktop app can run the authoritative simulation locally. External agents connect through a local or hosted bridge as available.

### Hosted session

The server runs the authoritative simulation. Browser/mobile/desktop clients render observations and submit commands.

### Multiplayer

The server validates permissions, captain packages, observation scopes, and commands. Clients never authoritatively mutate state.

The same protocol should cover all modes.

## Rendering

Provisional web stack:

- a GPU-accelerated 2D renderer such as PixiJS or a thin WebGL/WebGPU layer,
- React or another conventional UI framework for panels and editor surfaces,
- renderer reads presentation snapshots/events and never owns game state.

Why a custom 2D layer rather than a full general-purpose engine initially:

- top-down sprites, particles, lines, and overlays dominate,
- continuous strategic-to-tactical zoom is central,
- the simulation is custom and data-heavy,
- web integration and UI layering are important.

This is provisional and should be validated with a battle rendering spike.

## Data-oriented performance strategy

The target can reach tens of thousands of physical sections. Avoid updating every property of every section every frame.

Use event-driven or dirty recomputation:

- power graph updates only on topology, supply, demand, or policy change,
- structural connectivity updates when relevant sections/edges break,
- capability envelopes update when modules, mass, power, or topology change,
- sensor tracks update at sensor rates rather than physics rate,
- captain decisions update at low frequency or on major events,
- static hull sections use compact arrays,
- spatial broadphase uses grid/hash/BVH appropriate to 2D,
- projectiles and particles use pooled/batched storage,
- rendering uses level of detail and instancing/batching.

A generic ECS framework is optional. Favor clear data-oriented boundaries over framework ideology.

## Collision and damage optimization

Potential approach:

- broadphase against ship/chunk bounds,
- narrowphase against hull polygons or spatially indexed sections,
- traverse sections only along the projectile path or blast neighborhood,
- recompute chunk mass/inertia only after structural changes,
- keep visual debris separate from authoritative debris where possible,
- cap cosmetic fragment counts without removing meaningful structural chunks.

## Migration path to Rust/WASM

Start in TypeScript for iteration speed. Profile before migration.

Likely candidates if needed:

- collision and projectile traversal,
- structural connectivity,
- large-array physics integration,
- repeated headless simulation kernels.

Keep protocol and tests stable so TypeScript and WASM implementations can be compared against the same fixtures.

## Web, desktop, and mobile

### Web first

- Lowest-friction sharing and testing.
- Direct integration with browser UI and hosted sessions.
- PWA support can be explored.

### Desktop later

Tauri is a strong provisional option because it supports web frontends and desktop/mobile targets while permitting Rust sidecars and native integration. Desktop benefits include:

- local MCP bridge,
- file-based mods and captain packages,
- Steam integration,
- local high-performance simulation,
- native storage and updater,
- offline play.

Reference: https://tauri.app/start/

### Mobile later

The same responsive frontend can be packaged or served, but product scope may differ:

- command/spectator client first,
- design and after-action tools,
- cloud-session control,
- smaller sandbox battles locally,
- full local giant battles only if performance and UX justify it.

Tauri mobile or Capacitor can be evaluated when the web client is stable. References:

- https://tauri.app/distribute/
- https://capacitorjs.com/docs

Do not let mobile constraints weaken the desktop/web simulation design prematurely. Preserve protocol compatibility and adapt presentation.

## Networking

Use a transport-neutral internal API. Likely runtime transports:

- in-process calls for local sim,
- Web Worker messages for isolation,
- WebSocket for live hosted state/events,
- HTTP for setup, assets, and batch simulation,
- MCP transport in the adapter only.

Commands are small and semantic. Observations use snapshots plus deltas and cursors.

## Versioning

Version independently:

- simulation rules,
- content schema,
- command protocol,
- observation protocol,
- captain SDK,
- MCP adapter surface,
- replay format.

A replay or captain package declares compatible versions and content hashes.

## Modding boundary

Separate:

- **data mods:** hulls, modules, scenarios, effects, balance values,
- **behavior packages:** captains and planners in sandbox,
- **engine mods:** not required initially and potentially unsupported in hosted modes.

Data schemas should be documented and validated. Executable content receives stronger trust and sandbox controls.

## Testing strategy

### Unit and property tests

- power conservation and allocation,
- permission subset rules,
- command arbitration,
- capability derivation,
- collision/damage invariants,
- deterministic RNG and replay.

### Golden scenarios

- engine bank destroyed; weapons remain operational,
- power trunk severed; aft region isolates,
- ship splits; powered chunk continues,
- stale track causes miss or targeting rejection,
- manual lease overrides agent then returns control,
- parent grant revocation removes sub-grants,
- identical seed and command log reproduce hash.

### Performance benchmarks

- 50 ships × 100 sections,
- 100 ships × 200 sections,
- projectile-heavy barrage,
- missile/point-defense saturation,
- large structural breakup,
- 100 scoped agent/event subscribers,
- accelerated headless batch.

## Architecture rules

1. UI never mutates simulation directly.
2. MCP never bypasses the permission or observation layers.
3. Captain code never receives authoritative hidden state.
4. Model calls never block physics progression.
5. Replays store decisions, not prompts that must be rerun.
6. New modules contribute capabilities; they do not require global ship-state enums.
7. Every mutating command is validated, idempotent, and attributable.
8. Optimize measured hotspots, not speculative ones.
