# Known limitations — v0.8

## Tested prototype, not a scale guarantee

The mixed-scale scenes are intended for dogfooding; the 120-ship scenario remains a fragment-heavy stress case with expensive tail steps. Headless simulation time is not rendered FPS. This browser keeps simulation and rendering on the main thread. Large raster invalidations, contact aggregation, dense collisions and structural breakup can still cause stalls. No physical laptop, phone, Safari, Firefox or native wrapper is certified by the included Linux runner samples.

Browser evidence here used an explicit managed environment that forbids direct file/HTTP navigation. The exact HTML bytes were loaded and actual Canvas pixels/lifecycle were tested. This is not the same as certifying double-click or localhost navigation. The default local gate requires both and the pre-push hook refuses the exception. No real Claude Code model/client session has been validated.

## Mechanics and balance

The sandbox has reference prices but no enforced economy. Three seeds in a fixed 120-second ram/bomber experiment do not establish an optimal fleet or a balanced metagame. Ammunition is not an inventory resource. Heat, biological factions, boarding, crew, salvage economics, docking and campaign persistence are deferred.

Station size is intentionally open-ended in the design, not the supported runtime. This build retains the roughly 7.7 km small station and adds the 33.9 km Orison Basilica: one connected concave ring with a gate, nave and piers. It is deliberately a simple first traversable habitat, not a generated city of arbitrary size. The city missions have a neutral habitat plus hostile occupants, not differently owned modules inside one body. Neutral infrastructure does not implement reputation, retaliation or diplomacy.

Armor is genuinely layered and regional, but a merged piece has one HP value: loss opens a larger area than a small tile. Packing conserves material at its chosen resolution; it does not reproduce every possible fine-tile damage trajectory. Beam/truss piece geometry is deliberately simple. Trusses have light/braced visuals and lower material/HP but rectangular collision footprints. Wedges are triangular for projectile hits. Ordinary ship contacts still use convex envelopes. The Orison compound path uses actual material polygons, including after fragmentation and against asteroids, so its voids are real. This more expensive path is not enabled universally for every ship.

Propulsion is aggregate forward/lateral/reverse thrust plus turning authority, not a full force-at-position rigid-body engine model with continuously recentered mass. Contact impulses use estimated planar inertia. Velocity-derived 2–12 substeps and broad-phase swept bounds reduce but do not mathematically eliminate all high-speed tunneling. Anchors exchange momentum with the environment; that environment is not dynamically simulated. Hull contacts affect friendlies, while weapon projectile targeting/damage excludes friendly ships. Avoidance is local predictive steering plus a small public visibility-graph route planner on surveyed station maps. It is not optimal fleet traffic planning; crowded formations can still bump. Static survey routes do not automatically exploit newly blasted unobserved holes. They can become conservative after a wall is destroyed.

Reactor/capacitor blasts distribute a finite damage reservoir, but are not a detailed thermodynamic or armor-occluded pressure model. Nearby secondary reservoirs can cascade. Labels such as fusion and antimatter are fictional tuning families, not realistic reactor engineering. Charged pulse stores can be dangerous; discharging before an impact may reduce that part of the risk.

Shields are four sectors on a perimeter, not arbitrary shape-intersecting fields. Expanding them costs power/recharge. A shot launched inside avoids crossing the shield, but merely being small does not grant bypass. Power-starved emitters can lose their field; this is a gameplay rule, not a rendering fade.

Fine target assessment can be wrong or stale. Threat is a heuristic, not omniscient enemy potential, especially for missiles, unfinished energy reserves or unobserved modules. Explicit Finish/Nearest/direct targeting can intentionally spend fire on harmless material. A collision-course track can be treated as dangerous without reading hidden intentions. Predictive aim assumes constant velocity, not acceleration or globally optimal solutions. Destroyed or unseen targets can still require a search. Bounds are advisory public mission geometry surrounded by actual moving/destructible rocks. There is no invisible edge damage or drag; the surrounding universe is not generated indefinitely.

## Authoring, authority and security

The Foundry chooses generated hull/layout/material/reactor/shield/policy configurations. It does not support arbitrary per-piece authoring, freeform geometry or detailed conductor routing yet. New module physics still requires typed code; this is not a runtime mod-physics plugin system.

