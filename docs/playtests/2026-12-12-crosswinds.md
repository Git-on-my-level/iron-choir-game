# Crosswinds · December 12, 2026

The player won again and enjoyed the second win less. For this private preview, the question is whether a second departure gives the player a plan they actually want to try. Watch which route they choose, when they leave the main fight, and whether they remember a client or caller when they reach the end.

## Two ways to play

1. **Pilot · Arc · 1**. Open the separate All ships edition. On a fresh profile it selects Arc. Choose Bus 13 and Double fare, the middle contract. Heavy bore arrives before the first shot. Win the higher-risk fork twice for two scrap and Vector jets, which pair with Heavy bore to fit another bow gun. Press **1** to commit for 1.4 seconds, followed by 0.8 seconds of braking. Shift cuts the burn. Leave room to stop. **2** is Shield breaker. Try holding onto the roll call when Mara phones.
2. **Admiral · Watch · 42**. Sign Special collection and turn on Veteran hunt. Choose Jump the Claim. While paused, select Pip and right-click the gold ring. Have the others deal with Repo or rush Red Skiff. The cache only pays if you win. Finish the hunt early and Repo stays out of the sector boss fight. If you leave Repo armed, expect a fresh ship next time. The second sector brings its own hunter.

![Arc has three story choices and three opening contracts](crosswinds/arc-job.jpg)

![Watch can split the fleet between the gold cache, Red Skiff and Repo](crosswinds/30a-veteran-deployment.jpg)

## What informed the design

