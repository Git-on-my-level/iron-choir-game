# IRON CHOIR — implementation handoff, v0.13

Start with [README.md](README.md), [current implementation](docs/IMPLEMENTATION.md), [unit-AI foundation](docs/UNIT_AI_V0_11.md), [limitations](docs/KNOWN_LIMITATIONS.md), then [verification](docs/VERIFICATION.md). The archived foundation pack is design intent, not a checklist of implemented features. This release supersedes old prototype labels and old verification counts.

## v0.13 contracts — protect these first

Read [BALANCE_V0_13.md](docs/BALANCE_V0_13.md). Organic passive mending, rechargeable surge work and finite fabrication biomass are three different mechanisms. Intrinsic healing survives empty stores but not missing neural control. Never mint biomass through mending, a regrown gland or fragmentation. Recharge must obey actual hull damage, supply, time and reserve bounds. Explicit regeneration mode is part of the ordinary power channel, not a privileged UI patch.

Recovery is a doctrine policy with ready/deadline exit and target-independent cooldown. It is not a hull-specific escape script. A melee swing must find actual material within reach and share one finite budget over its rays. Progress credits actual contact work, not missed attempts. Preserve no-friendly-weapon-damage while stopping contact strokes at friendly material; retain reciprocal physical hull damage. Armored conduits retain the backing material that was paid for. Hollow field benefits come from hardware, placement and power, not class names.

Inclusive friendly collision receipts must equal independent-fleet plus same-root-fragment work. Never remove same-root collisions to improve a metric. The actual carrier-opening test separates wreck recontact from active fleet navigation; pre-contact school tests still require zero inclusive friendly damage. Benchmarks must clear replaced bounds/charts, record build identity, report fitted cost and mark wall-limited runs incomplete. Do not promote a pair of duel seeds into a balance or win-rate claim.

## Protect the foundations

Ships are physical parts connected into structural and power graphs. Capabilities are derived quantities, not `DISABLED` or class-specific damage-state enums. The UI may summarize facts. Ship labels confer no hidden combat bonuses. Loss of thrust does not imply loss of weapons. Losing guns does not make an intentionally ramming, still-moving craft harmless.

Actors are permission-scoped, with independent movement, targeting, power and doctrine authority. Overlapping grants are allowed. Subdelegation cannot amplify authority. This implementation uses one provenance parent per actor; do not claim arbitrary multi-parent unions. Zero external agents is a complete way to play.

Persistent missions and short manual leases are different. Releasing the player's control must not delete an agent's mission. All ordinary controls use the same validated `issue()` pathway. Lab/refit mutations are explicitly sandbox administration, not privileges smuggled into the captain SDK.

External agents and captain workers receive `Observation` / `CaptainContext`, never raw `World`. Contact snapshots are renderer data and are stripped from agent output. Search, aiming and avoidance may not read hidden enemy live coordinates or module health. Public operation geometry is not secret intelligence.

The TypeScript core uses fixed ticks and a seeded generator. LLMs author/command; they do not run physics. MCP is an adapter to the game's protocol. Browser authority and the local bridge are not a production multiplayer security architecture.

## Physical scale and caches

`tiles.ts` owns mixed-size footprints, packing, spatial occupancy and edge adjacency. `geometry.ts` owns convex broad-phase bounds and actual surviving-material contacts for ALL hulls. `material.ts` owns shared local candidates; `spatial.ts` owns phase-scoped hierarchical body candidates. No ordinary-ship exception may fill a destroyed opening. Orison and its fragments must keep their voids for ship/terrain collisions, projectile hits and picking; do not fall back to a filled bounding circle. A merged piece carries conserved material/HP but has coarser failure granularity.

Hardware remains individually meaningful. Do not merge reactors, buses or weapons merely because their sprites match. Destroyed pieces must invalidate power and geometry caches. Each surviving part ID and capacitor charge belongs to one child body after a split. A fog fragment must use that child's actual surviving geometry; never key ship imagery by blueprint alone.

Rendering detail may change with zoom; physical results may not. The renderer uses bounded raster caches; it does not yet have a full damage-chunk renderer. Avoid claims that millions of cells can run because a headless empty scene is fast.

