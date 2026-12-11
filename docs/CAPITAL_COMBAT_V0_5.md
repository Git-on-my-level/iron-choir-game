# v0.5 — The Line of Thunder

This is an implementation record, not a promise that every fleet composition is balanced. Read [VERIFICATION.md](VERIFICATION.md) for measured evidence and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for exclusions. Historical v0.4 findings remain archived.

## 1. Three visibility rules, one consistent world

The player can choose **Ship sensors**, **Civic vision**, or **Full visibility** from the battlefield or scenario menu. Full visibility supplies current reports to both teams, including their captains and permission-scoped external agents. It is not a renderer-only cheat that leaves one side's AI blind. It does not remove solid cover, change gun arcs, improve installed fire-control equipment, or grant authority over enemy and neutral ships.

Civic vision shares reports from powered neutral sensor/communications installations. Destroying or disconnecting those installations removes their contribution. On surveyed city maps, static walls, gates, piers and chart labels are also public. This deployment survey does not secretly update after unseen damage. It describes where the city was built, not where every hostile is now.

Changing the visibility rule clears privileged contact caches before repopulating them. Switching back from full visibility cannot leave an omniscient ghost trail. Ordinary MCP observations include compact survey metadata; `includeChart:true` returns detailed public geometry when needed. The larger browser-to-relay host sync still duplicates actor observations, so hundreds of full-city observers are not a certified workload.

**Why this distinction matters:** map knowledge can make navigation pleasant without making hidden mobile enemies meaningless. Full visibility is additionally a useful explicit sandbox experiment rather than a rationale for weakening all sensor mechanics.

## 2. A station that is genuinely a place

**Orison Basilica** is approximately **33.9 by 25.5 km**, built as one connected body with **1,343 initial physical pieces**. Its C-shaped ring has a roughly six-kilometer western opening, a clear central nave, four inward piers, and docks between them. No invisible structural connection crosses the empty nave. Distributed buses, reactors and anchors run through actual material.

Compound collision uses local wall polygons, not a filled circle or convex hull around the entire habitat. The same requirement applies to station/ship, station/asteroid, and compound-fragment contacts. Projectiles and selection also respect the voids. A ship can enter through the western gate, pass down the nave, and maneuver between the piers. Clicking empty interior space does not select a fictitious solid station.

A small visibility-graph router follows public surveyed approaches; normal thrust and local collision avoidance still execute the route. The survey can become conservative after walls are destroyed. This is not a universal optimal pathfinder or a procedural city generator.

**The City Between Stars** is an active-assault sandbox around neutral infrastructure and hostile occupants. Its deployment issues combat intentions rather than permanent move-and-hold staging orders; the earlier staging orders left both small wings parked outside useful firing range. **Through the Basilica** is an extraction mission: take the physical cargo vault to an interior dock. Neutral station material is not a player-owned ship or an opposing commander merely because of its storage-side team value. Individual station sections do not yet have independent political ownership; neutral retaliation and diplomacy are deferred.

The prototype does not occlude sensors through every station wall. Civic tracking is interpreted as an overhead traffic network. Weapons, unlike those reports, must find a physically clear line of fire.

## 3. Capital ships should see and reach across their neighborhood

Sensor reach grows much more strongly with physical hull size and installed powered equipment. Coarse awareness remains separate from precise firing solutions. A near-surface range check prevents an enormous station from being invisible to a fighter immediately beside it.

Representative healthy, initially supplied default fittings:

| Hull | Sensor reach | Main rail reach | Primary mounts |
|---|---:|---:|---:|
| Current small Cormorant | 2.5 km | 0.77 km | 4 |
| Atlas | 4.6 km | 3.5 km | 8 |
| Regent | 9.6 km | 7.5 km | 18 |
| Dominion | 16.9 km | 11.4 km | 24 |
| Sovereign | 27.4 km | 15.4 km | 30 |
| Wayfarer small station | 32.0 km | 23.4 km | 24 |

These are construction outputs, not class-wide minimums. Actual supply, damage, fitting and weapon family change them. Heavy weapon caliber raises range and per-shot damage while increasing reload time and reducing turret angular speed. A default Sovereign rail mount has roughly a 6.3-second base-scaled cycle before power and health modifiers, versus 2.4 seconds on the small reference mount. Secondary mounts remain separate and faster.

Orison's immense physical dimensions do not automatically make every local defense a map-spanning superweapon. Its generated primary caliber is capped for this release. Heavy-mount muzzle flashes, tracers and independent turret bearings make large salvos readable without an arbitrary whole-ship damage flash.

## 4. Broadside is both a construction and a command decision

The Foundry offers **Axial**, **Broadside**, and **Distributed** battery layouts. Broadside installs roughly 1.5 times the axial primary count, oriented on actual port/starboard arcs. Those guns consume material, mass, power and reference budget. The advantage is not a hidden ship-class multiplier.

