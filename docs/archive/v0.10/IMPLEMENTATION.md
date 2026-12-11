# Current foundation: v0.10

Read [FOUNDATION_V0_10.md](FOUNDATION_V0_10.md) for the new phase, material, control-graph, content-pack and presentation contracts. Earlier version sections below preserve implementation history.

# Current implementation map — v0.9

## Authority and timing

`World` is private simulation truth. `Observation` is an actor-filtered report. Human inputs, stock captains, custom captain outputs and MCP commands converge on `issue()` in `core/permissions.ts`. The browser is the authoritative single-player host; the Node process is a relay and isolated trial launcher, not a second live simulation.

Physics runs at 30 fixed ticks/second, with 2–12 contact/movement substeps derived deterministically from speed and extent. Sensors and tactical decisions are less frequent; local avoidance is approximately 10 Hz. Rendering is requestAnimationFrame-driven. A bounded catch-up loop slows simulation against wall time under load rather than replacing physical steps with an analytical battle. Worker/external-agent arrival remains wall-time dependent; reproducibility requires the same accepted commands at the same ticks.

## Module map

| Module | Responsibility |
|---|---|
| `core/content.ts`, `scenarios.ts` | Typed physical templates, fitting parameters, module coefficients and deployment |
| `core/tiles.ts` | Multi-size material pieces, polygons, grid occupancy, edge connectivity, projectile hits |
| `core/ships.ts` | Generation, power islands, capacities, finite charge, damage, bounded breaches, structural splitting |
| `core/geometry.ts`, `collisions.ts` | Surviving hull envelopes, swept candidate bounds, SAT, reciprocal collision impulse and local damage |
| `core/station-navigation.ts` | Immutable surveys, public visibility-graph routing, local wall avoidance |
| `core/strike-runs.ts`, `assault-navigation.ts` | Exterior passes and bounded observed-material gap routing |
| `core/asteroids.ts` | Finite drifting mineral proxies, shared impulse/damage, conserved-mass fracture |
| `core/carriers.ts` | Finite launches, safe service points, root-deduplicated coordinated sorties |
| `core/navigation.ts` | Range keeping, explicit orbit, arrival, interception, friendly swept-turn clearance |
| `core/close-defense.ts` | Local acquisition, heat accumulation and cooldown windows; no direct damage or omniscient targeting |
| `core/salvage.ts`, `operations.ts` | Observed-load valuation, ballistic release, reciprocal grapples, long-runway and siege composition |
| `core/fire-control.ts` | Constant-velocity interception, observed threat ranking, reported surface geometry, mount scaling |
| `core/observation.ts` | Near-surface sensing, imperfect tracks, dated snapshots, direct sharing, actor filtering |
| `core/simulation.ts` | Fixed-step coordination, captain execution, firing, shield crossings, public operation bounds, objectives |
| `core/validation.ts`, `permissions.ts` | Validated blueprints/orders, channels, leases, scope, delegation and revocation |
| `web/renderer.ts`, `contact-model.ts` | Canvas, bounded per-body raster caches, historical contact presentation, minimap, scale ruler |
| `web/main.ts`, `panels.ts`, `style.css` | Lifecycle, input, collapsible UI, Foundry, diagnostics, tutorial |
| `agents/sdk.ts`, `runtime.ts` | Type-only SDK, worker execution, bounded outputs, timeout recovery |
| `server/` | Loopback authenticated relay, stdio MCP adapter, trusted-code compilation, bounded headless trials |

## Hulls, armor and damage

Twenty-six templates span 7 m base cells to 280 m habitat lattice cells. The template first lays out an actual lattice, depth-based armor and hardware, then merges mundane compatible pieces. A large hull can therefore occupy kilometers without millions of seven-meter objects. Pieces retain width/height, material, layer and structural adjacency. Plates, long beams, corner wedges and light trusses have distinct footprints or material budgets.

Uniform, prow, citadel and spaced armor layouts alter physical placement. One to four nominal layers can be fitted. Spaced layout removes selected cells, leaving gaps and connecting ribs; citadel adds an internal belt. Materials change mass, HP and kinetic/energy response. The Foundry remains generated-layout authoring, not a general CAD editor.

Projectile/hull intersections and ALL ship/ship contacts use surviving local piece polygons. Convex hulls are broad-phase rejection bounds only. Material queries preserve ordinary damaged gaps as well as authored hollow courts. Terrain contacts use real mineral polygons. Some observed aiming and steering heuristics still use conservative envelope estimates; see the v0.10 foundation document for that boundary. Destruction invalidates caches and extracts connected components. Actual parts/charge are transferred once. Tiny groups become short-lived visual debris. No generic hull-health pool switches an entire ship off.

## Power and failures

A hull's bus graph connects generation, storage and consumers into islands. Cached connectivity is rebuilt when necessary. Only energy in the same island can supply a consumer. Categories are engines, weapons and shields, with a bounded automatic utility share. An unneeded category allocation is not universally redistributed. Supplied power, connected weapons and mounted weapons are different facts.

