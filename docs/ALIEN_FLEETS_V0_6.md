# v0.6 — The Shape of Power

This iteration adds original alien-looking silhouettes without introducing a faction-specific damage multiplier. Construction, emitter location, exposed conduits, finite cargo and control policy produce the differences. The industrial roster and its power/armor rules remain valid.

## Six physical hull families

| Hull | Length | Why build it | What it gives up |
|---|---:|---|---|
| Sickle / crescent fighter | 161 m | Swept horns, compact shield perimeter, close shard volleys | Thin connections and little room for protection |
| Talon / fork corvette | 245 m | Twin forward prongs and a real central gap; torpedo/strike fitting | Exposed arm ends; losing one prong removes a meaningful bank |
| Lyra / lattice frigate | 945 m | Diamond spars, distributed mounts, ion/resonance escort possibilities | Thin conductive bridges and outboard hardware |
| Eidolon / crown carrier | 3.4 km | A hollow flight platform that brings its own finite wing | Heavy decks and stored craft, continuous deck power demand, fewer primary mounts |
| Seraph / open-frame capital | 4.3 km | Much less filled material than the industrial battleship envelope; mobile broadside fitting | Less structural reserve and citadel depth; vulnerable spar junctions |
| Aureole / ring citadel | 4.7 km | Armor and shield emitters near the field, distributed defense and a traversable court | Large target envelope, exposed emitters/vanes, diagonal bridges and narrow gates |

Lengths are nominal template dimensions, not upgrades applied to icons. All six use the same parts, physics, fog and order system. Every court/gap is empty collision and projectile space. Starting blueprints do not have disconnected islands. Cutting spars can create islands or fragments later.

`OPEN PLANFORM` is the approximate unfilled area inside the current convex envelope. It is a diagnostic, **not an evasion/damage multiplier**. Actual projectile trajectories determine whether a shot encounters material. Truss construction changes mass and HP but does not make a rectangular truss tile porous to projectiles. Primary weapons on hollow hulls must have an unobstructed outgoing material ray: pointing through your own opposite prong is not permitted.

## Material and power routing

`alien-hulls.ts` creates occupancy masks; `ships.ts` fits modules and routes power over occupied adjacent cells, then merges mundane cells into coarse pieces. Intermediate power routes are physical destructible buses. No wire jumps the empty court. Optional redundancy closes adjacent physical routes; it is not an unbreakable all-to-all network. Some hardware acts as a conductive junction, so destroying one can remove downstream power too.

Armor layers fill available material depth; a two-cell spar cannot magically hold four separate thick belts. Prow/citadel choices redistribute armor where the silhouette permits. On open frames, the Spaced setting retains a structural support layer between armor belts instead of deleting the slender supports and creating a disconnected starting hull. Its existing large native voids remain empty. The Foundry explains this difference. These procedural fittings are not yet an unrestricted CAD/packing tool.

## Shield geometry and resonance

Each emitter has a fixed manufactured output rating. Current coupling is

`clamp(0.62 + 0.50 × emitter_distance / requested_field_radius, 0.62, 1.12)`.

Capacity and recharge are affected by coupling. Moving emitters toward the rim makes better use of the field, but places them close to incoming fire. Expanding the field moves armor farther from it and decreases coupling, in addition to the existing expansion power/recharge costs. There is no shield energy generated merely by empty area.

Resonance vanes consume the **utility** power budget and improve shields on their own connected island by at most 30%. Losing the vane or its connection removes the benefit; nothing transmits across a broken spar. The ship-wide field boundary remains a four-sector circular abstraction. Local emitter placement matters, but this is not an arbitrary three-dimensional surface simulation.

A shot emitted within the field can reach armor without crossing the field. A close-fitting ring reduces the available annulus at its rim; its gates and interior still create attack possibilities. Field recharge, secondary guns, wing cover and brittle power routes interact. There are no new invulnerability rules.

## Finite flight decks

A carrier utility fitting reduces primary mounts to approximately 55% of the otherwise selected layout (rounded, minimum one), installs one to four actual decks, and loads exact finite craft. Secondary batteries remain.

| Wing | Loaded per deck | Simultaneously useful per deck | Base preparation |
|---|---:|---:|---:|
| Mote interceptors | 4 | 2 | 7 simulated seconds |
| Wraith bombers | 2 | 1 | 12 simulated seconds |

Motes use beam weapons and interception/harassment doctrine. Wraiths use breach bombs and the existing approach/release/disengage/rearm behavior. They are independently simulated ordinary ships after launch. Weapons, engines, power, perception, collision and orders work normally. There is no private drone damage system and no nested carrier generation.

The default Eidolon has three decks: **12 interceptors / 6 active** or **6 bombers / 3 active**. Useful deployed craft consume deck slots even after recall. Dead or functionally inert craft no longer occupy useful slots. A side-wide **36 useful carried-craft** limit prevents launch multiplication from becoming an unbounded frame-time exploit; it is an explicit prototype safety budget, not a lore rule. Existing regular ships are not counted as carried craft.

