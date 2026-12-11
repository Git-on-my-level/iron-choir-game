# Under a Falling Sky — v0.8 design and implementation record

## Why this is not just a scenario buff

The reported failures shared boundaries between construction, aiming, movement, and orders. A ship could have healthy powered guns, yet its generated sockets faced its own armor; a reachable prime target could monopolize banks that could not train on it; protected interior space could be invalidated by the generic enemy-circle avoidance rule; and a safe waypoint could still be reached via an unsafe backing maneuver.

The changes apply to ordinary generated ships, default captains, and player/agent orders. Scenario-only code supplies rosters, public surveys, arrivals and objectives. No scenario increases physical damage based on a named ship or awards a win without destroying the actual objective material.

## 1. Batteries must have jobs they can physically perform

Generated surface sockets prefer free cells in the intended firing direction. Broadside, distributed, and large secondary mounts use this instead of selecting an arbitrary nearby armor cell. The part still belongs to the real structure and power graph. This is especially important for lattices, forks, and ring interiors.

At firing time each mount tests observed candidate range, its own arc, asteroid line of sight, and its own material. The muzzle starts outside the gun rectangle but cannot ignore other armor or spars. The selected target must be reachable by that mount; a blocked main target does not cause all other banks to wait. Angular traverse now gates the actual firing direction instead of snapping to a perfect aim at release.

**Focus semantics are intentionally refined:** explicit focus applies to primary guns. Secondary/point-defense banks retain independent close defense. The primary still honors the player even when another target is locally more attractive. This rule is shared by stock captains and external agents and has separate positive tests.

Umbra has 44 physical weapon mounts: heavy outer banks, inner and spine defenses, mouth coverage, and exposed plasma aperture-suppression towers. More directions have genuine coverage; the opening and core are not sealed or invulnerable. Losing those actual parts changes coverage. Its exposed core remains an intentional weak point, so even active defenses need not prevent a well-executed run.

A collapsible inspector report exposes primary/secondary shots, shield work, actual structural work, capacitor drain and current inability to obtain a firing solution. These are counters from the simulation, not a generated tactical explanation. Structural work can include collisions. Raw damage is not the only useful support contribution.

## 2. Ion support creates a timing opportunity

Ion siphons keep weak armor damage and gain a longer practical engagement envelope: nominal range 850 m, projectile speed 520 m/s, base cooldown 2.6 s. Heavy installation scaling still applies.

A hit on an active shield interrupts that sector's regeneration to **25% for 2.4 seconds**. Repeated hits refresh the timer rather than stacking an unbounded duration. Other sectors are unaffected and normal regeneration returns when the timer expires. This is distinct from capacitor drain: only a shot reaching actual hardware can remove charge from that hardware's connected power island. Armor hits cannot drain an unrelated bank.

Default ion target assessment favors an observed shielded target over a depleted one. It uses observed shield state, not hidden reactor or capacitor values. Explicit player targeting still takes priority. This creates an escort role: suppress a shield face while another fitting exploits it, rather than demanding that every support ship rank highly in armor kills.

## 3. Protected flight courts

Eidolon and the fortress's compatible decks store part-local interior launch and exit coordinates. A real carried hull must fit in the launch pocket and have swept departure clearance through current material. Mother rotation/translation and actual other vessels/asteroids are considered. If a protected launch is blocked, stock and preparation remain available; it does not relocate the launch outside the carrier.

The launched craft inherits mother translation and a modest initial departure velocity. Its route follows the surviving bay's current frame, including rotational feed-forward. The mother stabilizes heading while a wing is inside the gallery. The craft must clear departure before joining the sortie's ready set. This prevents a fighter turning straight toward an enemy through the carrier at birth.

There is no collision immunity. The craft is a normal ship from launch onward. Inventory, mass, destruction losses, useful-active limits, and grouped sortie rules from v0.6/v0.7 remain. Solid hull carriers can still use exposed ports. Stored craft are coarse finite stock, not a volumetrically packed stack of physical models. Recall regroups survivors; no docking/refund/rearming system was added.

## 4. Space for maneuvers, not a moving ball of ships

Range controllers begin braking using an acceleration-aware envelope. Local same-scale ally separation distributes approaches before contact. Avoidance considers existing closing velocity as well as requested velocity: telling a moving ship to stop does not make its momentum disappear from collision prediction.

Small vessels route around ordinary friendly capitals as well as compound carriers. A swept material check brakes an approach to a spar without filling the entire empty court. Large ships preserve right of way against tiny intruders rather than attempting to sidestep their whole envelope through the fleet. Existing turn reservations check the space swept by a long hull.

A preexisting actual station-traversal test uncovered a further interaction: a coarse live contact could restore a filled avoidance circle over a station whose openings were publicly charted. Public chart identity now prevents that fallback even without a resolved live silhouette; the known wall geometry governs routing.

