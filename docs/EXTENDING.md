# Extension cookbook · The Returning Call

The shortest correct change is preferred. First reuse an existing fitting, shape, weapon delivery or captain primitive. Types describe authoring inputs; physical hardware and shared execution determine the result. Do not make an effect true merely because a hull has a particular name.

For variants start with a [Shipyard recipe](SHIPYARD.md). To add reusable hulls, paired modules or a projectile profile, follow the [Drift pack](DRIFT_PACK.md). Then run a comparison and a trial before adding a scenario. Check hull connectivity, costs, power, line of fire and default behavior after damage.

## Crosswinds authoring

- Put alternate guardians in `src/core/voyage-guardians.ts`. Keep the marked root first and give each site a readable objective and counterplay. Check deployment clearance in both seats. `guardianLineup` reads the same choices as combat.
- Keep client gear and goals together in `voyage-contracts.ts`. Test eligibility on every starter, the qualifying action, a rejected action, saving mid-job and the single final payout. Keep the introductory reward distinct from the first hand when possible. A client ID is part of a saved journal.
- Use `voyage-arcs.ts` for radio calls and `voyage-routes.ts` for pre-departure recommendations. Preserve the existing seed mapping for old tickets. Archive text can read choices already made. Never infer a later answer in an earlier call.
- A drive is chosen from fitted capabilities in `abilities.ts`. Apply forces in `simulation.ts`, preserve the shared pilot input path, and make a lifecycle decision for a split hull. Combination parts belong in `hull-mods.ts` and ordinary construction. Test loss of a required system as well as the fresh ship.

## Add a voyage choice

Keep an exported 1.0 save with an unfinished run before changing the rules that produce a hand or choose a site. A save replays its decisions against those rules. Changing a table in place can invalidate a perfectly good pending choice. Preserve the existing generation for old tickets or explicitly version the new generation and test both. Treat authored identifiers as durable.

| Goal | Authoring path | What to prove |
| --- | --- | --- |
| New departure | Add a `Starter` in `src/core/voyage-fits.ts` using validated shipyard recipes. Pick one ship for Pilot or a roster with unique names for Admiral. | Actual connected mounts, drive and power at spawn. A usable second skill. A clear tradeoff from another starter. Try the opening and the first guardian with no special instructions. |
| New pick | Use `refit` for hardware and `recruit` for an existing blueprint. Declare replacements and compatibility in `canFit`, `fit` and `previewFit`. | The constructed vessel changes and remains viable. Plans match the receipt. A paid pick from the same wreck still fits after promotion. Check ring gaps, living anatomy and carrier layouts. |
| New upgrade | Extend `HullMod`, `modKinds`, `installMods` and the workshop descriptions. Keep prior deck generation replayable. Set the measured comparison in `web/fitting-preview.ts`. | Both ranks improve the promised rating on each eligible hull, each trade appears before purchase and a pair triggers once in either order. Test losing and restoring its host, physical disconnection, reserve conservation and journal replay. |
| New discovery | Declare the requirement in `patterns` and use `learn` at a successful transition in `src/core/voyage.ts`. Mark rare gear in the fitting catalog. | A fresh crew can earn it. Defeat keeps it. An unrelated pending hand stays unchanged. The new option works in the next departure without a passive multiplier. |
| New passage | Choose a `Site` in `src/core/voyage-encounters.ts` with both fleets, terrain, risk, objective, short story and actionable hint. | Both roles can complete it. The chart, HUD, victory rule and aftermath agree. Test losses, fragments, ties and completion on the last possible tick. |

The existing `sail` adapter builds the world and applies wear. `stageFirstFlight` is an optional pre-deployment operation on real decks. It changes only preparation progress. Subsequent launches still require stock, a lane and power. Use `endTick` after the ordinary simulation step and `receipt` at termination. Keep archive decisions and presentation out of the physics loop. Run the [voyage checks and studies](TESTING.md) before updating the standalone file.

## Add a level with existing combat rules

Edit `src/core/operation-packs.ts`. Reuse a `MapId` or add a typed `MAPS` entry containing `name`, `front`, terrain and labels. Add a member to `OPERATION_PACKS`, using the local `fit()` helper:

```ts
handoff_probe: {
  map: 'ebbReach',
  visibility: 'open',
  meta: {
    number: '99',
    title: 'EXTENSION PROBE',
    description: 'Authoring smoke test.',
    detail: 'Two hunters meet one corvette through unchanged core systems.',
    count: 'TEST / THREE SHIPS',
    tactic: 'Inspect actual supplied anatomy and ordinary contact movement.'
  },
  blue: [fit('gnath', 2)],
  red: [fit('cormorant', 1)]
},
```

Use an unused scenario number. Pack metadata feeds the scenario registry and laboratory cards automatically. Its key joins the `ScenarioConfig.mode` type automatically. Add it to `MAIN_SCENARIOS` only when intentionally promoting it to the short main menu; do not expand that menu indiscriminately.

Then build and inspect the real result:

```sh
npm run build
node scripts/soak.cjs --seconds=30 --scenarios=handoff_probe --name=extension-smoke
npm run check
```

The release-rebuild audit executes this recipe in a disposable source-only copy. It is **not** added to the shipping roster. Terrain deployment may omit an asteroid that would overlap initial material; test actual placement and routes. New victory conditions are a different change: use the existing objective/update seam and test success, failure, timeout and fragment ownership. Do not force damage or victory in a level script to make a tactic look effective.