Deck mass includes each stored craft's real starting mass; reference cost includes those craft too. Launch transfers that mass from the parent to a new body and does not count as parent damage. Destroying a stocked bay loses its unlaunched inventory exactly once. A fragment inherits surviving physical bays without duplicating their stock, serials or stored energy. Destroying the parent does not erase craft already launched.

Decks consume **weapons-bus** power, competing with guns. Preparation advances only while supplied; damage slows it. Stock does not launch automatically without a fresh observed hostile in the launch envelope. Clearance is checked against real material, terrain and the operation boundary. A blocked port retains its stock. Ports are placed on the rim rather than buried behind plating; safe departure uses ordinary friendly-material routing. No immunity interval lets a newly launched craft pass through its parent.

### Commands and limits

`flight` is an ordinary **targeting-channel** order with `flightMode: auto | hold | recall`.

- **Auto / Launch** cycles decks and sends craft when sensing, power, stock, slots and clearance permit.
- **Hold stock** pauses preparation/launch. Already deployed captains keep their assignments.
- **Recall wing** asks surviving craft to regroup near a surviving parent bay. It does **not** dock, repair, refund stock or restore energy. Explicit movement commands to individual craft take precedence.

A scoped actor that owns a carrier receives its material descendants within the same channels, observation scope, expiry and delegation chain. This is not permission amplification. Parent revocation still invalidates children. `FlightStatus` is copied into authorized own-ship observations. Enemy contacts may identify a carrier at sufficient quality, but never expose exact unobserved stock. `captains/wing-marshal.ts` demonstrates a targeting/power specialist.

### Deliberate simplifications

The two wing fittings are fixed prototype templates, not arbitrary nested user blueprints. Stored craft are mass/cost inventories in coarse bay modules: there is no internal volumetric packing or animated taxi/docking model. The fitting sandbox still permits odd small-hull carrier combinations; their mass/power penalties are real, but physical folded storage volume is not validated. A future bay-size/packing budget should be data-driven, not a hidden hull-class exception. There is no ammunition resupply economy or campaign replacement budget yet.

## Two weapon families

**Ion siphon:** slow anti-shield energy projectiles; strong shield multiplier and weak armor multiplier. An impact on exposed hardware drains a bounded quantity of capacitor charge in that actual connected power island. Armor and structural impacts do not transmit the drain. It cannot drain arbitrary remote batteries, create negative charge or steal hidden energy through a shield.

**Shard fan:** five independent unguided projectiles in a spread. Useful against close small targets and exposed hardware; poor armor penetration and less heavy-caliber range scaling. Pellet count, projectile IDs and trajectories are real. Spread does not guarantee hits, and the extra projectiles are included in performance measurement.

Both use existing aim, observation quality, firing arcs, collision and power mechanics. They are not strictly better replacements for railguns, beams, plasma, torpedoes, flak or bombs.

## Curated scenarios

The main menu is reduced from 19 undifferentiated entries to **11 recommended operations**. Earlier scenarios remain under an expandable **Laboratories & earlier operations** section, with stable API IDs and original rules. There are 23 total presets.

New operations:

- **The School of Empty Forms**: small/medium hollow designs against industrial ships; the quickest silhouette/counter introduction.
- **Twelve Little Suns**: interceptor versus bomber carriers with support. Watch deck supply, first launch, active caps, and finite reserve.
- **The Breach in Heaven**: a close-field ring, guards and exposed connections against ion escorts and bombers.
- **The Architecture of War**: mixed mobile alien capital/carrier force against an industrial line. More demanding than the small encounters.

These are authored asymmetric encounters, **not equal-cost faction balance proofs**. Compare stock and modified fittings in the Foundry and run explicit trials before concluding one architecture dominates.

## Implementation findings that should not be re-litigated

1. A launch animation is insufficient: require actual shots and damage by independent carried craft during a longer trial.
2. A ready deck was initially stuck because its hardware socket was too far from a clear boundary. Fix placement, not collision immunity.
3. Moving compound hulls were accidentally excluded from ordinary friendly avoidance by a rule intended for surveyed stations. Distinguish those cases.
4. A launch can be physically clear and still issue an immediately unsafe straight-line attack path through the parent. Departure needs material-aware routing too.
5. Sensors and the carrier captain must agree on an operational launch range. A carrier standing off at its longest gun range can otherwise hold its wing forever.
6. The old rendering probe sampled the center at fighter zoom. A real empty capital origin correctly produced no material pixels. Probes now fit the whole physical envelope and retain negative controls; empty-court geometry is checked separately.
7. Profiling found millions of square roots in nearest observed-face selection. Comparing squared distances removes them without changing the nearest material face; an independent brute-force oracle checks the result.
8. Shape generation and coupling are cached independently from camera zoom. Static openness must not be recomputed for every power tick.

## Remaining experiments

Equal-cost carrier versus gunship matches; relative value of interceptor/bomber complements; ring resistance to ion/bomb/shard mixes; how much mobility open frames need to compensate for thin joints; long-duration fragmentation and carried-craft caps; pathfinding through congested moving hollow formations; hull/bay volume constraints; docking/refueling as a separate resource-conserving system. None are claimed solved by one release.