Sensors must evaluate distance to a giant target's near surface, not only its center. Fine tracking is separate from knowing something exists. Under-shield fire originates inside a perimeter; it is not an unearned small-ship damage bonus. Anchoring is a surviving module capability, not a hull-class state.

Breach processing is a finite damage budget with a bounded iterative queue. Never recursively duplicate stored energy or apply the full blast reservoir independently to every victim. Charge/burst must conserve MJ, obey MW throughput and stay local to connected power islands.

## Commands and build

```sh
npm run build
npm run typecheck
npm run check
```

Browser setup is once: `python3 -m pip install -r requirements-test.txt` and `python3 -m playwright install chromium`. The pinned compiler is vendored. No dependency download or paid inference belongs in pre-push. `npm run test:core` is diagnostic only, not a substitute for rendering checks.

The shipping artifact is `PLAY.html`; `dist/index.html` must have identical bytes. `dist/build.json` links artifact and source hashes. Change source, rebuild, rerun. Do not patch only bundled HTML or leave the source behind. Deliver a complete source ZIP with every playable release.

The fast suite covers pure mechanics, polish, content, scale, MCP and browser invariants. Rendering tests include positive pixels and negative controls for blank canvases / missing friendly and enemy ships. Do not weaken these to DOM checks. `IC_BROWSER_MODE=managed` is an explicit constrained-runner exception; it must leave `gate:false` and is forbidden by pre-push.

Optional performance scripts measure actual fixed-step tails and live browser work. Keep them outside the fast gate. Report sample window, hardware, pixel dimensions and exclusions. 120-ship fragmentation remains a stress failure, not a supported promise.

## Current high-value next work

Human dogfooding of target priorities, coarse-vs-fine sensing, shield entry, slow-capital commitment and charge/burst windows. Run cost-matched ram/bomber trials longer and across several defenses before balance conclusions. Profile fragment/contact/renderer tails before adding another order of magnitude of ships. Add real file/HTTP browser evidence on an unrestricted local machine, followed by an actual Claude Code session.

Do not expand into a campaign, native wrappers, simulated crew, inventory economies, generic physics plugins or a new DSL until the current combat loop has been tested by the player.

## Additional v0.5 contracts

`VisibilityMode` is sandbox administration, not a capability granted to ordinary agents. Open mode applies to BOTH teams. Switching back must clear privileged contact memory. A public `NavigationChart` contains static geometry, never live damage, allegiance updates or hidden ship locations. Neutral receivers are not player ships and must not enter fleet selection or grant checks.

A tactical navigation target is not every turret's compulsory target. Secondary/opposite banks may choose another reachable observed contact ; explicit focus-fire binds primary guns, while secondaries retain local defense. Broadside superiority comes from installed mount count and arcs, not a class multiplier. Heavy-bank target suitability is a documented heuristic and Nearest/Finish/explicit targets override it.

`attackRun` is captain-policy memory, not a ship damage state. Do not plan close strike geometry from a coarse contact radius: this caused accidental station ramming. A silhouette is required for release-run planning. Bombs inherit launch velocity; normal guns retain their existing absolute projectile-speed convention.

Guidance must preserve a collision course already crossing observed material, including compound walls. Steering corrections are limited and reuse a launch-local aim point. No live hidden target coordinates are permitted.

The fast runner includes `tests/capitals.cjs`; browser fixtures include full-vision controls, station-wall pixels with a genuinely empty nave, real broadside input, bomb fittings and large-map escape. Update observed counts from fresh reports, not this text. Benchmark scripts are intentionally outside pre-push.


## v0.6 additions to protect

