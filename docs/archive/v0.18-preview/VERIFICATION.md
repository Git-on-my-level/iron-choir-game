# Verification · v0.18.0-preview.2

The [build](../../../dist/build.json) identifies both source and standalone HTML by SHA-256. Compare it with the reports in the [Command Deck trial notes](../../playtests/2026-12-11-command-deck.md). The comparison baseline is tagged v0.17.0. Current evidence comes from the [workflow](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) for the matching revision and its `validation-evidence` artifact. Files under `test-results/` in the source tree are historical.

- `npm run check` runs the strict build, captain examples, mechanics, integration and real file and HTTP rendering checks. Rendering includes negative controls and intentional recovery faults.
- `python3 tests/first_command_browser.py` plays through the offline tour and campaign, checks order previews and aftermath, and verifies that campaign outcomes preserve tour progress. It uses fixed steps, direct selection helpers and separate assisted transitions.
- `python3 tests/drift_browser.py` checks a pinned Foundry duel, a paused right-click order, shot-driven rock fracture, and safe versus exposed hulls. These use assisted placement. The mineral trial lowers the rock to one HP and checks for zero hostile contacts before firing.
- `python3 tests/command_deck_browser.py` exercises Ram targeting, cancellation, comparison pauses, specialist orders, all three helm trials, skill reuse, notes, a full three-win run and checkpoint reload. It drives the UI with a controlled clock and advances the long campaign battles using the game’s step API.
- The eight study scripts in [testing](../../TESTING.md) exercise the training route, campaign, maneuvers, pursuit, launches, new designs, skill activation and draft combinations. The release workflow also checks five unassisted scenarios for 60 simulated seconds or a declared result, runs `npm run verify:rebuild` and compares the committed build byte for byte.

See [v0.17](../../archive/v0.17/VERIFICATION.md) for earlier results. These tests cannot determine how a human will read a battle or establish balance across seeds.
