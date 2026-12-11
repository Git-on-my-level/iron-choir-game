# IRON CHOIR v0.12 — Counterpoint

This expansion builds on the v0.11 unit-AI foundation. It adds six hulls and ordinary editable presets, four stock captain doctrines, four weapon families, four utility packages, three maps and three declarative operations. All earlier ship and scenario identifiers remain valid.

## Different jobs, not just larger damage numbers

**Saros** is a split-boom lance destroyer. Its focused emitter must keep a valid, powered track for 1.1 seconds before firing. A changed target, lost track, cooldown or outage breaks the windup. **Moraine** is a heavier siege arsenal with slow long-range kinetic sabots: penetration pays off after an ally opens a shield, not instead of doing that work.

**Hospice** is a maintenance ship, not a passive healing aura. Its two surface nanoforges carry finite maintenance charges. The captain distributes tenders among useful casualties and follows aft service stations. Delivery must reach actual allied material through a clear lane before nanites can mend surviving controlled sections. No destroyed organs, ammunition, batteries, biomass or shields are refilled. Losing the weapons no longer necessarily ends its useful role; losing its service hardware, power, range or stock does.

**Bellwether** is a small electronic picket. Its suppressor siphons strip a struck shield sector and can drain a physically hit power island once the field is breached. Its jammer protects its own sensing signature; the relay extends its ability to share earned reports. Neither creates a fleet-wide denial aura or reveals unknown enemies. **Censer** is an interception escort with seven-pellet short-range fans, point defense and a powered exchanger that creates more usable defensive windows without unlimited firing.

**Veilfin** is a new shieldless living ray. Its suppressor organs and committed crossfire pressure a field from a different bearing while heavier allies deliver hull-killing damage. It uses the existing brain, neural topology, finite repair and missing-anatomy regrowth systems. Severed brainless tissue stops pulsing and functioning; there is no remote hive-brain death switch.

## Shared mechanisms improved by the expansion

Weapon delivery, guidance, interceptability, pellet patterns, energy/kinetic affinity, windup, local energy drain and shield disruption are typed traits. Existing ion, shard, spore, missile, torpedo, bomb, beam and claw behavior is routed through those common mechanisms. New weapons do not have private damage or hit rules.

Triage, picket, crossfire and siege adapt the existing capability → role → commitment/progress → motion/power pipeline. Enemy decisions consume Contact reports, never live hidden damage. Stations are sized from physical hulls and persist through fleet losses. Explicit movement, manual helm and power orders still take priority. Siege relocation and crossfire steering provide intentions, not instantaneous moves or guaranteed hits.

Compound hulls prefer material-backed power trunks with terminal loads as leaves. A separate, intact support system need not lose power merely because all gun sockets are destroyed. Narrow physical bridges can still create unavoidable single points of failure. Every connection remains adjacent and destructible; no invisible bypass was introduced.

Service delivery, work, inventory and observation receipts are separated. Fragment pieces do not inherit shared mutable support or maneuver state. Fire-control and cooling benefits exist only on the supplying island. PD now obeys the same thermal locking primitive as other close defenses. Expanded inspector panels survive forced refreshes of the same selection.

## Three operations

**Counterpoint / Counterpoint Reach:** all six new blue hulls against mixed industrial and living opponents. Open contacts make the complementary roles easy to inspect.

**Many Hands / Mercy Sound:** a smaller lance-and-maintenance force faces aggressive torpedo and missile attackers. Tenders must physically reach wounded allies; nothing begins pre-damaged to guarantee an impressive repair count.

**The Oblique Hunger / Oblique Garden:** a living crossfire pack meets a supported siege line in sensor-limited rocks and nebulae. Hidden ships stay hidden until observed. The menu visibility override can deliberately change that rule.

These scenarios have ordinary fleets, maps and metadata. No outcome or weapon hit is scripted. Earlier missions remain available; the featured list stays capped at twelve.

## Verification and remaining boundaries

See [VERIFICATION.md](docs/VERIFICATION.md) for the exact final build, measured checks, browser pixels, completed battles, exhaustive content sweep and reproducibility report. Tests do not equate schema acceptance with useful behavior: they cut power, destroy weapons, insert blockers, exhaust stock, change targets and inspect actual HP/charge/motion/rendering.

No competitive balance, optimal fleet planning, area-wide jamming, shield transfer, automatic docking/resupply, new feeding/reproduction loop, perfect moving-traffic pathfinding or large-battle 10× guarantee is claimed. Real file and HTTP browser acceptance remains an explicit environment limitation; the normal local gate still requires it.
