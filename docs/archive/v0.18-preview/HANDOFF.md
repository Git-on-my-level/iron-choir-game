# IRON CHOIR · v0.18.0-preview.2

Read [AGENTS.md](../../../AGENTS.md), [decisions](../../../docs/DECISIONS.md), [playtest evidence](../../../docs/playtests/2026-12-11-command-deck.md), [verification](../../../docs/VERIFICATION.md) and the [Drift handoff](../../../docs/archive/v0.17/HANDOFF.md). Keep the Keystone contracts.

## What to try before expanding the game

David wants to steer while routine actions stay automatic, make one or two consequential plays at each scale, draft unusual combinations within a run and reach specialist orders in one click. This preview tests those choices in the live game. Preserve the stable Drift download for comparison. Collect playtest notes before committing to a wider campaign, new resources or an expanded ability roster.

## Implementation

- The command bar and trial launcher live in `src/web/command-deck.ts` and `trials.ts`. Ram goes through ordinary observation, command ownership, pursuit and collision. The five-second pause is local to comparisons.
- `src/web/pilot.ts` produces short movement leases. `src/core/abilities.ts` exposes the same availability and cooldown gates to the HUD and simulation. During direct control 1 and 2 are skills. Fleet number selection returns after P.
- `src/core/passage.ts` derives normal blueprints from a validated draft and maps wear by socket. `src/web/passage.ts` owns only `iron-choir.passage.v1`. CommandTour handles the common aftermath. Flight results under alternate fits should be compared on the same build and runtime.
- Run the checks in [testing](../../../docs/TESTING.md) after changes. Regenerate the offline HTML and both playtest JSONs whenever their source hashes change. Keep the historical starter evidence separate.
