# First Command playtest · 11 December 2026

## Can one fleet choice change the finale?

This is an automated fixed-seed study. Stock captains ran without player orders. Resolute kept the default fitting and captain. No repair kits were used. Each victory supplied real plate wear to the next sortie. The second finale starts at the same pre-battle checkpoint, with one additional escort.

| Mission | Seed | Result | Seconds | Initial armor |
| --- | ---: | --- | ---: | ---: |
| The Duel | 42 | Victory | 15 | 100% |
| The Crossing | 42 | Extracted | 18.6 | 98% |
| The Broken Line | 44 | Victory | 19 | 95% |
| The First Hunger | 26 | Victory | 35 | 93% |
| Iron Choir · Ember and Hook | 42 | Defeat | 42 | 93% |
| Iron Choir · add Kestrel | 42 | Victory | 75 | 93% |

The two finale deployments cost 2,147 and 2,837 out of 3,600 points. This establishes a winnable alternative. The extra ship changed cost, formation and capabilities at once. The result cannot isolate the effect of a single weapon or establish fair pricing.

[Full tour evidence](2026-12-11-first-command.json) includes hashes, ticks, audit counts, metrics and wall times. Reproduce with `node scripts/first-command-study.cjs`. The study stops at the actual outcome or 120 simulated seconds. Mission objectives use their own rules in play.

## Escort traffic

In the larger sandbox scenario **The Long Crossing**, multiple escorts could each prompt their anchor to sidestep in the same direction based on desired velocity. The revised controller still brakes, checks actual closing momentum and protects held or immobile ships. It lets mobile escorts manage their own formation offsets.

| Seed | Stock Keystone | Stock v0.15 | v0.15 Wisps engage |
| --- | ---: | ---: | ---: |
| 42 | 90.2 s | 37.7 s | 19.9 s |
| 17 | 152.2 s | 34.8 s | 21.7 s |
| 91 | Timeout at 180 s | 35.3 s | 21.7 s |

[Original study](2026-12-11-orders.json) and [new results](2026-12-11-v015-orders.json) use the same order script, three seeds, authored visibility and 18 runs each. Duel and relay outcomes stayed unchanged. The guided Crossing has a smaller fleet and separate results.

The controlled arrival regression removes opponents and terrain to isolate formation pressure. That test and the three stock routes do not demonstrate general pathfinding. A shorter experimental approach still missed its waypoint, and some turns were wider. Measure peak lateral deviation as well as final position in future work.

## Human playtest still needed

These runs establish that a player can reach the ending. They cannot establish enjoyment. Watch for long stretches without a decision, uncertainty about damage, and whether the player can name a reason to try a different loadout. Capture the first unsolicited retry.