Large stock captains now select a useful surviving bank and present its side, rather than stubbornly pointing their nose toward an opponent. Side selection accounts for turning cost and has hysteresis to avoid constant reversals. The player or external agent can explicitly request Port or Starboard through the ordinary mission protocol.

A ship's maneuver target is not every bank's exclusive firing target. Opposite batteries and short-range defenses can independently choose another reachable observed contact. An explicit focus-fire order remains binding. Threat policy includes target-size suitability for slow heavy banks; Nearest, Finish and explicit targeting remain intentional alternatives. These are heuristics, not omniscient optimal tactics.

This exposed an important performance trap: sorting every observed target separately for every gun on every physics tick made the older mixed fleet expensive. The release ranks observations once per firing ship/tick, lazily, and caches immutable derived mount statistics with caliber/type/arc invalidation. It does not lower tactical or physics frequency. A 600-tick seeded before/after comparison retained identical RNG, metrics, positions, headings, and every surviving part's health/cooldown/aim angle. The benchmark records the remaining cost rather than claiming the optimization solves arbitrary scale.

## 5. Bombers make a pass, not an endless orbit

The **breach bomb** is short-range, unguided, interceptable ordnance with a **480 m base release reach**, **18-second base reload**, and **920 base damage**. It inherits launch velocity, so aiming subtracts the launch platform's motion from the relative intercept calculation. Normal gun projectiles retain the prototype's existing absolute-speed convention. Ammunition inventory is not simulated.

Stock bomber policy follows **approach → release → egress → rearm**, then can return. Stock small interceptors may also make strafing passes against disproportionately large opponents. A full long cooldown is useful because the bomber can withdraw while its launcher reloads, rather than loitering beside armor to maintain continuous damage output.

Under-shield attacks work through geometry: ordnance originating inside the shield does not cross its perimeter on the way to the armor. No bonus is applied merely because a hull is called a bomber. Flak, PD, close secondary batteries, shield-radius choice and escorts are counterplay.

A seeded trial caught a serious coarse-contact error: an estimated circular track placed the planned approach point inside a station, turning the bomber into an accidental rammer. Captains now approach the coarse envelope conservatively and require an observed hull silhouette before planning a close release pass. The regression fixture observes release, withdrawal, rearming and a second pass over 60 seconds. It does not prove every bomber survives every geometry.

## 6. Missile guidance should not chase decorative points

Guided ordnance records a target-local observed surface point at launch. Before steering, it checks whether its present trajectory already intersects predicted observed material. If it does, it continues rather than swerving toward a newly selected closest point. Otherwise, it uses the fixed local anchor and its installed turning limit.

Compound station targets use observed wall material rather than a filled outline. Lost source communications or a stale target report causes coasting; guidance does not read hidden live ship positions. This is constant-velocity guidance, not proportional navigation or a complete seeker model. Maneuvering, weak observations and interception can still produce misses.

## 7. A meaningful ramming run-up

The matched Price of Momentum / Price of Distance scenarios now start the same twelve attack fittings around **32 km outside the station surface**. Light craft have higher attainable speeds while capitals remain sluggish. Surviving parts, power allocation and mass determine the actual speed; there is no damage bonus for selecting Ram.

Dedicated rammers safe their weapons and commit propulsion. The control fleet uses the same hardware/reference cost but fires stand-off torpedoes. Movement/contact subdivision is derived from physical speed and size, capped at 12; it is not dependent on camera zoom. This reduces, but does not mathematically exclude, every possible tunneling case.

The higher speed exposed waypoint overshoot, so arrival braking was made more conservative. The old 14 km escape-coordinate clamp also had to be removed: a large-map break-away now respects the protocol's larger coordinate bounds and scales to current size/speed. These changes benefit ordinary command, not just the ram test.

Three 120-second seeds are measured in [verification](VERIFICATION.md). Surface HP removed, useful station weapons disabled, and attacker cost lost are separate outcomes. The tested fortress is very hard to disarm. Damaged armed attackers can coast into things, so the armed control is not a perfectly collision-free laboratory weapon model. There is still no enforced economy and no claim of a balanced metagame.

## 8. Practical playtest order

1. **The Line of Thunder:** 18 ships, symmetric full visibility, opposed capital broadside lines with escorts and strike craft. Compare a side-on approach with axial presentation and manual bank selection.
2. **Beneath the Aegis:** watch short bomb passes, shield entry, egress and the rearming interval. Possess a bomber without stopping the rest of the battle.
3. **Through the Basilica:** use known-map framing, navigate the west gate, and take the convoy between real wall structures. Compare Ship sensors, Civic and Full visibility.
4. **Price of Momentum / Price of Distance:** compare long run-ups and reference-cost-matched tactics rather than judging one impressive impact.

Current content totals: 19 scenarios, 14 hulls, 14 editable fittings, seven weapon families, four utility configurations. The existing armor, power architectures, fragments, permission-scoped agents and rendering invariants remain.
