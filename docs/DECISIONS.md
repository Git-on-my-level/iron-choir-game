# Decision log

Earlier decisions are in the [design record](foundation/14_DECISIONS_AND_OPEN_QUESTIONS.md) and [project history](project-history/DECISION_INDEX.md).

## 2026-12-11 · Preserve Keystone as the comparison point

The tag `v0.14.0` is the original 544-file repository tree. Its 541 manifest entries passed size, mode and SHA-256 checks. The other files are the manifest itself and two transfer notes. A separate build reproduced all 58 files under `dist/` and the standalone game. Strict type checking and 62 contract checks passed.

Keep the simulation, content, generated game and historical evidence unchanged during setup. Record [paired command outcomes](playtests/2026-12-11-orders.md) separately so future balance changes can be evaluated without making today's winners a permanent test requirement. The next design proposals remain open for playtesting.

## 2026-12-11 · Pin the browser test environment

The [original CI run](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48868025840) stopped during dependency setup. Playwright 1.57.0 rejected the Ubuntu 26.04 image selected by `ubuntu-latest`. Pin Ubuntu 24.04 to retain the existing test dependency, real file and HTTP navigation, and all gameplay assertions. Revisit when updating Playwright. The original managed results stay under `test-results/`. Use the [workflow for the revision being evaluated](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) for subsequent acceptance evidence.

## 2026-12-11 · Ship a guided tour on Keystone

The [command trials](playtests/2026-12-11-orders.md) showed that a single order can change an extraction, while steering errors can obscure the reason. The First Command follows foundation decision D-015. Five short battles use existing fleets, objectives and physical systems. The guided route has a single fixed final deployment cap. There is no currency, production or economy.

The host owns a validated local checkpoint. Store roster choices, two repair kits, flagship armor fractions and completion times. Each sortie creates a fresh world. The yard restores essential systems and at least 40% per armor plate to keep the next battle playable. Broken Line then applies its own physical damage. Won sorties commit inventory once. A retry reuses its starting inventory. Mission fitting replaces free Foundry mutations and sensor overrides during a tour. The sandbox retains those tools.

For escort movement, remove stacked sidesteps when a requested velocity alone predicts a conflict with the anchor’s own mobile screen. Keep braking, real momentum and material collision rules. The matched [arrival trials and limitations](playtests/2026-12-11-first-command.md) justify this narrow change.

## 2026-12-11 · Show accepted orders and preserve the final moment

After the [first human tour](playtests/2026-12-11-v015-player-feedback.md), show winning player orders immediately through the existing authority system. One movement order replaces another. Keep targeting and power independent. Use dated contacts for enemy markers. Draw orders as instructions, since thrust, collision avoidance and damage can change the path.

Give Orbit sustained tangential motion and bow tracking. Give Broadside a side-on heading and range control. Both use normal propulsion, power and firing constraints. The [paired trials](playtests/2026-12-11-blackwake.md) compare motion with and without live fire.

Freeze the result and commit the checkpoint once. Animate copies of the remaining effects and mark a lost cargo vault even when its carrier survives. The player chooses when to open the report.

## 2026-12-11 · Make Blackwake a separate operation

The five-mission checkpoint already encodes completion, fitting costs and wear. Preserve it and give Blackwake its own best record. Test one fixed battlefield with two deployments. Extend relay control with an optional timed rendezvous so other encounters can reuse it. Keep damage, momentum, surviving ships and contact history through the change of objective. The browser pauses at capture to let the player respond.

## 2026-12-11 · Drift

- Treat stalling as a navigation and hardware problem. Estimate reach from connected, controlled mounts, use dated observed surfaces around hollow ships and recover from the loss of forward arcs. Apply extra pursuit speed only to fast, short-range approaches. A broader trial raised friendly collision damage sharply. [Measurements](playtests/2026-12-11-drift.md).
- Reserve moving deck exits until the launch route clears. Check for obstructions before consuming stock. Keep ordinary collisions and manual helm authority.
- The player requested a visible environmental hazard beyond a destructible belt. This supersedes the historical assumption of indefinite safety outside the rocks. Keep the old chart edge free of wall forces and damage. Anchor the gas beyond the initial belt. Apply wear to exposed material using the normal damage, breach and fracture phases. Targeting terrain never spends movement authority.
- Offer a single-ship and a fleet test of the same new content. Extend the typed catalogs and projectile profiles, keep utility pairs physically separable, and support agent fitting through validated JSON. Use the same creation and simulation paths in the browser and Shipyard.

