# The Returning Call · 11 December 2026

We put [the release build](https://github.com/Git-on-my-level/iron-choir-game/commit/57672a4765ddd2f51367d8b95edfff4d6dfb728c) through two kinds of automated playtest. Repeated browser flights tested the journey a player sees, from first deployment to an ending and a new command. A wider set of scripted runs tested where crews get stuck, including defeats. No human session times are recorded here.

| Identity | SHA-256 |
| --- | --- |
| Source | `5d6e2da4c1fc2513fc2bd5335b891f505cf61c62c82d83399c3f9ba2dd81dc06` |
| PLAY.html, including both ZIP editions | `069608f64a82395d9bd46142c0bafb78128502341cd165fc57b28025ac6a322c` |

## Two complete routes

Each [offline Chromium replay](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48930110361) won nine encounters, made eight salvage decisions, listened three times and reached an ending. Each then reloaded the archive and flew an earned carrier. Every battle matched its repeat in a fresh browser context. The harness selected two successful traces from the studies. It sent pilot keys, targets and orders through the game, clicked the chart and yard, and advanced the normal resolver in fixed steps. It never set battle outcomes, damage or enemy positions. These repeat flights are excluded from the wider study totals.

**Pilot · Tern · seed 42 · mixed forks.** The flight took 144.6 seconds of simulated combat. On the first guardian the pilot opened with both skills aligned on Old Iron. Four shots disabled it in 35 ticks, with 83.7% of its hull intact. This is an unusually short fight. Five of 94 Pilot approaches finished it in under three seconds. The median was 32.8 seconds. The aftermath stays visible until dismissed, so the player can inspect what happened even after a sudden kill.

![Tern at Twin Mirrors, with its newly acquired flight deck and four deployed fighters](returning-call/flight.png)

**Admiral · Night Watch · seed 7104 · higher-risk forks.** The fleet fought for 278.1 simulated seconds. In the same guardian encounter, Old Iron lasted 32 seconds. The screenshot shows the three starting ships and Wisp converging from different bearings.

![Night Watch and Wisp engage Old Iron in the Red Wake](returning-call/command.png)

**After the ending.** With the Pilot scramble skill, Votive had one interceptor out and eleven in reserve by tick 30. Last Vigil had two bombers out and fourteen in reserve by tick 125. Both checks used the earned command after a reload. Launches require a powered deck, a clear lane and stock.

**Repeatability.** The same seed reproduces a route. Different JavaScript engines can diverge on long chains of contacts. In The Glass Diver, Node and Chromium resolved the same win on tick 1,200 with 223 versus 222 shots. In Through the Eye they resolved the Admiral win on ticks 1,902 and 1,816. Checkpoints keep completed decisions and results, so the game can resume without reproducing old battles.

## Real-time openings and distribution

The [real-time test](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48930110358) extracted the offline ZIP, disconnected Chromium 143.0.7499.4 and played The Rust Toll on seed 42 at 1440 × 900. It sent mouse and keyboard input through Playwright and sampled the ordinary animation loop at 1×. There was no clock override or injected damage.

| Command | Inputs | Outcome | Wall time | Animation callbacks per second | 95th percentile frame time |
| --- | --- | --- | ---: | ---: | ---: |
| Tern | Hold W, release and fire the heavy salvo | Clear, 150 ticks and 14 shots | 4.98 s | 59.4 | 16.8 ms |
| Night Watch | Select all, hold, then return movement to the captains | Clear, 510 ticks and 120 shots | 17.00 s | 59.9 | 16.7 ms |

Both results reached browser storage on the terminal tick. The test watched the aftermath for two seconds, checked that the scene was still present and the tick unchanged, and requested the debrief. It took Blue fire for Tern and Wisp for Night Watch. The next chart and saved orders survived a reload. These short samples describe the Linux runner. They do not predict performance in the largest sandbox fleets.

- The same job passed 873 of 873 checks, including navigation from local files and HTTP. A clean build reproduced every emitted byte. Five unassisted scenarios reached 1,800 ticks each. In Ebb and Rend, with no orders, The Returning Hunger first came within reach of Glass Cathedral at 20.5 seconds and was in reach at 36 sampled moments. Its first observed claw damage to hull material across all targets occurred at 34 seconds.
- The separate interface suite checked 32 views at 960 × 540, 1100 × 680, 1246 × 975 and 1366 × 768. No network calls or runtime errors were recorded. Assisted cases included damage to separate a piloted ship, conditions for a paid repair and predetermined battle results to inspect the final story choice and defeat screens. Earlier training and Passage saves survived the test.
- The web and offline ZIPs opened in Chromium and [Playwright Firefox 144.0.2 and WebKit 26.0](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48930110371). Each loaded all ten paintings. The packaged HTML matched the standalone file. The gallery and both ZIPs built locally matched the verified release artifact byte for byte.
- The [preview](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48930110407) used the higher-risk forks for both Tern and Night Watch, with the game's synthesis engine rendering a separate score. The decoded movie has 1,401 frames at 30 fps. These are edited highlights of real battles. The store cover uses title art, and all six stills come from the two reference routes above.

## Where the runs ended

[Machine-readable results](returning-call/measurements.json) · [Study jobs and raw traces](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48930110361) · [Reproduction](../TESTING.md)

On Node 22.23.5, 162 trials produced 1,153 battles across all 27 sites. All ten commands finished at least one voyage. The 57 successful runs took 109.8 to 485.6 seconds of combat at 1×, with a median of 258.9 seconds. Of the 105 defeats, 46 came from the clock, 35 from losing offensive capability, 13 from being left adrift, six from losing the command, three from losing cargo and two from losing a relay. First Voice turned back 28 of the 85 crews who reached it.

| Seat | Starting pool | Control policy | Wins / trials | Median combat seconds on wins |
| --- | --- | --- | ---: | ---: |
| Pilot | Fresh | Captain | 5 / 18 | 284.4 |
| Pilot | Fresh | Held keys | 12 / 18 | 206.9 |
| Pilot | Earned | Captain | 3 / 6 | 264.6 |
| Pilot | Earned | Held keys | 1 / 6 | 205.2 |
| Pilot | Earned | Strafe at range | 4 / 24 | 212.7 |
| Pilot | Earned | Close for shorter battery | 7 / 24 | 180.5 |
| Admiral | Fresh | Captain | 9 / 18 | 344.1 |
| Admiral | Fresh | Directed fleet | 8 / 18 | 256.3 |
| Admiral | Earned | Captain | 1 / 6 | 259.8 |
| Admiral | Earned | Directed fleet | 7 / 24 | 314.4 |

The captain policy leaves movement and shooting to the crew with occasional target, secondary skill and rendezvous commands. The key policies steer ten times per second using contacts and the ship's own instruments. The directed fleet periodically revises focus and tactics. Earned runs start with the full archive as a fixture. Routes, ship choices and sample sizes differ between groups. These measurements can catch stalls and unreachable goals. They cannot estimate a player's odds or tell us whether the risks feel worthwhile.

### Changes the studies prompted

- In an [earlier fleet test](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48921011751), 31 of 48 Admiral crews timed out. After a [patrol and objective pass](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48921692538), 15 of 48 timed out. Breaking a large patrol allows a straggler to escape. The HUD tells the player how many ships must be disabled.
- [All eight close-range Votive flights](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48927385509) ran out of time against shielded Old Iron. We kept its heavy bow, exposed its stern and made the shorter battery's range visible. All eight passed that fight on this build. None of these eight finished the voyage. A different policy that kept the carrier further back won once in eight attempts.
- Keeping the new forked battery layout optional preserved the original Ebb and Rend scenario. See the [decision log](../DECISIONS.md) for the pursuit, carrier, hull separation and final-tick regressions.

## What to watch in a human playtest

Time a fresh run from selecting a command through defeat or an ending. Include pauses, chart reading and the yard. The 10–15 minute goal depends on those choices. Watch whether a new pilot sees the firing window and understands a fast kill. For an admiral, look for the first reason to override a captain, the cost of losing a favorite escort and whether a timed loss suggests a different route or fitting. Ask what they would try next before explaining a build.
