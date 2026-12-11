# IRON CHOIR — agent working contract, v0.14

Read [HANDOFF.md](HANDOFF.md), [implementation map](docs/IMPLEMENTATION.md), [extension recipes](docs/EXTENDING.md), [limits](docs/KNOWN_LIMITATIONS.md), and [current evidence](docs/VERIFICATION.md). Historical design intent is not an implemented feature list. Previous AGENTS files are archived; this is the current entry point.

## Mission and scope

Playtest, polish and expand the existing combat game. Prefer small, observable changes with a regression fixture. Do not replace the engine, create a new physics DSL, or introduce a campaign/economy/multiplayer/backend before the current combat loop has been assessed. Preserve the offline artifact and the source-to-build relationship.

## Non-negotiable simulation contracts

1. **Physical truth, not class bonuses.** Surviving material defines collisions, shots, picking, propulsion, shielding, and damage. A bounding circle/convex hull is broad phase, not a replacement for holes. Ship names may choose construction recipes; they may not grant invisible combat outcomes.
2. **Distinct dependency graphs.** Structural connectivity, electrical islands, and neural control are different. Loss of guns, engines, sensing or brain control must remove the corresponding capability without magically deleting the body. A moving wreck can still collide or be used kinetically.
3. **Conserve resources and identity.** A real part has one `(root, id)` owner. Capacitor energy is MJ; local discharge is MW × seconds. Finite blast budgets, repair stock, craft inventory, biomass and surge reserve may not be duplicated by splits or reconstruction. Tiny mundane debris can intentionally become cosmetic dust; do not claim continuous mass-conserving soft-body physics.
4. **Living durability has three layers.** Intrinsic mending repairs surviving controlled tissue, rechargeable gland work enables bursts, and finite carried biomass supplies missing anatomy. Destroyed brains do not regrow; new storage organs begin empty. Brainless fragments cannot pulse, heal, sense, thrust or shoot. They still have mass and momentum.
5. **One intent pathway.** Ordinary UI, text, worker and external commands go through `issue()`. Canonical shape validation comes before authority/target checks and mutation. Movement, targeting, power and doctrine are separate rights. Subdelegation cannot amplify authority. Releasing one actor's movement must not erase another actor's orders.
6. **Intent is not execution.** Captains choose roles, commitment, progress, station/heading/velocity and power requests. Actual forces, work, shots and healing come from ordinary physical systems. Installed, connected and currently supplied weapons are not synonymous. A cooldown or low weapon slider is not disarmament.
7. **Observation is the enemy-intelligence boundary.** Captains use `Contact`/`Observation`, not hidden enemy positions, inventories or live geometry. Public static charts are allowed; contact snapshots are dated and are stripped from public worker output. Open visibility applies symmetrically and leaving it clears privileged memory. Own-fleet coordination is not enemy omniscience.
8. **Fixed ticks and explicit lifecycles.** Use seeded `World.rng`, not `Math.random` or wall time for mechanics. Mutate through existing damage/construction/commit helpers. New `Ship` fields require a lifecycle decision in `lifecycle.ts`; do not resurrect `{...parent}` fragment construction. Root morphology is intentionally shared; captain plans/caches/leases are not.

`window.ironChoir.world` and Systems Lab are developer/player sandbox administration, not ordinary agent authority or a production security boundary. The local bridge is not a multiplayer authority service.

## Where to extend

| Change | Start here |
|---|---|
| Another level with existing rules | `core/operation-packs.ts`: typed map + metadata + fleet |
| Fitting or ship template | `core/content.ts`; explicit IDs in `types.ts`; shape construction only when genuinely new |
| Weapon behavior | `WeaponDefinition`, `weapon-primitives.ts`, `fire-control.ts`, shared firing/trace execution |
| Utility hardware | Typed part + physical placement + resource-phase execution + derived capability |
| Doctrine or emergency tactic | `ai-capabilities.ts`, `tactical-planner.ts`, behavior adapters; preserve authority |
| Damage, splits, topology | `ships.ts`, `lifecycle.ts`, `components.ts`, `regeneration.ts` |
| Public controls or reports | `commands.ts`, `permissions.ts`, `observation.ts`, `reporting.ts` |
| Presentation | `web/`; it must not become simulation truth |

Use [EXTENDING.md](docs/EXTENDING.md) for concrete recipes and required tests. Registries are typed authoring seams, not an arbitrary runtime mod loader. Some new categories still intentionally require union/constructor/UI changes.

## Mutation/cache checklist

For each new mutation, identify the affected **health revision**, **material topology**, **electrical graph**, **neural source/paths**, **spatial phase**, and **renderer/contact snapshot**. A health-sorted cache cannot stand in for current electrical/neural eligibility. `rebuildGrid()` rebuilds material geometry and invalidates static/power-derived state. Use `damagePart()`, split/commit helpers and `resolvePower()` rather than assigning `hp` in gameplay code. Direct assignments belong only to explicit fixtures/labs with appropriate rebuilding.

After any structural feature, run `assertWorld()` at committed boundaries in a headless fixture. This audits facts; it must not repair the world or run expensively inside every shipping frame. See the foundation document for resource units and cache owners.

## Workflow and acceptance

```sh
npm run build
npm run typecheck
npm run test:contracts
npm run check
```

The compiler is vendored. Browser setup is explicit: Python, `requirements-test.txt`, and an installed Chromium. Core-only is not full acceptance. Preserve actual Canvas ship/contact pixels and blank/missing-draw negative controls. `IC_BROWSER_MODE=managed` must remain `gate:false`; the pre-push hook rejects it. Do not remove failing tests to improve the count.

Before a release, also run source-only reproduction and at least the affected scenarios:

```sh
npm run verify:rebuild
npm run test:soak -- --seconds=60 --scenarios=ebbandrend,counterpoint --name=release-soak
```

Use `--mutate --repeat` separately for explicit damage tests. It must never be presented as an unmodified battle. Construction coverage is not firing/balance coverage. Count completed runs; mark wall-limited and failed cases. Preserve failing evidence and add the smallest regression fixture before a fix.

Record build/seed/tick, orders, expected versus actual behavior, observed captain reasons, physical capability, and a screenshot/report for playtest bugs. Test whether a refusal is an active player override, missing sensor report, destroyed hardware, or genuinely bad AI before changing a role score.

## Packaging

Never edit only `PLAY.html` or `dist/`. Build clean, keep `PLAY.html` identical to `dist/index.html`, rerun verification, and ship complete current source. Refresh `docs/VERIFICATION.md`, `RELEASE_NOTES.md`, `MANIFEST.json`, and current handoff. Retain old material under explicit history paths. Do not cite an old successful test as proof of modified code.

No guarantee of balanced fleets, ideal melee, perfect traffic, 10× late-battle performance, portable replay, Safari/Firefox/mobile support, or an actual model-client integration follows from the regression gate.
