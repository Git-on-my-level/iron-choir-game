# The First Command · Player feedback · 11 December 2026

## 01 · Let the player see the decisive moment

**Addressed in v0.16.** In v0.15.0, The Crossing ended in defeat at 7.7 seconds on seed 42. The player missed the destruction because the debrief immediately covered the battlefield. The supplied screenshot showed “Cargo destroyed” while both starting ships were still active. The important event to show here is the loss of Pilgrim’s vault. The whole ship need not explode.

**Code inspection.** In `src/web/main.ts`, the final tick calls `renderUI(true)` before the next battlefield draw. In `src/web/command-tour.ts`, `finishIfNeeded()` saves the result and immediately opens the modal. The simulation also stops advancing visual effects. Simply delaying the modal could leave a frozen impact.

**Proposed change.** Commit the outcome and checkpoint once at the decisive tick. Keep the battlefield visible and let the last impact and debris play out. Mark the affected objective when it would otherwise be easy to miss. Show a small outcome notice and let the player open the debrief when ready. Preserve camera control and allow immediate skip.

**Acceptance check.** At normal speed and fast-forward, verify that the player can see what ended a victory and a defeat before any modal covers the action. Include vault loss with the carrier still active. Check that inspecting the aftermath or skipping it never changes damage, elapsed mission time, remaining kits or the saved result. Verify retry and next mission still work.

## 02 · Show orders immediately during tactical pause

After completing The First Command, the player reported that fleet control felt awkward. Paused orders became legible only after resuming. Read accepted movement and targeting intents for the map, selection summary and helm controls. A replacement or release must be visible without spending a tick.

## 03 · Give maneuver orders distinct consequences

The player found Orbit and Broadside hard to distinguish. Compare actual movement around a contact and the direction the ship faces. Include a powerless ship and a player-selected range so maneuver changes still respect the underlying physics and orders.

## 04 · Give the player command responsibility

The completed tour felt like training. Add an independent operation where committing the whole fleet carries a cost and the player must make another decision after the opening. See [Blackwake trials](2026-12-11-blackwake.md) for paired outcomes. Human retesting is still needed.