Stable fission, heavy fusion, antimatter and pulse architecture modify physical reactor/capacitor properties. Charge limits active allocation and fills finite reserves; Burst raises consumption ceilings and can drain storage at finite installed throughput. No free generation is created by switching modes. A destroyed charged capacitor contributes its remaining energy once to a breach queue. Reactor failure has a finite game-damage reservoir. Queue processing is bounded and iterative, with a shared damage budget among nearby parts, rather than recursion or per-victim multiplication.

Four shield sectors have physical emitters, separate energy, recharge and radius. Expansion increases capacity and area while raising demand and slowing recharge. External shots cross an active sector; a projectile originating inside can hit armor directly. This is a simplified perimeter, not arbitrary overlapping shield volumes.

Repair fabricators consume finite material to repair surviving damaged parts. They cannot resurrect destroyed structure or hardware. Anchoring comes from an intact anchor module; detached unanchored sectors inherit physical motion rather than a stationary class exception.

## Sensing and tactical control

Detection measures a giant object's near surface and signature, not just its center. Quality depends on sensing, interference and range. High quality supports finer identification/aim; weak contact is not equivalent to hidden exact module truth. Local weapon fire control provides degraded short-range sensing after a main array loss. Powered sensors improve precision and point-defense tracking.

Contacts retain observed position, velocity, heading, approximate identity and age. Dated memory lasts up to 40 simulated seconds. The renderer holds an immutable last-observed body silhouette and blends uncertainty. A fragment snapshot contains only that fragment. Agent output omits renderer geometry. Weapons do not aim using unseen updated hull internals.

Lost-target controllers extrapolate only a bounded distance/time from a last report, then sweep; no-contact search remains inside public operational bounds. Threat policy favors observed active threats over confirmed harmless material; Nearest, Finish and explicit targets are intentional alternatives. An observed collision course can itself be a threat.

Engage regulates surface clearance without forcing orbit. Orbit is explicit; Flank uses a stable approach. Constant-velocity predictive aim leads slow projectiles when a bounded intercept exists. Heavy mounts and secondary batteries differ. Friendly collision avoidance reserves turning space as well as center-to-center clearance. A visible public debris belt discourages perpetual chase/kite drift through advisory steering and real movable/destructible rocks; no invisible drag, abrasion or teleportation.

## Stations and objectives

Wayfarer remains the small station. Orison is a single connected C-shaped habitat with a western gate, central nave and four internal piers. Its public chart supports routing to interior docks. City scenarios combine neutral infrastructure with hostile mobile occupants; individual wall pieces do not have separate allegiance. Neutral structures are neither automatic targets nor commandable player/opponent fleet members simply because they share a storage-side team value.

Elimination evaluates potential connected offensive capability, including intentional kinetic attackers with sufficient motion/propulsion. Cargo extraction and relay occupation have distinct physical objective predicates. Mission success does not imply every inert wreck has disappeared. Sandbox physics can continue after resolution.

## Presentation, agents and omissions

The renderer owns presentation only. Zoom/visibility do not reduce physical collision or power rules. Raster caches are body-and-revision keyed and bounded in dimensions. This is not yet an incremental damage-chunk renderer. The UI can collapse Fleet/Ship/Map/Intel/Log separately. Click selects and centers without uniform zoom; Focus is a separate framing action. The Report button exports build-linked bounded diagnostics, not a full replay/checkpoint.

External actors may independently command movement, power, targeting or doctrine. Custom code runs in a dedicated worker inside an opaque-origin sandboxed frame, with time/output bounds; trusted code only. The MCP adapter exposes eight bounded tools and two resources through actor-bound credentials. No hosted inference or complete free-form interpreter is included.

See [limitations](KNOWN_LIMITATIONS.md) for the exact unimplemented areas and [testing](TESTING.md) for shipping-artifact verification.

## v0.5 visibility and battery boundaries

`setVisibility` clears all privileged contacts on each rule change. Sensor mode uses onboard reports and physical direct sharing; civic mode adds neutral transmitters with surviving communications. Open mode populates equally fresh reports for both teams, including their external agents. Fine tracking still depends on installed equipment. `World.chart` is a detached deployment survey and may remain stale after destruction. It is not regenerated from hidden damage. The bridge returns compact survey metadata by default; request `includeChart:true` once for full public geometry.

Battery layout is physical authoring: broadside installs 1.5 times the axial primary count, paying demand/mass and reference budget. Generated port/starboard mounts have narrower side arcs. `broadsideBearing` chooses surviving connected usable banks with turn cost and hysteresis; optional `side` is a normal mission field. `mountStats` centralizes caliber-dependent range, damage, cooldown, speed and traverse. Individual gun banks can choose a reachable target different from the navigation focus. An explicit focus-fire target suppresses that fallback.

A Breach bomb has range 480 m, launch speed 420 m/s relative to its ship and base reload 18 s. It is unguided and interceptable. Actual reload is also affected by supply and damage. The stock strike policy first acquires an observed hull face; it never treats a coarse bounding radius as a bomb-release surface. Once in release phase it flies a pass rather than stopping against armor. A completed discharge triggers egress and rearm; no burst is invented when guns are disconnected.

