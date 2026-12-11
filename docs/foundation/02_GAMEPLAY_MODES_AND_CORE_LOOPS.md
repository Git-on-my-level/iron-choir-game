# Gameplay Modes and Core Loops

## Initial modes

### 1. Guided tutorial

The tutorial is the first campaign-like experience, but it should be built from reusable sandbox scenarios rather than a bespoke narrative framework.

Its job is to teach the scale ladder:

1. Command one small ship.
2. Experience subsystem damage and power scarcity.
3. Configure a hull.
4. Delegate the ship to a stock captain.
5. Command a small group with high-level intent.
6. Divide responsibility between the player and an agent.
7. Fight a large set-piece battle and temporarily take direct control of a fighter or damaged flagship.

Narrative flavor can be light. The mechanical learning arc is the important content.

### 2. Sandbox battle

Players choose:

- map and environment,
- starting positions,
- fleets and budgets,
- fog-of-war rules,
- available agents,
- time controls,
- victory objectives.

The sandbox supports both immediate spectacle and controlled experimentation.

### 3. Ship design lab

A safe environment for:

- selecting hulls,
- configuring armor by zone,
- fitting modules and weapons,
- setting power priorities,
- choosing or editing captains,
- viewing capability envelopes,
- testing against standard threats.

### 4. AI and doctrine lab

A test harness for captains, commanders, and external agents.

Functions:

- standardized tactical scenarios,
- accelerated or headless runs,
- repeated seeded simulations,
- comparative telemetry,
- failure-mode summaries,
- behavior diffs between revisions,
- permission/delegation experiments.

This is not a developer-only screen. It is part of the game fantasy.

## Core design loop

```text
Choose hull and mission
        ↓
Configure hardware and resource priorities
        ↓
Choose, author, or delegate intelligence
        ↓
Run test or battle
        ↓
Inspect damage, decisions, and objective outcome
        ↓
Revise hardware, doctrine, orders, or authority
        ↓
Scale up or attempt a harder scenario
```

## Moment-to-moment battle loop

At fleet scale:

1. Read the uncertain tactical picture.
2. Define or revise objectives.
3. Allocate forces and agent authority.
4. Observe movement, contact changes, and capability losses.
5. Intervene where local behavior no longer serves the strategic intent.
6. Decide whether to reinforce, disengage, sacrifice, rescue, or exploit.

At ship scale:

1. Choose position, facing, range, and movement posture.
2. Select target or target capability.
3. Adjust power priorities and reserves.
4. Protect damaged or vulnerable geometry.
5. Decide whether to remain under captain control or manually intervene.

At hero-control scale:

- heading or destination,
- desired velocity/throttle,
- facing,
- boost or evasive posture,
- power posture,
- target selection and subsystem preference.

Weapons remain automatic by default. Manual aiming can be explored later but is not required for the core fantasy.

## Battle pacing targets

These are design targets, not promises:

- Fighter duel: roughly 20–90 seconds.
- Small group engagement: roughly 2–8 minutes.
- Capital engagement: roughly 5–15 minutes.
- Large fleet battle: roughly 10–30 minutes.

Single-player supports pause and variable speed. The purpose is to preserve strategic comprehension and enable inspection, not to make optimal play require constant pausing.

External agents act on event and command timescales. They do not need to respond every simulation tick.

## Battle phases that should emerge

Do not hard-code phase transitions, but support mechanics that commonly produce:

1. **Search and classification:** uncertain contacts, scouting, emissions, deception.
2. **Approach:** formation management, range control, positioning around terrain.
3. **First exchange:** long-range missiles, artillery, shields, screening.
4. **Commitment:** formations break, local fights develop, power and ammunition constraints matter.
5. **Capability collapse:** engines, sensors, weapons, or power networks fail asymmetrically.
6. **Exploitation or withdrawal:** mobile forces pursue, crippled ships cover retreats, rescue or sacrifice decisions emerge.

## Objectives

The PoC should avoid making “destroy every enemy” the only purpose. A compact objective set creates meaningful command problems:

- destroy or disable a named asset,
- escort an asset through a region,
- hold or deny a region for a duration,
- recover or scan an object,
- survive until extraction,
- break contact with a minimum force value,
- prevent an enemy from escaping,
- gather enough intelligence to classify a hidden force.

Objectives should be expressible through the same intent system agents use.

## Future campaign loop

Deferred until battle and design are fun:

```text
Acquire resources / contracts / intelligence
        ↓
Buy, salvage, build, and refit ships
        ↓
Assign captains and command structure
        ↓
Choose an operation and deployment
        ↓
Fight
        ↓
Recover survivors and wreckage
        ↓
Repair, cannibalize, sell, study, or retire assets
```

Campaign progression should unlock engineering regimes and strategic choices rather than merely larger numbers. Examples include denser reactors, new resource networks, unusual sensor systems, exotic hull materials, and faction technologies.

## Persistence principles for a later campaign

- Damage survives a battle unless repaired.
- Ships may be recovered in partial or split condition.
- A vessel can be strategically valuable while tactically obsolete because of history, rarity, or compatible captain behavior.
- Captains and doctrines are versioned assets that can be copied, forked, and tested.
- Salvage creates design opportunities rather than only currency.
- Losing a ship matters, but one loss should not make a campaign unrecoverable.

## Cooperative command

The design should support:

- one human controlling everything,
- multiple humans dividing authority,
- one human plus one general-purpose agent,
- one human plus many specialized agents,
- agents commanding agents through delegated grants,
- a human playing hero ship while agents maintain the fleet.

The same permission model covers all of these configurations.
