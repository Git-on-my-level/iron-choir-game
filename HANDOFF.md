# IRON CHOIR · The Returning Call

## Cloud handoff

Base new work on `playtest/visible-choices` at **1.2.0-playtest.7**. The branch includes the normal offline game in `PLAY.html` and identical `dist/index.html`. The release on `main` is older. Read [AGENTS.md](AGENTS.md) before editing. Use the dated reports below for history. Paths under `playtests-local/` are machine-local snapshots and are never needed to build or run the game.

### Reproduce the game

Use Node 22 and Python 3.11 as in CI. The TypeScript compiler is vendored. Run these commands from the repository root, with Python in a virtual environment outside the checkout.

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium
npm run build
npm run typecheck
npm run test:contracts
npm run check
npm run verify:rebuild
cmp PLAY.html dist/index.html
git diff --exit-code -- PLAY.html dist/
```

On an image without Chromium system libraries, use a Playwright-ready image or install its dependencies during environment setup. For a quick simulation pass, `npm run test:core` skips browser acceptance. Browser tests write under `test-results/`. Keep generated test churn out of feature commits. Run `npm run package:game` for the standard offline and store ZIPs.

### Focused playtests

Each command below runs after the normal build. Open the generated file under `release/` or use its browser test. The alternate editions stay out of the distribution ZIPs.

| Focus | Generate | File | Exercise |
| --- | --- | --- | --- |
| Thorn, Pounce and Feeding frenzy | `node scripts/living-practice.cjs` | `LIVING.html` | `python tests/living_practice.py` |
| All 16 starters | `node scripts/all-ships.cjs` | `ALL-SHIPS.html` | `python tests/all_ships.py` |
| Carrier salvage and launch | `node scripts/carrier-practice.cjs` | `VOTIVE.html` | `python tests/carrier_practice.py` |

Start with [Feeding frenzy](docs/playtests/2026-12-12-frenzy.md) for the remaining crossing risk. Run `node docs/playtests/frenzy/practice.cjs` for the autonomous Jackal and `node docs/playtests/frenzy/compare.cjs` for controlled approaches. Compare the results arrays with the checked-in samples, keeping the baseline intact. Preserve pilot steering, actor permissions, deterministic physics and save compatibility. For campaign changes, check both Pilot and Admiral on a fresh run and a resumed save. See [Crosswinds](docs/playtests/2026-12-12-crosswinds.md) for route and build variety and [Clear signals](docs/playtests/2026-12-12-clear-signals.md) for fleet and carrier choices.

## Private preview · 1.2.0-playtest.6

Use `playtests-local/spring/`. [Spring back](docs/playtests/2026-12-12-spring.md) covers the drill, approach timing and known collision risk. The prior Tide build is intact. Build the practice file with `node scripts/living-practice.cjs` after the regular build.

## Private preview · 1.2.0-playtest.5

Use `playtests-local/tide/` and [the Tide report](docs/playtests/2026-12-12-tide.md). The campaign, all-starters playtest and helm drill are separate files. The previous generated distributions stay in place. Regenerate LIVING.html with `node scripts/living-practice.cjs` after a build. Run `tests/living_practice.py` with the browser environment. Only the helm drill puts you directly into a living ship. A recruited Thorn can still be piloted from Admiral mode.

## Private preview · 1.2.0-playtest.4

Crosswinds is isolated under `playtests-local/crosswinds/`. The alternate All ships file opens on Arc and keeps its own profile and flight log. The regular game and both ZIPs use the normal unlocks. Keep the existing public build and earlier preview files intact.

Start at [the field notes](docs/playtests/2026-12-12-crosswinds.md) for seeds, study methods, limits and evidence. Route recommendations are a pre-departure choice. Only the exact seed and the selected contract and challenge enter the journal. Explicitly test both an old save and both new seats before changing a reward, route or unlock. The current drive, combination hardware and simulation apply to reconstructed fleets as well. Compare strategies using the same seed and settings, keeping failed and unfinished runs.

## Private preview · 1.2.0-playtest.3

The latest private game is `playtests-local/clear-signals/PLAY.html`. The preceding build and its profile are left in place. For a direct exercise use the separate `VOTIVE.html` practice copy. It starts with a staged victory, then uses real choices and battles. New web departures opt into `startRun(profile, id, seed, true, 2)`. Keep both the older unversioned journal and the previous expanded journal readable. Check the [evidence, references and tradeoffs](docs/playtests/2026-12-12-clear-signals.md) before changing the carrier or reward rules. The public release and top-level generated files have not been promoted.

## Private preview · 1.2.0-playtest.2

Use the separate local preview, or rebuild from source in isolation. Keep the previous HTML and player profile intact. Start a fresh voyage for the expanded chart. For a report, read the latest file from the player's chosen flight folder with `node scripts/inspect-voyage.cjs <folder>`. A profile export contains different information. See [evidence and limits](docs/playtests/2026-12-12-flight-log.md).

## Previous playtest · 1.2.0-playtest.1

Try Night Watch on seed 652597897, second opening fork. Compare upgrading three ships with Field coils, hiring Wisp and fitting Pip alone. Try Tern on the first fork for a missile refit. See [current evidence and limits](docs/playtests/2026-12-12-visible-choices.md). The material below describes the 1.1 baseline.

Open **PLAY.html** to play the desktop game offline. For a quick comparison, try seed 42 as Pilot in Tern, then switch to Admiral with Night Watch. Keep a checkpoint for each. [Release files](docs/PUBLISHING.md) and [verification](docs/VERIFICATION.md) describe how to produce and check each edition.

## Direction

After the Command Deck playtest, David approved the ship-relative helm and chose two story roguelite modes with short runs, frequent salvage, little permanent power and a darker mystery. He wants quick restarts and a sandbox that stays freely accessible. The primary loop is the nine-jump voyage. The original training tour, Blackwake, the three-battle Passage and Command Deck comparisons remain available under How to play.

In the 1.0 playtest, seven clears still felt flat. A speed boost made a closing corvette harder to manage. Keep a guaranteed way to improve installed hardware between fights, call out the gear a refit removes and make a dangerous approach legible before the first impact. The [1.0 record](docs/playtests/2026-12-11-returning-call.md) remains the baseline.

See [the decision record](docs/DECISIONS.md), [measured runs and remaining taste questions](docs/playtests/2026-12-12-tempered.md), [the previous preview](docs/archive/v0.18-preview/HANDOFF.md) and [project history](docs/project-history/CONVERSATIONS.md). Keep the [Keystone contracts](AGENTS.md).

## Who owns what

- `src/core/voyage.ts` owns route state, earnings, wear, discovery, choices and the deployment adapter. A short command journal rebuilds each seat. `voyage-fits.ts` authors ordinary blueprints. `voyage-encounters.ts` owns the forks, geography, opening orders, goals and guardian withdrawals.
- `src/web/voyage.ts` presents the state and connects it to the common battle loop. `voyage-store.ts` alone writes `iron-choir.profile.v1`. Preference sliders use `iron-choir.preferences.v1`. A blocked storage port allows play and export in memory. Do not repair a malformed original by overwriting it.
- `voyage-pages.ts`, `voyage-art.ts`, `voyage-diagrams.ts` and `voyage.css` render menus, maps and physical previews. `voyage-hud.ts` follows known contacts and the player's command ships. Manual camera movement takes priority. `firmament.ts` and `score.ts` are presentation only.
- `hull-mods.ts` builds ranks and paired modules on physical parts. `fitting-preview.ts` compares constructed ships. `abilities.ts` derives two skills from installed equipment and verifies live mounts before firing. `flight-recorder.ts` groups actual damage and follows fired rounds. `voyage-hazards.ts` reads only allowed reports.
- The engine still owns firing, movement, observation, collision, resource accounting, damage and launch checks. The existing tour loop advances encounters on committed ticks. Aftermath animates copied effects until dismissed. The voyage records the terminal result once, before the next page opens.

## Keep saves reproducible

Player saves contain IDs and choices. Changing route order, hand ranking, eligibility, reward order, prices or the leading ship permutation can reinterpret a saved order. Preserve those rules for profile v1 or introduce a new reader with old save fixtures before changing them. Never reuse an ID for a different item. A fresh run gets a snapshot of the archive so an Admiral discovery cannot reroll an open Pilot hand.

Keep `tests/v100-salvage.json` and the earlier carrier workshop replay fixture. A pending 1.0 draft gets a separate upgrade hand while preserving all existing refits. Moving from 1.1 back to 1.0 requires a pre-upgrade archive.

## Next playtest

Compare a Tern fifth rail with a bow shield. Check when the build first feels stronger, whether a pilot can predict Fire curtain's losses without opening details, and whether Crash reverse or Rook's sideways burst changes a close pass. Check Votive against the second guardian and Night Watch through a flagship loss. Record real time including pauses and menus. Scripted flight and fleet studies cover mechanical completion. They do not measure how long a person reads, plans, experiments or enjoys a build. Check [testing](docs/TESTING.md), [limits](docs/KNOWN_LIMITATIONS.md) and [extension recipes](docs/EXTENDING.md) before making changes.