Missiles/torpedoes store a target-local observed aim anchor at launch. `guideProjectile` preserves heading when the existing forward ray intersects the predicted observed target geometry, otherwise slews toward that anchor within the mount's turn limit. Loss of source communications or a fresh report causes coasting.

Orison's structural ring is continuous around the east side and open at the west gate. Piers terminate before the nave; routes follow surveyed clearance, not invisible pathing permissions. Neutral Orison guns remain safed. In the authored city scenarios, hostile **ships** occupy a neutral habitat; per-module allegiances or diplomacy are not implemented.

Derived immutable mount statistics use a WeakMap keyed by the actual part and invalidate when caliber, kind or arc changes. Per-ship contact priority is ranked lazily once per firing tick, with stable report-order ties. No rendering LOD or slower physical step is used to obtain this saving.


## v0.6 construction and deployment boundary

`alien-hulls.ts` masks occupied cells and routes a real adjacent power graph. `ships.ts` fits coarse modules, stores exact wing mass in decks, caches openness and derives shield coupling/resonance. `carriers.ts` cycles supplied decks, checks live launch clearance, transfers finite mass, and appends scoped independent ships. The 30 Hz step calls it after power resolution and before movement.

`flight` uses targeting authority, with `FlightStatus` in copied own-ship observations. `wing-marshal.ts` illustrates the public decision contract. No model or UI mutates a deck directly. Test-only fixtures may prime cycle progress to bound browser-test runtime; the core carrier opening also runs through the real preparation time.

`geometry.bodyContact` rejects nonoverlapping convex envelopes before exact material checks and chooses the smaller piece set when both bodies are compound. `targetSurface` compares squared distances while preserving observed nearest-face selection. Rendering and collision still use physical material; optimization does not fill the interior.

The Foundry preserves existing imports via optional blueprint defaults. Wing type and flight policy have explicit validation. There are no runtime module-physics plugins or arbitrary custom carried blueprints yet. Read the v0.6 design note for costs, limits, simplifications and unresolved tests.

## v0.7 boundaries

Read `ASSAULTS_V0_7.md` for policy and conservation details. Gap search uses at most 10,000 nodes from a current contact snapshot, not a world-truth navigation mesh. It retains target-local paths and observed weak-point aims. Secondary banks consider nearby intruders before a default prime target; an explicit target binds primary batteries; v0.8 secondaries retain local defense.

Asteroids use one material part per finite rigid body. Mineral proxies share collision/damage with ships and blast budgets but never enter captain lists. Two-child fractures conserve mass and linear momentum; unresolved dust is inert and accounted. Terrain drift is advanced inside physical substeps. Fracture follows weapons/breaches. The advisory bounds have no physical effect without actual terrain contact.

The tick calls finite reinforcement delivery, perception/planning, power, carrier coordination, motion/contact, weapons, breach/fracture and objective evaluation. Atomic scenario waves are distinct from carrier stock and never auto-resupply it. Umbra's objective follows the exact reactor part; success does not delete the rest of the structure.

10× allows more fixed steps within a bounded renderer-frame budget. Actual simulated seconds per wall second are exposed separately. Under load the application slows rather than fabricating missing steps.


## v0.8 runtime changes

Current source details and tradeoffs are in [ENDURANCE_V0_8.md](ENDURANCE_V0_8.md). New modules `salvage.ts` and `operations.ts` own reusable pusher policy/coupling and scenario composition respectively. Physics, side permissions, observation and command protocol remain shared with ordinary ships.

`ships.ts` creates real free-facing surface sockets and protected deck offsets. `fire-control.ts` owns own-material muzzle checks and per-mount candidate eligibility. `carriers.ts` owns swept departure paths, rotational stabilization and muster eligibility. `navigation.ts` adds braking, ally separation and true material avoidance; `station-navigation.ts` remains the public survey route basis. `observation.ts` caches identical earned body imagery within one refresh without changing per-observer detection.

The fixed tick advances scenario arrivals, perception/plans, physical power, carrier sorties, and short-range grapple forces, then normal control/contact/gunnery/breaches/objectives. A push order cannot write velocity; powered part force passes physical validation. New records (`CombatTelemetry`, `SiegeStatus`, push summaries) are detached and observed through the existing API. Public SDK version is 0.9.0; protocol additions remain backwards-compatible optional fields.

Current rendering remains Canvas2D, with existing bounded hull/background caches. This release is not a workerized simulation or a new collision broad phase. Dense debris/contact and sensor refresh work remain late-battle performance risks.


## v0.9 behavior and geometry

See [TACTICS_V0_9.md](TACTICS_V0_9.md) for causal changes and compatibility boundaries. Stock capital doctrine uses a weighted viable-bank firing envelope and target commitment. Close-defense heat and tracking are per physical mount. The station collar, auxiliary reactors and eight galleries are normal material/modules, not scenario timers or immunity. Protected launches may follow multiple checked local-frame waypoints. Salvage selection weighs retrieval time, available runway, reported mass and actual installed grapple/propulsion limits; release validates an observed material-crossing ray and temporarily excludes the thrown root. The inspector exposes local defense and ballistic planning telemetry.
