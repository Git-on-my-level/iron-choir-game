# IRON CHOIR v0.8 — Under a Falling Sky

This release focuses on useful ship behavior, protected carriers, active defensive batteries, physical wreck weapons, and a combined-arms endurance siege. It is a playable prototype, not a balanced or unlimited-scale release.

## Playable changes

**Batteries that can see out of their own hull.** Generated gun sockets on open frames and large ships now have free outward lanes. Each mount chooses a target inside its own range, arc, actual traverse and unobstructed material line. Primary focus fire no longer silences independent secondary defense. The fortress gains real inward, mouth and outer coverage rather than scripted damage.

**Useful ion support.** Ion projectiles gain practical reach and speed. A shield hit briefly reduces regeneration of the struck sector to 25%, then it recovers; repeated hits refresh rather than stack unlimited suppression. Capacitor drain still requires hitting exposed hardware on that actual connected power network. A collapsible contribution report shows main/secondary shots, shield and structural work, and energy drained.

**Sheltered launch courts.** Compatible Eidolon/fortress bays launch inside their hull envelope along real swept exit lanes. Carriers stabilize heading while craft leave. Blocked ports wait without consuming stock or falling back to an exposed spawn. Craft clear departure before mustering for a group attack. Finite supply, mass transfer, active limits and ordinary collisions remain. No docking, repair, refill or refund on Recall.

**Mule wreck drivers.** The new forked salvage corvette installs heavy, power-hungry induction grapples. Position behind an observed wreck, couple, accelerate and release it at enemies. Forces and torque have equal-and-opposite reactions; anchors, power loss, occlusion, high relative velocity and manual override can prevent coupling. Wrecks keep their original physical material and normal collision rules.

Select a tug → **Push** → click an observed wreck → click a destination. The offline `push` command uses default salvage planning. Movement-scoped agents use the same mission. The fifth TypeScript example, `wreck-marshal.ts`, is included as source and compiled import.

**Traffic and maneuver polish.** Earlier braking, same-scale spacing and actual friendly-material checks reduce immediate pileups and backing through capitals. A coarse radar contact can no longer fill a known station's publicly mapped opening with an avoidance circle. These changes do not make fleet traffic collision-free.

## New operations

**The Weight of the Dead:** two tugs, a stripped capital hull with no free initial velocity, and an anchored fortified receiver. Use real momentum to damage the receiver.

**Under a Falling Sky:** Lastlight Bastion, fixed defending capitals/escorts/carrier, 48 finite fortress interceptors and 24 carrier bombers. An opening attacker group is followed by external waves nominally every 55 seconds; later waves bring pushers, heavier capitals and carriers. Arrivals search clear bands. Finite population backpressure delays new waves rather than deleting debris. The battle ends only when the physical core is destroyed; no scripted eventual defeat.

The menu retains 12 recommended operations and 14 earlier/laboratory presets, plus custom Foundry battles. There are now 22 hulls, 22 editable fittings, nine weapon families and seven utility options.

## Results, not just intended behavior

- All **369 automated cases passed in 96.33 seconds** under the explicit managed-browser exception. Normal pre-push still requires real file/localhost navigation; those paths are blocked in this runner. Local MCP subprocess integration and strict TypeScript/SDK checks passed; a real Claude Code client remains unverified.
- In 60 seconds, Velvet Eclipse fired 43 primary and 202 secondary shots. Across the 120-second ring test, the two Siphons fired 126 primary shots and performed about 33,027 MJ of shield work.
- The three-minute carrier test launched 36 craft in eight sorties. Twenty-three sampled launched roots fired; launch continued through 161 seconds. Both mothers survived with stock. Friendly hull damage still occurred later in the encounter.
- The pusher proving ground recorded about **23,675 structural-damage units to the anchored receiver from actual pushed debris**. No scripted hit or multiplier supplied it.
- The siege reached **353.3 simulated seconds**, seven total wave groups, 84 launched craft across both sides and 9,792 shots. Later-wave pushers caused **437.15 structural-damage units against the station with actual defender wreckage**. The core survived; the requested eight-minute run was truncated at its 330-wall-second budget.

## Important performance boundary

Late fragmentation is still expensive. The siege's final 30 simulated seconds had a **209.52 ms p95 headless step**, far beyond a 33.33 ms fixed-step budget. Its peak grew to 364 ship records (including fragments and empty remnants). The new scenario is an endurance stress/demo as well as gameplay, not a smooth unlimited-wave promise. Short browser samples were much lighter and do not cancel that finding. Use 1× in dense fighting and inspect actual speed.

See [VERIFICATION.md](docs/VERIFICATION.md) for complete measured durations, hardware, counters, truncation and browser caveats. [ENDURANCE_V0_8.md](docs/ENDURANCE_V0_8.md) records decisions and causal bug fixes. [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) lists remaining boundaries.
