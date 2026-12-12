"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAIN_SCENARIOS = exports.SCENARIOS = void 0;
exports.authoredFleets = authoredFleets;
exports.configureOperation = configureOperation;
exports.updateObjective = updateObjective;
exports.updateReinforcements = updateReinforcements;
const operation_packs_1 = require("./operation-packs");
const operations_1 = require("./operations");
const geometry_1 = require("./geometry");
const station_navigation_1 = require("./station-navigation");
const content_1 = require("./content");
const math_1 = require("./math");
const permissions_1 = require("./permissions");
const ships_1 = require("./ships");
exports.SCENARIOS = {
    ...Object.fromEntries(Object.entries(operation_packs_1.OPERATION_PACKS).map(([key, p]) => [key, p.meta])),
    endless: { number: '26', title: 'UNDER A FALLING SKY', description: 'Finite defenders. A siege without an end.', detail: 'Lastlight fortress, fixed capital escorts, a carrier, and finite fighter bays face recurring mixed waves. Later waves bring wreck drivers to weaponize the battlefield. No scripted station destruction.', count: 'ENDURANCE / ESCALATING WAVES', tactic: 'Hold the aperture, protect finite flight stock and choose which approach to defend. The wave counter reports postponement when the physical-body safety budget is reached.' },
    salvage: { number: '25', title: 'THE WEIGHT OF THE DEAD', description: 'A spent capital is still a weapon.', detail: 'Retrieve a stripped capital several kilometers behind the tugs, then use the 19 km range to accelerate and release it ballistically. The same observed-load planner works with battle-generated wrecks.', count: 'SALVAGE / KINETIC WEAPONS', tactic: 'Use Push automatically, or choose a wreck and then a destination. Engines carry the equal-and-opposite reaction; the grapple needs power and a clear short-range lane.' },
    reactorrun: { number: '24', title: 'THE LAST APERTURE', description: 'A battle moon. One guarded heart.', detail: 'An 11 km fortress with an offset containment collar, inner-defense posts, independent power plants and eight finite fighter magazines. Four bomber waves reinforce the initial strike. Navigate the protected aperture rather than sniping straight down the center.', count: 'REACTOR RUN / FINITE WAVES', tactic: 'Strike run uses observed openings and hardware. Reactor focus prefers the exposed core. Surviving defenders and outer hull are not magically deleted on success. 10× accelerates the wait without changing physics.' },
    tutorial: { number: '01', title: 'FLIGHT ACADEMY', description: 'One ship. Every system matters.', detail: 'Seven lessons. First learn at your own pace with all weapons safed; then choose when to begin live fire.', count: 'GUIDED / 2 SHIPS', tactic: 'Move, divert power, then advance to the live-fire lesson. Space pauses at any time.' },
    duel: { number: '02', title: 'THE FIRST EXCHANGE', description: 'Outmaneuver. Outlast. Outengineer.', detail: 'A matched corvette duel. Compare Engage with Orbit, break away, and watch the cost of diverting power.', count: 'DUEL / 2 SHIPS', tactic: 'Engage holds range; Orbit deliberately circles. R breaks contact on a fixed vector.' },
    damage: { number: '03', title: 'DEAD IN THE WATER', description: 'The drives are gone. The battle is not.', detail: 'Main engines start severed. Your guns, shields, and turning drives are independent. Find a useful power allocation.', count: 'DAMAGE STUDY / 2 SHIPS', tactic: 'Shift engine power into guns and shields. Possess to present the intact side; the ship cannot accelerate.' },
    skirmish: { number: '04', title: 'THE IRON LINE', description: 'Break their formation. Keep yours alive.', detail: 'A mixed fleet: beam fighters, torpedo corvettes, plasma frigates, flak screens, a scanner tender, and a capital anchor.', count: 'FLEET ACTION / 36 SHIPS', tactic: 'Use plasma to open a shield arc, then exploit it with railguns or torpedoes. Keep flak escorts with the fleet.' },
    nebula: { number: '05', title: 'VEIL OF ASH', description: 'What you cannot see can still kill you.', detail: 'Jamming, deep scanners, and two interference clouds. Keep a sensor ship alive and use asteroid shadows.', count: 'ENVIRONMENT / 28 SHIPS', tactic: 'Nominal sensor shading is not guaranteed detection. Dated silhouettes never reveal an unseen ship’s current state.' },
    collision: { number: '06', title: 'WHEN TITANS COLLIDE', description: 'Momentum is not a suggestion.', detail: 'Two drifting heavy patrol hulls. Drives disabled; weapons safed. Isolate the impact, rotation, and local structural loss.', count: 'IMPACT LAB / 2 SHIPS', tactic: 'Pause after impact, inspect systems, then restart the same seed. Shields cannot stop physical hull contact.' },
    convoy: { number: '07', title: 'THE LONG CROSSING', description: 'Bring the cargo home. Not every fight is an extermination.', detail: 'Protect Pilgrim’s physical cargo vault until it reaches the extraction beacon. Raiders try to cut off the convoy.', count: 'EXTRACTION / 12 SHIPS', tactic: 'The convoy has initial movement and escort orders. Override them freely. Losing the cargo vault—not merely the flagship label—fails the mission.' },
    relay: { number: '08', title: 'STATIC CROWN', description: 'Own the space, not the kill count.', detail: 'A neutral relay broadcasts control. Accumulate 25 uncontested seconds inside the ring before the enemy does.', count: 'AREA CONTROL / 12 SHIPS', tactic: 'An operational sensor or weapon system can contest. Empty or contested rings stop both clocks; active control drains the other side’s progress.' },
    siege: { number: '09', title: 'THE NEEDLE AND THE CATHEDRAL', description: 'One heavy hull. Several ways to crack it.', detail: 'Torpedo corvettes and plasma frigates face a shielded capital and its escorts. Coordinate an approach instead of feeding in single attackers.', count: 'ASYMMETRIC SIEGE / 9 SHIPS', tactic: 'Split their defensive coverage. Plasma drains shields; slow torpedoes need a clear route through flak. Stock AI is a baseline, not a solution.' },
    grand: { number: '10', title: 'A HUNDRED BURNING SUNS', description: 'Every light is a ship you could command.', detail: 'The 120-ship stress scenario. It is not the recommended performance or balance benchmark for ordinary play.', count: 'STRESS TEST / 120 SHIPS', tactic: 'Start with The Iron Line. This case deliberately tests scaling limits; lower speed when simulation cannot keep up.' },
    scale: { number: '11', title: 'A MEASURE OF EMPIRES', description: 'A fighter is a spark. A dreadnought is a horizon.', detail: 'Mixed-scale fleets from 90 m interceptors to 7.6 km Sovereigns. Six intermediate scales; armored capital sections and independent power networks.', count: 'MIXED SCALE / 32 SHIPS', tactic: 'Click a ship to center without changing scale. F frames the fleet; use the minimap and zoom to return from an inspection.' },
    station: { number: '12', title: 'THE WAYFARER GATE', description: 'Even this is only a small station.', detail: 'An anchored station with independent batteries faces a battleship, two frigates, and fast torpedo craft. Wide shields protect a perimeter—but not their interior.', count: 'STATION ASSAULT / 12 BODIES', tactic: 'Approach beneath a wide shield or crack an exposed power network. Anchor modules hold the station in place; their loss leaves its mass and inertia intact.' },
    ramming: { number: '13', title: 'THE PRICE OF MOMENTUM', description: 'Twelve collision courses. One fortified station.', detail: 'Fast lightweight Lancers accelerate from a 32 km stand-off before committing to the station. Their guns are safed; the station is armed. Compare with the paired torpedo run using the exact same hulls and reference costs.', count: 'RAMMING LAB / 13 BODIES', tactic: 'No ramming bonus, friendly immunity, or scripted station failure. Judge damage and cost lost—not just whether a large explosion occurs.' },
    bombing: { number: '14', title: 'THE PRICE OF DISTANCE', description: 'Same fleet. Stand-off torpedoes instead of sacrifice.', detail: 'The identical twelve Lancers, 32 km acceleration lane, and station from the ramming lab. This time the bombers fire and hold a stand-off envelope. Compare the two scenes at the same seed.', count: 'CONTROLLED COMPARISON / 13 BODIES', tactic: 'Compare reactor damage, attackers lost, and station offensive capability after equal simulation time. A single run does not establish balance.' },
    metropolis: { number: '15', title: 'THE CITY BETWEEN STARS', description: 'The station is the battlefield.', detail: 'A continuous 34 km civilian habitat surrounds a vast open nave, dock piers and a 6 km gate. Hostile forces occupy the interior. Navigate THROUGH the structure, not merely between detached districts.', count: 'SURVEYED HABITAT / 16 BODIES', tactic: 'Civic sensors share live contacts with both sides. The map remains charted if those transmitters fail, but unseen ships do not. Full-map view is always available in sandbox.' },
    reactors: { number: '16', title: 'SUNS IN THEIR CAGES', description: 'Power is a weapon—and a liability.', detail: 'Two paired cruisers: stable distributed and pulse storage against dense fusion and volatile containment. Ships begin at a useful firing separation; use the damage lab to breach a reactor deliberately.', count: 'POWER LAB / 4 CRUISERS', tactic: 'Inspect stored energy. Charge conservatively, burst for a short attack window, and watch where the energy goes when containment fails.' },
    broadside: { number: '17', title: 'THE LINE OF THUNDER', description: 'Turn the flank. Let the batteries speak.', detail: 'Parallel lines of dreadnoughts and cruisers, firing physical long-range broadside batteries. Bombers and close escorts work beneath the exchange.', count: 'CAPITAL ACTION / 18 SHIPS', tactic: 'Full contact reporting starts on for both fleets. Select a capital and choose Port or Starboard; compare a broadside with an axial fitting in the Foundry.' },
    strike: { number: '18', title: 'BENEATH THE AEGIS', description: 'The shield is a perimeter, not a promise.', detail: 'Eight breach-bomb corvettes and two escorts attack a wide-shield station. Each bomber enters, drops an inertial charge, then clears the hull while it reloads.', count: 'STRIKE RUNS / 11 SHIPS', tactic: 'Watch attack-run phase and bomb reload in the inspector. Direct Strike run orders work through the same captain API. A run can fail if defenses shoot it down.' },
    trench: { number: '19', title: 'THROUGH THE BASILICA', description: 'The station has a front door. Use it.', detail: 'Escort a cargo vessel through a real opening into Orison’s navigable nave. Interior walls block ships and shots; neutral traffic arrays broadcast contacts.', count: 'INTERIOR EXTRACTION / 13 BODIES', tactic: 'The slate outlines are a deployment survey, not live enemy health. Waypoints route through charted clear passages. Reach the marked inner dock with the physical cargo vault.' },
    shapes: { number: '20', title: 'THE SCHOOL OF EMPTY FORMS', description: 'A ship is also the space it leaves empty.', detail: 'Crescent fighters, forked torpedo craft and a hollow lattice frigate face a compact industrial patrol. Learn exposed spars, passing shots and low-mass handling before scaling up.', count: 'SHAPE STUDY / 13 SHIPS', tactic: 'Inspect the Lyra and compare mass, open area and shield coupling with the Atlas. Empty space is not HP. Ion hardware hits drain only the struck capacitor island.' },
    carrier: { number: '21', title: 'TWELVE LITTLE SUNS', description: 'Build the battlefield you brought with you.', detail: 'An interceptor carrier and screening craft face a bomber carrier with torpedo escorts. Both have finite loaded wings, physical deck power, and no replacement economy.', count: 'CARRIER ACTION / 60 IN RESERVE', tactic: 'Select an Eidolon: Auto assembles sorties; Assault and Defend choose wing duties. Hold preserves stock; Recall regroups survivors without repair or refund. Weapon allocation powers launch work. Killing decks destroys their unlaunched stock.' },
    halo: { number: '22', title: 'THE BREACH IN HEAVEN', description: 'Get past the rim. Find the fragile heart.', detail: 'A ring citadel with close-fitting shields, exposed resonators and two narrow gates faces ion support and bombers. A circular silhouette is not a solid disk.', count: 'RING SIEGE / 14 SHIPS', tactic: 'Ion fire opens a sector but is poor against armor. Bombers can release underneath it. The rim, gates and diagonal power bridges are actual material; holes stay empty after fragmentation.' },
    alienfleet: { number: '23', title: 'THE ARCHITECTURE OF WAR', description: 'Steel holds the line. Gold moves around it.', detail: 'A mobile open-frame capital, finite carrier, lattice escorts and crescent fighters face an industrial battle line. Every advantage pays in mass, power, exposed joints or limited reserves.', count: 'COMBINED ARMS / COORDINATED WINGS', tactic: 'The Seraph gives up solid citadel depth for maneuverability. Use ion escorts to open fields, capital railguns to exploit them, and the wing to pressure isolated batteries. Both sides start with full contact reporting.' },
    custom: { number: 'LAB', title: 'DESIGN TRIAL', description: 'Build. Fight. Diagnose. Repeat.', detail: 'Custom opposing fleets and repeatable seeds.', count: 'SANDBOX', tactic: 'Compare one fitting change at a time. Reference cost is shown, but campaign spending is not enforced.' }
};
const fit = (hull, count, patch = {}) => ({ blueprint: (0, content_1.blueprint)(hull, patch), count });
/** Curated operations. Redundant duels, diagnostic fixtures and stress scenes remain loadable
 * by API/replay but live under Laboratories, not another page of near-identical mission cards. */
