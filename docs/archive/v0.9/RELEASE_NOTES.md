# IRON CHOIR v0.9 — The Long Throw

This is a behavioral and construction-polish release on the existing scenario catalogue. Open `PLAY.html` to play offline; the complete source, MCP bridge, five captain examples, regression tests and current measurements are included. See [verification](docs/VERIFICATION.md) for precise test counts, build hashes, truncation, performance and browser limitations.

## Capitals acquire a real firing envelope

The shaped-hull builder had ignored broadside layout. Seraph's captain was therefore presenting a side without the intended bank. Hollow hulls now receive the actual lateral hardware, with its mass, power demand, exposed geometry and cost. A new bank-aware envelope uses connected muzzle positions rather than a ship-center estimate. Target-velocity matching fades outside the engagement envelope, so a slow ship does not copy a distant charging enemy's velocity and back away before firing. Bounded target commitment reduces inconsequential switching without defeating explicit orders.

These are general changes, not name-based scripts for Wind Through Gold or Judgement. The light truss/ceramic Seraph and citadel-armored Dominion still represent different engineering choices; the scenario is not an equal-cost duel.

A separate shield bug was deleting projectile energy that survived a depleted field whenever the material was beyond that tick's segment. Residual shots now continue physically. Healthy shields still absorb what they can. This changes some earlier balance outcomes, rather than silently compensating for the bug with damage multipliers.

## Retrieve, accelerate, release, stand clear

Stock wreck drivers evaluate observed load mass, available force, retrieval distance, spin, useful runway and travel/coast time. They can fetch a useful distant derelict instead of preferring crumbs already beside the target. They stage behind the load, match velocity, accelerate with reciprocal grapple force, and release when speed and an observed material-intersecting trajectory justify it. They clear the lane and exclude the recently released root from immediate recapture.

The same policy applies across battles. It does not teleport cargo, grant collision immunity, guarantee a hit or peek through fog. Manual Push destinations remain explicit. The selected-ship contribution panel exposes phase, initial runway, planned release speed and estimated coast time.

**The Weight of the Dead** now places the stripped cruiser about 19 km center-to-center from its receiver, with over 14 km of useful acceleration/clearance space. The tugs begin several kilometers ahead and to the sides, so they must first retrieve it.

## Fortress architecture and magazines

Umbra's reactor has normal component durability rather than a reduced-HP override. A physical collar blocks the easy straight shot; an offset opening remains accessible to appropriately sized craft. Four separate perimeter plants, service piers and local defense posts provide more meaningful internal targets and power consequences.

Eight protected galleries hold **288 finite interceptors**, or 192 bombers with that fitting. This is stored inventory, not 288 simultaneous simulated fighters. The station's useful deployed limit is 24 interceptors (16 bombers); the existing 36-craft side-wide limit remains. Deep magazines prepare more slowly: 18 seconds per interceptor or 25.5 per bomber before supply effects. Stock carries actual mass/cost and destruction of a stocked gallery loses that inventory.

Departures follow material-checked, body-local dogleg paths around the new containment works. A blocked exit waits rather than spawning a craft through armor. No docking, manufacturing, resupply or infinite regeneration is introduced.

## Punish camping without an invulnerability aura

Large hollow hulls gain real inward-facing close-defense posts. Close-defense mounts cap practical reach at 1,250 m and per-shot damage at 42, retain finite traverse, need supplied power and acquire a sensor-dependent track. Bursts heat the mount and create a cooling window. Switching target restarts acquisition.

Fast passes, saturation, cooling, destroyed posts and severed power remain counterplay. These posts do not fire through intact ship material or deal automatic proximity damage. The coefficients remain provisional; controlled tests distinguish a camper from a fast crossing, not every possible attacker design.

## Verification and deliberate limits

The actual test and rollout results are in [VERIFICATION.md](docs/VERIFICATION.md), with independent JSON reports under `test-results`. Pixel checks retain missing-vessel/black-canvas negative controls, actual UI input, lifecycle recovery, every scenario/fitting, and the new inspector readouts. Optional screenshots are separate from mandatory pixel assertions.

The restricted runner cannot navigate actual file/HTTP URLs. Managed-mode evidence loads the exact standalone bytes into real Chromium; the normal developer pre-push hook rejects that exception and still requires both transports. Actual Claude Code model/client and physical mobile-device sessions remain unverified. Late fragmentation, crowded launch lanes and heuristic salvage are not globally solved. No balanced-economy or all-hardware performance claim is made.

Recommended next playtest: **The Architecture of War**, **The Weight of the Dead**, then **The Last Aperture** and the longer **Under a Falling Sky**. Compare participation and physical consequences, not just which side wins. Export the in-game Report with scenario, seed, time and the last relevant orders.
