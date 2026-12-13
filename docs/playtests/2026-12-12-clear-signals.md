# Clear signals · 12 December 2026

**1.2.0-playtest.3** is a private desktop playtest. The full game lives in `playtests-local/clear-signals/PLAY.html`. Start a new Pilot or Admiral voyage to get the new draws. Earlier journals keep their chart, purchases and aircraft rules. Local files can have separate browser storage. To bring unlocks over, use **Settings → Export archive** in the earlier game, then **Restore from file** on the new title screen. Keep the original archive.

## A short route through the changes

Open the separate `VOTIVE.html` in the same directory. It stages the first victory on Pilot seed **2735886036**. All subsequent choices and battles use the normal game. Its profile and flight record live in memory. Reload to try the other branch.

1. Help Kit **sort parcels for a yard discount**. Read the price and expiry above the chart. [The offer after Flight control I](clear-signals/28-assisted-votive-deal.jpg) reproduces the ship and perk in the original report. The old screen put three affordable choices behind a small button below the chart.
2. Try **Widow maker** instead. [Compare salvage](clear-signals/29-assisted-wing-preview.jpg) shows six fighters leaving and four bombers joining. Votive keeps the other six fighters. Use **Edit wing** to try [all five splits](clear-signals/29b-assisted-wing-controls.jpg). Three fighters and two bombers use the same space on each deck. The ratio applies to every deck on that ship and is free to change between fights.
3. Open [Preview second pick](clear-signals/28b-assisted-votive-yard.jpg). The yard draws separately for each wreck and ship. It includes an upgrade and a refit when both are eligible. Reopening or reloading a saved game preserves the hand. Normal prices are 2 scrap for an upgrade and 3 for a refit. Eligible deals cost 1. Taking scrap or a fleet-wide upgrade closes the yard.
4. Jump and watch [the wing in flight](clear-signals/29d-wing-deployed.jpg). Press **V** to watch the wing or return to your ship. The two stocks share launch berths. They alternate while both are available. A blocked launch keeps its craft and turn.

In a full voyage, hover, click or use the part selector in Ship plans. [A stern emitter](clear-signals/04c-hover-shield.jpg) shows its face and health. Compare Fire curtain [before](clear-signals/23d-fire-curtain-before.jpg) and [after](clear-signals/23e-fire-curtain-after.jpg). Tern loses the shield emitters and repair gear, gains flak and tracking, and retains its rail battery. The diagram uses the actual fitted hull. These are rated plans, so wear in the next fight is tracked separately.

## Why these choices

