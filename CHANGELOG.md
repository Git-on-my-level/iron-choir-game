# Changelog

## 1.2.0-playtest.7 · Feeding frenzy · 2026-12-12

- The pilot helm now brakes and can back away from a closing enemy during Feeding frenzy. Steering, sideways dodges and Spring back remain available.
- Show the four-second bite countdown and indicate when the helm is matching the target. Added regression tests and paired approaches with and without forward throttle.

## 1.2.0-playtest.6 · Spring back · 2026-12-12

- Sharpened Pounce and added a directional distance guide. A forward bite on hostile shields or hull earns a single retreat or sidestep for two seconds. The original cooldown continues.
- Put Thorn one leap from Jackal in helm practice. Added live keyboard coverage for the retreat, plus movement, expiry, obstacles and power-loss regressions.

## 1.2.0-playtest.5 · Tide · 2026-12-12

- Gave living helms quicker turns, stronger strafing and braking, lower sustained manual cruise and a five-second Pounce. A leap can bend with pilot input or move sideways. Fresh contacts and charted rocks limit the approach.
- Added a live claw distance and a side-by-side display of loaded guns and shield charge on piloted broadside ships.
- Added a four-ship offline practice file, a collision comparison and regression coverage. The local inspector now shows accepted inputs leading into an impact. New recordings include speed and, where visible, the first contact partner and closing speed.

## 1.2.0-playtest.4 · Crosswinds · 2026-12-12

- Added three selectable radio stories, nine endings, six alternative guardians, returning clients, per-crew honors and an optional Veteran hunt. Each departure keeps the selected numerical seed. The archive preserves earlier endings after recent records rotate out.
- Added twelve conditional contracts with fittings on departure, journaled payout and repeat access. A signed opening hand makes room for upgrades beyond the promised part.
- Added optional salvage recovery to non-guardian battles. The winning receipt, minimap, ship controls and local flight log share one recovery record.
- Made the first pilot skill follow the fitting. Added Breach drive, Drift slide, Snap turn and Full stop, along with feedback and a cancel input. Added five rank II combinations using powered, destructible parts.
- Added a separate all-starters edition for feedback. Extended the two headless voyage studies and the browser replay coverage.

## 1.2.0-playtest.3 · Clear signals · 2026-12-12

- Added 12 battle sites and 12 events. Rewrote radio calls, rescue signals and endings, and surfaced equipment-specific opportunities before a jump.
- Gave new voyages an independent second salvage hand. A regular upgrade costs 2 scrap, a refit costs 3, and eligible deals cost 1. The offer now sits beside the installation receipt, above the route.
- Added real ship-part inspection in the hangar, plans and fitting comparisons. A carrier can trade fighter space for bombers in quarters after earning the second design. The actual deck tracks both stocks and releases them in turn.
- Added shield readings by side, low and breach cues, limited assistance between adjacent powered emitters, and face transitions in local flight logs.
- Kept both previous route formats and the old purchase rules for existing voyages. Added an isolated Votive practice scenario for the local playtest.

## 1.2.0-playtest.2 · Flight log · 2026-12-12

- Added local, bounded voyage diagnostics, a player-controlled folder option, JSON export and a command-line inspector.
- Removed kill deadlines in voyages. Only survival and courier crossings count down. New charts offer shelter and repairs versus salvage, with terrain, shield and drift conditions disclosed before launch.
- Added 24 battle sites, 24 short events with 72 responses, three pilot starts and three fleet starts. Existing journals keep their chart.
- Reduced runaway pursuit and added braking room for rock fields. Fighter launches now check departure lanes. Stranded fighters release their berth, and the wing can concentrate on a marked target.
- Press V to watch the wing and return to your ship. Drag the view, use the arrow keys or click the minimap without surrendering the helm.

## 1.2.0-playtest.1 · Visible choices · 2026-12-12

- Admiral can equip eligible ships together, recruit, or fit a specific escort. Preview each affected ship. Group upgrades close the yard.
- Pilot shows current ratings, a highlighted refit, weapon upgrades and two ranks of Quick cycle for the fitted second skill. Powered communications hardware enables the shorter cooldown.
- Signals show their immediate consequences, the requirements for the transmitter and the effect on the ending.
- Move and closing Engage can back out of a rock cluster and route around it while keeping the original order.

## 1.1.0 · Tempered · 2026-12-12

