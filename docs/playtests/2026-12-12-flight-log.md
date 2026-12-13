# Flight log · 12 December 2026

Private desktop playtest **1.2.0-playtest.2**. The isolated preview is `playtests-local/PLAY.html`. The top-level HTML and public downloads are unchanged. Start a new voyage for the expanded routes. Browsers can keep separate data for each local file. Use **Settings → Export archive** in the previous game and **Restore from file** on the new title screen to carry unlocks across. Keep the original backup.

| Item | SHA-256 |
| --- | --- |
| Source fingerprint | `da02d0427d83944fa59591d28b9fdaa8be1cd74ea0104338c2c1fe530b176604` |
| Offline HTML | `be5a564dcb919e5cdcc9fe6528dbcaebcdbd355628d6dd5573fbb7924548ec70` |
| Unchanged previous HTML | `7b0712f3b4e4f5557de43996a24391843a94fc33608229bb9fec192557c3ce8a` |

## How to report a fight

Recording starts at voyage deployment. [Settings](flight-log/11-settings.jpg) keeps up to six battles on this browser, separate from the save. **Export flight log** downloads the retained attempts, including unfinished battles. The final screen also has this action. Supported browsers can grant **Save to folder…** access to a dedicated empty directory such as `playtests-local/Flight logs`. Each completed battle then writes one JSON file until reload, disconnection or closing the tab. Those files stay until the player removes them. No account, upload, server, external analytics or directory scan runs in the game.

For example, inspect the newest export or select an older battle in a file, counting from one.

```sh
node scripts/inspect-voyage.cjs 'playtests-local/Flight logs'
node scripts/inspect-voyage.cjs ~/Downloads
node scripts/inspect-voyage.cjs path/to/iron-choir-flights-example.json --battle 2
```

The versioned diagnostic records build identity, route and world seed, the deployment journal, accepted player command groups and damage bursts by root. It samples the player's command sections at launch, at 30-tick intervals and at battle end. Each position sample includes velocity, active mission, movement owner, navigation state, target, propulsion, nearest rock and storm clearance. The inspector shows the approach to damage. Outer-radius clearance is approximate. Look for actual rock damage before diagnosing a collision.

Each battle has a 220,000-character budget. Long records retain the launch sample and recent approach with a truncation marker. Browser storage checkpoints occur every ten simulation seconds, on hiding the page, on exiting a battle and at settlement. A crash can lose the most recent interval. Blocked or full storage falls back to in-tab export. Disabling recording stops collection and disconnects the folder. Existing records stay available. The file is sampled evidence, insufficient for an exact replay. It does not contain earlier playthroughs or sandbox telemetry.

## Why these crossings play differently