## 2026-12-11 · Test the command and campaign loop before scaling

David chose a compact command bar, automatic crew actions with one or two player-timed skills, and unusual combinations drafted during a run. Keep the wider buildout open until these are played.

1. Give Ram a specific hostile lock and a visible cancel path. Use the existing collision model. Keep specialists one click away and offer the full row for comparison.
2. Test assisted steering alongside classic controls. Aim the second skill along the bow or accelerate real deck launches. Cooldowns run on simulation ticks. A destroyed or unpowered subsystem can remove the action.
3. Try one three-battle draft with composition, drive and mount changes. Preserve earlier campaigns and isolate the Passage checkpoint. Keep feedback on the player's device until they export it.

See [comparison data and remaining questions](playtests/2026-12-11-command-deck.md). These are preview choices. The permanent command set, skill roster and long-run progression remain open.

## 2026-12-11 · Thrust follows the hull

After piloting the first preview, David chose W/S thrust and reverse, A/D rotation, Q/E strafe, mouse targeting and persistent momentum. Ship mode makes those controls the default. Turn requests are rates bounded by working thrusters. Releasing a key stops applying that input. Shift applies braking thrust and can cut a drive burst without refunding it. The earlier screen steering remains available with C. Existing manual commands that only request headings retain their prior behavior.

## 2026-12-11 · Make the voyage the front door

David confirmed that the revised helm felt right. In the release interview he chose one story roguelite with two seats. Pilot keeps a single ship. Admiral keeps a changing roster with real losses. The same signal links them. Sandbox stays open from the title with all equipment. Keep The First Command, Blackwake and The Passage available as training and preserve their storage keys.

A run aims for 10–15 minutes including decisions. Use three sectors, each with two forked encounters and a guardian. Vary both lanes by seed. Keep the three guardians and the strange transmissions in fixed positions so a player can learn the journey. Signals can be stripped for immediate repairs and scrap or carried forward. Hearing all three reveals a transmitter that one Pilot ship or two simultaneous Admiral ships can reach instead of breaking the final guardian. A carrier wing or two fragments of one hull cannot satisfy a two-ship requirement.

## 2026-12-11 · Give the wreck a second use

The four free departures are usable immediately. Discoveries unlock other hulls, crews and fittings. No permanent multiplier is applied to life, speed or damage. The direct reward for finishing each mode is a carrier with a different tactical problem. New choices in the equipment pool can also appear during the run that earned them.

Spend one scrap for a fresh hand, two to fully repair armor or three to fit another item from the same wreck. Store the two remaining IDs before the first refit. Promotion can change compatibility and never redraws those IDs. Salvaging for cash forfeits the wreck. Ships keep wear on surviving armor, with a 40% floor after each victory. Rebuild the actual hull and systems on each jump. A ship that loses its last viable body leaves the roster. Treat a swap, including a carrier deck, as physical hardware with its own cost in mass, power and weapon slots.

## 2026-12-11 · Resolve through existing simulation rules

Seeded runs exposed cargo blocked by its own escorts, captains pointed at waypoints with little power left for combat, stalled relay contests and cleanup fights with hard-to-catch support ships. Separate approach lanes, use ordinary Hold orders at the ring, settle a timed voyage relay by the same tenths shown on the HUD, and mark the repair tender as the Choir Loft objective. Ordinary control missions still need the full capture window. The different bodies of First Voice withdraw at different visible damage thresholds. No scripted hit, invisible bonus or fabricated destruction is required.

Manual movement of the Admiral camera releases automatic tracking. V frames the action again. The camera may use friendly ships, the public objective and fresh shared contacts. A deck readout distinguishes long launch cycles from lost aircraft and exposes the existing launch reason. A battle result leaves the final view available until the player advances.

