# Balance mechanisms and extension contracts — v0.13

These are implemented game rules, not scientific claims. Current verification is in [VERIFICATION.md](VERIFICATION.md). v0.12 extension seams remain documented in [EXPANSION_V0_12.md](EXPANSION_V0_12.md).

## Resource ownership

| Resource | Where it lives | Replenishment | What spends it |
|---|---|---|---|
| Intrinsic mending | Every surviving controlled organic part's `passiveRepair` | Continuous while a powered brain controls the tissue | Restores existing HP; no fabrication mass or stored charge cost |
| Regenerative work | Each physical gland's `regenCharge`, `regenCapacity`, `regenRecharge` | Gland power/health, no active surge, four seconds without actual hull damage | Burst mending and budding work |
| Fabrication biomass | A gland's existing finite `charge × biomassDensity` and carried mass | No replenishment/feeding in this release | Transfer into a newly created anatomy part |
| Electrical storage | Existing power-island stores | Ordinary reactor/charging rules | Ordinary modules and power demand |
| Mechanical maintenance | Repair/nanoforge finite inventory | No automatic replenishment | Existing mechanical repair/service rules |

Do not treat these as interchangeable. Organic mending does not consume the same finite substrate that builds a missing limb. A new gland cannot refill its biomass or surge by being regenerated. Inventory always belongs to a real part on one body, not a root-wide hive bank.

### Tuning, all centralized or authored

`core/metabolism.ts: REGENERATION` is the reusable default resource policy.

At construction, each organic part receives `passiveRepair = maxHp × 0.00045`. Its contribution while enabled is multiplied by `sqrt(currentHp/maxHp)`. A powered brain is required; interrupted neural control removes that tissue's contribution and repair eligibility. Intrinsic work is prioritized through the normal wound list, not an independent full-rate heal on every wound. This is slow upkeep, not full restoration in a few seconds.

At a gland, full burst work per second is `7 × repairMultiplier × sqrt(cellSize/7) × 6`. Actual rate is additionally multiplied by `min(1, supplied) × hp/maxHp`. Capacity is seven full-rate seconds. Recharge is capacity/14 per second with the same supply/health factors. Damage to actual hull HP resets a four-second no-recharge delay; a shield impact alone does not. Recharge and surge spending do not occur simultaneously. Both are dt-bounded; nonpositive/nonfinite repair steps cannot mint charge, mass or HP.

Auto starts for worthwhile wounds (greater than `max(8 HP, 0.18 × current burst rate)`) or affordable adjacent fabrication when at least 30% of available gland capacity is charged. Once active it spends only actual work until the work is complete or charge is empty. Small wounds can be left to intrinsic mending. Hold disables automatic spending but does not disable mending/recharge. Burst permits a small available reserve to be spent without waiting for the auto threshold. This is a persistent power choice, not a separate direct state-mutation button.

The existing fabrication procedure remains: prioritize useful connected frontier, defer occupied sites, accumulate 20% template-HP budding work, pay real material, create a fresh physical part at 40% HP with empty stores, and let ordinary neural/power derivation decide its capability. No missing brain can be selected. Graft mass comes from the same body's glands; COM/inertia/momentum are reconciled, not duplicated.

### Public command example

```ts
const order: OrderRequest = {
  type: 'power',
  ships: [ship.id],
  power: { engines: 0.60, weapons: 0.25, shields: 0.15, regeneration: 'hold' }
};
```

Use `regeneration: 'auto'` or `'burst'` for other modes. `RegenerationStatus` is included in the generated SDK and detached own-ship observations. Unknown fields/values and missing power authority are rejected by existing validation/permissions. No exact enemy metabolic inventory is added to contacts. UI changes apply through the normal captain cadence, including when orders are queued during pause.

## Recovery policy rather than a hull-name branch

`Doctrine.recovery` supplies `enter`, `exit`, `reserveLow`, `reserveReady`, `min`, `max` and `cooldown`. Mauler defaults are 68% entry integrity, 91% exit, 18% low reserve, 65% ready reserve, 4–18 seconds of recovery and 14 seconds cooldown. Stalker defaults are 78%, 94%, 30%, 72%, 4–22 seconds and 12 seconds cooldown.

The selector gates recovery on actual repair/regrowth affordances and an observed threat. Maulers need damage and depleted surge; stalkers may retreat earlier when wounded. Early return requires both recovered integrity and reserve and no affordable missing-frontier work. The hard deadline returns even when recovery is incomplete. Changing enemy target cannot buy another full rest window. Leaving recovery starts a cooldown. Lost guns may instead lead to regrowth, real shielding support or a ram, following existing capability gates.

