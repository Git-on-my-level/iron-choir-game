# Verification — IRON CHOIR v0.13: Ebb and Rend

The exact final release passed **615/615 checks**, including **96/96 real Chromium checks**, **45/45 dedicated balance checks**, **51/51 expansion checks** and **44/44 unit-AI checks**. Strict TypeScript compilation and SDK/example type checks passed. The combined mechanics, integration and rendering run took **159.21 seconds** on the shared runner. An independent audit constructed all **5,280 hull × weapon × utility triples**. Six ordinary 90-second operation runs and twenty baseline/current duel runs completed without wall-limit truncation.

**Transport exception:** `gate:false`, `mechanicsAndRenderingVerified:true`, `browserMode:managed`. Fresh direct file and localhost HTTP launches of this final artifact both returned `net::ERR_BLOCKED_BY_ADMINISTRATOR`. The exact HTML bytes were exercised in real Chromium via managed blank-page injection, with actual Canvas rendering, controls, positive/negative tests and current source/artifact hashes. This is not file/HTTP launch certification. The normal local gate and pre-push hook still require both transports and reject managed mode.

## Exact release identity

Version: `0.13.0`. Runtime source SHA-256: `238cdf9867861259e6cd41c3a72a659b4796a4fae2e72805be8991db969458c5`. Standalone SHA-256: `d5d3aaa6970d629cd469f9162ba772247d3a9a692789b558f7b333cf288f94be`.

Node `v22.16.0`; vendored TypeScript `5.8.3`; Chromium `144.0.7559.96`. There are 47 strict source modules, five example captains, 32 hulls, 32 fittings, 15 weapons, 11 utilities, 17 doctrines and 35 authored scenarios plus custom battles.

`PLAY.html` and `dist/index.html` have identical bytes. An independent clean source-only tree, without copied `dist` or `PLAY.html`, reproduced **all 51 emitted dist files plus the standalone HTML byte for byte**. The runtime fingerprint covers source/public/server and the build script; `MANIFEST.json` separately hashes the packaged tree except itself. Exact file comparisons are in `test-results/release-rebuild.json`.

## Regression suites

| Suite | Passed / total |
|---|---:|
| polish | 29 / 29 |
| core | 35 / 35 |
| mcp | 15 / 15 |
| foundations | 72 / 72 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| tactics | 32 / 32 |
| living | 30 / 30 |
| unit-ai | 44 / 44 |
| expansion | 51 / 51 |
| balance | 45 / 45 |
| rendering | 96 / 96 |

The full gate rebuilt the artifact, checked SDK/example types, and verified that source and artifact did not change during the run. New checks do not replace earlier carrier, actor-authority, observation, fragment, collision, service, regrowth or geometry contracts.

The new balance fixtures cover all five organic hulls with both reservoirs empty; nonorganic/dead-brain/zero-dt negatives; bounded passive/burst/recharge work; four-second hull-impact delay; Hold/Auto/Burst authority; tiny manual reserves; stock and charge isolation; empty regenerated glands; same-phase brain damage; fragment inventory ownership; detached observations; bounded recovery and target-independent cooldown; observed-material targeting; independent articulation; finite trace budgets, penetration endpoints, gaps, rocks and friendly blockers; actual damage versus missed-swing progress; paid armor beneath conduits; physical rim emitters and their loss; real declarative deployment; near-equal fleet budgets; an autonomous damaging Gnath; and preserved collision accounting for both independent allies and same-root fragments.

### Intentional contract updates, not hidden skips

Organic mending no longer has a finite-biomass cost. The old one-for-one finite maintenance check now uses the mechanical fabricator it still applies to; new organic checks require zero substrate spent during mending. Stalker deadline assertions read the authored doctrine limit, and recovery fixtures damage real tissue rather than inventing a capability percentage. Growth-blocking tests choose an actually missing slot before accelerated work begins.