## 2026-12-11 · Save locally and ship one artifact

Use a separate, bounded decision log for each seat within a single versioned profile. Resolve commands through the current run, preserve a snapshot of eligible archive choices at departure, and store a deployment checkpoint before combat. Resume replays that deployment. Commit rewards on a terminal tick. Keep a copy in memory if saving fails and provide explicit backup and confirmed restore. No login, cloud dependency or migration of old progress.

Build one standalone HTML with embedded illustrations and a Web Audio score. The offline ZIP contains that file and instructions. The store ZIP exposes the identical bytes as root `index.html`. Keep storefront artwork and copy in a third kit. See the [playtest record](playtests/2026-12-11-returning-call.md) for comparisons and [publishing guide](PUBLISHING.md) for distribution.

## 2026-12-11 · Let a routed patrol go

In the [first matched set](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48921011751), 31 of 48 Admiral scripts ended on a clock. Chasing one small survivor stalled large fleet battles. A patrol of three or more original ships now breaks when only one combat-capable hull remains. Fragments of a ship share its identity. A live gun on a detached section still counts. Duels, pairs and marked targets keep their own objectives. In the [next matched set](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48921692538), clock losses fell to 15 of 48. Retain the encounter-specific score next to the final impact so the player can see why the battle stopped.

The same trial exposed a bomber deck finishing its first cycle one tick after the fight ended. Both sides now prepare the opening wave during a voyage jump. The remaining four seconds of powered work, clear exit, finite stock, active craft cap and later full cycles all use the ordinary flight controller. Sandbox still starts with cold decks.

## 2026-12-11 · Make discoveries usable in combat

In the [wider test](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48923353442), a scripted Pilot finished 10 of 18 runs in the two starting ships and none of 30 in the three unlockable designs. Every standoff attempt in Votive timed out against Old Iron. Its short beams never fired at that range. Test specialist fittings using the same hardware choices available to builders. Preserve silhouettes, weaknesses and the investment required to field a deck.

A heavy salvo previously treated a rack as one pellet and could push a slow gun back to the beginning of its regular reload. Pool the pattern into one forward shot with square-root scaling. Cap the recoil delay at one quarter of the skill cycle at full supply. Keep a longer reload already in progress. The independent skill still requires a connected, supplied, unobstructed mount. A ring hull cannot spend a pick installing an inner belt across an empty aperture.

## 2026-12-11 · Show the proposed ship before taking a reward

A short description can hide the cost of changing a reactor, losing a shield or replacing a carrier bay. Offer a side-by-side list and a full-sized plan of the selected fitting with changed ratings and the previous values. Use the same validated recipe as the purchase. Inspecting another captain never changes who commands. Promotion remains a separate choice. Show the actual patrol count, public relay readings, cargo distance or guardian state alongside the closing battlefield.

## 2026-12-11 · Give forked bows a reserve firing line

The [specialist trial](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48924645372) exposed ships losing every gun while still able to steer. On an axial fork the shipyard placed two adjacent mounts on each exposed tip. Move the second pair to the rear of the open channel. The spars now shield this pair and limit its angle of fire. The same placement applies to both teams and custom ships. A regression severs both tip batteries and fires the surviving pair, then checks that a spar blocks oblique fire. Report the loss of the last working weapon separately in the voyage log. A captain ordered to ram can still pose a threat.

## 2026-12-11 · Show the effective reach of a mixed ship

Votive has a long-range pair of siege guns and a much shorter pair of beams. Fighting at one advertised range left the other pair idle. Show the installed banks on the helm, with individual lamps for loading, winding up and power loss. A loaded gun still needs an open firing lane. The display only reads the ship's own systems and the pilot's current report.

The fork change also altered the fight in [Twelve Little Suns](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48925753491). At tick 496 a loose section of Knife 1 overtook Knife 3 from behind. The escort expected the lighter craft to yield, even after it lost propulsion. Reuse the predicted avoidance maneuver for incoming disabled hulls of a different ship. Keep the existing response for mobile escorts and pieces of the captain's own hull. The original zero-damage regression and collision model stay in place.

