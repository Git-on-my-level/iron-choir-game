# Verification — IRON CHOIR v0.11: Second Nature

The packaged implementation passed **494/494 checks**, including **80/80 real Chromium checks** and **44/44 dedicated unit-AI checks**. Strict TypeScript and SDK/example compilation also passed. The complete mechanics/integration/rendering run took **196.40 seconds**. That run overlapped an exploratory live rollout and is not a performance comparison with v0.10.

**Transport exception:** `gate:false`, `mechanicsAndRenderingVerified:true`, `browserMode:managed`. Both direct `file://` and localhost HTTP navigation were independently attempted with the current artifact and rejected with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Chromium exercised the exact standalone bytes through fresh managed pages, with real Canvas, JavaScript, input and pixel tests. No navigation certification is claimed. The normal pre-push hook still forbids managed mode and requires both real transports.

## Exact release identity

- Version: `0.11.0`
- Runtime source SHA-256: `e8c1d30f46532142e3ca0ba258d576907ce32f8c9c3942777f00bea97b624af3`
- Standalone SHA-256: `b432547d365fbb301d4d1bb00c36b15c6066de95efb7d1e2300d6d64e498932f`
- Node: `v22.16.0`; vendored TypeScript: `5.8.3`; tested Chromium: `144.0.7559.96`.

`PLAY.html` and `dist/index.html` are byte-identical. A clean source-only rebuild, with no copied emitted modules, reproduced all **47 dist files** and the standalone bytes exactly. See `test-results/release-rebuild.json`. The source fingerprint covers runtime source/public/server and the build script; `MANIFEST.json` separately hashes the complete packaged tree, including tests and documentation.

## Regression suites

| Suite | Passed / total |
|---|---:|
| core | 35 / 35 |
| polish | 29 / 29 |
| foundations | 63 / 63 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| tactics | 32 / 32 |
| living | 30 / 30 |
| unit-ai | 44 / 44 |
| mcp | 15 / 15 |
| rendering | 80 / 80 |

The AI cases include intact versus usable versus supplied guns, cooldown/brownout distinction, reachable/value-based ramming, physical shield interception, multiple screen assignments, explicit Move/Hold/power precedence, stale reports, own-view isolation, enemy-live-state exclusion, immobility, bounded recovery despite target changes, stocked/deployed/empty decks, carrier armament limits, loaded movement, actual contact attacks, commitment/progress watchdogs, guarded approach corridors and safe turning reservations.

Regrowth cases cover real new collidable anatomy, adjacency, fresh IDs, exhausted reserves, dead brains, empty regrown stores, occupied-site deferral, nonzero fragment-local coordinate transforms, affordable future offense, deterministic stepping and conservation of mass, world COM, linear momentum and angular momentum. The existing held-escort turning-clearance assertion was preserved, not relaxed to accept friendly crushing.

## Focused physical outcomes

The isolated loaded-carrier transit test covered **900.9 world metres in 30 seconds** toward a 1 km waypoint. More importantly, the real **Twelve Little Suns** browser fixture issued a visible clicked Move command with both fleets present and measured **526.9 metres in 20 simulated seconds**, with engine allocation **76%**. This is not a fighter-speed claim; loaded carriers remain heavy.

An unaided Myriarch-versus-inert-capital fixture produced **10 primary contact attacks** in 30 seconds. Total hull damage in that fixture was **3546.5**; that total is not presented as mandible-only damage because secondary weapons remain active.

The excision fixture began with **20 missing anatomy sections** and rebuilt **all 20 in 18 seconds**, with finite biomass loss. This is a selected distal patch, not a claim that every missing limb has identical fabrication time. A separate actual-browser excision restored **20** physical sections and increased sampled body pixels from **23,705** to **26,728**.

The living pulse negative control still records **700 changing live pixels** versus **0 after brain destruction**, while **130,726 body pixels remain**. The dead body was not removed to make it inactive. Missing-friendly, missing-enemy and black-canvas negative controls remain mandatory.

## Five completed live fleet runs

The optional current-source runner completed **five 60-second battles**, without wall-limit truncation. It checks finite physical state, nonnegative material/reserves and zero active thrust/offense/repair on brainless living bodies at each six-second sample boundary. These are real engagements, not inert-target fixtures. No result or hit is scripted. The curated Second Nature fit uses aggressive plasma capitals; First Hunger retains its original opposing fleet composition.

| Scenario | Seed | Tracked vessel | Primary attacks | Damage, all weapons | Sections regrown |
|---|---:|---|---:|---:|---:|
| firsthunger | 42 | Atlas carrier b3 | 197 | 23,436 | — |
| firsthunger | 42 | Myriarch | 7 | 26,696 | 106 |
| firsthunger | 17 | Atlas carrier b3 | 203 | 29,221 | — |
| firsthunger | 17 | Myriarch | 25 | 20,336 | 88 |
| firsthunger | 93 | Atlas carrier b3 | 183 | 23,920 | — |
| firsthunger | 93 | Myriarch | 24 | 22,960 | 115 |
| secondnature | 42 | Myriarch | 64 | 20,446 | 3 |
| secondnature | 42 | Eidolon carrier b2 | 47 | 3,643 | — |
| carrier | 42 | Eidolon carrier b1 | 5 | 3,914 | — |
| carrier | 42 | Eidolon carrier r1 | 6 | 4,936 | — |

A primary Myriarch attack is a contact-weapon action; a carrier's primary attack is its fitted gunfire. The damage column includes secondary weapons and must not be read as mandible-only or primary-only damage. Regrown count is cumulative fabrication, not necessarily the count still intact at 60 seconds. These samples establish participation, not dominance, optimal decisions or competitive balance. One First Hunger carrier lost powered propulsion later in combat but continued firing; the diagnostic explicitly reports physical drive loss rather than silently treating it as a healthy motion failure.

The final optional studies ran serially, without another local test/benchmark job. This remains shared-runner CPU timing, not a supported device target:

| Run | Simulation completed | Wall time | Truncated |
|---|---:|---:|---|
| firsthunger / 42 | 60 s | 33.75 s | No |
| firsthunger / 17 | 60 s | 26.64 s | No |
| firsthunger / 93 | 60 s | 27.22 s | No |
| secondnature / 42 | 60 s | 11.92 s | No |
| carrier / 42 | 60 s | 8.87 s | No |

## Reproduce

```sh
npm run build
npm run typecheck
# Once, outside the warm gate:
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
node scripts/benchmark-unit-ai.cjs
```

A restricted-runner diagnostic can explicitly use `CHROMIUM=/path/to/chromium IC_BROWSER_MODE=managed IC_TEST_SCREENSHOTS=1 node scripts/check.cjs`. It remains a documented exception, not the normal pre-push gate. `test-results/navigation-probe.json` records this environment's independent real-transport failures. All tests remain executable in the source package.

## Remaining limits

The new task pipeline is heuristic and can still be kited or congested. Shielding is real field interposition, not a team-wide shield pool; a ram can fail. Regrowth follows finite authored anatomy, cannot resurrect a brain, and has no feeding or reproduction loop. No guarantee of 10× large-battle throughput, all-hardware smoothness, perfect moving-obstacle pathfinding or balanced fleets is made. See [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