- Read `docs/ALIEN_FLEETS_V0_6.md`. Original hollow hull shapes are defined in `src/core/alien-hulls.ts`; carrier inventory/launch/recall is `src/core/carriers.ts`.
- A shape's empty cells are not HP and are not solid collision bounds. Connected power routes cannot jump empty courts. Do not “fix” movement by treating hollow ships as solid disks.
- Deck stock is physical mass and reference cost. Transfer it once to a new body; preserve IDs and inventory across fragments. No refund/repair on recall. Restored stock is allowed only in the explicitly restorative fitting sandbox.
- A useful wing is bounded by the original physical deck and a documented per-side active cap. A new ship must pass launch-clearance checks. Already launched craft survive loss of parent/deck and use ordinary local control.
- `flightMode` is a targeting-channel order, not a separate permission shortcut. Spawned descendants inherit scope without gaining channels/priority/expiry; parent revocation still applies.
- The previous nearest-face renderer probe assumed a filled origin. It now fits a full physical envelope. Preserve both missing-draw negative controls and real empty-court geometry tests.
- `targetSurface` uses squared distances to avoid millions of unnecessary square roots. An independent hypot oracle tests nearest-face equivalence. Keep observations as the only aiming input.
- The recommended menu is curated; older scenario IDs are retained under Laboratories. Do not silently delete them from SDK validation or change their meaning.
- Run the full gate. The new `alien` suite covers construction, reserves, launches, power, scopes, weapons and actual carrier action. Optional alien/browser benchmarks are not part of pre-push.

## v0.7 contracts to protect

Read `docs/ASSAULTS_V0_7.md`. `assault-navigation.ts` uses only resolved contact material, local coordinates, clearance and revalidated paths. The same controller powers ordinary Strike/close Engage and the reactor-run operation. Never replace a failed route with hidden coordinates, wall phasing or scripted damage. `Ship.assault` is captain-policy memory, not a damage state.

`asteroids.ts` owns finite mineral bodies and mass-accounted fracture. Rock proxies remain outside `world.ships`; shared collision/blast routines operate on them without granting captain/permission/victory participation. Clear a rock and its collider is gone. Do not restore the removed boundary chip damage or drag. The cap turns excess material into accounted inert dust; it does not retain an invisible obstacle.

Deck stock has increased intentionally. `carriers.ts` coordinates root-deduplicated muster/attack/recovery groups and safer service positions. Explicit craft movement still wins. Recall still cannot refund/repair. Preserve zero inter-vessel fleet collision damage and inclusive accounting in the carrier opening fixture; same-root wreck recontact remains physical. Later congested combat remains a measured limitation, not an invariant to fake away.

The `reactor` objective follows an exact part through fragments. Reserve waves are finite, collision-checked and atomic; blocked arrival must not consume stock/IDs. Neither reactor success nor a wave is allowed to directly erase enemies. The outer station survives if physics leaves it intact.

10× changes scheduling only. Rendering remains bounded and the actual-rate field may be below requested rate. Do not skip physics or change damage to meet a UI label. `tests/assault.cjs` is in the fast gate; long carrier/defense studies in `scripts/benchmark-assault.cjs` are not. Current result files, not old version counts in historical docs, are authoritative.


## v0.8 contracts — protected launch, gunnery, salvage, endurance

Read `docs/ENDURANCE_V0_8.md` before editing these systems. `salvage.ts` is reusable captain policy plus validated physical coupling; `operations.ts` is scenario composition. Keep them separate.

