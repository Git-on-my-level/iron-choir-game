# Known limitations and deliberate reductions — v0.2

## Playability and content

The tutorial is a guided checklist, not an authored campaign with persistence. Sandbox currency is not enforced. There is no purchase/salvage economy, ship capture, campaign progression, multiplayer, workshop, matchmaking, native application package or store integration. Ship art, sound and effects are procedural prototype assets. “IRON CHOIR” is a working title.

Autopilot now separates range keeping from orbit, smooths arrival/braking, and predicts local contacts. It remains approximate steering, not global path planning or trajectory optimization. It can still clump in crowds, overshoot when power/damage changes, chase fragments, or pursue a drifting target well outside the initial map. Some engagements may remain unresolved. There are no map-boundary retreat/surrender objectives yet. Scale presentation and battle duration need human tuning.

Possession is keyboard-oriented. Mobile layouts and basic touch gestures exist, but portrait-phone ergonomics, on-screen flight controls, accessibility and actual device GPU/thermal behavior need work. Use a desktop for the intended first playtest.

## Simulation

Forward/reverse/lateral movement and turning are aggregate approximations. We do not yet compute a force-at-position sum, center-of-mass changes for the main surviving body, a fully recentered main-body mass/inertia model or asymmetric thrust torque. Hull contact uses a surviving-cell convex envelope, SAT and an impulse/friction response with a scalar inertia estimate about the body origin. Concavities and internal holes are not exact collision geometry. Two movement substeps reduce, but do not universally prevent, tunneling. Conversion of dissipated contact energy to damage is a game constant, not a material model. Weapon/hull hits are physical cell tests. Weapons have no friendly fire; hull collisions do damage friendlies. One/two-cell detached groups become visual debris and stop contributing systems. Individual cells are not independent rigid bodies before a split.

Armor types, overheating, ammunition logistics, crew, life support, biological factions, variable resources, active repairs, towing and damage control are not implemented. Shields have four sectors rather than arbitrary overlapping geometry. Power topology has buses and islands but no conductor capacity/resistance model or general editable routing. Sensors/comms are simplified and physical commands do not yet propagate through a complete communications network.

A new system still requires typed code contributions; there is no fully generic runtime module/physics plugin loader. The benefit of emergent capabilities is avoiding centralized ship-condition enumerations, not promising that new mechanics require no code.

Sensor shading shows nominal reach, not target-dependent guaranteed visibility. Uncertainty rings are readable estimates, not calibrated probability contours. Contact snapshots no longer update from unseen motion/damage. Shield allocation to zero still immediately removes its active field; this power mechanic was not changed merely to smooth its graphics.

Collision balance is not established by mechanical invariants. Light ram energy is bounded and both hulls pay, but an equal-cost ram-versus-weapons study remains necessary. Secondary reactor explosions can exceed the primary kinetic budget. The collision range disables drives and weapons deliberately; use normal battles to judge avoidance and combat tradeoffs.

## Agents and authority

Scopes and channels overlap freely, but each actor has one delegation-provenance parent. A union of multiple incoming grants to one actor is not supported. The prototype caps actor records at 256. Tests cover 100 small scoped grants, not 100 simultaneous paid models or 100 full-fleet perception streams. Full snapshots are currently sent through the local bridge; large fleets with many broad observers can hit the 1.5 MB host payload limit. Prefer narrow scopes.

There is no bundled hosted/local LLM provider or voice recognition. The command box is an explicit grammar. Stock policies are deterministic, not deliberately weakened to market AI. Local delegated policies update slowly and cannot yet be edited visually as arbitrary behavior graphs.

Captain compilation in the game is syntax transpilation; it is not full semantic type checking. The separate strict checker covers source and checked-in examples. Only trusted packages should be installed. Watchdog/isolation tests do not certify safety against hostile JavaScript, resource attacks, browser flaws or information side channels. Do not enable untrusted code tournaments yet.

Custom policy scheduling and external agent arrival depend on wall time. Given the same seed, simulation version and accepted command ticks, the core is reproducible in the tested Node runtime; cross-browser/cross-CPU bitwise determinism is not certified. A model update can change external orders. Do not label a rerun with different agent timing a deterministic replay.

## Persistence, observability and networking

Telemetry export includes a starting scenario, bounded command log, observations and available counters. It is not a checkpoint, complete causal trace, or full replay: damage-lab edits, refits, actor lifecycle and custom-code execution timing are not all reconstructible. The in-memory event log is bounded to 500 records and command log to 20,000; old events can be dropped. There is no durable replay store or resume after page refresh. Resetting the battle resets actor credentials.

Only one graphical host session should use a given local server. Keep it open; observations become unavailable after six seconds without host updates. Hidden/background browser tabs may throttle or pause simulation. The host URL contains a powerful private control token; only scoped actor tokens belong in agent configurations. The bridge binds to loopback and is not suitable for public exposure, remote multiplayer or cloud hosting without a separate security/authority architecture.

MCP lifecycle/tools/resources and the bridge were tested with real local subprocesses, and the browser game was separately smoke-tested. No actual Claude Code model session, Safari, Firefox, physical phone, desktop installer or production-hosted endpoint was validated. The adapter is deliberately pinned to supported protocol versions rather than claiming it follows all future MCP features.