The behavior chooses a fixed retreat anchor rather than a continuously receding waypoint. Navigation still has to reach it. Power and neural failures can prevent success. Separate creatures can produce pressure/rest waves but no global scheduler guarantees that another attacker covers each withdrawal. Explicit player/agent control deliberately overrides autonomous recovery.

## Contact mechanics as generic weapon traits

`WeaponDefinition.traverse`, `traverseScaling` and `contactSweep { rays, arc }` are optional traits. The claw uses fast articulation, range 100, damage 210, cooldown 0.85, penetration 5, shield factor 0.65 and three rays spanning 0.28 radians. Physical weapon scaling remains active. The three ray budgets sum to one authored attack budget; adding rays is not a damage multiplier.

`contactSurface` uses the saved material snapshot for every hull, including blasted solid hulls. `predictedContact` uses only the observed velocity and at most 0.35 seconds of lead. Contact targets remain reachable near surfaces instead of inaccessible internal organ focus. The approach commits a mount/bearing, gently reorients when the observed bearing moves substantially, and matches observed target motion near contact with acceleration-aware speed. There is no attachment constraint or force-assisted hit.

The trace owner pays finite damage through actual parts, checks intervening rocks and hulls, and cannot continue past its endpoint. An empty court is empty. The existing friendly weapon policy is retained: actual friendly material blocks the contact stroke without receiving weapon damage. This does not confer collision immunity.

`CombatTelemetry.contactHits` counts real material contacts, not swings or distinct enemies. `contactDamage` and `contactShieldDamage` report resolved work. `TacticalPlan.progress.work` is separate from attempts; a missed swing is not useful melee progress. Stalled approaches can invalidate a mount and retry without changing target HP or teleporting. Non-contact roles retain their existing progress contracts.

## Hollow structure and shield coupling

`routeMaterialPower` may place a conductor in an armor/structure tile, but now preserves its original HP, mass, armor material and layers. It adds 12% of the ordinary size-scaled bus mass for the conductor and sets `armored` when appropriate. Damage and kinetic resistance recognize that backing. The route still needs adjacent material, and destroying the conductor can isolate a branch. Do not add invisible nonlocal edges to make a fit pass.

Projector rating rises from 95 to 285 at the authored default, with shield-part mass ×1.35 and demand ×1.30. The regeneration coefficient rises from 14 to 25. Rim coupling is `clamp(0.50 + 1.15 × (radialDistance/(hullRadius × shieldExpansion))^1.5, 0.50, 1.50)`. The same-island resonator coefficient rises from +0.30 to +0.50. These are global component rules, not a Seraph/Lyra/Orison switch.

A hollow design can carry more useful perimeter projection with less material, but loses that projection when exposed hardware/power fails. Expanded fields trade radius for coupling. Under-shield attackers and shield-specialist weapons remain counters. Fitted cost is reported by tests: hull labels alone do not imply equal cost or a fair duel. The Glass and Iron operation is near-cost-matched; the optional one-on-one comparisons explicitly are not.

## Collision receipts and reaction space

Navigation adds bounded relative-speed reaction room for friendly body traffic; it does not erase current momentum. Real friendly collision and local crush remain unchanged. The old inclusive `friendlyCollisionDamage` metric is retained. New `friendlyFleetCollisionDamage` and `friendlyFragmentCollisionDamage` split it by independent root versus same broken root and must sum to it.

The carrier-opening regression now asserts zero inter-vessel fleet collision damage and exact inclusive accounting, instead of classifying pieces of one already-destroyed ship as a launch-traffic error. Dedicated physical collision tests verify that both categories still damage real material. The independent pre-engagement school-traffic tests still require zero total friendly collision damage.

## Extension and acceptance checklist

For another organism, author its anatomy and gland profile; intrinsic mending is installed by the organic construction path. For another recovery style, author the doctrine thresholds and test authority, deadline, target switch and low-power negatives. For another short-range weapon, use the generic traverse/sweep traits and finite trace path rather than a new hit rule. For a new frame, preserve real material and validate the supplied power graph; do not grant a class scalar to compensate for a routing defect.

Run `npm run check` locally with unrestricted file/HTTP navigation. `npm run test:balance` is a diagnostic, not a replacement for the full gate. Longer recipes: `npm run bench:polish`, `npm run bench:balance`, `npm run test:content:exhaustive`. Both benchmark scripts accept simulated-time bounds; the operation runner also accepts a seed and operation IDs. Reports record build identity and completion/truncation. Simulation wall time on a shared runner is not a frame-rate or requested-speed guarantee.