- A gun that cannot see out of its own physical hull is not a balance problem to solve with more damage. Generated hardware seeks genuine surface sockets. Per-mount selection uses observed targets and checks arc, reach and material. The muzzle starts outside that gun's own rectangle; it may not phase through another part. Actual traverse limits the shot. An explicit focus order binds primary batteries, not close-defense batteries. Update callers and tests consistently with that semantic change.
- Ion recharge suppression is local to the struck shield sector, 25% regeneration for 2.4 seconds, refreshed rather than stacked indefinitely. Capacitor draining remains local to the material hit and its connected power island. Do not convert this to fleet-wide or hidden-state debuffs.
- Protected deck coordinates are part-relative. A launch consumes finite existing stock once, transfers mass, checks the hull and a swept exit path, and creates ordinary craft with ordinary collision. Protected ports never fall back to teleporting outside. Delay if blocked. Mothers stabilize rotation while craft exit; departures follow moving/rotating geometry before sortie commitment.
- Pusher planning uses fresh resolved reports. Ordinary autonomous ammunition is a non-neutral, observed, unarmed, non-anchored wreck. Explicit movement intent can attempt another movable vessel; it does not override physical anchors. Coupling requires powered hardware, reach, line of sight, manageable relative velocity, and position behind the mass. Reciprocal force is applied at contact points; conserve global momentum, including angular momentum. No invisible reaction sink, massless tractor or collision bonus.
- Manual movement suspends grapples. `push` is a movement-channel mission; changing doctrine requires doctrine rights. Observe-first external workflow, detached reports and no authority amplification still apply. `captains/wreck-marshal.ts` is the fifth strict-checked example.
- The endless operation represents resupply arriving from outside for the ATTACKER. It never refills defending hangars or heals them. Atomic arrivals search clear entry bands. A 56-active-hostile-root and 220-current-ship-body backpressure guard postpones waves. Existing wrecks are not culled. Victory/failure follows an actual core part even after fragmentation; no elapsed-time defeat.
- A charted station's coarse live contact must not reintroduce a filled collision/avoidance circle over its mapped voids. Public material routing remains valid even when fine tracking is weak.
- The observation refresh may reuse immutable, earned geometry snapshots for the same body. Detection eligibility and quality are still evaluated per observer. Never reuse by blueprint across fragments or update old memory from hidden truth.
- Combat telemetry is not an inferred reason generated by an LLM. Count actual shots and actual work. Structural damage can include collisions; the `debrisStationDamage` counter specifically records attributed wreck damage against anchored enemies. Friendly collision totals include a faction-owned wreck intentionally hitting its former allies, so label them carefully.

`tests/endurance.cjs` and the existing renderer negative controls belong in pre-push. `scripts/benchmark-endurance.cjs` is an OPTIONAL wall-bounded long rollout, excluded from the cheap gate. Preserve source hashes and truncation flags in reports. Do not certify long-run performance from a two-second browser sample.

The prior mixed-battle turn test combined gunnery changes, fragmentation and traffic into one arbitrary damage threshold. Its replacement tests the actual yaw-reservation invariant in a weapons-safed controlled geometry. Long mixed-combat collision totals remain openly reported, not hidden by raising a threshold. Opening School avoidance is separately exercised with two seeds.


## v0.9 contracts — sustained fire, guarded cores, ballistic salvage

- Hollow broadside layouts must install real lateral primary banks. `batteryEnvelope` uses live connected muzzles; changing a class tag must never grant range or damage. Temporary targeting jitter must not repeatedly reverse a slow capital.
- Target-velocity feedforward fades outside the engagement envelope. Preserve deliberate orbit, manual waypoints, explicit target selection and damaged propulsion limits.
- A shield cannot erase a projectile's unabsorbed residual just because the hull is in a later tick segment. Keep both residual and full-absorption tests.
- Wreck selection and predicted release consume observed snapshots only. Do not substitute hidden collider geometry in the planner. Actual grapple and impact physics still use world material to decide whether the attempted action works.
- Released wreck roots have bounded recapture exclusion. Clearing a release plan must not reuse a stale captured `previous` variable. Explicit Push/Move and movement-channel leases remain authoritative.
- Core hardening is geometry and actual component placement. Keep a navigable offset aperture and actual vulnerable reactor; never make the objective unkillable to force an epic duration.
- Eight deep station magazines store real mass and finite fighters. Dogleg exits must reserve every physical leg at full craft clearance. Do not relax caps or collision tests merely to show more launches.
- `close-defense.ts` controls acquisition/heat only, never damage. Shots still require actual supply, arcs, tracking and material clearance. Deleting a post must delete its coverage. Huge size does not scale close-defense damage/range without bounds.
- Run `tests/tactics.cjs` through the full `npm run check`. Multi-minute `bench:tactics` is optional, outside pre-push. Preserve all conservation, authority, hidden-start and negative rendering tests. Read report hashes before treating old benchmark files as current evidence.

## v0.10 contracts to protect

Read `docs/FOUNDATION_V0_10.md` and the preserved `docs/FOUNDATION_REVIEW_2026-09-22.md`. The release is a foundation consolidation, not an ECS rewrite.