Each actor has one delegation parent; overlapping scopes/channels do not imply arbitrary multi-parent capability unions. There is a 256-record cap, with tests of 100 scoped grants, not 100 simultaneously running hosted models. Broad observer streams can still overwhelm the relay payload budget. Use narrow delegation scopes. External command delivery is not yet routed through every in-world radio link; physical ship-local sensing/sharing and external actor visibility are distinct.

Worker CSP/watchdogs are trusted-code isolation, not a hostile-code security certification. In-game compilation transpiles syntax; strict semantic checks are a separate command. Do not enable untrusted tournaments. Determinism is for the tested core with the same seed, version and accepted command ticks; asynchronous external/worker scheduling and cross-CPU floating point are not certified bit-identical.

The local server is loopback-only and single-host. It is not a public remote multiplayer or account service. Host tokens are powerful; agents receive only scoped tokens. Resetting scenarios invalidates agent credentials. An idle agent client will not command continuously just because it is connected.

## UX, persistence and release boundaries

Keyboard/mouse is the primary interaction. Compact layouts/touch primitives exist, but portrait-phone controls, physical mobile performance and comprehensive accessibility remain incomplete. Station-scale readability and slow-ship command satisfaction require human playtesting. UI panel visibility is not a substitute for a complete strategic overview.

No full campaign, save/resume, checkpoint, durable replay, workshop, native installer or store package ships. Report exports contain bounded observations/logs and errors, not every action needed for perfect replay. Hidden tabs may throttle; single-player simulation can slow rather than silently skip physics. The game and procedural art remain a prototype under a working title.

## New combat model limitations

Broadside target suitability and local battery selection are deterministic heuristics, not an optimal gunnery solution. A capital bank can still be baited, or be unable to train on a fast opponent. Explicit orders may intentionally override the safer heuristic. Turret angular speed scales, but gun barrels have no separately simulated recoil force or collision.

Missile prediction uses constant-velocity observations and a fixed local aim anchor; it is not proportional navigation or a fully modeled seeker. Existing collision-course tests reduce last-moment point hunting, but stale observations and maneuvering can still cause misses. Bombs are ranged projectile weapons with cooldowns, not finite ammunition inventory. A pass does not guarantee delivery or survival. Even after the ingress fix, crowded runs can collide.

Large sensor range makes nearby capital battles readable, but walls do not implement per-room sensor occlusion. Civic tracking can be understood as an overhead traffic network. Physical weapons do collide with station walls. Full visibility is symmetric live contact disclosure, not permission to issue orders to enemy or neutral units. Changing it is an explicitly visible sandbox rule. Campaign legality of that rule is deferred.

Neutral civic observations, map labels and detailed charts can create large outputs. Ordinary MCP calls omit detailed wall geometry unless `includeChart:true`, but the browser-to-relay host sync still contains per-actor observation copies. Hundreds of broad-scope agents on a detailed habitat have not been stress-certified. This release does not remove that scalability boundary.


## v0.6: hollow frames, carriers and fields

Open hulls are procedural templates, not freeform editors. Spaced armor on a narrow open frame retains connecting ribs instead of punching additional disconnected gaps; local strut thickness limits actual layers. Rectangular truss tiles trade mass/HP, not projectile porosity. Ring shields remain four circular sectors, not arbitrary surfaces. Geometry coupling changes industrial shield numbers too; older balance comparisons must be rerun.

Stored wings are mass/cost-accounted coarse inventories, not volumetrically packed interiors. Odd small-hull carrier fittings are possible in the sandbox; internal folded-storage volume is not checked. Carried fittings are two fixed templates. There is no docking, in-battle repair/refueling/refund, replacement economy, persistent hull hangar stock, or recursive craft production. The per-side cap is 36 useful carried craft. A regular menu refit deliberately restores a vessel, including stock; this is a sandbox reset, not a balanced campaign exploit policy.

Carrier default targeting and departure paths are deterministic heuristics. The first-launch path is tested; dense later escort formations, high-speed attack runs, dying fragments and mutually conflicting orders can still collide. Armor cannot guarantee an intact wing return. A powered hull with reserve but damaged or blocked ports may retain theoretical offensive capability while unable to complete a launch; defeat/stalemate handling is still coarse.