- Earn two ranks in eight upgrade paths during a voyage. Combine two different upgrades to build a bow mount, a bow shield, a flak turret or faster launch rails. Hardware, mass, power draw and finite reserves govern the trade.
- Compare the actual hulls before spending a pick. Both the salvage card and comparison call out lost equipment. A fitting can put an upgrade to sleep until its host system returns. Look for gold when a pair is ready. Check the chart for the new capability, draw and capacity. Ship plans track the change since launch.
- Recruit and upgrade in either order for one scrap total in Admiral. Upgrades follow the ship when you change flagship.
- Heavy or reinforced ships can brake and back away. Light ships can spend their drive charge on a sideways dodge. Pilot specials use the fitted bank. Scramble keeps a deployed wing useful even with all berths occupied. Defensive flak stays on watch even if the main battery also fires flak. Broadside guns and mandibles can cycle faster for four seconds when you take the helm.
- See an approaching hull or asteroid, an evasive control and the result of a special volley. The victory strip measures an upgraded system’s work, down to the hull damage from the extra gun. Ship losses can show a timeline of collisions, fire, failing parts and separate breaches.
- Changed crossing angles for early targets and gave the shield guardian a lighter hull in Pilot. Kept the original nine jumps, profile reader, story choices and Sandbox. See [testing and limits](docs/playtests/2026-12-12-tempered.md).

## 1.0.0 · The Returning Call · 2026-12-11

Follow a distress call across nine jumps in **Pilot** or **Admiral**. Each seat has its own voyage, a choice of five starting commands and an emergency restart at the result screen. The two share 14 discoverable blueprints, a voyage log and three possible endings. Open Sandbox at any time to use the whole shipyard.

- Pick a route through 27 encounters. Guard a vault, break a patrol, hold a relay, protect a wreck, attack a marked ship or face a guardian. Listen to all three transmissions to reveal another way through the last encounter.
- Choose salvage after each of the first eight victories. Trade scrap for armor, another hand or a second pick. Take hardware into battle on the actual ship. Surviving escorts can lead a fleet. Lost ships stay behind.
- Fly with ship-relative thrust, coasting, two skills and automatic gunners. Command in tactical pause with visible orders, fleet tracking and deck status. The last impact stays visible until you continue.
- Compare the actual ship plans before committing a refit. A flight deck gets a head start on its first wave in transit. Rack weapons concentrate their pattern for the heavy salvo. Slow weapons keep the progress of a longer reload.
- Forked hulls can fit a recessed pair of guns that keeps firing through the central channel after losing both tips. The spars can obstruct crossing shots. Foundry still offers the original tip layout. The voyage log distinguishes a disarmed ship with working engines from a dead ship.
- The first guardian has a heavy steel bow and no regenerating shields. Work around to its stern. The next guardian protects a forked hull with directional shields.
- The cockpit identifies the selected contact and shows the reach, charge and reload of each battery. Escorts can dodge drifting pieces of a different friendly ship that would otherwise have to yield.
- If a split leaves the ship's main section powerless, the pilot can keep fighting from a surviving section. The opening camera adapts to window size until you set your own view.
- Ten illustrations, a reactive synthesized score, volume and motion controls, local archive backup and verified restore. Training, Blackwake and the Passage keep their own saves.
- Distribute a [single offline HTML, player ZIP, web upload, storefront gallery and trailer](docs/PUBLISHING.md). See the [release checks](docs/VERIFICATION.md) and [paired voyage studies](docs/playtests/2026-12-11-returning-call.md).

## 0.18.0-preview.2 · Inertial helm · 2026-12-11

Ship-relative thrust and coasting now default on every hull. A/D turn, W/S thrust or reverse, Q/E strafe and Shift brakes. Added live input feedback and a dedicated flight dock. C retains the earlier screen steering option.

## 0.18.0-preview.1 · Command Deck · 2026-12-11

Added targeted Ram, compact fleet controls, a specialist tray and matched order comparisons. Assisted piloting adds two fitting-dependent actions, motion instruments and a Classic option. The Passage carries a draft and armor condition through three battles. Playtest notes stay local. See [trial evidence and decisions still open](docs/playtests/2026-12-11-command-deck.md).

## 0.17.0 · Drift · 2026-12-11

Improved close pursuit, handling of damaged firing arcs, moving carrier launches and obstacle clearance. Added selectable, breakable rocks throughout the arena and a corrosive nebula beyond the belt. Added Breakwater, The Narrows, six editable hulls, three batteries, three paired utility suites, Foundry comparisons and [Shipyard](docs/SHIPYARD.md). See [paired trials and limitations](docs/playtests/2026-12-11-drift.md).

## 0.16.0 · Blackwake · 2026-12-11

Added a two-phase evacuation battle, alternative deployments and a local best record. Paused orders now appear on the map as soon as they are accepted. Orbit and Broadside use different movement, heading and power requests. Mission endings preserve the battlefield until the player opens the debrief. Added [player feedback](docs/playtests/2026-12-11-v015-player-feedback.md), [measured outcomes](docs/playtests/2026-12-11-blackwake.md) and regression coverage.