## 2026-12-11 · Follow the surviving command section

Both [carrier flight policies](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48926685914) exposed a broken assumption. A battle could continue after the original hull lost its last part because a separated section still had power, yet the pilot was looking for the old body. Use one rule for settlement, the single-ship helm, the fleet roster and the input studies. Keep the original section while it can act, then use the largest powered section of that same ship that still has propulsion or offensive capability. Keep its own cooldowns and the pilot’s held keys. An allied courier or sortie can never substitute. A split still produces a single yard bill.

Testing the carrier steering fix against the old Blackwake plan also showed a cost to dodging slow, glancing wrecks. Use the predicted hull extent and the existing impact speed floor for debris overtaking a ship from behind. Preserve normal clearance when a ship can yield or is only approaching a stationary wreck.

## 2026-12-11 · Three guardians, three different defenses

In the [original shield trial](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48927385509), Votive's eight close-range trials all timed out on Old Iron. In one encounter the fighters dealt 6,570 shield damage while their carrier put just 404 damage through to the hull. A pilot could spend the entire two-minute encounter firing into the same regenerating shield.

Let the first guardian teach the player to attack from a different direction. Use the standard reinforced bow, two armor belts, bulkheads and a single steel belt at the stern. Its four mortars still threaten an attacker on the bow. The [same eight pilots](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48928578813) all got past it, then lost later in the Glass Sea. The Facet tests shield pressure and First Voice tests sustained fire against regrowth. All three use the same physical damage rules as the player.

## 2026-12-11 · Keep the two forward layouts available

Changing every axial fork replaced the batteries of ships in older scenarios. In [Ebb and Rend](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48928578751) the altered enemy fleet changed enough of the fighting that The Returning Hunger never reached Glass Cathedral by 49 seconds. Give the protected pair its own `recessed` fitting, available under the same rules in Foundry, Shipyard and voyages. Both sides can choose it. Standard axial ships keep their wider tip arcs.

The pursuit also exposed a right-of-way problem. A drifting, disabled escort can stay in front of a contact attacker indefinitely if the attacker brakes to rest. Let the attacker follow its screen at a low relative speed as the gap closes. Keep the buffer for an active escort to turn away. A [momentum filter](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48928123411) missed damaging chips that barely changed the escort's speed, so use the impact-speed test for overtaking debris.

## 2026-12-11 · Keep the offline release routes comparable

The [mixed-runtime replay](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48928578813) picked Fishhook at 42. At Breaker Yard Chromium finished at tick 1,120 with Hook at full armor while Node finished at 1,923 with 86% armor. A repair click from the Node trace had no equivalent in the browser. The differing outcome is evidence against treating an input trace as a portable save or guaranteeing identical physics across runtimes.

Use two named traces for the release comparison, Tern on 42 with mixed choices and Night Watch on 7104 with the higher-risk choices. Hold both to nine real victories and matched independent replays in Chromium. Keep the wider matrix and its defeats separate. All saved voyages store decisions and resolved receipts, so resuming between fights requires no combat replay.

## 2026-12-11 · Resolve both final objectives before timeout

The transmitter is optional. When the last tick breaks the guardian but nobody reaches the beacon, the ordinary rendezvous timeout used to win the race against the encounter check. Let optional rendezvous report arrival first, then let the enclosing encounter decide any remaining victory and timeout. The mandatory rendezvous in Blackwake still enforces its own deadline. The regression checks both routes to victory, a missed window and a mandatory rendezvous at both scales.

## 2026-12-12 · Give a working hull a future

A Pilot reached the eighth encounter of a nine-jump run without feeling much stronger. Fire curtain appeared to add guns while the loss of shields and fabrication was easy to miss. The first [Returning Call](playtests/2026-12-11-returning-call.md) fitting deck was good at changing a job. It offered too few ways to get better at that job.