The new encounters are asymmetric demonstrations, not a ranked faction tier list or equal-cost balance certification. Maximum stock, timing, resonator strength, ion drain and shard spread need player iteration. “Active wing” deduplicates useful descendants by original craft root; fragments do not multiply deployment slots. Latest timing and truncation data are in `VERIFICATION.md`; no universal 60 FPS claim is made.

## v0.7: autonomous assaults and dynamic terrain

Gap routing is a conservative, bounded clearance search over coarse observed rectangles. It can reject a feasible narrow/wedge passage. Contact hardware maps are coarse observations, not per-room line-of-sight sensor simulation. Moving geometry, multiple craft approaching one goal, blast debris and damaged drives can still disrupt a plan. A successful seeded run is not a guarantee all fittings/commands will succeed.

Coordinated carrier waves and right-of-way rules reduce opening congestion; they do not eliminate later friendly impacts in multi-minute battles. Carrier engagements are asymmetric examples, not equal-cost tests. Reserves and timings are provisional and physical storage volume remains unchecked. Auto and Assault currently share most target-selection policy; Defend adds a short home envelope. Future independent fleet-command behavior should not be claimed as present.

Asteroids have coarse single-material HP and procedural two-body fracture, not arbitrary volumetric cutting or interior geology. Mass/linear momentum are conserved on fracture; detailed spin, elastic stress and fracture-energy accounting are approximate. A 420-body safety cap and three fracture generations send additional material to explicitly accounted inert dust. Spawned rock fragments are real bodies, but extreme-speed tunneling remains possible under the existing bounded substeps. No mining, asteroid economy or unlimited generated belt exists.

The Last Aperture is a six-minute hand-authored operation with fixed finite waves and an exact core objective. Full visibility is intentional and symmetric. It is not a Star Wars asset recreation, procedural Death Star simulation or a balanced competitive siege. Surviving outer walls continue to exist; the core blast does not guarantee complete station destruction.

10× is a requested simulation rate. Main-thread physics and rendering can achieve less, especially after extensive fragmentation; the measured actual rate is displayed. No native/mobile/120-ship frame-rate guarantee follows from short Linux samples.


## v0.8 limits: active defense is not perfect coordination

Pusher grapples are short-range physical contact forces, not a complete salvage economy or six-axis articulated towing simulation. Target choice and rear-face approaches are deterministic heuristics. Pushers can choose an inefficient wreck, lose their power/engines, fail to clear debris, or be destroyed before release. Several tugs do not have a globally optimized formation or synchronized tow plan. This build does not guarantee a station hit in every siege seed. Explicit Push may attempt a powered vessel, which can resist with its own thrust. Anchored bodies cannot be translated by the grapple.

Protected launch bays work on generated compatible hollow carriers and Umbra. Ordinary solid hulls retain exterior ports. The launch check reserves geometric clearance, not a multi-agent exclusive traffic lock. Moving escorts, later damage or user orders can still obstruct or collide with a craft. Stored wings remain coarse, finite mass-accounted inventory, not physical miniature hulls in storage. No docking, refueling, hangar repair, free respawn or stock replenishment has been added.

Close-defense banks now select independent local targets even under primary focus fire. This changes the older whole-ship focus behavior intentionally; it is not a hidden exception only for scenarios. The turret's physical aim/traverse gates firing, but cached gun sprites do not depict every animated traverse angle. Material-safe placement and visibility tests do not make every module layout automatically useful in every facing.

The School opening no longer produces the immediate friendly pile-up in two tested seeds. Crowded later fighting, fragments, bomber passes and emergency maneuvers still cause friendly hull damage. Long-run results retain those totals. Navigation is local, not a collision-free global fleet planner; do not use one opening test to certify every traffic situation.

Under a Falling Sky uses a fixed defending roster and finite stock versus external attacker waves. Active hostile roots are bounded at 56; more than 220 current ship bodies postpones arrivals. Fragment accumulation can keep waves deferred. Therefore an eventual overrun is not guaranteed on a clock, and a bounded test which ends with a live core is not a successful final-defeat demonstration. Long-run simulation performance can fall below real time. The HUD's elapsed survival time is not a scripted ending.

Reference costs are not enforced. Ion suppression, aperture defenses, protected sorties and pushers need asymmetric and cost-matched human playtests. A barrage that looks more active is not itself evidence of fair balance. One sampled pusher hit proves physical interaction, not a competitive strategy's cost effectiveness.
