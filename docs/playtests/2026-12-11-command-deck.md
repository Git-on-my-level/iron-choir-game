# Command Deck · 11 December 2026

## What the player asked to decide

David wants the crew to handle routine tasks while the player steers and times one or two decisive abilities. The scale should matter from fighter to carrier. The command bar should offer a small number of distinct choices with specialist maneuvers one click away. A campaign run should hinge on unusual combinations of upgrades.

These are the design inputs. The evidence below comes from simulation. In the first preview David expected W to move the ship forward and found screen steering unintuitive. He chose A/D to turn, Q/E to strafe and coasting on release. Preview 2 implements that layout. The new steering still needs his hands-on assessment.

## Orders · same duel, same seed

[Raw measurements](2026-12-11-v018-command-deck.json) come from `node scripts/command-deck-study.cjs`. Each trial starts with two stock corvettes, full visibility, seed 42 and one player order. After 150 ticks the angle measures how far the bow points away from the contact.

| Order | Separation | Angle | Speed | Own shots | Own / enemy integrity |
|---|---:|---:|---:|---:|---:|
| Ram | 62 m | 14° | 340 m/s | 0 | 58% / 59% |
| Engage | 693 m | 0° | 7 m/s | 4 | 99% / 99% |
| Orbit | 596 m | 3° | 127 m/s | 6 | 99% / 100% |
| Broadside | 672 m | 86° | 8 m/s | 4 | 99% / 100% |

Ram made contact on tick 134 (4.47 s). On equal hulls this is a costly gamble. A useful next test is whether it earns a permanent spot on the bar when disabling one particular ship matters more than preserving your own. Compare Orbit and Broadside without opening the tray descriptions. Can you tell from the movement why you would choose each?

## Helm · matched controls

Hold W from the first tick in each live trial setup. Compare an opening burst against normal acceleration. The fighter reached 664 vs 133 m/s after one second, the heavy 315 vs 63, the carrier 46 vs 9. Opening Heavy salvo launched two auxiliary rounds from Vesper and six from Keel. Scramble got three craft away in the first four seconds, against zero with ordinary cycling. Launch counts reflect this opening and its clearances. They do not predict hits or wins.

Try a second pass in Screen mode. Was there a moment when you saved a skill for the right opening? Did you want to aim the bow, evade, or direct the wing? Those answers guide the next action per class.

### A short handling test

Fly Vesper. Hold W briefly, release, then turn right without thrusting. The gold bow should turn while the cyan velocity line continues along the original path. Hold Shift to stop, then strafe with Q or E and repeat on the heavy and carrier. How early can you stop turning to line up a shot? A long coast after a burst is intentional. Shift can interrupt the burn and the cooldown still applies.

The regression harness rotates the opening hull 90°, applies W for 12 ticks, then turns and releases. It checks both velocity components for exact preservation before braking and reversing. The offline browser journey also presses actual keys and checks the guide, heading, coast and brake response.

## The Passage · no player intervention after drafting

[Run records](2026-12-11-v018-passage.json) come from `node scripts/passage-study.cjs`. Each row carries the preceding victory's armor wear. Seeds are 83, 57 and 42. The study stops each fight at a declared result or 120 seconds.

| Draft | The Toll | The Manifest | The Last Boat |
|---|---:|---:|---:|
| Rail · Split broadside · Sable | 26 s | 17.27 s | Win 69 s |
| Beam · Pip · Pocket carrier | 49 s | 39.33 s | Win 79 s |
| Beam · Pulse drive · Sable | 49 s | 32.53 s | Win 32 s |
| Rail · Split broadside · Pocket carrier | 26 s | 17.27 s | Loss 36 s |

All 18 combinations have construction and checkpoint tests. These four automated routes only establish that distinct drafts can win and that the last pick can change a result. The first two battles are forgiving in this sample. Check whether a loss prompts a new tactic or simply a different pick. If the most interesting choice comes too late, move the first transformation earlier before adding more encounters.

## How to report a run

Open **Playtest → Playtest notes**. Record the ship, the moment you wanted to make a play and which draft you would try next. The answers and notes stay in the browser. Export includes session comparisons. An asterisk marks extra player commands in a comparison. Use **Report** separately for a reproducible game fault.
