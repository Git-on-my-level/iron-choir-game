# Drift · Six Foundry designs

Choose a design in the Foundry, change one system and compare it with the stock ship. The same recipes work in [Shipyard](SHIPYARD.md). To compare two ships with the same battery, try `node scripts/shipyard.cjs compare petrel sundog` after building.

| Hull ID | Opening move | What to watch |
| --- | --- | --- |
| `petrel` | Scout ahead of a slower ally. | A scanner and relay help the fleet acquire and share reports. The crescent has a jammer and no shields. |
| `sundog` | Approach from the flank. | Four racks fire from two exposed spars. Check weapon supply as the pulse plant draws down its reserves. |
| `cairn` | Keep the armored prow facing a steady target. | A turn can interrupt the charge and expose the stern. |
| `chime` | Screen a larger ship against incoming rockets. | Point defense benefits from local cooling. Only part of the distributed battery faces any given target. |
| `fulmar` | Close in and hit a shield sector ahead of heavier allies. | The light frame accelerates quickly. Its bolts struggle against exposed armor. |
| `mooring` | Turn a broadside toward the enemy. | Three mortars sit on each side of the hollow diamond. Their lines of fire and available power can differ. |

## Read the firing profile

These are base values at unit caliber. Scale, actual supply, tracking and damage affect execution.

| ID | Reach | Demand per mount | Reload | Trigger |
| --- | ---: | ---: | ---: | --- |
| `choir` | 1030 m | 39 MW | 5.8 s | Three guided rockets diverge at launch. Each can turn on a fresh report or be intercepted. |
| `bell` | 885 m | 96 MW | 4.8 s | A continuous powered solution charges one unguided, interceptable shell in 0.8 s at full health and supply. |
| `staticfan` | 360 m | 58 MW | 0.92 s | Four short-range bolts suppress struck shield sectors for 1.25 s. |

Choir and Bell divide their remaining post-shield damage before applying armor. Each Choir rocket reserves 20% for nearby parts. Bell reserves 56%. The first part receives the remainder. Nearby surviving parts on that body share the reserve by linear distance falloff. Sparse hits can waste some or all of it. Adding more nearby parts never increases the total raw budget. Existing area profiles keep their original falloff.

## Add content in source

[drift-pack.ts](../src/core/drift-pack.ts) supplies ordinary catalog entries. [content.ts](../src/core/content.ts) assembles the registries and derives editable presets. Keep IDs unique and update the explicit unions in [types.ts](../src/core/types.ts) so the generated captain SDK can express them.

- **Hull** — Add a `HullId` and a `DRIFT_HULLS` row. Reuse a shape and set dimensions, bays, drives, cost and default blueprint fields. The description doubles as the Foundry hint. Check both fire lanes and power connections. The number of installed mounts alone says little about simultaneous fire.
- **Battery** — Add the same ID to `PartKind` and `WeaponKind`. Use `battery({hp,mass,demand}, profile)` in `DRIFT_BATTERIES`. The hardware inherits the label and color. Pattern damage is per projectile. A positive `splashShare` up to 1 requires projectile delivery, positive splash radius and zero penetration.
- **Utility** — Add a `UtilityKind` and a `MODULE_PACKAGES` row with a label, description, per-bay cost and two distinct interior parts from `PACKAGE_PARTS`. Construction installs one pair per ship at separate sockets. Lookout combines scanner and relay, Sentinel combines fire control and cooling, and Ballast combines an extra capacitor and repair stock. Each part keeps its own physical lifecycle. On living ships, repair hardware follows the existing mending-gland rules.

For a variant on an existing hull, try a [JSON recipe](SHIPYARD.md) first. A new delivery mechanic or special placement rule needs the [extension workflow](EXTENDING.md).

Run `npm run build` and `node tests/drift-pack.cjs` before the full gate. The stationary range fixtures ready primary mounts, silence secondaries and use open visibility. A separate seed-42 opening runs all six ships with autonomous captains, sensors and no terrain for 120 ticks. These checks cover delivery and a short encounter. They do not establish fleet balance.
