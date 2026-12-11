# Findings from implementation and automated experiments

**Current release:** See [v0.4 findings](SCALE_AND_POWER_V0_4.md) and [current verification](VERIFICATION.md). The numbered sections below are historical v0.1 findings, not a current feature inventory.

**Historical v0.2 update:** [The first player-feedback polish pass](POLISH_PASS_V0_2.md) records contact memory, range/orbit control, reciprocal impacts, formation clearance, and remaining balance questions. The sections below preserve the original implementation findings; current measurements are in [VERIFICATION.md](VERIFICATION.md).

These findings come from running code, inspecting rendered UI, and testing invariants. They are not a substitute for human playtesting and do not establish that the balance or command feel is fun.

## 1. Sensor loss was too binary

Initial frigate runs could lose their sole sensor array early, then stop firing despite intact power and weapons. In some seeds both captains advanced to a search point and stalled. That contradicted the intended degraded-but-capable combat story.

Change made: position the main array less exposed in generated hulls; add short-range fire-control optics as a derived capability of surviving, powered weapons; retain dated local observations for reacquisition, without updating them from hidden truth. Dedicated sensor loss still substantially reduces reach. The regression test checks that sensing falls but does not automatically become zero.

Next experiment: is losing long-range precision/identification more fun than losing range alone? Do not solve this by bypassing fog for scripts.

## 2. “A gun exists” is not the same as “the ship can fight”

The first victory check counted physically mounted guns. A ship with all buses severed could then remain an offensive combatant forever despite having no usable power path. The opposite shortcut—count only present weapon allocation—would allow a momentary engine-power posture to declare defeat.

Change made: expose mounted weapon count, connected weapon count, and current supplied firepower separately. Battle resolution uses powered-path potential plus a generation/storage source, rather than a hard-coded ship condition. Tests cover bus loss and temporary zero weapon allocation.

The remaining limitation is explicit: the current elimination objective is a prototype capability heuristic, not a general mission-objective system. It does not mean that every surviving armed wreck is tactically reachable or that every opponent can finish a pursuit.

## 3. Splitting a hull is also a conservation event

A naïve copied fragment can accidentally inherit the parent's full shield charge or duplicate storage. This is particularly easy when a ship object is cloned during connected-component extraction.

Change made: parts/charges belong to exactly one physical component; remaining shield energy is redistributed across surviving emitter capacity and never multiplied. Tests check charge/part uniqueness and demonstrate two independently powered, armed sections after an appropriately placed cut. A centered cut will not guarantee two combatants: a section without guns should not gain guns.

## 4. Handoff semantics matter more than the number of AI roles

An early release implementation risked removing lower-priority agent missions alongside manual overrides. That makes possession feel like a destructive mode switch, rather than temporarily taking the helm.

Change made: release only the issuing actor's overrides. Manual movement setpoints coexist with its own persistent mission and expire independently. Tests verify handoff, overlap between movement/power specialists, revocation of descendants, and temporary doctrine restoration.

The next UX improvement should be a clear per-channel authority strip with “your order is accepted but suspended” feedback. We already show current movement/power owner and log the issuer; that is not yet a complete intent debugger.

## 5. Template fitting already makes topology inspectable

Generated armor/structure plus a small set of strategically meaningful systems is sufficient to show bus cuts, propulsion failure, independent fragments, and power tradeoffs. The player need not place 231 frigate cells individually to observe those effects.

The current fitting UI is intentionally shallow: one weapon family and one defensive fitting per hull, plus armor/reactor/engine sizing and redundant buses. It does not yet let players arrange arbitrary hardpoints, armor zones or individual bus routes. Those are the next authoring layer, not a reason to reintroduce mandatory tile-by-tile construction.

## 6. Unconstrained sandbox fitting is not balance validation

More armor clearly trades acceleration for survivability. Engines compete with weapon/shield demand. However, reactor density is often an obvious upgrade because there is no enforced campaign budget and its mass penalty is modest. Reference cost is shown, not spent.

Next test: equal-cost and equal-mass design leagues before adding a heat model. Measure whether smaller ships can win through standoff, flank access and acceleration, rather than granting a small-ship damage bonus. Expose unresolved trials as unresolved, not fractional wins invented by an analyzer.

The first duel was also accidentally asymmetric: one frigate had point defense while the other had shields, although both carried railguns. Matched-duel presets now use matching defenses. Fleet scenarios retain deliberate role/loadout differences.

## 7. Scale bottlenecks are observable, not hypothetical

The included benchmark measures the pure core after warmup with the same seed. The 36-ship scenario is comfortably below the 33.3 ms fixed-step budget on this build machine on average. The 120-ship case has much less margin and worse tail latency, even before rendering and workers. See the exact measured report; it is not a mobile/desktop hardware guarantee.

Likely next profiling targets: repeated power graph reconstruction, repeated contact sharing scans, allocations in spatial queries and role planners, then rendering. Grand battles are supported as a stress experiment, not certified production-scale performance. The browser currently shares simulation and rendering on its main thread.

## 8. A real adapter is more useful than a pretend language interface

The offline text box is a small grammar. It does not claim to understand unrestricted natural language. The external route really does carry MCP tools through token-scoped observations, queued commands, and game receipts. Integration tests prove authorization enforcement and state-changing orders through real subprocess/HTTP boundaries.

A real Claude Code client session, hosted account authentication, and a built-in voice/LLM interface remain unverified/unimplemented. The working next experiment is to connect an existing agent to a movement-only wing while a human possesses another ship. Observe latency, conflicts, verbosity, and whether the assistant actually improves command feel.

## 9. Hysteresis belongs in captain examples

A commander that retreats at exactly one threshold and re-engages immediately above it can chatter between decisions. The supplied `kite.ts` uses separate enter/exit shield thresholds and tiny explicit memory. This is a concrete example of debugging behavior as gameplay, without introducing simulated crew personalities or hidden stat bonuses.