## 0.15.0 · The First Command · 2026-12-11

Added five linked sorties, local checkpoints, same-seed retries, persistent armor wear, limited repairs, refits, captain selection, a fleet budget and sampled debriefs. Improved waypoint arrival under escort pressure. Added focused mechanics tests, browser flow coverage and [paired deployment evidence](docs/playtests/2026-12-11-first-command.md).

## Repository setup · 2026-12-11

Imported Keystone as `v0.14.0`, pinned browser CI to Ubuntu 24.04, added a source-to-standalone CI check and added a [repeatable command study](docs/playtests/2026-12-11-orders.md). [Decision log](docs/DECISIONS.md). Gameplay and the offline build are unchanged.

## 0.14.0 — Keystone

Canonical input/authority boundary; explicit fragment ownership; physical bank-local discharge; bounded regenerative budgets; correct live maintenance eligibility; typed operation extension and build validation; optional invariant/soak witnesses; reproducible staged publication and failure probes; version/report consistency; consolidated next-agent handoff. Complete details: `RELEASE_NOTES.md` and `docs/FOUNDATION_V0_14.md`.

# v0.13 — Ebb and Rend

Rechargeable organic surge work plus intrinsic empty-store mending; biomass reserved for finite anatomy fabrication. Authored bounded recovery/cooldown and explicit Auto/Hold/Burst power controls. Observed-material melee targeting, short lead, articulated multi-ray finite cuts and actual-work progress. Backed power trunks, retuned physical shield projection/coupling, bounded friendly reaction room and split collision attribution. Ebb and Rend / Glass and Iron operations. Dedicated balance and real-browser controls, duel/battle audits and extension documentation. See `RELEASE_NOTES.md` and `docs/VERIFICATION.md` for mechanisms and measured scope.

# v0.12.0 — Counterpoint

Six hulls/presets (Saros, Moraine, Hospice, Bellwether, Censer, Veilfin); four weapons (lance, sabot, flechette, siphon); four utilities (nanoforge, firecontrol, heatsink, relay); four doctrines (triage, picket, crossfire, siege); three maps/operations. Shared weapon traits and windup, finite physically delivered allied repair, capped powered-island aids, load-independent material routing, fragment state isolation, preserved inspection expansion and scalable content tests. All previous identifiers retained. See `docs/EXPANSION_V0_12.md` and the current verification report.

# 0.11.0 — Second Nature — 2026-09-22

Reusable capability/role/progress/motion/power layers; mount-relative committed melee and pursuit-cost targeting; guard corridor/right-of-way repairs; useful carrier transit and deployed-wing support; two paid medium carrier mounts; stronger physical Myriarch/Eidolon drives; finite missing-anatomy fabrication with fresh IDs, collision checks, deferred blocked sites and mass/momentum conservation; decision/growth inspector; disarm/excision lab tools; ordinary mixed-fleet Second Nature scenario; regression and browser expansion; generated SDK/version fixes. See current release notes and verification for evidence and exceptions.

# v0.10 — The First Hunger

- Unified surviving-material hull contact, crush-before-residual-separation, mixed-size spatial candidates and local material queries.
- Explicit simulation phases, passive-wreck gating, control/geometry invalidation and stable carrier/guard reservations.
- Physical neural control separate from power; energized brain life support, severing, brownout recovery and same-volley capability refresh.
- Four unshielded Threnody hulls, contact mandibles, guided spores, finite biomass repair, three captain policies and three operations/maps.
- Brain-dependent organic anatomy and vascular pulse; coalesced cosmetic repair refreshes with immediate structural/neural invalidation.
- 444/444 checks, including 75 real Chromium checks, plus nine completed 60-second living rollouts. Explicit managed-browser transport exception remains; not a 10× performance certification.
- Complete source, original design documents, strict vendored build, local MCP bridge, benchmark drivers, evidence and extension recipe retained.

---

# v0.9 — The Long Throw

- Correct hollow broadside placement; viable-bank standoff, target commitment, and range-sensitive velocity matching.
- Preserve residual projectile energy after a weak shield crossing across tick boundaries.
- Remote load valuation, retrieval, ballistic release and temporary recapture exclusion; expanded salvage runway and telemetry.
- Physical offset core collar, local power installations and inner defense posts.
- Eight deep finite station magazines and multi-leg protected launch galleries.
- Sensor acquisition and burst cooling for bounded local anti-fighter posts.
- New causal tests and current-build long-run evidence; no additional scenario catalogue sprawl.

# Change log

## 0.8.0 — Under a Falling Sky