- [Slay the Spire’s Neow](https://slaythespire.wiki.gg/wiki/Neow) offers a starting choice before a build takes shape. Here a client puts real gear on board immediately. The other half of the build depends on a choice you make in flight or at a wreck. The player can also decline the job.
- [Supergiant’s Hades update](https://www.supergiantgames.com/blog/hades-welcome-to-hell-update-patch-notes/) describes optional challenge conditions and bounties. Here a player can pursue a harder combination with a particular crew. Remember completed jobs, story endings and victories. Keep the hardware earned during a voyage on that voyage.
- [Subset’s Into the Breach interview](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-) describes showing a threat and making two goals compete for attention. Display the cache and the hunter while the game is still paused. Let a player decide whether to spare an escort. The optional pickup has no countdown.

## Earlier failures

The fitting comparison covered controls in a 960 × 540 pass and again at 1920 × 1080. Keep skill changes on their own lines. The private evidence folder retains both failure captures under `earlier/`. A first pass at Veteran added an opponent but produced 11 wins in 12 automated runs versus 9 in 12 without one. That led to a hunter that can follow the player into the guardian fight. Treat that early sample separately from the final build below.

On Arc, an earlier build changed the first skill to reverse on jump five after Double skin. The same route, opening job, choices and upgrades now retain Breach drive on **all nine jumps**. The corrected run cleared nine in 6,909 ticks, used Breach twice and never activated reverse. Compare `earlier/arc-before-double-skin-fix.json` with `trials/arc-double-fare.json`. The regression also checks both the refit preview and the live skill with and without prior ceramic plating, and confirms a flight deck still changes the ship's role.

## Matched voyages on the final build

The same steering policy, starter, job and numerical seed ran once each way. The automated crews used the mixed fork strategy and could buy upgrades. Arc used the expanded archive and battery option. The Watch study used its own fleet policy. Paired means they start alike. Decisions after the first fight can diverge as the ships take damage and earn gear.

| Crew | Seeds | Job position | Ordinary wins | Veteran wins |
| --- | --- | --- | --- | --- |
| Tern | 1–6 | 3 | 5 / 6 | 6 / 6 |
| Arc | 1, 2, 42 | 2 | 3 / 3 | 1 / 3 |
| Watch | 1, 2, 42 | 1 | 2 / 3 | 2 / 3 |
| Total | 12 pairs | | 10 / 12 | 9 / 12 |

All 24 voyages finished, covering 212 battles. Arc lost twice after seven clears with a hunter, once adrift and once when the convoy failed. Watch lost at First Voice on 42 both ways. Tern missed the convoy deadline on Soft Cargo on 6 without a hunter, then cleared the same route with one. A third ship can divert fire or change a collision. The sample is small and the pilots use scripts. These results justify keeping the hunt optional. They leave open whether it creates enough pressure for a returning human player.

The archive contains both losses and wins. Read `evidence/trials/` for these runs, `evidence/traces/` for two reference voyages, and `evidence/voyage-replay/` for screenshots and per-battle comparisons. The Arc run above and the reference voyages are outside this table. The recommended Watch courier opening is a separate browser exercise. Its payment fixture stages the position and the win.

## Verification

- Build **1.2.0-playtest.4**, December 12, 2026. The full check passed **1,129 / 1,129** across 75 suites in navigation mode. Strict typecheck passed for 104 source modules and five example captains. All 62 command contracts passed. A clean rebuild reproduced the outputs. Both Ebbandrend and Counterpoint reached 1,800 ticks at seed 42, each with 61 committed-state checks over 60 seconds and no interventions.
- Real Chromium navigation passed 104 rendering checks including negative controls for draw failure and graphics loss. Viewport flows captured 88 screens in the regular game and four in the separate All ships edition. The flow suite stages some results to exercise rare choices. The live runs used ordinary controls at 1× for 150 Pilot ticks and 600 Admiral ticks. The replay suite drove Tern 42 and Watch 7104 through all nine jumps twice each, with zero runtime differences and 75 capture hashes verified.
- The seed 42 recovery fixture used a real Move. Tern reached the cache at tick 165, Lark at tick 145. The hull has to be powered and belong to the deployment. A sortie or a wreck cannot claim it. The drive fixture measured about 507 m of travel in Arc's straight burn and braking window. Shrike turned about 180° while a heavier test ship turned 95°. The same skill can behave differently on a heavy refit.
- The web ZIP opened in an iframe and the extracted offline ZIP opened by file. Both contained the exact normal HTML. The All ships save and local log use separate keys. A browser may isolate each file's storage. A previous preview's career can be exported and imported in Settings. A restored voyage keeps its old track of choices but runs on current movement and fitting rules.
- Node 22.23.2, TypeScript 5.8.3, installed Playwright 1.58.0 with Chromium 145.0.7632.6 on the workhorse. The repository pins Playwright 1.57.0. No Safari, Firefox, mobile, public-store or human enjoyment claim follows from this pass. The older build and its generated files stay in place. The deployment worker initially counted the wrong number of receipt rows. Rechecking each of the 22 commands by name passed. The independent checks also verified each package, report and replay against the delivered bytes.

| File or input | SHA-256 |
| --- | --- |
| Source fingerprint | `534a5354d278d1f17ac97f859374b6dbc64c77a0d2270ac747174f80fd8f5165` |
| PLAY.html | `ba096de46dfcc4a2cd27a3f55a0fea1e2405342584214a341ec078e00e5f32a5` |
| ALL-SHIPS.html | `a7a6b592bcb28ed38b787fe7383c5809a1469ae43673f3ecaa99962b19d12be4` |
| Offline ZIP | `0a5f358b68fba6171c0be2eb3fe4b3bc6649c8b0db2796a91c6c122504af02e1` |
| Web ZIP | `afc4f66bfaa20eb306b5a6229491e7a3f218964773b20d6fc41afc24c2874a7b` |

The private bundle is under `playtests-local/crosswinds/`. In a clean copy use `npm run build`, `npm run package:game` and `node scripts/all-ships.cjs`. The last command generates the private edition and does not put its unlocks in either ZIP. For the Arc trace use `node scripts/voyage-helm-study.cjs --archive --starter arc --seeds 1 --strategy brave --upgrades --battery --job 2`. For each paired row above use `--strategy mix --upgrades --job N` and repeat with `--veteran`, using `scripts/voyage-study.cjs --mode admiral` for Watch.

[Another route](crosswinds/03c-alternate-route.jpg) · [Breach drive](crosswinds/arc-breach.jpg) · [Assisted courier result](crosswinds/30b-assisted-courier-paid.jpg) · [Assisted history screen](crosswinds/21b-assisted-honors.jpg)