These are local heuristics, not global fleet optimization. Two opening School seeds show no immediate friendly collision; later fragments and converging passes still cause damage. The old mixed-battle yaw test was replaced by a controlled, weapons-safed turn-clearance fixture because altered gunnery/fragmentation changed its unrelated damage total. Long-battle collision totals are still reported explicitly, not accepted by relaxing a threshold.

## 5. Powered wreck drivers

The new **Mule** is a forked, medium-scale tug with a reinforced nose, strong propulsion, and two induction-grapple installations. The grapple is an ordinary utility option, not a hard-coded hull bonus. It is heavy and uses substantial weapon-bus power. Its power can compete with engines for generation; a tug without enough thrust must absorb its own reaction.

Autonomous behavior searches fresh, sufficiently resolved contacts for non-neutral, unarmed, non-anchored material, then chooses a hostile destination. It approaches the rear face, couples, builds velocity and releases. The plan is expressed in normal policy memory. Explicit Push can instead identify an observed wreck and a point, or attempt another movable ship that may resist with its own engines.

Coupling requires current observations, short range, a clear material/asteroid line, suitable relative velocity and positioning. Maximum closure for coupling is 80 m/s. Force is bounded by supplied power, module output, available tug thrust, range falloff and relative speed. Equal-and-opposite forces act along the actual contact line, with corresponding torque at each application point. Conservation tests cover global linear and angular momentum. No arbitrary damage buff, instant velocity write, teleport, ownership conversion or physical immunity exists.

Release ends force application; the wreck coasts and interacts through normal hull/asteroid collision. Damage provenance records when pushed material hits enemies, including an anchored recipient. The wreck keeps its old allegiance, so broad same-faction collision totals may include intentional damage to its former allies. `debrisStationDamage` isolates attributed physical damage to an anchored enemy.

Manual movement interrupts a grapple while preserving the persistent mission underneath. **Push is movement-channel authority**. An external agent cannot acquire it from targeting-only permission. Own push/force/contribution views are detached; enemy candidates remain observations, not world truth.

UI: select a tug, choose **Push**, click the observed wreck, then the destination. The offline command `push` requests autonomous salvage. The fifth strict-checked example, `wreck-marshal.ts`, uses the same command pathway.

## 6. Operations that exercise persistence

**The Weight of the Dead** begins with two Mules, an unpowered stripped capital with no free initial velocity, and an anchored hostile receiver. Its success is an ordinary physical impact. The enemy can interfere and the tugs can be damaged. This isolates the new tactic without waiting for a long battle to generate suitable wreckage.

**Under a Falling Sky** begins with Lastlight Bastion, fixed capital/escort/carrier defenders, and a finite physical hangar reserve. Lastlight carries 48 interceptors across four protected decks; its defending carrier has 24 bombers. The opening nine attackers are followed by outside waves every 55 simulated seconds when arrival space and capacity permit. Later waves add ion/plasma escorts, bombs, wreck drivers, capitals and occasional carriers. Those carriers also have finite normal stock.

Arrivals are external scenario reinforcement, not an exception allowing a friendly flight deck to print ships. A whole wave searches a deterministic western entry band; it is delayed if no complete safe placement exists. This fixes the earlier failure where an immobilized arrival permanently blocked the next wave's exact point.

The live-hostile-root limit is 56. More than 220 current ship bodies also postpones a wave. Backpressure does not delete old debris or conjure a clear lane. A dense late battle may therefore stall the arrival cadence. The station loses only when its actual core part is destroyed, including after detachment. No timer guarantees eventual defeat. Current bounded rollouts and their truncation flags are in the verification report; do not market this as an unlimited smooth simulation.

## 7. Evidence and remaining work

The fast suite adds 35 focused endurance cases and tests real new UI/pixels while retaining the black-canvas and missing-vessel negative controls. Optional `benchmark-endurance.cjs` samples actual individual physics steps and multi-minute scenarios outside pre-push. It records source/build hashes, launch times, body/part growth, core state, primary/secondary activity, shielding work, physical debris damage, and wall-budget truncation.

Sensor refresh now reuses immutable, actually earned geometry images for identical bodies within one refresh. Detection and observation quality are still per observer; unseen damage never updates an old contact. A 900-tick seeded comparison against the uncached implementation preserved the checked battle digest exactly. It was a modest allocation improvement, not a solution to long-fragmentation cost.

Next work should be cost-aware human playtesting, late-battle broad-phase/contact/observation profiling, better multi-tug assignment and wing traffic, and a real local Claude Code client acceptance run. Campaign/economy, arbitrary runtime physics mods, docking and massless tractor beams are out of scope for this pass.
