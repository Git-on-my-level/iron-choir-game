# Blackwake · 11 December 2026

**Spoilers below.** These are repeatable simulation trials. The [player feedback](2026-12-11-v015-player-feedback.md) came from v0.15. The next human playtest should check whether the choices are clear and worth revisiting.

## Campaign · seed 73

[Seven runs](2026-12-11-blackwake.json) use the same opponents and ship builds. Each listed ship receives an individual Move to the center at deployment or at capture. Captains handle unlisted ships. Group moves in the browser use formation slots, so their timings can differ.

| Deployment | To the relay | To the convoy | Result | Time |
|---|---|---|---|---:|
| Western line | Captains | — | Relay lost | 91.0 s |
| Split approach | Captains | — | Relay lost | 37.8 s |
| Western line | Ember, Wisp | — | Relay lost | 38.5 s |
| Split approach | Ember, Wisp | Ember, Wisp | Victory, Resolute disabled | 84.8 s |
| Western line | Resolute | No new orders | Missed convoy | 115.4 s |
| Western line | Resolute | Resolute, Ember | Both objectives met | 81.7 s |
| Western line | All four | — | Relay timed out | 120.0 s |

Resolute took the relay at tick 2111 in both matching runs. The return order decided the outcome. Sending everyone to the center peaked at 27.8 of 30 seconds. This sample shows two viable deployments and a reason to reconsider the opening order. It cannot measure difficulty for a new player.

## Helm · seed 42

[Six controlled and six live runs](2026-12-11-helm.json) pair a Cormorant with a plasma Lancer. In the controlled runs the opponent holds still, starting velocities are zero and shots are deferred. Sweep measures the change in the line of sight to the opponent. Bearing measures where the opponent sits relative to the bow. Positive angles run clockwise on screen.

| Order | Controlled sweep at 10 s | Controlled bearing | Live sweep at 10 s | Live bearing | Live shots |
|---|---:|---:|---:|---:|---:|
| Engage | −0.01° | 0° | +4.07° | −0.05° | 12 |
| Orbit | −85.34° | −12.98° | −37.29° | −1.29° | 8 |
| Broadside | −0.02° | +90° | +3.73° | +91.57° | 12 |

The opposite orbit swept +85.80° in the controlled run. Its live battle ended at six seconds. The sample shows distinct motion and orientation. It does not rank maneuvers across hulls or guarantee an advantage.

### Regression found during verification

The [initial check](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48878910151) exposed a geometric assumption. After 600 ticks of Orbit the old westward waypoint sat 773.74 m from the enemy. The test required both arrival within 15 m and separation above 800 m, now incompatible. Keep the original westward trip and test the separation threshold on an outward trip. In the seed 91 fixture both arrived within 0.31 m and retained weapons. Outward separation was 1,797.96 m.

## Training comparison

The [new tour run](2026-12-11-v016-tour.json) finished the first four missions, lost the first finale attempt and won the retry. Continue to test old saves, group selection, simultaneous arrival, early failure and the manual debrief with real players.
