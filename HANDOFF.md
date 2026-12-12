# IRON CHOIR · The Returning Call

## Current playtest · 1.2.0-playtest.1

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
