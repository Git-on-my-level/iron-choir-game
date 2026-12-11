# IRON CHOIR v0.14 — next-agent handoff

## Repository update · 2026-12-11

See [decisions](docs/DECISIONS.md), [paired command trials](docs/playtests/2026-12-11-orders.md) and [CI by revision](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml). The managed browser limitation below describes the original transfer environment. Keep the tagged release evidence distinct from fresh runs.

## Assignment

Playtest and polish the existing game, then build more levels, fittings and ships on the current foundation. Begin from this complete source package, not an older standalone HTML or an archived design document. Do not begin with another engine rewrite.

Read **AGENTS.md** for working contracts, **docs/IMPLEMENTATION.md** for ownership, **docs/EXTENDING.md** for recipes, and **docs/VERIFICATION.md** for exactly what was exercised. **docs/PLAYTEST_PLAN.md** gives a prioritized human/agent dogfood pass. The old broad design pack under `docs/foundation/` is long-term intent, not implemented behavior.

## Start

```sh
npm run build
npm run typecheck
npm run check
```

Node 20+; TypeScript is vendored. Browser setup, when needed, is explicit:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
```

Open `PLAY.html` locally and test the served artifact as well. This package's environment blocks file/localhost navigation; it used explicit managed Chromium rendering and retains `gate:false`. Certify normal navigation on your machine before shipping. Do not silently turn the managed exception into a passing normal gate.

## What this release changed

Canonical command/grant validation; explicit fragment ownership; bank-local discharge ceilings; one-use regenerative work budgets; dynamic neural eligibility in maintenance; typed operation IDs and build-time content checks; staged clean builds; source-only reproduction and negative build tests; optional invariant/seeded-soak tools; unified fog-limited diagnostic reporting; consistent release version metadata.

The roster and v0.13 tuning constants were retained. A depleted ship can behave differently because its old capacitor throughput was incorrect. The baseline probe demonstrated 101 MW from a sole charged 1 MW source plus an empty 100 MW bank; the regression now enforces 1 MW. Do not reintroduce that behavior as a balance fix.

## What remains yours to evaluate

Melee quality in difficult matchups, Myriarch commitment, understandable loss of capability, recovery cadence, hollow/solid fitted-cost balance, carrier transit/support, tender positioning, friendly traffic, clarity of controls and diagnostics, level pacing and late-battle performance. Existing tests establish particular contracts, not fun, competitive balance, universal 10× speed, or an optimal tactical planner.

Useful entry points: Ebb and Rend, First Hunger, Counterpoint, Many Hands, Second Nature, Twelve Little Suns, Glass and Iron, then larger station/endurance laboratories. Start at 1×, release explicit overrides when evaluating autonomous captains, and inspect actual hardware before changing AI scores.

## Reproduce and extend

```sh
npm run test:contracts
npm run verify:rebuild
npm run test:soak -- --seconds=60 --scenarios=ebbandrend,counterpoint,carrier,glassandiron --name=playtest-baseline
npm run test:soak -- --seconds=20 --scenarios=duel,ebbandrend --mutate --repeat --name=damage-baseline
```

The new operation recipe is validated in a temporary source-only build; adding a declarative encounter does not require editing the scenario union or simulation. Genuinely new module/weapon/behavior categories still need explicit typed construction/execution and lifecycle tests. This is extensible source, not a generic runtime plugin loader.

For every reported issue retain build/seed/tick, orders, observed reason/capability, expected versus actual result, relevant screenshot and diagnostic report. Preserve failures. Use `assertWorld()` only at committed boundaries in tests, not as a gameplay repair routine. State witnesses are diagnostic checksums, not save/resume or complete replay files.

## Deliverable discipline

Edit source; rebuild; keep `PLAY.html` and `dist/index.html` identical; run affected tests and the normal gate; update known issues and current evidence; deliver complete source with the playable file. Maintain the physical, information, resource and authority contracts in AGENTS.md. Historical reports are labeled history, never current proof.