Keep the fitting deck and give each wreck an independently seeded workshop. One free pick, one possible paid pick, at most one workshop upgrade. Each rank modifies actual hardware. A pair either adds another physical part or improves an existing deck. Carry ranks on the hull through changes of captain and equipment. Keep discoveries horizontal between runs. Preview both gains and removals, including power demand and sleeping upgrades, on the same constructed ship used in battle. A rescued crew helps with the workshop job, so an Admiral can grow a fleet and improve the flagship for one scrap total.

## 2026-12-12 · Spend a drive charge on the problem the ship has

A forward burst on a slow-turning corvette made it easy to arrive inside a dying target. Fit a braking burn to heavy hulls, reinforced bows, long-range direct fire and carriers. Keep a forward or lateral burst on agile ships. Use the other key for the bank or wing that is actually fitted. Broadside banks and mandibles need a short reload window because their attacks cannot travel down the bow. Automatic point defense keeps its job. Never feed a new order around the shared command path.

Warn on a projected crossing with a hull or charted asteroid, with a time estimate, an arc and a suggestion based on available thrust. Preserve collision damage and stored energy. Attribute a blast to the hull that stored the energy. Preserve the final events alongside the last fitting even when the ship is gone. The earlier playtest supplied a result and a recollection, so the new [staged reproduction](playtests/2026-12-12-tempered.md) documents a possible chain of events without claiming to reconstruct that flight.

## 2026-12-12 · Show what the new hardware did

A top speed in a quiet flight says little about a fifth gun. Give a completed pair a gold preview, show what came aboard during the opening pause and report measured work after combat. Track rounds from the extra bow mount and interceptions by the new turret separately. Shared shields report absorption for the forward arc. Flight decks report actual launches. The result never estimates a hypothetical save.

Keep the automatic behavior of dual-purpose turrets. A defensive post and an upgraded main gun can fire the same kind of round. Socket identity decides what responds to the trigger, receives Heavy bore and earns the damage credit. Verify those boundaries on a ship fitted with flak in both roles.

## 2026-12-12 · Give each seat a different first decision

Pilot compares a job, an equipment change and a radio upgrade where available. Admiral first sees group upgrades and recruits. A group upgrade uses the wreck and installs one ordinary rank per eligible current ship. Later recruits arrive with their own gear. A single-ship order can name an escort without moving the flagship. This keeps the cost of concentrating power distinct from the cost of spreading it.

Keep highlights separate from the seeded decks so existing journals still replay. Derive gains, losses, ability labels and cooling times from the fitting. Keep event receipts in the reconstructed voyage. For rock avoidance, steer toward the next clear leg while preserving the issued order and reported destination. See [the playtest record](playtests/2026-12-12-visible-choices.md).

## 2026-12-12 · Capture the approach to a loss

An impact followed by two reactors can bury the initiating event in the final damage window. Sample the player's command sections once a second and retain accepted orders and damage bursts alongside the launch journal. Bound local history to six slots, isolate it from saves, and make file access explicit and temporary. This history is diagnostic. Simulation and profile reconstruction never read it.

Use elapsed time for attrition and actual progress for control. A countdown belongs on a crossing or a survival objective. Preserve the old chart for saved tickets and opt fresh voyages into the expanded encounter tables. Pick conditions and stories from the route seed before deployment. Disclose them before commitment and calculate rewards against the survivors.

Captains should spend thrust correcting their own position and brake before a projected belt crossing. Leave manual inputs and deliberate rams under player control. A fighter without working propulsion frees a slot, while its wreck and the cost of launching it remain in the simulation. See [the playtest record](playtests/2026-12-12-flight-log.md).

## 2026-12-12 · Clear signals

An extra pick should let a player keep building on the first one. Deal a small hand from a separate seed tied to the wreck and the ship. Favor a compatible pair and a different fitting. Let the player see the price, compatibility, lost abilities and physical locations first. A standard upgrade costs less than a complete refit. Reserve the one-scrap price for deals. Use an explicit edition on new tickets so old purchases retain their original offers and effects.

A launch bay holds real craft. Three fighters and two bombers take the same space. Only another design unlocks reallocation. Charge no scrap for changing that balance between fights. A change during combat would bypass inventory, mass and berth limits, so it is unavailable there.

