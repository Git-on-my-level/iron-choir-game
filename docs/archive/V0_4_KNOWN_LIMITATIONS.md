# Known limitations — v0.4

## Tested prototype, not a scale guarantee

The mixed-scale scenes are intended for dogfooding; the 120-ship scenario remains a fragment-heavy stress case with expensive tail steps. Headless simulation time is not rendered FPS. This browser keeps simulation and rendering on the main thread. Large raster invalidations, contact aggregation, dense collisions and structural breakup can still cause stalls. No physical laptop, phone, Safari, Firefox or native wrapper is certified by the included Linux runner samples.

Browser evidence here used an explicit managed environment that forbids direct file/HTTP navigation. The exact HTML bytes were loaded and actual Canvas pixels/lifecycle were tested. This is not the same as certifying double-click or localhost navigation. The default local gate requires both and the pre-push hook refuses the exception. No real Claude Code model/client session has been validated.

## Mechanics and balance

The sandbox has reference prices but no enforced economy. Three seeds in a fixed 90-second ram/bomber experiment do not establish an optimal fleet or a balanced metagame. Ammunition is not an inventory resource. Heat, biological factions, boarding, crew, salvage economics, towing and campaign persistence are deferred.

Station size is intentionally open-ended in the design, not the supported runtime. This build has a roughly 7.7 km long small station and an eight-body settlement about 30 km across. Districts are independently anchored physical objects, not one enormous linked material graph. Neutral districts are not automatically attacked and do not implement a political/reputation or retaliation simulation.

Armor is genuinely layered and regional, but a merged piece has one HP value: loss opens a larger area than a small tile. Packing conserves material at its chosen resolution; it does not reproduce every possible fine-tile damage trajectory. Beam/truss piece geometry is deliberately simple. Trusses have light/braced visuals and lower material/HP but rectangular collision footprints. Wedges are triangular for projectile hits. Whole-body contacts use convex envelopes, so concavities and internal holes are not exact collision geometry. Separate city sectors create real external corridors.

Propulsion is aggregate forward/lateral/reverse thrust plus turning authority, not a full force-at-position rigid-body engine model with continuously recentered mass. Contact impulses use estimated planar inertia. Two substeps and broad-phase swept bounds reduce but do not mathematically eliminate all high-speed tunneling. Anchors exchange momentum with the environment; that environment is not dynamically simulated. Hull contacts affect friendlies, while weapon projectile targeting/damage excludes friendly ships. Avoidance is local predictive steering, not optimal global path planning; crowded formations can still bump.

Reactor/capacitor blasts distribute a finite damage reservoir, but are not a detailed thermodynamic or armor-occluded pressure model. Nearby secondary reservoirs can cascade. Labels such as fusion and antimatter are fictional tuning families, not realistic reactor engineering. Charged pulse stores can be dangerous; discharging before an impact may reduce that part of the risk.

Shields are four sectors on a perimeter, not arbitrary shape-intersecting fields. Expanding them costs power/recharge. A shot launched inside avoids crossing the shield, but merely being small does not grant bypass. Power-starved emitters can lose their field; this is a gameplay rule, not a rendering fade.

Fine target assessment can be wrong or stale. Threat is a heuristic, not omniscient enemy potential, especially for missiles, unfinished energy reserves or unobserved modules. Explicit Finish/Nearest/direct targeting can intentionally spend fire on harmless material. A collision-course track can be treated as dangerous without reading hidden intentions. Predictive aim assumes constant velocity, not acceleration or globally optimal solutions. Destroyed or unseen targets can still require a search. Bounds are natural-feeling public mission geometry with drag/abrasion, not a fully generated surrounding asteroid universe.

## Authoring, authority and security

The Foundry chooses generated hull/layout/material/reactor/shield/policy configurations. It does not support arbitrary per-piece authoring, freeform geometry or detailed conductor routing yet. New module physics still requires typed code; this is not a runtime mod-physics plugin system.

Each actor has one delegation parent; overlapping scopes/channels do not imply arbitrary multi-parent capability unions. There is a 256-record cap, with tests of 100 scoped grants, not 100 simultaneously running hosted models. Broad observer streams can still overwhelm the relay payload budget. Use narrow delegation scopes. External command delivery is not yet routed through every in-world radio link; physical ship-local sensing/sharing and external actor visibility are distinct.

Worker CSP/watchdogs are trusted-code isolation, not a hostile-code security certification. In-game compilation transpiles syntax; strict semantic checks are a separate command. Do not enable untrusted tournaments. Determinism is for the tested core with the same seed, version and accepted command ticks; asynchronous external/worker scheduling and cross-CPU floating point are not certified bit-identical.

The local server is loopback-only and single-host. It is not a public remote multiplayer or account service. Host tokens are powerful; agents receive only scoped tokens. Resetting scenarios invalidates agent credentials. An idle agent client will not command continuously just because it is connected.

## UX, persistence and release boundaries

Keyboard/mouse is the primary interaction. Compact layouts/touch primitives exist, but portrait-phone controls, physical mobile performance and comprehensive accessibility remain incomplete. Station-scale readability and slow-ship command satisfaction require human playtesting. UI panel visibility is not a substitute for a complete strategic overview.

No full campaign, save/resume, checkpoint, durable replay, workshop, native installer or store package ships. Report exports contain bounded observations/logs and errors, not every action needed for perfect replay. Hidden tabs may throttle; single-player simulation can slow rather than silently skip physics. The game and procedural art remain a prototype under a working title.