## Add a fitting before inventing a hull

Try both helm keys on the stock ship, its refits and its escorts. Admirals can take over a new recruit with P. Choose a special in `pilotLoadout` from the delivery, hull and mount layout. A broadside needs its own firing angles. A contact weapon must stay in reach. Give auxiliary guns a `supportMount` role even when they share the main gun's weapon type. The manual bank, Heavy bore and the plan survey all call `fittedMount`. Run `node scripts/audit-workshop.cjs --sample` for a quick hardware check. The release audit covers every roster and legal single refit.

Use `blueprint(existingHull, overrides)` and `validateBlueprint()`; all authored fleets use these same physical fittings. In the Foundry, change armor, engine/reactor scale, weapons, defenses, utility, layout and doctrine, then test the result in a custom battle. A fitting has no free capability beyond its installed parts.

For a truly distinct hull, add a `HullId` in `types.ts` and a `HULLS` entry in `content.ts`. Set cell scale, dimensions, bays, engine coefficients, cost and defaults. Reuse one of the existing masks before extending `shapeContains()` in `alien-hulls.ts`. Living anatomy needs an authored brain position, tissue/gland coefficients, appropriate defaults and actual neural paths; the shared construction/regrowth system does the rest. Costs are inputs to balancing, not proof of equality.

`FITTINGS` contains explicit presets and fixed per-release hull lists. Add a starting preset there when the new hull should appear as a curated design; adding a hull does not automatically append it to those lists. The Foundry hull selector itself enumerates the hull registry. Build checks defaults; construction coverage checks all hull/weapon/utility combinations. Add focused tests for intended placement, connectivity, mount arcs, holes, power, drive performance, splitting and regrowth. Ensure a cruiser does not accidentally inherit carrier or stationary assumptions.

## Add a weapon family

Extend `WeaponKind`/`PartKind` explicitly, add `PARTS` hardware and a `WEAPONS` definition. Existing shared traits include delivery (`projectile`, `beam`, `contact`), guidance, interception, pattern, penetration, affinity factors, splash, windup, disruption and contact sweep. Reuse these before adding a new execution primitive.

A physically different delivery mechanic belongs in the relevant shared weapon/trace path, not a condition on a particular ship or scenario. Set positive speed/cooldown/range and finite values; the build validator rejects incompatible guidance, beam patterns and contact sweeps. Honor actual supply, cooldown, connection and neural control. Keep separate installed/usable/currently supplied counts so a charging weapon does not cause suicidal emergency-role selection.

Required fixtures: a supplied shot lands; power or nerve loss stops it; range/arc/line-of-fire matter; friendly and neutral rules remain; shields and hollow gaps behave physically; damage/penetration/splash spend one finite budget; guidance/interception and charge interruption work where applicable. Verify visible cues and a mixed battle, not only a constructor.

## Add a utility or active module

Add an explicit type/registry definition and real constructor placement. Give it HP, mass, energy demand and any finite stock/capacity. Integrate behavior into the appropriate existing phase. Publish a derived capability/receipt and an inspection reason, not a hidden ship-name multiplier. Island-local modules may affect only the physically connected equipment specified by their rule.

When adding state, decide whether it is physical inventory, a derived cache, or captain memory. Define creation, destruction, split and regrowth behavior. New stores begin empty unless their material/energy was paid at initial construction. A bank with no charge contributes no discharge throughput. A repeated work consumer cannot spend the same phase allocation twice.

Use nanoforge delivery as an example of separating **need**, **plan**, **clear physical path**, **stock/power**, **work**, and **receipt**. Existing utility IDs are a deliberate union; a genuinely new category can require construction/UI/capability changes. There is no promise that every new mechanic is one table row.

## Add a doctrine or tactic

A parameterized variant of an existing behavior usually needs only an explicit `DoctrineId` and `DOCTRINES` entry. For a genuinely new behavior, extend the typed behavior discriminator and catalog validator, then use the shared capability/planning/motion pipeline:

`surviving affordances → eligible roles and reasons → commitment/progress → intent → physical execution`

Use own-fleet state for coordination and dated `Contact` for the enemy. Produce a `PolicyMotion`-style station/velocity/heading and power request. Do not directly reposition ships, alter HP/shields, teleport attacks or inspect hidden enemy internals. Distinguish a useful result from an attempted shot. Give commitments deadlines and define lost-target, unreachable-target and capability-loss exits.

Test player and delegated authority over every affected channel; explicit orders must still win. Include disarmed, immobile, depleted, brainless, blocked, target-lost and allied-traffic cases. Clear or rederive optional memory in fragment lifecycles. Use emergency ram/shield-support and bounded living recovery as examples, not as class-specific hacks.

## Test and handoff the extension

Run the focused fixture, the full gate, and an ordinary battle. Use `--mutate` only in a separately labeled fault-injection study. Capture build/seed/tick, intent provenance, captain reason, surviving capability, actual damage/service work and a screenshot. Failures and incomplete runs remain evidence. New content should exercise existing rules; expand the engine only when a concrete mechanic cannot be expressed correctly.

Do not edit the bundled HTML, manually patch SDK declarations, turn off hostile/friendly physical interactions to improve statistics, or call a successful construction sweep a balance result.