The original fork largely asked how much combat to buy for extra scrap. The [FTL sector guide](https://ftl.fandom.com/wiki/Sectors) and [equipment-dependent choices](https://ftl.fandom.com/wiki/Blue_Options) suggested ways to make destination and installed hardware matter. [Into the Breach mission rewards](https://intothebreach.fandom.com/wiki/Missions) informed the decision to disclose a different kind of payout before launch.

- The [chart](flight-log/04-chart.jpg) shows the actual condition and payoff. The sheltered fork restores up to 20 percentage points of armor per surviving ship. The other fork pays extra scrap. Red Wake changes cover, Glass Sea changes starting shield arcs for both sides and the Throat changes opening velocities. Guardians keep their authored deployments.
- There are 51 battle sites, up from 27. The 24 new sites use nine new fields and eleven additional enemy configurations. The 24 [stories](flight-log/08c-story-compact.jpg) offer 72 responses. Five events appear per new run, after jumps 1, 3, 5, 6 and 8. The other transmissions still matter to the ending. Each option states actual effects and unmet requirements.
- The 16 starts include Arc, Shrike and Pall in Pilot, and Latchkey, Twin Loom and Anchor Song in Admiral. Reach clears 2, 4 and 7 respectively in a new voyage to learn that mode's starts. These are loadouts and crews made from existing hulls. Launches still consume finite stock.
- Time pressure belongs on convoy and survival missions. Control measures uncontested occupancy. Hunts, strikes and guardians now display elapsed time. A stalemate can still demand a different approach. The player can pause and leave. No elapsed-time victory is awarded.

## Through the Eye

The player's debrief for **2802611126** showed a 3,836 HP rock impact on Cairn at 27.9 s, followed by reactor and capacitor losses. The old debrief could not establish every order. The reconstruction used Procession with Red sun, group Picket guns I, then Opal, full starting plates, spear formation, legacy chart, jump 4, second fork, world seed 1513774873. Cairn matched the recorded 489 m/s, 2,400 MW and four defensive guns. On the prior version the hands-off approximation lost Toll at 26.4 s and Cairn at 28.3 s.

The steering fix damps shared drift, uses stopping distance when looking for traffic and brakes on projected approach to the belt. The first attempt diverted two Blackwake captains even though the route to their firing positions was clear. Checking obstruction to the firing position while closing outside range restored all six Blackwake tests without mission edits.

| Order at launch | Surviving command ships at tick 1,200 | Recorded player rock hits | Nearest storm margin | Iris integrity |
| --- | ---: | ---: | ---: | ---: |
| Captains | 4/4 | 0 | 2,522 m | 99.2% |
| Engage Iris | 4/4 | 0 | 3,579 m | 69.5% |

These are 40-second approaches. Neither had won at that point. A separate opposing-orbit fixture peaked at 194.76 m/s common drift through tick 750, down from 682.48 m/s before hitting the belt in the earlier control. Natural hull collisions and deliberate rams remain possible.

## Flight deck and evidence

Votive and Tern with Moth nest launched four fighters each in the six backing Scramble trials with Crash reverse at ticks 0, 3 and 30. No structural damage was recorded in those trials. Loss of the last connected drive or turning thruster frees a berth without refunding a craft. The drifting wreck can still collide. [Wing view](flight-log/27d-carrier-compact.jpg) follows the sortie. Press V again to return. Drag, arrow keys and the minimap allow independent camera movement.

On legacy Pilot seed 43, jump 4, second fork, a neutral helm marked Iris and held fire control on automatic. At 30 s Votive had dealt 504 hull damage, the wing had dealt 742 shield damage and Iris was at 96.4%. Two attacking fighters had hit shields. A third was still rallying out of range. The fixture now checks the whole wing's aim and requires shield hits by every committed attacker, with at least two attacking. It separately verifies that unassigned craft muster. In follow-through trials the target broke at 108.2 s with no skills, and 27.4 s with Scramble used twice. The latter involved three world collisions. This is a single matchup, not a balance estimate.

- The consolidated gate passed **1,011 of 1,011 checks** in navigation mode on the HTML hash above. Browser coverage included actual file and HTTP navigation. The isolated copy of the first attempt lacked the captains directory. A second run exposed the Blackwake regression. The subsequent firing test exposed the distinction between a committed wing and a reserve craft, described above. All suites passed together after the correction.
- Offline Chromium 145 tested 64 captures, including compact views, with 11 explicitly synthetic results, no browser errors or network requests. A simulated directory handle received one completed battle. The real browser download after reload contained three battles, and the command-line inspector read it. An actual user folder permission was not granted during automation.
- Separate live ZIP runs on seed 42 won the first battle at 1× in both modes. Pilot Tern took 150 ticks and fired 14 shots. Admiral Night Watch took 600 ticks and fired 234 shots. Both made a story choice, picked gear and resumed after reload. These checks do not establish nine-jump win rates.
- The clean source rebuild passed seven checks. Ebb and Rend and Counterpoint each completed 1,800 unmodified ticks at seed 42 with 61 audits and no interventions. Neither battle had ended by the 60-second observation limit.
- The private build and machine-readable results are under `playtests-local/`. The browser checks used cached Playwright 1.58.0 because the pinned 1.57.0 package was unavailable on the verification host.