The carrier-opening fixture initially reported 0.73 HP of friendly collision damage. Investigation found two pieces of the **same destroyed Crescent** recontacting at 15.37/15.43 seconds, not carrier/wing traffic. The original inclusive counter and all damage are retained. New fleet-versus-self-fragment counters must sum exactly to it; the carrier regression requires zero inter-vessel fleet impacts, and two physical tests verify neither category has immunity. The independent Shapes opening still requires zero **inclusive** friendly damage for seeds 42 and 17. This distinction is recorded rather than silently deleting the damage.

A separate early Shapes traffic regression was fixed with bounded relative-speed reaction room. No collision damage threshold, geometry or friendliness immunity was changed to make traffic tests pass.

## Actual operation rollouts

Each run uses the ordinary declarative operation and default captains. No damage, retreat, regrowth, target success or reinforcement is injected by the recorder. All six reached 90 simulated seconds; none had ended by then. Finite position/HP/electrical charge and regenerative reserve bounds are checked throughout. The recorder preserves actual role changes, body/root identities and ten-second samples.

| Operation | Seed | Completed | Passive HP | Burst-mended HP | New parts | Melee hull HP |
|---|---:|---:|---:|---:|---:|---:|
| ebbandrend | 42 | 90 s | 5,661 | 22,456 | 269 | 86,655 |
| glassandiron | 42 | 90 s | 0 | 0 | 0 | 0 |
| firsthunger | 42 | 90 s | 15,471 | 39,409 | 470 | 10,342 |
| sporegarden | 42 | 90 s | 1,814 | 20,000 | 224 | 2,204 |
| ebbandrend | 17 | 90 s | 4,218 | 16,218 | 206 | 59,786 |
| glassandiron | 17 | 90 s | 0 | 0 | 0 | 0 |

Passive/burst columns count existing HP restored across both fleets, not net fleet value, regenerated HP or a single organism. New parts are actual fresh material. Contact hull HP excludes kinetic collisions and shield work; contact-hit counts can exceed swing counts because a cut crosses multiple pieces.

**Observed recovery, not a scripted wave.** In Ebb and Rend seed 42, Gnath b8 recovered at 9 seconds and returned to melee at 27; b6 recovered at 31 and returned at 49; b7 recovered at 36 and returned at 49 after an early-ready exit. Seed 17 also produced recover/return cycles, including b8 returning twice. Spore Garden's Vesper b2 recovered at 60 seconds and returned to engagement at 81. These demonstrate bounded local cycles, not coordinated fleet coverage or guaranteed tactical success. Some disarmed recovering creatures return as rammers instead of regaining all weapons.

**Myriarch limitations remain visible.** In Ebb and Rend, the titan registered 28 and 13 primary strokes, 3,074 and 4,970 contact hull HP, and 7,676 and 3,577 contact shield HP for seeds 42/17. Its other surviving weapons also fired. In First Hunger seed 42 it was kited/disarmed before landing a primary bite and later lost usable propulsion, while other living attackers dealt contact damage. That failure is retained in the evidence: this release does not assert useful melee participation in every matchup or immunize exposed mandibles/drives. Fleeing ranged fleets and nerve/organ loss are still counters.

**Hollow comparison is cost-aware, not a win-rate claim.** Glass and Iron uses two Lyras (80,944 total fitting cost) versus three Atlases (81,984), within 1.3%. Both 90-second runs remained live. Independent fleet collision damage was zero; same-root wreck recontact remained physical and was recorded separately. Longer matches, additional weapon mixes and human playtesting remain needed before assigning final prices or claiming parity.

Raw reports: `test-results/v013-final-operations.json` and `v013-seed17-operations.json`. Each records the final build identity. Wall times are diagnostic shared-runner timings, not FPS, simulation-speed guarantees or an A/B performance study.

## Controlled before/after duels

