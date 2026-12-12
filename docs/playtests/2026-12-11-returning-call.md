# The Returning Call · 11 December 2026

These are automated playtests. A seed fixes the chart. It cannot guarantee the same battle across runtimes. The time shown on a voyage summary measures combat at 30 ticks per second and excludes reading, planning and salvage.

## Two complete routes

In the [offline Chromium replay](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48920186074), Tern flew route 42 through the higher-risk forks. Night Watch took the higher-risk forks on 7104. Both listened three times and reached an ending. Each voyage finished twice, with identical per-battle measurements across the two browser contexts. The two sums were 128.6 and 404.5 seconds of simulation.

The player inputs came from recorded studies. Each replay pressed keys or issued orders through the game, clicked through the chart and salvage, and advanced the normal battle resolver in controlled batches. No enemy, clock outcome or damage value was set to grant a win. The harness chose successful traces to replay. These completions do not measure typical completion rates.

![Tern at Twin Mirrors](returning-call/flight.png)

![Night Watch meets Old Iron](returning-call/command.png)

After reload, the earned carriers launched working wings. By tick 45 Votive had one interceptor deployed and eleven in reserve. By tick 515 Last Vigil had two bombers deployed and fourteen in reserve. The bomber check originally ended after only 95 ticks, before the deck could make a launch. The HUD now displays its preparation cycle, deployed count and remaining stock.
