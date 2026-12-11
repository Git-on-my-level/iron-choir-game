# IRON CHOIR v0.16 · Blackwake

Start with [AGENTS.md](AGENTS.md), [player feedback](docs/playtests/2026-12-11-v015-player-feedback.md), [decisions](docs/DECISIONS.md), [trials](docs/playtests/2026-12-11-blackwake.md) and [verification](docs/VERIFICATION.md). Keep [Keystone](docs/archive/v0.14/HANDOFF.md) and [The First Command](docs/archive/v0.15/HANDOFF.md) available for comparisons.

## Where to work

- `src/core/blackwake.ts` composes the fleets, geography and deployments. `src/core/scenarios.ts` evaluates objectives. Keep both phases in one world. Count distinct roots in the convoy ring.
- `src/web/campaign.ts` owns the deployment screen and local best win. `src/web/command-tour.ts` hosts both kinds of sortie. Only training uses the expedition checkpoint, armor, repair kits and fitting budget.
- `src/web/order-preview.ts` reads player intents and reported contacts. `src/web/tactical-hud.ts` reconciles the selected ships with the accepted orders. Preserve independent authority channels.
- `src/core/tactical-planner.ts` and `navigation.ts` translate orders to physical requests. Check observed sweep, orientation and weapons use before changing guidance.
- `src/web/aftermath.ts` advances display copies after a result. Keep the checkpoint and final tick independent of frame rate and the player's decision to open the report.

## Next human playtest

Watch the first attempt without prescribing a deployment. Record where the player thinks each ship will go before pressing Space. Compare that prediction to the first few seconds, especially after replacing a group order. At capture, check whether the player notices the phase change, knows how to select two ships and can see the beacon. Ask what they would change on retry and why.

For a bug, save the Report JSON, release, plan, tick, orders and expected outcome. Reproduce with `buildBlackwake(plan)` or the expedition's `deploy()`. The underlying sandbox preset alone cannot reconstruct a mission. See [testing](docs/TESTING.md).
