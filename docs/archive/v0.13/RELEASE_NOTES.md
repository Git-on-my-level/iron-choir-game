# IRON CHOIR v0.13 — Ebb and Rend

A balance and mechanics pass over the existing foundation, with two declarative operations. All earlier hulls, fittings, weapons, modules, doctrines and scenario IDs remain supported.

## Living ships: mending, surge, fabrication

Living tissue has slow intrinsic healing while connected to a functioning brain. It continues with empty fabrication stores and empty burst reserves, and is not a new shield. It cannot heal destroyed parts or inert severed limbs.

Powered regenerative glands now carry a separate rechargeable catalytic-work reserve. At full health/supply, peak work is six times the old gland rate and the reserve holds seven seconds of that work. Recharge starts four seconds after the last actual hull damage, only while not actively spending the surge, and takes fourteen seconds from empty at full supply. Damaged or underpowered glands work and recharge more slowly. Auto waits for a useful wound or growth job and a 30% charge; Hold reserves the surge while intrinsic mending continues; Mend now permits spending the available reserve. All three commands use ordinary power-channel validation and authority.

Mending existing anatomy no longer uses fabrication biomass. Growing missing hull, nerves or organs still spends finite physical material and regenerative work. New storage organs begin empty, detached fragments own their own real stores, and a destroyed brain never returns. The inspector and Foundry distinguish these resources. Surface pulses respond to active regeneration, while dead-brain tissue remains still.

## Recovery is a reusable behavior

Maulers and stalkers have authored integrity, reserve, minimum/maximum recovery and cooldown thresholds. A damaged, depleted attacker can break contact, mend and rebuild its surge, then return. Healthy/full-reserve maulers continue fighting. Recovery has an early-ready exit and a hard deadline, with target-independent cooldown memory; it is not an indefinite flight response. Explicit navigation and power orders take precedence. Actual operation trials record these transitions; no scenario instructs a ship to recover at a predetermined time.

## Melee: reliable contact, not guaranteed hits

Mandibles articulate independently of slow capital-gun scaling. Approaches select actual observed material, briefly predict the reported velocity, converge on a usable mount and match local relative motion near contact. A stale target pose can still be wrong, and fast enemies can still evade.

A claw now performs three short cutting traces sharing one finite damage budget. The traces can continue through destroyed nearby material within the authored penetration/reach, but not through an unoccupied hollow silhouette, a mineral blocker or intervening friendly material. Friendly contact strokes stop without violating the existing no-friendly-weapon-damage rule. Ordinary kinetic ship collisions remain dangerous to both sides.

The contact watchdog now credits actual material/shield damage rather than attempted primary shots. An ineffective stroke cannot indefinitely renew progress; stalled approaches can select another mandible. New telemetry separates strokes, material impacts, hull work and shield work.

## Hollow fields and structural frames

A routing defect was making structural power trunks weaker than the paid armor beneath them. Conversion to a conduit now retains backing HP, mass and armor affinity and adds conductor mass. Links remain local and destructible; a cut strut still matters.

Shield projector rating, regeneration, mass and demand are retuned. Distance from hull center improves generic rim coupling, while same-island resonance benefits increase. This strengthens the reason to build around a hollow frame without awarding a hull-name multiplier. A matched solid capital retains more material and mass; hollow hulls offer stronger fields and lower mass while exposing slender structures and modules. Shield expansion still dilutes coupling, ion/suppressor pressure still matters and physically entering a field still bypasses its outer boundary.

Friendly traffic has additional bounded relative-speed reaction space. Collision accounting also distinguishes separate friendly fleet roots from recontact among one vessel's own fragments, retaining the old inclusive counter and all damage. This prevents a destroyed wreck's small self-collision from masquerading as a launch-lane AI regression.

## Two operations

**Ebb and Rend / Ebb Reach:** living melee, spore pressure and a ganglion titan meet a shielded industrial formation. Observe each creature's resource and recovery decisions. No opening damage, automatic healing intervention, reinforcement or successful hit is scripted.

**Glass and Iron / Glass Range:** two hollow Lyras versus three solid Atlases, with identical railgun, resonator and fusion choices. Fitted budgets are 80,944 versus 81,984. This is a near-equal-budget study, not a one-to-one size comparison or a competitive ranking.

## Verification and boundaries

The exact final checks, measured duels, real scenario rollouts, browser evidence, source identity and clean rebuild are recorded in [VERIFICATION.md](docs/VERIFICATION.md). Constants and extension seams are documented in [BALANCE_V0_13.md](docs/BALANCE_V0_13.md). Runtime play still requires no external model or service.

This is a tested balance iteration, not an exhaustive proof of balance. No synchronized fleet-wave planner, feeding/biomass harvesting, brain resurrection, biological remodeling, perfect close-combat traffic, continuous soft-body deformation or large-battle 10× guarantee is claimed. This runner's file and localhost navigation restriction remains explicitly separate from actual Chromium rendering/control verification.
