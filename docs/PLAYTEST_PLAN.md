# Playtest and polish plan for the next agent

This pass is about whether a human can understand, control, and enjoy the existing mechanics. Preserve physical/authority contracts while tuning. A regression gate is the starting point, not the playtest verdict.

## First acceptance pass

Run `npm run check` on an unrestricted desktop browser. Verify both opening `PLAY.html` and using the optional localhost host. Current managed-runner evidence does not certify those transports. Check browser console, real ship pixels, pause/reset, Foundry-to-battle, diagnostics download, and command/selection/camera basics before assessing combat.

Play at 1× first. Inspect actual versus requested speed before blaming tactics for 10× slowdown. Use the same seed and commands for before/after comparisons; record the release hash. Do not compare differently configured fleets as though they were price matched.

## Priority scenarios

| Scenario | Observe / intervention | Failure to investigate |
|---|---|---|
| Ebb and Rend / First Hunger | Watch intact Myriarch approach, mandible selection, delivered contact damage, wounded/depleted retreat and return. Repeat with power/move overrides released. | Endless retreat, repeated empty swings credited as progress, unrealizable approach, uncommunicated loss of drive/brain control. |
| A Thought Severed | Excise tissue, cut a neural connection, destroy brain; distinguish intrinsic healing, surge and fabrication. | Uncontrolled healing, recreated brain, duplicated inventory, regrown storage starting full, blocked-site starvation. |
| Twelve Little Suns | Click a waypoint while loaded; launch/hold/recall; observe supporting fire after wing commitment. | Deck allocation starving transit, unexplained immobility, friendly carrier collisions, no useful post-launch contribution. |
| Glass and Iron | Compare actual fitted budgets, exposure, damage distribution and shield sectors over several seeds. | One-sided results caused by free fields or lost backing, rather than paid geometry/power tradeoffs. |
| Counterpoint / Many Hands | Observe repair delivery, finite stock, siege windup, picket lanes and crossfire commitments. Cut tender power or an isolated branch. | Service through obstacles, healing without stock/power/control, unending station circling, controls overriding player intent. |
| Second Nature | Disarm a shielded escort versus an unshielded fast lancer; inspect choices and actual interceptions/ram attempts. | Cooldown mistaken for weapon loss, futile commitment without timeout, hidden shield bonuses, player overrides ignored. |
| Iron Choir / station/endurance laboratories | Watch late fragmentation, frame/step tails, material gaps, launched traffic and finite stores. | NaN/negative inventory, identity duplication, frozen frame, filled holes, claimed 10× without actual progress. |

## Evidence for each issue

Use the Report button and record the build hash, scenario, seed, tick, ship ID/root, current orders/issuer, captain role/reason, surviving propulsion/weapons/brain/power and expected result. Include a screenshot or short local recording when the problem is visual. Record all Systems Lab operations separately: a bounded recent command log is not a replay of sandbox edits or external worker timing.

Classify the fault before fixing it: presentation/feedback; authority/intent; observation; planning/progress; physical execution; content tuning; performance; or environment/transport. Minimize to a deterministic fixture. Compare an ordinary run with explicit fault-injected runs rather than quietly changing the encounter.

## Balance experiment rules

Record fitted fleet cost, configuration, seed set, allowed orders, visibility and timeout. Report actual damage, contact work, intercepted trajectories, support delivered, losses and objective outcomes. Include misses, stalemates, early defeat and incomplete wall-limited runs. A few successful bites or one duel seed do not establish balance. For tuning, change a small group of related constants and retain before/after measurements.

The capacitor correction can weaken a depleted or low-rated island compared with v0.13. That is removal of unauthorized throughput, not a reason to restore the exploit. Diagnose intended hardware before compensating with larger coefficients.

## Content work after the first playtest

Add one small operation around a proven interaction before another large fleet. Reuse a fitting/shape before inventing a new hull. Use the extension cookbook and require an ordinary live battle plus damage/authority fixtures. Keep the short main menu curated; laboratories can hold experiments. Explain any irreducible limitation honestly in inspection and documentation.

Deliver corresponding source, playable artifact, changed constants/contracts, focused regression, current check/rebuild/soak evidence, and updated known issues. No additional engine rewrite is authorized by this handoff.
