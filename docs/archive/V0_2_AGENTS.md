# Agent handoff — IRON CHOIR

Read README.md, docs/POLISH_PASS_V0_2.md, docs/IMPLEMENTATION.md, docs/PROTOTYPE_FINDINGS.md, docs/KNOWN_LIMITATIONS.md, then docs/foundation/AGENTS.md and the relevant design files. The original design pack is intent; the source and implementation notes describe what actually exists in v0.2. Do not treat unimplemented foundation examples as shipped APIs.

## Preserve these foundations

No rigid agent officer classes. Control channels, unit scope, observation scope, priority, code-install permission, and delegation are separate. A parent cannot grant rights it lacks. Revocation must invalidate descendants and pending orders. Overlapping actors are legal; player movement leases must not erase persistent missions or unrelated channel orders.

Do not expose World to external agents or captain workers. They receive observations. Do not “fix” an AI's targeting by giving it hidden enemy health or exact current positions of stale contacts. Rendering debug/spectator views are explicit single-player administrative tools, not actor privileges.

Do not add `ship.state = CRIPPLED` or class-based combat bonuses. Derive capability from surviving parts, physical connectivity, available power, and hardware. Descriptions may be derived; the descriptions are not simulation inputs. Avoid making every new module require edits to a central ship-condition state machine.

Do not put hosted LLM calls in the physics loop. Zero-agent offline play must remain complete. MCP is an adapter, not the game protocol. A text parser must not be presented as an LLM, and generated analysis must not be presented as measured telemetry.

## Working protocol

1. State the behavior change and the invariant it preserves.
2. Add a focused regression test. Prefer deterministic small fixtures before large fleet runs.
3. Run `npm test`; use `node scripts/benchmark.cjs` for simulation changes and the optional browser suite for UI/runtime changes.
4. Rebuild the bundled PLAY.html. A source-only fix is not delivered to players who open the standalone file.
5. Update implementation/limitations/findings with the measured result. Preserve raw test results rather than inventing performance or win-rate claims.

The compiler is deliberately vendored for a reproducible offline build. Do not delete its license or redistribute system fonts. No project secrets or real user tokens belong in source or fixtures. Example tokens are clearly test-only.

## Known architectural compromises, not settled foundations

Each prototype actor has one delegation-provenance parent. Scopes overlap freely, but multiple incoming grants to the same actor are not implemented. The simulation runs on the browser main thread. Rendering uses Canvas 2D. Weapon mounts of a hull share one selected family. Large chunks are simulated bodies; one/two-cell fragments are visual debris. These are prototype reductions, not requirements for the final product.

Custom captain workers have bounded outputs and wall-time fallback, not cross-platform deterministic scheduling. Strict deterministic replay claims apply only to the core given the same accepted command ticks and simulation version. Report exports are not checkpoints and are not sufficient for full replay.

## v0.2 regression-sensitive behavior

Historical contact rendering must iterate reports, never be culled through hidden live bodies. Nominal sensor shading is not permission or a promise of detection. Engage keeps range; Orbit intentionally adds tangential velocity. Break-away controls movement without deleting other channels. Collision energy is reciprocal and limited by effective contact mass; overlap correction is non-damaging, friendly collisions are real, and visibility is not consulted by physical contacts. Primary crush and secondary reactor explosions are separate causes. Keep initial hulls and UI group destinations physically clear. Braking telemetry is nullable rather than non-finite JSON.

Run both optional browser suites for presentation changes. Collision constants, fade durations, and steering gains are provisional game tuning, not immutable foundations. Preserve the tests' invariants; update measured fixture expectations only with an explicit behavioral explanation.

## Most valuable next tasks

Playtest the new range/braking model and impact thresholds; run equal-cost ramming trials and jammed mixed-fleet navigation. Add per-intent accepted/running/blocked/satisfied/cancelled reporting. Profile repeated sensor-sharing/power work before a renderer rewrite. Establish cost-constrained fitting trials before adding heat. Add tests for movement under damaged thrust geometry. Validate an actual Claude Code session, physical mobile browsers, and reliable captain-runtime packaging on WebKit.