The same harness loads either the supplied v0.12 compiled engine or the final v0.13 engine, with seeds 42 and 73. It tests Gnath/Bastion, Myriarch/Dominion, Talon/Bastion, Lyra/Atlas and Seraph/Dominion, up to 120 seconds or an earlier actual outcome. The fixture replaces original fleets and clears inherited bounds/chart; melee opponents receive an ordinary hold order, not disabled weapons or a successful-hit script. All twenty runs completed within the wall bound. Fitted costs are reported and most pairs are **not** equal budget. The baseline has no separate contact-damage counter; absence of that field is not proof of zero historical contact damage.

Gnaths made zero primary swings in the two baseline runs. In the revised runs the main body recorded 13,984 and 3,251 contact hull HP with 126 and 24 primary strokes. The main-body Myriarch recorded 28,929 contact hull HP in each revised 120-second hold-opponent trial. This establishes better contact functionality; the small fixture set is not a population win-rate estimate.

The one-on-one shielded samples showed materially longer survival in Talon/Lyra tests and a changed Seraph/Dominion damage exchange. Stronger fields, structural backing, targeting and survival interact, so no individual multiplier receives sole causal credit. Lyra costs materially more than Atlas in that fixture; its outcome cannot be used as proof that hollow hulls are over- or underpriced. The near-budget-matched operation is a separate experiment.

Reports: `test-results/v012-final-rollouts.json` and `v013-final-rollouts.json`, including the original baseline identity. Obsolete tuning pilots were excluded from release evidence, particularly an early replaced-fleet fixture that had retained an old battle envelope.

## Construction matrix

The fast regression gate checks 480 pair-covering fittings. A separate audit constructed **all 5,280 triples** and passed **72/72 audit checks** in 71.54 seconds. It validates actual fitting construction, finite data, connectivity and supply, not just registry acceptance. Construction coverage is not an exhaustive combat-state, balance or adversarial-input proof.

## Actual Chromium checks

Every authored scenario and all starting fittings are exercised from the built registry. Five new focused checks operate the living reserve controls, observe slow mending under Hold, spend real burst work without biomass loss, destroy a real brain through Systems Lab, and render Glass and Iron with actual fields and no false organic meter. The generic operation loop covers both added scenarios.

Retained positive/negative controls detect shipless/blank rendering, brain-dependent living pulses, changed physical regrowth, service-beam loss after power failure and lance charging. There were no unhandled page exceptions, unexpected console errors or required external service/model requests. Screenshots were rendered from the final HTML; filenames carrying older version numbers name retained regression scenes, not old binaries.

Current new screenshots are `v013-regenerative-surge.png` and `v013-glass-and-iron.png`; the same run refreshed prior living, carrier, capital and specialist scene images. The browser reported 8.43 passive HP and 182 burst HP in the explicit Gnath control fixture while its fabrication stock stayed at 1,400. Input/UI/pixel checks are real, but no Safari, Firefox, physical mobile, unrestricted transport or third-party model client session is certified.

## Reproduce

```sh
npm run build
npm run typecheck
npm run check
npm run bench:polish
IC_BENCH_SEED=17 IC_REPORT_PREFIX=seed17 npm run bench:polish -- ebbandrend glassandiron
IC_BENCH_SECONDS=120 npm run bench:balance
npm run test:content:exhaustive
```

Use environment-variable syntax appropriate to your shell. For a baseline duel, point `IC_ENGINE` at an extracted, built v0.12 source directory. Warm build/core tests require no installs because the compiler is vendored. Real browser tests require the documented Playwright/browser setup. Managed injection is an explicit exception, not an acceptable local pre-push gate.

The source and foundation bundles contain the current evidence and retain previous design/release provenance. `MANIFEST.json` hashes the current source tree; the outer package report separately checks archive integrity, current-copy equality and final output hashes. No competitive-final balance, synchronized wave commander, perfect traffic, free biomass harvesting, brain resurrection, continuous soft-body physics or large-battle 10× result is claimed.