`components.ts` derives control from physical sources/conductors, separately from power links. Never grant control by faction or root ID. Brainless parts still carry mass, collide and drift; they cannot act. Brain-bearing fragments and independent creatures remain independent. Brain life support must receive actual energy before discretionary loads; an intact browned-out source is allowed to recover from a power order. No free biomass. The v0.11 paid-regrowth contract below supersedes the v0.10 repair-only restriction.

`operation-packs.ts` is the data seam for new maps and fleet encounters. `alien-hulls.ts` generates authored masks, including the four living shapes. `behaviors.ts` composes observations, capabilities, regenerative mending/finite fabrication, stable traffic slots and ordinary motion. Explicit Move/Hold/Manual orders win; ordinary Engage retains the fitted melee policy. `organic-renderer.ts` is presentation, not physical authority.

The 7 named phases are regression-tested. Material and body queries must agree with brute references across poses, negative coordinates, mixed sizes and fragmentation. Build-linked regression evidence includes `tests/living.cjs`. Add fixtures when extending a capability, then add ordinary content to exercise it.

Do not advertise the requested 10× speed as achieved, or a headless shared-runner measurement as a supported hardware target. Preserve full physical simulation, both missing-render negative controls, observation isolation, canonical source/artifact hashes, and the explicit `gate:false` managed-transport limitation.


## v0.11 contracts to protect

Read `docs/UNIT_AI_V0_11.md`. The unit-AI seam is affordances → feasible scored roles → commitment/progress → motion/power intent → ordinary physical execution. Keep installed, usable and supplied hardware separate. A cooldown or zero-power slider is not physical disarmament. No new role may override explicit player/agent channel ownership or read an enemy live body beyond authorized reports.

Contact approaches use real mounts and committed axes. Nearby hostile armed traffic is a combat interaction for contact attackers, not a reason to flee. Own-team/neutral material, rocks and surveyed walls retain avoidance. Guards leave contact corridors clear. Add actual failed-progress and live-battle fixtures, not just role-name assertions.

`regeneration.ts` fabricates new IDs outward from controlled living anatomy. It spends finite gland mass/work, checks occupied material, preserves internal mass/momentum, and refreshes material/control/power/spatial caches. No dead brain fabrication, no magazine refill, no remote control of severed limbs, no recycling a dead Part object. A birth template is a design, not an immortal physical part. Preserve root ID uniqueness across independent fragments.

Carrier transit, flight support and fire support are different jobs. A committed wing is useful before replacement stock is empty. Empty decks have no power demand. Medium support batteries must remain physically fitted and weaker than a combat sister's primary bank. Tests must exercise movement with an actually loaded carrier.

`tests/unit-ai.cjs` is part of the gate. Browser checks must exercise real disarm/excision/waypoint inputs and actual pixels. `scripts/benchmark-unit-ai.cjs` records longer battles separately. Do not upgrade managed navigation evidence into a normal pre-push pass. Deliver source and the exact tested HTML together.


## v0.12 contracts — Counterpoint

Read `docs/EXPANSION_V0_12.md`. Weapon delivery, guidance, patterns, affinity, suppression and powered wind-up are typed traits. Do not branch combat on hull or new weapon names. Island fire-control and cooling hardware helps only connected, supplied parts; relays extend communications, not sensing.

`fleet-support.ts` performs finite, powered, obstructable allied work against surviving controlled parts. A nanoforge is not remote regrowth, resurrection, resupply or energy transfer. Support receipts must report actual spent stock and restored HP. Fragmentation must not share support/maneuver state. New service loads must have real material-adjacent bus paths independent of optional gun sockets where hull geometry permits.

`specialist-behaviors.ts` consumes authorized reports and issues ordinary movement intent. Pickets/triage stations reserve real physical spacing; crossfire commits a target-relative bearing; siege cycles use actual primary shots and a bounded no-shot timeout. All explicit movement/power/channel ownership still wins.

`tests/expansion.cjs` belongs in the normal gate. The fast content matrix covers every hull/weapon, hull/utility and weapon/utility pair. `npm run test:content:exhaustive` separately audits every triple; its distinct report must not overwrite the fast gate. Registry growth is not a reason to keep hard-coded UI counts or drop pixel/negative controls. The normal full gate still requires real file and HTTP navigation; managed mode remains an explicit uncertified transport exception.