- [FTL's equipment responses](https://ftl.fandom.com/wiki/Blue_Options) give a piece of kit a second use outside combat. In this game, look at the incoming call before jumping. Surviving gear can unlock a third job. An escort can collect stranded children while the flagship ferries welders. A mixed deck qualifies for both fighter and bomber jobs. [Kit's mail offer](clear-signals/08b-assisted-story.jpg) shows the terms before the choice.
- [Starsector's fighter wings](https://starsector.wiki.gg/wiki/Fighters) suggested making deck space a build decision. The trade here is coverage versus slower, heavier strikes. The simulation pays the mass of the craft actually on board. Telling a carrier to Scramble does not grant extra inventory.
- [The Cobalt Core developers' account of combat and crew dialogue](https://www.gamedeveloper.com/design/how-cobalt-core-makes-movement-as-exciting-as-fighting-in-its-roguelike-deckbuilder-combat) informed the short exchanges. Callers want a concrete favor. The pilot can see the cost, the crew's reply and the outcome. Inez follows the missing rescue calls through three signals and the ending.

The pool grew from 51 to **63 battle sites** and from 24 to **36 events** with 108 responses. Both seats use the pool. Each voyage still visits nine jumps. Each briefing now separates the radio call, the objective and the tactical hint. New encounters include five carrier matchups, three rear attacks, three offset capture zones and three raids that can end at a transmitter while the marked ship still flies. These groups overlap. Only survival and courier crossings use deadlines.

## Playtest observations

| Setup | Input and observation |
| --- | --- |
| Tern, Pilot, seed 1, jump 1, fork 1, Patch Me Through | One Move order to the transmitter won at tick 377, 12.57 simulated seconds. The enemy was still active. |
| Tern, Pilot, seed 7, jump 4, fork 1, Special Delivery | One Move order reached the transmitter at tick 658, 21.93 s, under bomber attack. |
| Pilot, seed 2, jump 1, fork 0, Overtime | The courier extracted under opening orders in 26.9 s. |
| Votive, mixed stock, real simulation ticks | Scramble launched fighter, bomber, fighter, bomber with zero collisions in the fixture. The new physical checks cover split ownership, unavailable launch space and exhaustion. |
| Votive, seed 7 journal | The same purchase restores eight bombers in the earlier format and six fighters plus four bombers in the new one. |
| Pilot and Admiral, seed 42, offline ZIP in Chromium at 1× | Tern won after 150 ticks and 14 shots. Watch won after 600 ticks and 234 shots. Both continued through a story, salvage and reload. These are opening battles, not full voyages. |

### Shield pressure

An empty bow on Tern could leave the old combined meter at 76%. The HUD now labels the weak side at [40% or below](clear-signals/05d-assisted-bow-low.jpg) and marks [a breach](clear-signals/05e-assisted-bow-down.jpg). These screenshots use controlled charge levels. No flight export was available for the reported hit. New local recordings preserve each facing's low, down, offline and recovery transitions at committed ticks. They cannot identify every change within a tick.

During the last 40% of a live field, each healthy adjacent emitter on the same power network can spend up to 7.5% of the exposed hit, retaining at least 60% of its own charge. A missing, down or suppressed emitter cannot help. An initial 12.5% share failed the wing-pressure regression. The smaller share passed.

| Controlled comparison | Earlier | New |
| --- | ---: | ---: |
| Tern, first beam hit through to hull | 10.5 s | 11.9 s |
| Tern, first rail hit through to hull | 16.8 s | 19.2 s |
| Tern, first siphon hit through to hull | 9.0 s | 9.0 s |
| Votive vs Iris, seed 43, priority target, no skills | 108.2 s | 142.6 s |
| Same fight with Scramble | 27.4 s | 27.3 s |
| Votive vs Iris, seed 44, with Scramble | 56.9 s | 52.8 s |

Watch for long passive stalemates. These reference encounters show a cost to the extra reaction time. They do not establish a win rate. Another limit worth watching is the one-purchase rule. If a ship acquires both wing cards and then removes its flight deck, it cannot draw those same cards a second time.

## Verification and reproduction

The prior local build remains at `playtests-local/PLAY.html` with SHA-256 `be5a564dcb919e5cdcc9fe6528dbcaebcdbd355628d6dd5573fbb7924548ec70`. The repository-root HTML, manifest and public release were left alone. The new preview's `receipt.json` covers the standard game and ZIPs. Both ZIPs passed CRC checks and contain the byte-identical game at the root. The practice file is separate.

| Item | SHA-256 |
| --- | --- |
| Game source fingerprint | `6a3f8f56677987a1bd102d682030894f0c917ff89d931d332d42f4178eeb03ea` |
| PLAY.html and dist/index.html | `6dd371be1cd1bf9cbc75de6173c396563c52ec69ac3948758f5ce2bc52dc61cc` |
| VOTIVE.html | `9f75011577558327d1b0d72fe22fad8fcc8ea24701c759d302ca09036d25cd21` |
| Offline ZIP | `6a6535968a04c3d20d37d337d1dd9cf9090ab6182dd61425612b8720823ea1d8` |
| Web ZIP | `fde0c1e52fd77fcfea8be5d104506a7d06821d7b430c3ea1afe879cd936cd757` |

An isolated M5 Max ran Node 22.23.2, cached Playwright 1.58.0 and Chromium 145.0.7632.6. The repo pins Playwright 1.57.0. Inspect `playtests-local/clear-signals/evidence/` for the local reports. No public CI or store deployment was performed for this preview.

- The normal file and HTTP navigation gate passed **1,067 of 1,067** checks, including 104 rendering checks. The two rendering console messages came from injected draw and context-loss controls. Source-only reproduction passed all seven checks across 103 outputs.
- Two unmodified 60-second scenarios, Ebb and Rend and Counterpoint, each finished 61 invariant checks without intervention, seed 42.
- The separate voyage browser run recorded 80 screenshots, 12 assisted outcomes, zero errors and zero network requests. Screenshot review caught an inherited hangar grid pushing the ship diagram below the fold. The corrected layout and visibility assertions passed. The natural 1× checks are reported separately above.
- The first practice generator produced an invalid JavaScript object expression and fell through to the menu. The corrected generator parses its output before writing. A separate offline browser pass verified the mail offer, wing selection, second purchase, deployment, reload and profile isolation against the practice hash above.

Reproduce from the source bundle in a fresh directory with the browser dependencies installed.

```sh
npm run check
npm run package:game
python3 tests/voyage_browser.py
python3 tests/voyage_live.py
node scripts/carrier-practice.cjs
python3 tests/carrier_practice.py
npm run verify:rebuild
npm run test:soak -- --seconds=60 --scenarios=ebbandrend,counterpoint --name=perks-soak
```
