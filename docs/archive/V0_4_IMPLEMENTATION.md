# Current implementation map — v0.4

## Authority and timing

`World` is private simulation truth. `Observation` is an actor-filtered report. Human inputs, stock captains, custom captain outputs and MCP commands converge on `issue()` in `core/permissions.ts`. The browser is the authoritative single-player host; the Node process is a relay and isolated trial launcher, not a second live simulation.

Physics runs at 30 fixed ticks/second, with two contact/movement substeps. Sensors and tactical decisions are less frequent; local avoidance is approximately 10 Hz. Rendering is requestAnimationFrame-driven. A bounded catch-up loop slows simulation against wall time under load rather than replacing physical steps with an analytical battle. Worker/external-agent arrival remains wall-time dependent; reproducibility requires the same accepted commands at the same ticks.

## Module map

| Module | Responsibility |
|---|---|
| `core/content.ts`, `scenarios.ts` | Typed physical templates, fitting parameters, module coefficients and deployment |
| `core/tiles.ts` | Multi-size material pieces, polygons, grid occupancy, edge connectivity, projectile hits |
| `core/ships.ts` | Generation, power islands, capacities, finite charge, damage, bounded breaches, structural splitting |
| `core/geometry.ts`, `collisions.ts` | Surviving hull envelopes, swept candidate bounds, SAT, reciprocal collision impulse and local damage |
| `core/navigation.ts` | Range keeping, explicit orbit, arrival, interception, friendly swept-turn clearance |
| `core/fire-control.ts` | Constant-velocity interception, observed threat ranking, reported surface geometry, mount scaling |
| `core/observation.ts` | Near-surface sensing, imperfect tracks, dated snapshots, direct sharing, actor filtering |
| `core/simulation.ts` | Fixed-step coordination, captain execution, firing, shield crossings, public operation bounds, objectives |
| `core/validation.ts`, `permissions.ts` | Validated blueprints/orders, channels, leases, scope, delegation and revocation |
| `web/renderer.ts`, `contact-model.ts` | Canvas, bounded per-body raster caches, historical contact presentation, minimap, scale ruler |
| `web/main.ts`, `panels.ts`, `style.css` | Lifecycle, input, collapsible UI, Foundry, diagnostics, tutorial |
| `agents/sdk.ts`, `runtime.ts` | Type-only SDK, worker execution, bounded outputs, timeout recovery |
| `server/` | Loopback authenticated relay, stdio MCP adapter, trusted-code compilation, bounded headless trials |

## Hulls, armor and damage

Thirteen templates span 7 m base cells to 140 m station-sector cells. The template first lays out an actual lattice, depth-based armor and hardware, then merges mundane compatible pieces. A large hull can therefore occupy kilometers without millions of seven-meter objects. Pieces retain width/height, material, layer and structural adjacency. Plates, long beams, corner wedges and light trusses have distinct footprints or material budgets.

Uniform, prow, citadel and spaced armor layouts alter physical placement. One to four nominal layers can be fitted. Spaced layout removes selected cells, leaving gaps and connecting ribs; citadel adds an internal belt. Materials change mass, HP and kinetic/energy response. The Foundry remains generated-layout authoring, not a general CAD editor.

Projectile/hull intersections use the actual local piece polygons; the rigid body uses a convex envelope of its surviving material. These have different approximation limits. Destruction invalidates caches and extracts connected components. Actual parts/charge are transferred once. Tiny groups become short-lived visual debris. No generic hull-health pool switches an entire ship off.

## Power and failures

A hull's bus graph connects generation, storage and consumers into islands. Cached connectivity is rebuilt when necessary. Only energy in the same island can supply a consumer. Categories are engines, weapons and shields, with a bounded automatic utility share. An unneeded category allocation is not universally redistributed. Supplied power, connected weapons and mounted weapons are different facts.

Stable fission, heavy fusion, antimatter and pulse architecture modify physical reactor/capacitor properties. Charge limits active allocation and fills finite reserves; Burst raises consumption ceilings and can drain storage at finite installed throughput. No free generation is created by switching modes. A destroyed charged capacitor contributes its remaining energy once to a breach queue. Reactor failure has a finite game-damage reservoir. Queue processing is bounded and iterative, with a shared damage budget among nearby parts, rather than recursion or per-victim multiplication.

Four shield sectors have physical emitters, separate energy, recharge and radius. Expansion increases capacity and area while raising demand and slowing recharge. External shots cross an active sector; a projectile originating inside can hit armor directly. This is a simplified perimeter, not arbitrary overlapping shield volumes.

Repair fabricators consume finite material to repair surviving damaged parts. They cannot resurrect destroyed structure or hardware. Anchoring comes from an intact anchor module; detached unanchored sectors inherit physical motion rather than a stationary class exception.

## Sensing and tactical control

Detection measures a giant object's near surface and signature, not just its center. Quality depends on sensing, interference and range. High quality supports finer identification/aim; weak contact is not equivalent to hidden exact module truth. Local weapon fire control provides degraded short-range sensing after a main array loss. Powered sensors improve precision and point-defense tracking.

Contacts retain observed position, velocity, heading, approximate identity and age. Dated memory lasts up to 40 simulated seconds. The renderer holds an immutable last-observed body silhouette and blends uncertainty. A fragment snapshot contains only that fragment. Agent output omits renderer geometry. Weapons do not aim using unseen updated hull internals.

Lost-target controllers extrapolate only a bounded distance/time from a last report, then sweep; no-contact search remains inside public operational bounds. Threat policy favors observed active threats over confirmed harmless material; Nearest, Finish and explicit targets are intentional alternatives. An observed collision course can itself be a threat.

Engage regulates surface clearance without forcing orbit. Orbit is explicit; Flank uses a stable approach. Constant-velocity predictive aim leads slow projectiles when a bounded intercept exists. Heavy mounts and secondary batteries differ. Friendly collision avoidance reserves turning space as well as center-to-center clearance. A visible public debris belt discourages perpetual chase/kite drift through steering, drag and abrasion, not teleportation.

## Stations and objectives

Wayfarer is a small station. The larger city is eight physically separate districts, five neutral and three hostile, plus mobile ships. Open space between them is real navigable space. This demonstrates map-like infrastructure with mixed allegiance; it is not yet a continent-sized single connected structure. Neutral sectors do not become automatic targets or opponent command scope simply because they share a storage-side team value.

Elimination evaluates potential connected offensive capability, including intentional kinetic attackers with sufficient motion/propulsion. Cargo extraction and relay occupation have distinct physical objective predicates. Mission success does not imply every inert wreck has disappeared. Sandbox physics can continue after resolution.

## Presentation, agents and omissions

The renderer owns presentation only. Zoom/visibility do not reduce physical collision or power rules. Raster caches are body-and-revision keyed and bounded in dimensions. This is not yet an incremental damage-chunk renderer. The UI can collapse Fleet/Ship/Map/Intel/Log separately. Click selects and centers without uniform zoom; Focus is a separate framing action. The Report button exports build-linked bounded diagnostics, not a full replay/checkpoint.

External actors may independently command movement, power, targeting or doctrine. Custom code runs in a dedicated worker inside an opaque-origin sandboxed frame, with time/output bounds; trusted code only. The MCP adapter exposes eight bounded tools and two resources through actor-bound credentials. No hosted inference or complete free-form interpreter is included.

See [limitations](KNOWN_LIMITATIONS.md) for the exact unimplemented areas and [testing](TESTING.md) for shipping-artifact verification.
