# IRON CHOIR v0.15 · The First Command

Read [AGENTS.md](AGENTS.md), [release notes](RELEASE_NOTES.md), [decisions](docs/DECISIONS.md), [verification](docs/VERIFICATION.md) and [the tour study](docs/playtests/2026-12-11-first-command.md). [Keystone](docs/archive/v0.14/HANDOFF.md) remains the simulation foundation.

## Where to work

- `src/core/first-command.ts` composes encounters, including mission damage and the fleet budget. Keep the tour separate from sandbox scenario IDs.
- `src/core/expedition.ts` owns checkpoints, fittings, armor salvage and repair commitments. Each mission creates a fresh world. Only flagship plate fractions, loadout choices, spare kits, winning times and the previous attempt carry between screens.
- `src/core/action-review.ts` records observable milestones. It groups friendly fragments by starting root. Times are sampled. Use the detailed telemetry for individual events.
- `src/web/command-tour.ts` owns the UI and versioned local save. `main.ts` drives ticks and stops at the first declared result. Use `deploy()` for reproductions, since the underlying sandbox configuration omits yard wear and mission-specific damage.
- `src/core/navigation.ts` handles anchor/escort separation. Preserve braking, collision geometry and actual closing-speed checks.

## Next playtest

Watch someone start without instructions. Record the first order, whether they know when the captain is in charge, and what they expect from their first refit. Capture the finale retry and ask which event led them to change their fleet. A player may finish the first battles without intervening. Pay attention to whether these openings invite a useful experiment.

For a bug, save the Report JSON, the build, first-command checkpoint, mission, tick, orders, expectation and observed outcome. Browser storage is local, file persistence varies, and concurrent tabs share the same origin. Keep the study’s synthetic transition checks separate from natural outcomes. Run the [testing guide](docs/TESTING.md) before shipping.
