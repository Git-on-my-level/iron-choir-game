# v0.4 — Scale, power, perception and control

This is the record of decisions actually implemented for the player's next dogfooding pass. [Verification](VERIFICATION.md) contains measurements; [limitations](KNOWN_LIMITATIONS.md) separates approximations from promises.

## A larger station is still only a small station

Current hulls are the small end of a new ladder. Maximum template lengths: Needle 91 m, Cormorant 175 m, Atlas 819 m, Regent 2.31 km, Dominion 4.47 km, Sovereign 7.64 km, Wayfarer 7.69 km. These are template x-extents, not the radius used for contact broad phases. Large ships have lower acceleration/turn authority and top speed through actual mass/propulsion geometry.

Wayfarer is explicitly a **small station**. The City Between Stars places eight 6.3 km districts around a ring, creating roughly 30 km of settlement geography with actual open approaches. Five sectors are neutral and three hostile. Each sector is a destructible, anchored body. This is an implemented stepping stone toward environment-scale structures, not a claim that arbitrarily large linked stations already run smoothly.

The size ladder remains engineering, not class bonuses. Heavy primary batteries have longer reach and different tracking; smaller secondary mounts support local defense. Sensor/weapon positions and surface clearance matter when a fighter approaches a kilometer hull. Bigger shields do not automatically solve that close-defense problem.

## Lego-like pieces, material and armor layers

Large hulls use coarse lattice units, then aggregate compatible mundane cells into larger pieces. Bulkheads merge long runs and use heavier frames; trusses reduce frame mass/HP; outer wedges remove material from a rectangular corner. Hardware remains identifiable and cannot be merged into decorative bulk material. Current big templates stay under 2,000 physical pieces each instead of expanding into millions of legacy cells.

One to four armor layers are actual material. Uniform keeps balanced coverage. Prow shifts extra depth forward and weakens rear coverage. Citadel adds an internal armored core belt. Spaced uses skin, a gap, connectors and an inner belt. Steel, ceramic and ablative material alter mass, HP and kinetic/energy response. Long pieces improve object counts but losing one opens a larger region. That consequence is part of the design, not a lossless substitution for fine detail.

## Reactor architecture is a strategic choice

Relative installed-component tuning (not total ship multipliers):

| Plant | Sustained output | Storage | Discharge throughput | Core mass | Breach reservoir |
|---|---:|---:|---:|---:|---:|
| Distributed fission | 1× | 1× | 1× | 1× | 1× |
| Heavy fusion | 3.2× | 1.3× | 1.5× | 4.5× | 3× |
| Antimatter furnace | 6× | 1.5× | 2× | 2.2× | 24× |
| Pulse plant/bank | 0.72× | 12× | 8× | 2.4× | 1.7× |

Other multipliers include reactor health, breach radius, capacitor mass and price. The pulse bank's stored energy adds its own failure risk. These are fictional tuning coefficients, not real-world reactor specifications.

Normal allocation uses installed generation and finite reserve support. Charge constrains current allocation, suppresses discharge and refills storage. Burst raises consumer ceilings while allowing installed capacitors to supply shortfalls at their actual rate. No bank bypasses a severed bus. The player, TypeScript captain and external agent use the same power-mode command.

A destroyed core queues a bounded blast. A charged capacitor contributes its residual energy once and is immediately drained. Secondary failures can propagate, but each event shares one damage reservoir among nearby victims rather than granting a full blast to every part or ship. Processing is iterative with a per-tick budget, avoiding an unbounded recursive explosion stack.

## Important assumptions corrected by implementation

**Center distance fails at large scale.** A fighter can be 300 m from a station's material yet several kilometers from its center. Detection and target clearance now use the near hull surface. Fine tracking remains separate from the fact that a huge object exists.

**Position clearance is not turning clearance.** Long ships can start clear of one another and crush escorts as they yaw. Friendly avoidance now reserves a swept turning envelope and brakes the turn until translation creates room. This does not cancel momentum or remove friendly collision damage. A seed-42 mixed-scale regression tests the resulting traffic, not all possible formations.

**Gun loss does not end a kinetic attack.** The first controlled ram trial initially stopped when the attackers' guns were destroyed, before still-powered hulls arrived. The capability check now recognizes explicit, viable kinetic attacks and the balance study uses a fixed 90-second window for both tactics. Earlier short-window comparisons are not valid evidence.

**Fragments need identity, not a blueprint picture.** Cached images now use body identity and revision. Observed snapshots contain actual surviving piece geometry. An unseen parent remains a dated report; it must not turn into several full-size parent silhouettes attached to its children. Actor observations still omit renderer-only geometry.

**Refitting is spatial.** Replacing a small ship with a large hull can overlap an entire fleet. Refitting and deployment now seek clearance and expand public operation bounds rather than spawning intersecting bodies.

**Tests can damage presentation state.** The old pixel fixture used a far-future synthetic render timestamp, which could make later screenshots hide contacts until that time. Probes now use the current presentation clock consistently and restore methods without returning unbound functions. Enemy silhouettes have their own actual-pixel negative control.

## Combat and UI decisions from the feedback

Contact memory extends to 40 seconds, coarse detection degrades into dated uncertainty, and local controllers sweep around bounded last-known information. No-contact search and pursuit remain within public operation geometry. This is not permission to update ghosts from truth or to give AI guaranteed reacquisition.

Threat, Nearest and Finish are persistent target-policy choices. Explicit player targets can override the default preference. A confirmed harmless remnant is deprioritized; uncertainty is not identical to harmlessness. An observed imminent collision path can be dangerous without knowing hidden orders.

Slow projectile aim uses a bounded constant-velocity intercept. Fire-control quality and sensing affect precision and PD tracking. It is a basic baseline which custom policies can improve, not perfect interception of evasive targets.

Expanded shields have a larger radius/capacity but greater demand and slower recharge. A shot fired from underneath reaches armor directly; small craft must actually get there. This makes escorts, short-range defenses and internal armor complementary.

UI panels collapse separately; smaller widths begin compact. Click centers without normalizing every ship to one screen size, and Focus is a distinct zoom action. Closing the inspector preserves selection. Impact effects remain, while floating HULL IMPACT text and routine noisy feed entries are removed. The diagnostic record still retains collision events.

## What remains experimental

The stress benchmark exposes expensive fragment-heavy tails, especially 120 ships. The renderer is bounded per-body cached Canvas, not a full incremental chunk/GPU solution. Stations are composed independent districts. Competitive price/performance, long capital battles, optimal rammer hulls, packeted command networks, untrusted-code safety and native-device ergonomics remain work, not implied features.

A rendering profile identified repeated nominal sensor shading as significant work. The display-only overlay now uses a smaller buffer, bounded sensor rectangles, lower update cadence and no rebuild while the scene is unchanged. The static backdrop is cached per camera position. Neither optimization changes observations, projectile outcomes, or simulation ticks.

The next decision should follow player evidence: whether large ships create interesting commitments, whether shields/armor/power suggest multiple viable approaches, and whether commanders can recover from imperfect intelligence without tedious searching.