Use the ship's live charge by side. When a hit reaches the last 40% of one field, let healthy neighbors on the same bus spend a small amount of their own charge. Keep ion suppression, absent emitters and open faces meaningful. Retain the danger of a concentrated attack.

Give a caller a job, a reason to offer it and a reply. Put the requirement and cost where the player chooses. When an objective offers another way through, implement it in the encounter and test both paths. See [research, evidence and test routes](playtests/2026-12-12-clear-signals.md).

## 2026-12-12 · Crosswinds

A second win felt less satisfying even after fitting rewards improved. Give players a reason to change their opening plan, a distraction worth taking a risk for in battle, and a short story they can choose to finish differently. A new route favors less familiar calls and guardians. Keep a typed seed exact, including when the captain returns to it after previewing another route.

Contract progress comes from accepted orders and results. Pay once, with ordinary fittings on compatible surviving ships. Save access to the client on completion and keep earned power local to the voyage. The first free draw on a signed voyage gives the player alternatives to the part they are about to earn.

Arc needs to close distance and hold the bow on target. Its first skill gives limited steering during the approach, then brakes through the drive. Apply the same rule to compatible refits. Matching a hull name must never change forces, damage or targeting. Let the preview show both skill changes alongside the hardware exchange.

A recovery ring is optional and has no countdown. Use real surviving, powered ship material to trigger a pickup. Keep its value conditional on winning. Let an Admiral peel off an escort while the rest of the fleet carries out another order. Keep Veteran hunters out of patrol and escort victory counts.

In a matched set of twelve voyages, an extra opponent in each ordinary fight changed the result in both directions. Give that decision a consequence the player can anticipate. An armed hunter follows the crew through a sector and can show up with its guardian. A hunter disabled on a winning jump stays behind. Journal the first disabled jump, preserve earlier chart entries, and start a new pursuit next sector. The hunter must use real contacts and regular engagement orders. Each new battle reconstructs surviving opponents at full strength.

A full Arc run on route 1 exposed a gap in the drive rule. After Porcelain and Double skin, the ship still had its short-range plasma battery and two layers of bow protection, yet jump five switched it to Crash reverse. Count two full armor belts as bow protection for this purpose. A deck conversion still takes precedence. The [paired trace](playtests/2026-12-12-crosswinds.md) also checks the preview against the deployed ship.

## 2026-12-12 · Tide

Keep Fathom’s ability to trade a depleted side for a fresh one. Show which bank has loaded mounts, which shield is at risk, and which bank can bear on a reported center. The pilot owns the turn.

A plated Gnath was still accelerating when it struck another hull during Breach drive. Let its contractile organs trade sustained manual speed for quick changes of direction. Pounce lets the player choose a leap or a dodge and starts shedding speed on approach. A damaged drive has less force. Normal impact damage applies throughout. Keeping these controls on a helm lease preserves the existing captain model. Keep Arc’s straight charge and the deck clearance rule.

Record the first damaging contact before the impulse changes speeds. Keep extra details in private diagnostics. Keep a target pin distinct from a collision partner. Older recordings cannot establish the latter. See the [comparison](playtests/2026-12-12-tide.md).

## 2026-12-12 · Make the retreat depend on a bite

A forward leap that damages an enemy with a claw earns one optional escape. A pilot can trade the chance to stay close and feed for a clean exit. The movement command stays on key 1. Only a real contact against hostile material or shields grants the window. Missing, hitting cover and sidestepping cannot start chains. The original controller keeps the opportunity while split bodies retain only the underlying cooldown. [Timing comparison](playtests/2026-12-12-spring.md)

## 2026-12-12 · Limit closing speed while the pilot feeds

The pilot chooses to stay in the fight by using Feeding frenzy. Give that choice four seconds of powered braking against observed closing movement. Preserve manual steering and the escape stroke, as well as ordinary inertia and collision damage. Only the live pilot helm uses the assist. [Controlled and moving-target comparisons](playtests/2026-12-12-frenzy.md)
