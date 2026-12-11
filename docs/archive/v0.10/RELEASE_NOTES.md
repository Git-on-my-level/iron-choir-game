# IRON CHOIR v0.10 — The First Hunger

The supplied foundation meta-review now has a concrete engine implementation pass, exercised by a playable expansion. Open `PLAY.html`; the same artifact, complete source, vendored compiler, SDK, local MCP bridge, design history, tests and evidence are included.

## Foundation changes

All hulls collide against surviving physical material. Destroyed ordinary-hull gaps are no longer filled by a convex contact approximation. High-energy contacts fail local material before recomputing residual separation, yielding discrete crumpling instead of reflecting off erased armor. Hierarchical body candidates and local material candidates are disposable, phase-scoped acceleration structures, with brute-reference regression checks.

Seven named simulation phases, passive-wreck gating, geometry/control invalidation and same-volley capability refresh make mutation boundaries explicit. Brain control is a physical graph separate from bus power, with real life-support energy and brownout recovery. Persistent carrier/escort/guard traffic reservations survive roster changes without reshuffling all slots. Tactical scoring and forecast-radius queries reduce avoidable repeated work.

## The Threnody

Four living hulls—Gnath, Vespermaw, Bastionleaf and Myriarch—have no shields. They compose real ganglia, conductive tissue, contact mandibles, guided spore cysts and finite biomass repair. A brain-bearing fragment may survive; a detached brainless limb keeps drifting but cannot act, sense or regenerate. Independent creatures retain independent brains.

Three new captain policies provide surface stalking/melee, bounded withdraw/mend/return and stable perimeter guarding. Ordinary explicit movement still wins; Engage preserves melee unless the player specifies a different range. Healing cannot regrow destroyed components. Spores can be intercepted; mandibles cannot reach beyond their material contact limit.

Tissue, chitin, vascular fibers, cysts and gills have a living pulse. Continuous healing no longer invalidates a whole-body sprite every tick: cosmetic refreshes coalesce, while missing material and brain loss update immediately. Dead neural tissue does not pulse. Rendering never changes colliders, fills gaps or updates hidden enemy state. Systems Lab exposes physical brain destruction and cutting; Ganglion focus uses observed anatomy through the normal permission-checked targeting channel.

## Three new encounters

**The First Hunger** is the culmination: combined-arms industrial forces meet the full living fleet in the Chorus Rift. **A Thought Severed** is a player-controlled anatomy encounter in the Nerve Reef. **Where the Spores Sleep** tests living skirmishing, finite regeneration and sensor-limited spore guidance in the Spore Garden.

The catalogue now has 26 hulls, 26 presets, 11 weapon families, 29 authored scenarios and a custom Foundry battle. The recommended menu remains curated at 12; all older operations remain accessible.

## Verification and boundaries

The release passed **444/444** mechanics, MCP and real Chromium rendering checks. This includes 30 new living/foundation checks and 75 browser checks. The browser suite tests every scenario/fitting, real organic pixels, live versus brainless pulse changes, and a 30-second post-fragmentation First Hunger battle. It retains missing-vessel/black-canvas negative controls.

This runner blocks actual file/HTTP navigation. Exact HTML bytes were tested in fresh Chromium pages using the explicit managed exception; `gate:false` remains recorded and the normal pre-push gate still requires both transports. See [verification](docs/VERIFICATION.md) for timings, source/artifact hashes, rollouts and measured performance. There is no claim of guaranteed 10× throughput, all-hardware smoothness, complete pathfinding, continuous soft-body deformation or balanced competitive play.

The extension recipe and review traceability are in [FOUNDATION_V0_10.md](docs/FOUNDATION_V0_10.md). Previous release notes and verification remain under `docs/archive/v0.9/`, not mixed into current evidence.
