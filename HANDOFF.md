# IRON CHOIR v0.17 · Drift

Start with [AGENTS.md](AGENTS.md), [decisions](docs/DECISIONS.md), [feedback and trials](docs/playtests/2026-12-11-drift.md), [verification](docs/VERIFICATION.md) and the [previous handoff](docs/archive/v0.16/HANDOFF.md). Keep the v0.14 architecture contracts. The explicit request for an outer hazard supersedes the earlier assumption that all space beyond the rocks stays safe.

## Where to work

- Use [Shipyard](docs/SHIPYARD.md) to fit and compare designs on stock hulls. See [Drift](docs/DRIFT_PACK.md) for new content and [extension guide](docs/EXTENDING.md) for authored mechanics.
- Look in `ai-capabilities.ts`, `tactical-planner.ts`, `engagement-motion.ts` and `navigation.ts` for reach, reported surfaces and traffic. Inspect the requested velocity alongside actual velocity and damage receipts. Do not infer contact from two overlapping circles.
- `carriers.ts` owns the launch corridor. `traffic.ts` identifies active departures. `asteroids.ts` and `drift.ts` own breakage and exposure. Preserve the shared structural commit and existing damage path.
- Keep individual flight commands separate from targeting. A rock order comes through `issue()` and expires on fracture. `web/outskirts.ts` draws the environmental warning. `web/panels.ts` owns the Foundry comparison.

## Next human playtest

Watch a fresh player pick a hull and predict its opening before using the numbers. Compare piloting The Narrows with commanding Breakwater. Which opening feels worth repeating? Can the player read a charged shot, a lost shield sector and a blocked deck? Record the build, mode, seed, visibility, design, orders and tick with the Report JSON. Prioritize matched-cost trials across seeds, real launch losses in traffic and readable counters before another large content batch.
