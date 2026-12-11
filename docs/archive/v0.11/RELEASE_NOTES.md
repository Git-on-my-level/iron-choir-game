# IRON CHOIR v0.11 — Second Nature

This pass is a unit-AI foundation release, built on v0.10 rather than replacing its physical simulation. The exact playable HTML, complete source, vendored compiler, SDK, local MCP bridge, examples, tests and measured evidence are included.

## Captain decisions are a reusable pipeline

`ai-capabilities.ts` distinguishes intact/usable/supplied weapons, propulsion, shields, magazines and affordable recovery. `tactical-planner.ts` enumerates feasible roles, scores them, keeps a bounded commitment, and monitors progress. `engagement-motion.ts` turns contact, screening, recovery and support roles into physical movement. `power-allocation.ts` redistributes unused allocation without overriding zero sliders or creating energy. Existing permission channels still decide who controls a ship.

A disarmed unshielded ship can accelerate into a high-value reachable enemy. A disarmed shield escort can move between a valuable ally and a fresh observed threat, face an effective shield sector and prioritize its shields. This is physical interception, not an aura or pooled ally shield points. Several escorts reserve different positions. A living ship with an affordable path back to a weapon can regenerate rather than being declared defeated immediately. Player Move/Hold/Manual and power orders remain authoritative.

## Myriarch

The old controller could stop at an irrelevant hull extent, orbit while trying to align an off-axis mandible, pursue fast crossing escorts, or reverse to avoid armed enemies. Contact planning now uses actual mounts, a committed approach axis, observed approach cost, a progress watchdog and a contact-specific traffic policy. Guard positions clear a contact attacker's forward corridor; smaller escorts no longer freeze a much heavier ship's turn. Myriarch drive hardware is physically enlarged and paid in mass/power. Secondary spores continue to engage locally; a distant task target does not suppress local defense.

## Living ships regrow missing sections

A birth morphology provides a finite template, not a hidden connection to severed tissue. Growth proceeds from a surviving controlled frontier, spends work and material, and creates a new part at partial health. Further repair completes it. Nervous, structural and electrical dependencies are rebuilt normally. Occupied growth sites are deferred while another frontier is tried. Material transfer conserves body mass and momentum; demolished biomass is not refunded. Missing brains cannot be fabricated, and new glands/capacitors start empty. All four living profiles have stronger repair machinery and larger finite reserves, carried as mass.

## Carriers after launch

The captain differentiates launch support, transit and supporting fire. Committing a wing permits support movement without requiring every reserve craft to be expended. Empty decks have zero consumer load. Loaded carriers prioritize engines while moving; unused category shares go to enabled unsatisfied loads. Carrier fittings receive two medium primary beams, not a destroyer battery. Eidolon drive hardware is upgraded with actual mass and demand. Existing wing stock, launch clearance, damaged-deck and command-scope rules remain.

## Dogfooding and inspection

**Second Nature** adds an ordinary mixed fleet to the existing Nerve Reef map. It contains no forced outcomes. The inspector exposes selected jobs, rejected alternatives, progress and growth. Systems Lab can disarm a ship or excise living anatomy through explicit sandbox actions. The Foundry and the prior 29 scenario IDs remain.

The bomber regression exposed by power redistribution is fixed: rearm is a real, observable policy phase rather than being entered and skipped in one decision tick. The public SDK declaration generator includes new decision/growth types and reads the package version instead of a stale hard-coded version.

## Verification

See [VERIFICATION.md](docs/VERIFICATION.md) and build-linked `test-results/check.json` for current counts, exact hashes, live-rollout observations and exceptions. The browser suite retains positive material pixels, negative missing-ship/black-canvas controls, all scenario launches, and real UI-triggered actions. The managed runner exception remains explicit: normal file/HTTP launch acceptance is not certified here. No guaranteed 10× throughput, perfect traffic solution or competitive balance is claimed.