exports.MAIN_SCENARIOS = ['breakwater', 'narrows', 'ebbandrend', 'carrier', 'tutorial', 'glassandiron', 'counterpoint', 'manyhands', 'oblique', 'secondnature', 'endless', 'salvage'];
function authoredFleets(mode) {
    const pack = (0, operation_packs_1.operationPack)(mode);
    if (pack)
        return { blue: pack.blue, red: pack.red };
    if (mode === 'salvage')
        return { blue: [{ blueprint: (0, operations_1.tugBlueprint)(), count: 2 }], red: [fit('district', 1, { name: 'The Receiver', weapon: 'shard', reactorType: 'fusion', armor: 1.2, armorLayers: 2, doctrine: 'sentry' })] };
    if (mode === 'endless')
        return { blue: [fit('umbra', 1, { name: 'Lastlight Bastion', reactorType: 'fusion', weapon: 'railgun', utility: 'carrier', wing: 'interceptor', armorLayers: 2, shieldRadius: 1.22, doctrine: 'sentry', batteryLayout: 'distributed' }), fit('seraph', 1, { name: 'Evening Star', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 1, { name: 'The Vigil', weapon: 'plasma', reactorType: 'fusion', defense: 'flak', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('eidolon', 1, { name: 'Last Reserve', weapon: 'ion', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', doctrine: 'carrier', batteryLayout: 'distributed' }), fit('lyra', 1, { name: 'Nocturne', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed' }), fit('atlas', 1, { name: 'Gate Watch', weapon: 'beam', defense: 'flak', reactorType: 'fusion' }), fit('crescent', 1, { name: 'Lantern', weapon: 'beam', engine: 1.6, doctrine: 'interceptor' })], red: [fit('regent', 1, { name: 'First Thunder', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('lyra', 1, { name: 'Dimming Sun', weapon: 'ion', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('atlas', 1, { name: 'Shield Breaker', weapon: 'plasma', reactorType: 'fusion' }), fit('lancer', 4, { name: 'Aperture', weapon: 'bomb', engine: 1.8, reactorType: 'pulse', doctrine: 'bomber' }), fit('crescent', 2, { name: 'Night Knife', weapon: 'shard', engine: 1.7, doctrine: 'interceptor' })] };
    if (mode === 'reactorrun')
        return { blue: [fit('needle', 4, { name: 'Aperture bomber', weapon: 'bomb', engine: 1.8, armor: 1.1, reactor: 1.4, doctrine: 'bomber' }), fit('crescent', 2, { name: 'Trench escort', weapon: 'beam', engine: 1.7, doctrine: 'interceptor' })], red: [fit('umbra', 1, { name: 'Umbra Containment', reactorType: 'volatile', weapon: 'railgun', armorLayers: 2, shieldRadius: 1.18, doctrine: 'sentry', batteryLayout: 'distributed' })] };
    if (mode === 'shapes')
        return { blue: [fit('lyra', 1, { name: 'Velvet Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .8 }), fit('talon', 2, { name: 'Talon', weapon: 'torpedo', engine: 1.5, tileStyle: 'truss', armor: .7 }), fit('crescent', 3, { name: 'Sickle', weapon: 'shard', engine: 1.6, armor: .7, doctrine: 'interceptor' })], red: [fit('atlas', 1, { name: 'Iron Gate', weapon: 'plasma', reactorType: 'fusion' }), fit('lancer', 2, { name: 'Bolt', weapon: 'torpedo' }), fit('needle', 4, { name: 'Wisp', weapon: 'beam', engine: 1.5 })] };
    if (mode === 'carrier')
        return { blue: [fit('eidolon', 1, { name: 'Twelve Little Suns', weapon: 'ion', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', armor: .8, tileStyle: 'truss', batteryLayout: 'distributed' }), fit('lyra', 1, { name: 'Veil', weapon: 'plasma', utility: 'resonator', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('crescent', 3, { name: 'Knife', weapon: 'shard', engine: 1.5, armor: .7, doctrine: 'interceptor' })], red: [fit('eidolon', 1, { name: 'Carried Thunder', weapon: 'railgun', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', armor: .85, batteryLayout: 'distributed' }), fit('bastion', 2, { name: 'Ward', defense: 'flak', weapon: 'plasma' }), fit('talon', 2, { name: 'Barb', weapon: 'torpedo', engine: 1.4 })] };
    if (mode === 'halo')
        return { blue: [fit('lyra', 2, { name: 'Siphon', weapon: 'ion', reactorType: 'fusion', utility: 'scanner', armor: .8, batteryLayout: 'distributed' }), fit('needle', 6, { name: 'Wraith', weapon: 'bomb', engine: 1.8, armor: .7, reactor: 1.4, doctrine: 'bomber' }), fit('talon', 1, { name: 'Harpoon', weapon: 'torpedo', reactorType: 'fusion' })], red: [fit('aureole', 1, { name: 'Rim of Heaven', reactorType: 'fusion', weapon: 'shard', utility: 'resonator', armorLayers: 2, shieldRadius: 1.03, batteryLayout: 'distributed', doctrine: 'sentry' }), fit('crescent', 4, { name: 'Iris Guard', weapon: 'beam', engine: 1.6, doctrine: 'interceptor' })] };
    if (mode === 'alienfleet')
        return { blue: [fit('seraph', 1, { name: 'Wind Through Gold', reactorType: 'fusion', weapon: 'railgun', armor: .75, armorMaterial: 'ceramic', engine: 1.5, tileStyle: 'truss', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('eidolon', 1, { name: 'Little Suns', utility: 'carrier', wing: 'interceptor', weapon: 'ion', reactorType: 'fusion', armor: .85, batteryLayout: 'distributed' }), fit('lyra', 2, { name: 'Eclipse', weapon: 'ion', utility: 'resonator', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('talon', 2, { name: 'Thorn', weapon: 'torpedo', engine: 1.5 }), fit('crescent', 4, { name: 'Sickle', weapon: 'shard', engine: 1.7, armor: .75, doctrine: 'interceptor' })], red: [fit('dominion', 1, { name: 'Judgement', reactorType: 'fusion', weapon: 'railgun', armorLayers: 2, armorLayout: 'citadel', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 1, { name: 'Bastion of Steel', reactorType: 'fusion', weapon: 'plasma', defense: 'flak' }), fit('atlas', 2, { name: 'Atlas', weapon: 'railgun', utility: 'repair', reactorType: 'fusion' }), fit('lancer', 3, { name: 'Arrow', weapon: 'torpedo', engine: 1.6 }), fit('needle', 6, { name: 'Wisp', weapon: 'beam', engine: 1.6, armor: .7 })] };
    if (mode === 'scale') {
        const fleet = [fit('needle', 4, { name: 'Wisp', engine: 1.7 }), fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', engine: 1.4 }), fit('atlas', 3, { name: 'Atlas', weapon: 'plasma', armorLayout: 'prow', armorLayers: 2 }), fit('regent', 3, { name: 'Regent', weapon: 'railgun', armorLayout: 'citadel', armorLayers: 2, reactorType: 'fusion' }), fit('dominion', 2, { name: 'Dominion', weapon: 'missile', armorLayout: 'spaced', armorLayers: 2, tileStyle: 'bulkheads' }), fit('sovereign', 1, { name: 'Sovereign', weapon: 'railgun', armorLayout: 'citadel', armorLayers: 3, reactorType: 'fusion', shieldRadius: 1.35, utility: 'repair' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'station')
        return { blue: [fit('dominion', 1, { name: 'Peregrine', armorLayout: 'prow', armorLayers: 3, reactorType: 'fusion', weapon: 'plasma' }), fit('atlas', 2, { name: 'Torch', weapon: 'torpedo', reactorType: 'pulse' }), fit('lancer', 8, { name: 'Moth', weapon: 'torpedo', engine: 1.8 })], red: [fit('wayfarer', 1, { name: 'Wayfarer Gate', armorLayers: 3, armorLayout: 'citadel', reactorType: 'fusion', shieldRadius: 1.6, weapon: 'railgun', defense: 'shield', doctrine: 'sentry' })] };
    if (mode === 'ramming' || mode === 'bombing')
        return { blue: [fit('lancer', 12, { name: 'Comet', armor: .6, engine: 2, reactor: 1.5, reactorType: 'pulse', weapon: 'torpedo', defense: 'pd', doctrine: 'aggressive', tileStyle: 'truss' })], red: [fit('wayfarer', 1, { name: 'Wayfarer Gate', armorLayers: 2, armorLayout: 'spaced', reactorType: 'volatile', shieldRadius: 1.5, weapon: 'railgun', defense: 'flak', doctrine: 'sentry' })] };
    if (mode === 'metropolis' || mode === 'trench')
        return {
            blue: mode === 'trench' ? [fit('tender', 1, { name: 'Pilgrim', utility: 'cargo', engine: 1.6, armor: 1.4 }), fit('atlas', 2, { name: 'Gatekeeper', weapon: 'beam', defense: 'flak' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8 })] : [fit('regent', 1, { name: 'Free Passage', weapon: 'railgun', armorLayers: 2, reactorType: 'fusion', batteryLayout: 'broadside' }), fit('atlas', 2, { name: 'Gatekeeper', weapon: 'plasma', defense: 'flak' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8 }), fit('needle', 3, { name: 'Wisp', weapon: 'beam', engine: 1.6 })],
            red: [fit('atlas', 1, { name: 'Customs', weapon: 'missile' }), fit('lancer', 2, { name: 'Patrol', weapon: 'torpedo' }), fit('needle', 2, { name: 'Toll collector', weapon: 'beam' })]
        };
    if (mode === 'broadside') {
        const fleet = [fit('sovereign', 1, { name: 'Imperator', weapon: 'railgun', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 3, shieldRadius: 1.2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 2, { name: 'Tribune', weapon: 'plasma', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse' }), fit('atlas', 2, { name: 'Vigil', weapon: 'beam', defense: 'flak', doctrine: 'escort' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'strike')
        return { blue: [fit('lancer', 8, { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse', doctrine: 'bomber' }), fit('atlas', 2, { name: 'Ward', weapon: 'plasma', defense: 'flak', doctrine: 'artillery' })], red: [fit('wayfarer', 1, { name: 'Aegis', reactorType: 'fusion', armorLayers: 2, armorLayout: 'citadel', shieldRadius: 1.85, weapon: 'railgun', doctrine: 'sentry' })] };
    if (mode === 'reactors')
        return { blue: [fit('regent', 1, { name: 'Patient Sun', reactorType: 'stable', armorLayers: 2, weapon: 'plasma' }), fit('regent', 1, { name: 'Held Lightning', reactorType: 'pulse', armorLayers: 2, weapon: 'railgun' })], red: [fit('regent', 1, { name: 'Dense Star', reactorType: 'fusion', armorLayers: 2, weapon: 'plasma' }), fit('regent', 1, { name: 'Unquiet Heart', reactorType: 'volatile', armorLayers: 2, weapon: 'railgun' })] };
    if (mode === 'skirmish') {
        const fleet = [fit('needle', 8, { name: 'Wisp', weapon: 'beam', engine: 1.2 }), fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery', armor: .8 }), fit('cormorant', 3, { name: 'Cinder', weapon: 'plasma' }), fit('bulwark', 2, { name: 'Ward', defense: 'flak', doctrine: 'escort', utility: 'repair' }), fit('tender', 1, { name: 'Lantern', utility: 'scanner', weapon: 'missile', doctrine: 'artillery' }), fit('leviathan', 1, { name: 'Cathedral', utility: 'repair' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'nebula') {
        const fleet = [fit('needle', 6, { name: 'Wisp', weapon: 'beam' }), fit('cormorant', 3, { name: 'Veil', weapon: 'plasma', defense: 'jammer' }), fit('bulwark', 2, { name: 'Ward', defense: 'flak' }), fit('lancer', 2, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery' }), fit('tender', 1, { name: 'Lantern', utility: 'scanner', doctrine: 'artillery' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'convoy')
        return {
            blue: [fit('tender', 1, { name: 'Pilgrim', utility: 'cargo', defense: 'shield', armor: 1.4, doctrine: 'escort' }), fit('bulwark', 2, { name: 'Gatekeeper', defense: 'flak', utility: 'repair', doctrine: 'escort' }), fit('needle', 3, { name: 'Wisp', weapon: 'beam', engine: 1.35 })],
            red: [fit('lancer', 3, { name: 'Reaver', weapon: 'torpedo', doctrine: 'aggressive', armor: .75 }), fit('needle', 2, { name: 'Ash', weapon: 'beam' }), fit('cormorant', 1, { name: 'Cinder', weapon: 'plasma' })]
        };
    if (mode === 'relay')
        return {
            blue: [fit('tender', 1, { name: 'Lantern', utility: 'scanner', weapon: 'missile' }), fit('cormorant', 2, { name: 'Cinder', weapon: 'plasma' }), fit('needle', 2, { name: 'Wisp', weapon: 'beam' })],
            red: [fit('cormorant', 2, { name: 'Veil', defense: 'jammer' }), fit('lancer', 3, { name: 'Reaver', weapon: 'torpedo' }), fit('needle', 2, { name: 'Ash', weapon: 'beam' })]
        };
    if (mode === 'siege')
        return {
            blue: [fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery', armor: .8, engine: 1.3 }), fit('cormorant', 2, { name: 'Cinder', weapon: 'plasma', reactor: 1.3 }), fit('bulwark', 1, { name: 'Ward', defense: 'flak', utility: 'repair' })],
            red: [fit('leviathan', 1, { name: 'Black Cathedral', armor: 1.3, reactor: 1.4, utility: 'repair', doctrine: 'sentry' }), fit('cormorant', 2, { name: 'Vigil', defense: 'flak', weapon: 'beam', doctrine: 'escort' })]
        };
    return undefined;
}
function mission(w, ship, value) {
    (0, permissions_1.issue)(w, ship.team === 0 ? 'player' : 'opponent', { type: 'mission', ships: [ship.id], mission: value, priority: 15, note: 'Scenario starting order; freely overridable' });
}
function place(s, x, y) { s.x = x; s.y = y; s.desired = { x, y }; }
function configureOperation(w) {
    (0, operations_1.configureNewOperations)(w);
    (0, operation_packs_1.configurePack)(w);
    if (w.mode === 'reactorrun') {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        w.terrain = [];
        const fortress = w.ships.find(s => s.team === 1);
        place(fortress, 0, 0);
        fortress.angle = 0;
        mission(w, fortress, { kind: 'hold' });
        const core = fortress.parts.filter(p => p.kind === 'reactor').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
        w.objective = { kind: 'reactor', title: 'BREACH THE EXPOSED CONTAINMENT CORE', point: { x: core.x, y: core.y }, radius: 300, targetRoot: fortress.root, payloadId: core.id, duration: core.maxHp, progress: [0, 0], contested: false, deadline: 360 };
        w.chart = { name: 'UMBRA / PUBLIC APPROACH SURVEY', structures: [(0, station_navigation_1.surveyStation)(fortress)], nodes: [-8500, -6300, -4300, -2300, -850].map(x => ({ x, y: 0 })), labels: [{ text: 'WESTERN TRENCH / CLEAR APPROACH', point: { x: -4600, y: 1050 } }, { text: 'EXPOSED CORE', point: { x: core.x, y: core.y + 750 } }, { text: 'UMBRA · 11 km FORTRESS', point: { x: 0, y: -6600 } }] };
        w.ships.filter(s => s.team === 0).forEach((s, i) => { place(s, -8200 - (i % 2) * 420, (Math.floor(i / 2) - 1) * 240); s.angle = 0; mission(w, s, { kind: 'strike' }); });
        for (const sign of [-1, 1]) {
            const sentry = (0, ships_1.makeShip)((0, content_1.blueprint)('needle', { name: 'Trench sentry', weapon: 'beam', reactor: 1.4, doctrine: 'sentry', defense: 'pd', armor: .8 }), `trench-${sign}`, 1, -2500, sign * 700, -sign * Math.PI / 2);
            // Disable drives through fitting output, not invulnerability. Physical impacts still move it.
            for (const p of sentry.parts)
                if (p.kind === 'engine' || p.kind === 'thruster')
                    p.output = 0;
            (0, ships_1.resolvePower)(sentry, 0);
            w.ships.push(sentry);
            mission(w, sentry, { kind: 'hold' });
        }
        w.reinforcements = { team: 0, remaining: 4, size: 4, interval: 45, next: 45, blueprint: (0, content_1.blueprint)('needle', { name: 'Aperture bomber', weapon: 'bomb', engine: 1.8, armor: 1.1, reactor: 1.4, doctrine: 'bomber' }), point: { x: -8200, y: 0 }, target: fortress.id };
        (0, ships_1.event)(w, 'system', 'Reactor run: four finite reinforcement waves. Find the physical aperture; no scripted hit, reactor failure, or hidden accuracy bonus.', 0);
    }
    if (['shapes', 'carrier', 'halo', 'alienfleet'].includes(w.mode)) {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        w.terrain = [];
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team), capital = fleet[0], sign = team === 0 ? -1 : 1;
            if (w.mode === 'halo' && team === 1) {
                place(capital, 0, 0);
                capital.angle = 0;
                mission(w, capital, { kind: 'hold' });
                fleet.slice(1).forEach((s, i) => { const a = (i + .5) * Math.PI / 2, r = capital.radius + 600; place(s, Math.cos(a) * r, Math.sin(a) * r); mission(w, s, { kind: 'escort', target: capital.id }); });
                continue;
            }
            const stand = w.mode === 'shapes' ? 1350 : w.mode === 'carrier' ? 1900 : w.mode === 'alienfleet' ? 6800 : 6500;
            const largest = Math.max(...fleet.map(s => s.radius));
            let y = -fleet.reduce((v, s) => v + s.radius * 2 + 160, 0) / 2;
            for (const s of fleet) {
                const carrier = (s.cap.hangars || 0) > 0;
                place(s, sign * (stand + s.radius + (carrier ? largest * .5 : 0)), y + s.radius + 80);
                s.angle = team === 0 ? 0 : Math.PI;
                y += s.radius * 2 + 160;
            }
        }
        (0, ships_1.event)(w, 'system', 'Hull geometry, installed hardware, finite stock. No hidden alien class bonuses. See the Foundry for mass, aperture and power tradeoffs.', 0);
    }
    if (w.mode === 'scale') {
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            let y = -11000;
            for (const s of fleet) {
                const half = content_1.HULLS[s.hull].ny * (content_1.HULLS[s.hull].cell || 7) / 2;
                y += half + 180;
                place(s, (team === 0 ? -1 : 1) * (s.radius + 1800), y);
                y += half + 180;
            }
            const middle = (Math.min(...fleet.map(s => s.y - s.radius)) + Math.max(...fleet.map(s => s.y + s.radius))) / 2;
            for (const s of fleet) {
                place(s, s.x, s.y - middle);
            }
        }
    }
    if (['station', 'ramming', 'bombing', 'strike'].includes(w.mode)) {
        const station = w.ships.find(s => s.team === 1);
        place(station, 0, 0);
        station.angle = Math.PI;
        mission(w, station, { kind: 'hold' });
        const attackers = w.ships.filter(s => s.team === 0);
        if (w.mode === 'station') {
            let y = -3800;
            for (const s of attackers) {
                place(s, -station.radius - s.radius - 1200, y);
                y += s.radius * 1.7 + 240;
            }
        }
        else if (w.mode === 'strike') {
            attackers.forEach((s, i) => { const a = Math.PI + (i - 4) * .14, r = station.radius + 3600 + (i >= 8 ? 1800 : 0); place(s, Math.cos(a) * r, Math.sin(a) * r); s.angle = a + Math.PI; if (i < 8)
                mission(w, s, { kind: 'strike' }); });
        }
        else {
            if (!w.initialConfig.visibility)
                w.visibility = 'open';
            attackers.forEach((s, i) => {
                const a = Math.PI + (i - (attackers.length - 1) / 2) * .13, r = station.radius + 32000;
                place(s, Math.cos(a) * r, Math.sin(a) * r);
                s.angle = a + Math.PI;
                if (w.mode === 'ramming') {
                    for (const p of s.parts)
                        if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                            p.cooldown = 86400;
                    (0, permissions_1.issue)(w, 'player', { type: 'power', ships: [s.id], power: { engines: .9, weapons: 0, shields: .1 } });
                }
                else
                    mission(w, s, { kind: 'engage', range: 620 });
            });
            (0, ships_1.event)(w, 'system', `Controlled comparison: identical attack fittings, ${Math.round(attackers.reduce((v, s) => v + (0, content_1.cost)(s.initial), 0)).toLocaleString()} reference credits. Only weapon safing, power allocation and starting doctrine differ.`, 0);
        }
        w.terrain = [];
    }
    if (w.mode === 'metropolis' || w.mode === 'trench') {
        if (!w.initialConfig.visibility)
            w.visibility = 'civic';
        const fortress = (0, ships_1.makeShip)((0, content_1.blueprint)('orison', { name: 'Orison Basilica', reactorType: 'fusion', armorLayers: 2, armorLayout: 'citadel', tileStyle: 'bulkheads', weapon: 'railgun', defense: 'flak', doctrine: 'sentry' }), 'orison', 1, 0, 0, 0);
        fortress.neutral = true;
        fortress.stationGroup = 'Orison';
        for (const p of fortress.parts)
            if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                p.cooldown = 86400;
        w.ships.push(fortress);
        const nodes = [-20800, -17000, -12500, -8000, 0, 10000, 14000].map(x => ({ x, y: 0 }));
        for (const x of [-11000, 0, 10500])
            for (const y of [-7000, 7000])
                nodes.push({ x, y });
        nodes.push({ x: -20500, y: -16500 }, { x: 21000, y: -16500 }, { x: 21000, y: 16500 }, { x: -20500, y: 16500 }, { x: -20500, y: 0 });
        w.chart = { name: 'ORISON CIVIC NAVIGATION / DEPLOYMENT SURVEY', structures: [(0, station_navigation_1.surveyStation)(fortress)], nodes, labels: [{ text: 'WESTERN GATE', point: { x: -17000, y: -3700 } }, { text: 'THE NAVE / CLEAR PASSAGE', point: { x: 0, y: 2200 } }, { text: 'INNER DOCKS', point: { x: 10500, y: -7900 } }, { text: 'ORISON BASILICA · 34 km', point: { x: 0, y: -14500 } }] };
        const approach = w.ships.filter(s => s.team === 0);
        let row = -2000;
        approach.forEach((s, i) => { place(s, -21500 - (i % 2) * 1400, row); s.angle = 0; row += s.radius * .8 + 400; });
        const guards = w.ships.filter(s => s.team === 1 && !s.neutral);
        guards.forEach((s, i) => { place(s, 6500 + (i % 2) * 1800, (Math.floor(i / 2) - 1) * 1200); s.angle = Math.PI; mission(w, s, { kind: 'engage', point: { x: 7000, y: 0 }, leash: 6000 }); });
        w.terrain = [];
        if (w.mode === 'trench') {
            const cargo = approach[0], vault = cargo.parts.find(p => p.kind === 'cargo');
            place(cargo, -20800, 0);
            w.objective = { kind: 'extract', title: 'DELIVER THE CARGO TO THE INNER DOCK', point: { x: 10500, y: -7000 }, radius: 600, targetRoot: cargo.root, payloadId: vault.id, duration: 1, progress: [0, 0], contested: false, deadline: 300 };
            mission(w, cargo, { kind: 'move', point: { ...w.objective.point } });
            approach.slice(1).forEach((s, i) => { place(s, -22200 - (i % 2) * 900, (Math.floor(i / 2) - 1) * 550); mission(w, s, { kind: 'escort', target: cargo.id }); });
        }
        else
            for (const s of approach)
                mission(w, s, { kind: s.initial.weapon === 'bomb' ? 'strike' : s.initial.batteryLayout === 'broadside' ? 'broadside' : 'engage' });
        // City sandbox is an active assault, not a permanent move-and-hold staging order.
        // The public route planner takes those combat intentions through the gate.
        (0, ships_1.event)(w, 'system', 'Civic arrays broadcast to both fleets. Station geometry is surveyed; live vessel tracking still depends on the selected visibility rule.', 0);
    }
    if (w.mode === 'broadside') {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            const capital = fleet[0];
            place(capital, -5000, (team === 0 ? -1 : 1) * 9000);
            capital.angle = 0;
            fleet.slice(1, 3).forEach((s, i) => { place(s, 4500 + i * 3800, (team === 0 ? -1 : 1) * 9000); s.angle = 0; });
            fleet.slice(3, 7).forEach((s, i) => { place(s, -1000 + i * 450, (team === 0 ? -1 : 1) * 6300); s.angle = team === 0 ? Math.PI / 2 : -Math.PI / 2; });
            fleet.slice(7).forEach((s, i) => { place(s, -6200 + i * 1900, (team === 0 ? -1 : 1) * 6500); s.angle = 0; });
        }
        w.terrain = [];
    }
    if (w.mode === 'reactors') {
        for (const team of [0, 1])
            w.ships.filter(s => s.team === team).forEach((s, i) => place(s, (team === 0 ? -1 : 1) * (s.radius + 1000), (i - .5) * 3400));
    }
    if (w.mode === 'tutorial') {
        const enemy = w.ships.find(s => s.team === 1);
        for (const ship of w.ships)
            for (const p of ship.parts)
                if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                    p.cooldown = 86400;
        mission(w, enemy, { kind: 'hold' });
        (0, ships_1.event)(w, 'system', 'Academy: all guns are safed until the live-fire lesson. Practice without a hidden timer.', 0);
    }
    if (w.mode === 'convoy') {
        const friendly = w.ships.filter(s => s.team === 0), enemy = w.ships.filter(s => s.team === 1);
        const transport = friendly[0], cargo = transport.parts.find(p => p.kind === 'cargo');
        place(transport, -1000, 0);
        friendly.slice(1).forEach((s, i) => { place(s, i < 2 ? -780 : -550, i < 2 ? (i === 0 ? -260 : 260) : (i - 3) * 250); mission(w, s, { kind: 'escort', target: transport.id }); });
        enemy.forEach((s, i) => { place(s, 400 + (i % 2) * 230, (Math.floor(i / 2) - 1) * 270); mission(w, s, { kind: 'engage', target: transport.id }); });
        w.objective = { kind: 'extract', title: 'EXTRACT PILGRIM’S CARGO', point: { x: 1300, y: 0 }, radius: 190, targetRoot: transport.root, payloadId: cargo.id, duration: 1, progress: [0, 0], contested: false, deadline: 180 };
        mission(w, transport, { kind: 'move', point: { ...w.objective.point } });
        w.terrain = [{ id: 'convoy-north', kind: 'asteroid', x: 40, y: -540, radius: 95, seed: 91 }, { id: 'convoy-south', kind: 'asteroid', x: 160, y: 520, radius: 115, seed: 37 }];
    }
    if (w.mode === 'relay') {
        w.objective = { kind: 'control', title: 'CONTROL THE RELAY', point: { x: 0, y: 0 }, radius: 300, duration: 25, progress: [0, 0], contested: false, deadline: 180 };
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            fleet.forEach((s, i) => { place(s, team === 0 ? -650 - (i % 2) * 240 : 650 + (i % 2) * 210, (Math.floor(i / 2) - 1) * 220); mission(w, s, { kind: 'move', point: { x: team === 0 ? -140 : 140, y: (i - (fleet.length - 1) / 2) * 90 } }); });
        }
        w.terrain = [{ id: 'relay-shadow', kind: 'asteroid', x: 20, y: -510, radius: 90, seed: 12 }, { id: 'relay-cloud', kind: 'nebula', x: 480, y: 340, radius: 240, seed: 19 }];
    }
    if (w.mode === 'siege') {
        const enemy = w.ships.filter(s => s.team === 1);
        place(enemy[0], 570, 0);
        mission(w, enemy[0], { kind: 'hold' });
        enemy.slice(1).forEach((s, i) => { place(s, 250, i === 0 ? -290 : 290); mission(w, s, { kind: 'escort', target: enemy[0].id }); });
        w.terrain = [{ id: 'siege-north', kind: 'asteroid', x: 15, y: -420, radius: 100, seed: 29 }, { id: 'siege-south', kind: 'asteroid', x: -55, y: 430, radius: 115, seed: 43 }];
    }
}
function finish(w, winner, message) {
    w.ended = true;
    w.winner = winner;
    if (w.objective)
        w.objective.outcome = winner === 0 ? 'success' : 'failure';
    (0, ships_1.event)(w, 'system', message, 0);
}
function checkRendezvous(w) {
    const o = w.objective;
    // Check simultaneous presence afresh. Sisters from one split hull count once.
    const roots = new Set();
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || s.sortie || !s.parts.length)
            continue;
        if ((s.cap.generation > 1 || s.cap.stored > 1) && (0, math_1.dist)(s, o.point) < o.radius)
            roots.add(s.root);
    }
    o.arrived = roots.size;
    if (o.arrived >= o.required)
        finish(w, 0, o.beacon ? o.beacon + ' · Link established.' : 'Rendezvous complete. The escort group is in position.');
    else if (!o.optionalRendezvous && w.time >= o.deadline)
        finish(w, 1, 'Rendezvous missed. The escort group failed to assemble in time.');
}
function updateObjective(w) {
    const o = w.objective;
    if (!o || w.ended)
        return;
    if (o.kind === 'rendezvous')
        return checkRendezvous(w);
    if (o.kind === 'survival') {
        const body = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        o.progress[0] = w.time;
        if (!body) {
            finish(w, 1, 'Lastlight containment breached by physical damage. Surviving defenders and fortress sections remain.');
            return;
        }
        return; // Survival milestones never delete the station or end a still-running siege.
    }
    if (o.kind === 'reactor') {
        const body = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        if (!body) {
            o.progress[0] = o.duration;
            finish(w, 0, 'Containment breached. The exposed reactor was physically destroyed; surviving fortress sections remain.');
            return;
        }
        // The objective's destroyed/not-destroyed beacon is public. Partial core health is not broadcast under fog.
        if (w.visibility === 'open') {
            const part = body.parts.find(p => p.id === o.payloadId);
            o.progress[0] = o.duration - part.hp;
        }
        if (w.time >= o.deadline) {
            finish(w, 1, 'Strike window closed. The containment core survived.');
            return;
        }
    }
    else if (o.kind === 'extract') {
        // The exact physical cargo part must survive, including if its fragment separates.
        const carrier = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        if (!carrier) {
            finish(w, 1, 'Mission failed: the cargo vault was destroyed. Other surviving guns do not replace the payload.');
            return;
        }
        o.progress[0] = (0, math_1.clamp)(1 - (0, math_1.dist)(carrier, o.point) / 2300, 0, 1);
        if ((0, math_1.dist)(carrier, o.point) <= o.radius) {
            o.progress[0] = 1;
            finish(w, 0, 'Cargo extracted. Surviving enemy ships do not invalidate the rescue.');
            return;
        }
    }
    else {
        // Relay presence is a public beacon reading, not an enemy telemetry backdoor.
        const present = [0, 0];
        for (const s of w.ships)
            if ((0, math_1.dist)(s, o.point) < o.radius && (s.cap.sensors > 100 || s.cap.armed > 0) && (s.cap.generation > 1 || s.cap.stored > 1))
                present[s.team]++;
        o.contested = present[0] > 0 && present[1] > 0;
        for (const team of [0, 1]) {
            if (present[team] > 0 && present[1 - team] === 0) {
                o.progress[team] = Math.min(o.duration, o.progress[team] + math_1.DT);
                o.progress[1 - team] = Math.max(0, o.progress[1 - team] - math_1.DT * .5);
            }
            if (o.progress[team] >= o.duration - 1e-8) {
                if (team === 0 && w.afterControl) {
                    const rally = w.afterControl;
                    o.kind = 'rendezvous';
                    o.title = 'ESCORT RENDEZVOUS';
                    o.point = { ...rally.point };
                    o.radius = rally.radius;
                    o.required = rally.required;
                    o.deadline = (w.tick + Math.round(rally.seconds / math_1.DT)) * math_1.DT;
                    (0, ships_1.event)(w, 'system', `Relay secured. Assemble ${rally.required} powered ships at the rendezvous within ${rally.seconds} seconds.`, 0);
                    return checkRendezvous(w);
                }
                finish(w, team, team === 0 ? 'Relay secured: required uncontested control time reached.' : 'Relay lost: the opposing fleet completed its control window.');
                return;
            }
        }
    }
    if (w.time >= o.deadline) {
        // Compare the same tenths displayed on the relay clock. A tie leaves
        // the passage closed. Fixed-duration control missions keep their rule.
        if (o.kind === 'control' && o.leadAtDeadline) {
            const lead = Number(o.progress[0].toFixed(1)) - Number(o.progress[1].toFixed(1));
            finish(w, lead > 0 ? 0 : 1, lead > 0 ? 'Relay secured on time held.' :
                lead < 0 ? 'Rival fleet held the relay longer.' : 'Relay tied. The passage closed.');
        }
        else
            finish(w, 1, 'Operation timed out. Restart the same seed to try a different plan.');
    }
}
/** Finite scenario reinforcement reserve, distinct from material stored in a carrier. */
function updateReinforcements(w) {
    (0, operations_1.updateSiege)(w);
    const r = w.reinforcements;
    if (!r || r.remaining <= 0 || w.time < r.next || w.ended)
        return;
    const made = [];
    for (let i = 0; i < r.size; i++) {
        const s = (0, ships_1.makeShip)(r.blueprint, `wave-${w.nextId + i + 1}`, r.team, r.point.x - (i % 2) * 420, r.point.y + (Math.floor(i / 2) - .5) * 280);
        s.name = `Aperture ${5 - r.remaining}.${i + 1}`;
        s.initial.name = s.name;
        s.home = { x: s.x, y: s.y };
        // Never instantiate overlapping reinforcements. Wait for an obstructed approach to clear.
        if ([...w.ships, ...made].some(o => o.parts.length && (0, math_1.dist)(s, o) < s.radius + o.radius + 20 && (0, geometry_1.bodyContact)(s, o)) || w.terrain.some(t => t.kind === 'asteroid' && (0, math_1.dist)(s, t) < s.radius + t.radius)) {
            r.next = w.time + 5;
            return;
        }
        made.push(s);
    }
    if (!made.length) {
        r.next = w.time + 5;
        return;
    }
    w.nextId += made.length;
    const known = w.contacts[r.team].get(r.target), target = known && w.time - known.seen < 40 ? r.target : undefined;
    for (const s of made) {
        w.ships.push(s);
        mission(w, s, { kind: 'strike', target });
        (0, permissions_1.issue)(w, r.team === 0 ? 'player' : 'opponent', { type: 'target', ships: [s.id], target, focus: 'reactors', priority: 15 });
    }
    r.remaining--;
    r.next = w.time + r.interval;
    w.metrics.waves = (w.metrics.waves || 0) + 1;
    (0, ships_1.event)(w, 'system', `Reinforcement wave ${w.metrics.waves}: ${made.length} strike craft. ${r.remaining} waves in reserve.`, r.team);
}