Free-facing physical gun sockets; independent close-defense target selection; real traverse and material-safe muzzle checks; primary-only focus semantics; local timed ion shield suppression and useful support telemetry. Protected interior carrier launches with swept exits, heading stabilization and post-departure muster. Powered reciprocal grapples, Mule fitting, observation-scoped Push command and fifth captain example. New finite-defender/infinite-external-attacker siege and wreck-impact proving ground. Earlier braking, material-aware friendly routing, School opening separation and a fix for charted station voids obscured by coarse-contact avoidance. Per-refresh earned geometry cache. 369 managed-environment checks passed; optional multi-minute measurements disclose late-fragmentation slowdown and incomplete final overrun. See current release notes and verification; earlier counts below are historical.

# Changelog

## 0.16.0 · Blackwake · 2026-12-11

Added a two-phase evacuation battle, alternative deployments and a local best record. Paused orders now appear on the map as soon as they are accepted. Orbit and Broadside use different movement, heading and power requests. Mission endings preserve the battlefield until the player opens the debrief. Added [player feedback](docs/playtests/2026-12-11-v015-player-feedback.md), [measured outcomes](docs/playtests/2026-12-11-blackwake.md) and regression coverage.

## 0.7.0 — Through the Breach

- Observed-material gap routes, reachable weak-point attacks, release/egress control, reactor focus, and close-in defensive battery priority.
- Umbra battle moon and The Last Aperture real-reactor objective with finite, collision-checked reinforcement waves.
- Long-fight carrier reserves, powered preparation, coordinated sorties, useful-root accounting, service-position doctrine, Assault/Defend controls, and capital right-of-way against tiny contacts.
- All asteroids finite/moving/destructible; shared collision and blast mechanics, conservative fracture accounting, dense organic outskirts, no invisible boundary damage/drag.
- Requested 10× with unchanged deterministic physical ticks, bounded frame scheduling and achieved-rate telemetry.
- 37 new fast causal mechanics fixtures and six new browser checks; build-linked optional extended behavior and frame benchmarks.
- Historical v0.6 inventory/boundary assumptions are superseded. No resupply, mining economy, physically measured mobile performance or universal collision-free guarantee.


## 0.6.0 — The Shape of Power

- Six hollow hull families, adjacent material power routes, coarse physical construction and exposed joints.
- Finite physical carriers, two loaded wing configurations, launch/hold/recall controls and scoped descendant commands.
- Radial shield coupling, powered local resonance vanes, ion charge drain and five-projectile shard fans.
- Four distinct new operations, 11 curated menu entries, stable legacy laboratories.
- Real launch clearance and exterior departure routes; moving hollow ships included in traffic avoidance.
- Full-envelope pixel probes; finite-wing and hollow-hull regression suites; optional build-linked benchmarks.
- New Wing Marshal TypeScript/compiled captain example and complete source handoff.

# IRON CHOIR changelog

## 0.5.0 — The Line of Thunder

Three symmetric visibility rules and static civic surveys; 33.9 km connected traversable Orison habitat; material collision/picking and public path routing; long-range slow-cycling heavy guns and larger sensor envelopes; physical broadside layouts and port/starboard tactics; independent local battery target solutions; observed-anchor missile guidance; long-cooldown inertial breach bombs and multi-phase stock runs; 32 km matched ramming run-ups and higher small-craft cruise; expanded UI and MCP contracts. Fixes coarse-track accidental bombing rams, high-speed arrival spirals, neutral fleet selection, obsolete large-map escape clamping, and false “turn authority lost” warnings on healthy slow capitals. Complete source/artifact and measured regression/benchmark evidence included.

# Change log

## 0.4.0 — 21 September 2026

Physical scale ladder; coarse mixed-shape pieces; layered and regional armor; reactor architectures and finite charge/burst; local breaches; shield perimeter entry; near-surface sensing; threat policies; predictive fire; historical fragment geometry; friendly turning clearance; public debris bounds; compact UI and centering; six new scale/power/station scenarios; complete source handoff and build-linked mechanics/rendering/performance evidence. See [release findings](docs/SCALE_AND_POWER_V0_4.md), [verification](docs/VERIFICATION.md) and [limitations](docs/KNOWN_LIMITATIONS.md).

## 0.3 — recovered prototype baseline

Rendering lifecycle recovery, ship-pixel invariants, cargo/relay objectives, additional small hulls, plasma/torpedoes/flak, finite repair/scanner/cargo utility and diagnostic export. This complete release incorporates that playable baseline; it no longer depends on a partial v0.3 source handoff.

## 0.2 — historical polish pass

Contact memory, explicit range/orbit separation, reciprocal collision damage and visual feedback. Historical design record remains in docs.
