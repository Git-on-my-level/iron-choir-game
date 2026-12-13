"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DRIFT_FITTINGS = exports.WINGS = exports.BATTERY_LAYOUTS = exports.CONTACT_TTL = exports.TILE_STYLES = exports.ARMOR_LAYOUTS = exports.ARMORS = exports.REACTORS = exports.FITTINGS = exports.UTILITIES = exports.WEAPONS = exports.PARTS = exports.DRIFT_WEAPONS = exports.DOCTRINES = exports.DEFAULT_POWER = exports.HULLS = exports.isModulePackage = exports.MODULE_PACKAGES = exports.DRIFT_HULLS = void 0;
exports.isWeapon = isWeapon;
exports.weaponDelivery = weaponDelivery;
exports.isGuided = isGuided;
exports.isInterceptable = isInterceptable;
exports.blueprint = blueprint;
exports.cost = cost;
exports.supportsRecessed = supportsRecessed;
exports.wingBlueprint = wingBlueprint;
exports.carrierBayCount = carrierBayCount;
exports.deckLoadout = deckLoadout;
exports.deckSpecification = deckSpecification;
const hull_mods_1 = require("./hull-mods");
const drift_pack_1 = require("./drift-pack");
var drift_pack_2 = require("./drift-pack");
Object.defineProperty(exports, "DRIFT_HULLS", { enumerable: true, get: function () { return drift_pack_2.DRIFT_HULLS; } });
Object.defineProperty(exports, "MODULE_PACKAGES", { enumerable: true, get: function () { return drift_pack_2.MODULE_PACKAGES; } });
Object.defineProperty(exports, "isModulePackage", { enumerable: true, get: function () { return drift_pack_2.isModulePackage; } });
exports.HULLS = {
    saros: { name: 'Saros', nx: 43, ny: 19, bays: 4, engine: 6, cost: 16000, tag: 'LANCE DESTROYER', cell: 14, guns: 4, shape: 'fork', drive: { thrust: 1.8, turn: 2.2, demand: 1.45, mass: 1.3 }, description: 'A slender twin-spar gunship. Wind up focused lances, hold a real firing solution, then displace. Fragile spars punish careless charges.', defaults: { weapon: 'lance', utility: 'firecontrol', doctrine: 'siege', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.4 } },
    moraine: { name: 'Moraine', nx: 53, ny: 29, bays: 5, engine: 7, cost: 46000, tag: 'SIEGE ARSENAL', cell: 21, guns: 6, shape: 'diamond', drive: { thrust: 2, turn: 2, demand: 1.6, mass: 1.4 }, description: 'A hollow siege frame with deep-penetrating sabot accelerators. Slow heavy rounds punish large targets; fighters can exploit the reload.', defaults: { weapon: 'sabot', utility: 'firecontrol', doctrine: 'siege', batteryLayout: 'axial', reactorType: 'fusion', armorLayers: 2, engine: 1.5 } },
    hospice: { name: 'Hospice', nx: 37, ny: 31, bays: 4, engine: 5, cost: 18000, tag: 'REPAIR TENDER', cell: 14, guns: 2, shape: 'diamond', drive: { thrust: 2, turn: 2, demand: 1.4, mass: 1.3 }, description: 'A mobile maintenance lattice. Finite nanoforge charges restore allied surviving parts through clear, short-range service corridors. No resurrection or replenishment.', defaults: { weapon: 'beam', utility: 'nanoforge', doctrine: 'triage', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6, armor: 1.2 } },
    bellwether: { name: 'Bellwether', nx: 29, ny: 21, bays: 3, engine: 5, cost: 1900, tag: 'EW / RELAY PICKET', guns: 2, shape: 'crescent', description: 'A fast communications crescent carrying jammers and a relay mast. Pickets ahead of an armed ward; suppression beams weaken shields and drain struck capacitor islands.', defaults: { weapon: 'siphon', utility: 'relay', defense: 'jammer', doctrine: 'picket', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6 } },
    censer: { name: 'Censer', nx: 33, ny: 25, bays: 3, engine: 5, cost: 3200, tag: 'INTERCEPTION ESCORT', guns: 4, shape: 'ring', description: 'A small open ring with flechette fans, point defense and powered heat exchangers. Takes an exterior picket station; cooling only helps connected defense posts.', defaults: { weapon: 'flechette', utility: 'heatsink', defense: 'pd', doctrine: 'picket', batteryLayout: 'distributed', reactorType: 'fusion', engine: 1.5 } },
    veilfin: { name: 'Veilfin', nx: 39, ny: 25, bays: 3, engine: 6, cost: 17000, tag: 'LIVING / FLANK PREDATOR', cell: 14, guns: 4, shape: 'ray', drive: { thrust: 1.8, turn: 2, demand: 1.4, mass: 1.3 }, description: 'A broad nervous mantle and tapered spinal tail. Takes a committed oblique firing bearing, suppresses shields with siphon organs, and regrows tissue from finite biomass. No shields.', anatomy: { brain: { x: -.27, y: 0 }, repairMultiplier: 8, biomass: 10500 }, defaults: { weapon: 'siphon', utility: 'repair', doctrine: 'crossfire', defense: 'none', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6 } },
    gnath: { name: 'Gnath', nx: 25, ny: 19, bays: 2, engine: 4, cost: 1450, tag: 'LIVING / MAULER', guns: 4, shape: 'arthropod', description: 'A jointed hunter with paired cutting mandibles. Its thin waist conducts neural control; severed claws go inert.', anatomy: { brain: { x: -.32, y: 0 }, repairMultiplier: 5, biomass: 1400 }, defaults: { weapon: 'claw', defense: 'none', utility: 'repair', doctrine: 'mauler', engine: 1.6, reactor: 1.4, reactorType: 'fusion', armor: 1.15, batteryLayout: 'axial' } },
    vesper: { name: 'Vespermaw', nx: 35, ny: 25, bays: 3, engine: 5, cost: 12000, tag: 'LIVING / SPORE STALKER', cell: 14, guns: 4, shape: 'polyp', description: 'A swollen spore sac on a nervous stalk. Guided cysts can be intercepted. It withdraws briefly to mend and bud new tissue, then returns. Biomass is finite.', anatomy: { brain: { x: -.2, y: 0 }, repairMultiplier: 7, biomass: 6000 }, defaults: { weapon: 'spore', defense: 'none', utility: 'repair', doctrine: 'stalker', engine: 1.5, reactorType: 'fusion', batteryLayout: 'axial' } },
    bastionleaf: { name: 'Bastionleaf', nx: 41, ny: 33, bays: 4, engine: 6, cost: 35000, tag: 'LIVING / BROOD GUARD', cell: 21, guns: 6, shape: 'mantle', description: 'Layered chitin, defensive spore organs and a fragile central ganglion. Guards larger kin instead of stacking on their center.', anatomy: { brain: { x: -.24, y: 0 }, repairMultiplier: 9, biomass: 16000 }, defaults: { weapon: 'spore', defense: 'none', utility: 'repair', doctrine: 'broodguard', armor: 1.4, armorLayers: 2, reactorType: 'fusion', batteryLayout: 'distributed' } },
    myriarch: { name: 'Myriarch', nx: 61, ny: 49, bays: 6, engine: 8, cost: 140000, tag: 'LIVING / GANGLION TITAN', cell: 28, guns: 8, drive: { thrust: 4.4, turn: 6, demand: 2.5, mass: 2.0 }, shape: 'medusa', description: 'One brain, many vascular limbs. Long mandibles, protected metabolic organs, rechargeable regenerative surges and deep but finite fabrication reserves. Killing it does not kill the independent brains of its kin.', anatomy: { brain: { x: -.48, y: 0 }, repairMultiplier: 12, biomass: 84000 }, defaults: { weapon: 'claw', defense: 'none', utility: 'repair', doctrine: 'mauler', engine: 1.6, reactor: 1.5, armor: 1.3, reactorType: 'fusion', batteryLayout: 'axial' } },
    mule: { name: 'Mule', nx: 35, ny: 23, bays: 3, engine: 6, cost: 11000, tag: 'SALVAGE CORVETTE', cell: 14, guns: 2, shape: 'fork', description: 'Reinforced twin jaws, oversized drives, and power-hungry induction grapples. Accelerates wrecks with equal-and-opposite reaction; no free momentum.' },
    crescent: { name: 'Sickle', nx: 23, ny: 17, bays: 2, engine: 2, cost: 520, tag: 'CRESCENT FIGHTER', guns: 2, shape: 'crescent', description: 'Swept crescent with separated drives. Agile, wide firing geometry, fragile horns.' },
    talon: { name: 'Talon', nx: 35, ny: 23, bays: 3, engine: 4, cost: 1450, tag: 'FORK CORVETTE', guns: 4, shape: 'fork', description: 'Two tapered booms and a small rear core. Clear forward firing lanes, weak cross-links.' },
    lyra: { name: 'Lyra', nx: 45, ny: 35, bays: 4, engine: 5, cost: 24000, tag: 'LATTICE FRIGATE', cell: 21, guns: 6, shape: 'diamond', description: 'A hollow diamond and diagonal spokes. Radial systems, little dead mass, vulnerable joints.' },
    seraph: { name: 'Seraph', nx: 77, ny: 45, bays: 8, engine: 10, cost: 235000, tag: 'OPEN-FRAME CAPITAL', cell: 56, guns: 12, shape: 'fork', description: 'Long drive-and-weapon spars instead of a solid slab. Lower mass, faster commitment; destroying a neck can sever a whole spar.' },
    aureole: { name: 'Aureole', nx: 75, ny: 75, bays: 8, engine: 8, cost: 360000, tag: 'RING CITADEL', cell: 63, guns: 16, shape: 'ring', description: 'Armor and projectors close to the shield perimeter. Two narrow gates, an empty court and exposed radial bridges.' },
    umbra: { name: 'Umbra', nx: 101, ny: 101, bays: 8, engine: 0, cost: 1250000, tag: 'REACTOR FORTRESS', cell: 110, guns: 12, station: true, shape: 'core', description: 'A hollow battle moon. Its western trench leads to an exposed containment core. The gaps are real, and the reactor is not a scripted kill switch.' },
    eidolon: { name: 'Eidolon', nx: 81, ny: 51, bays: 6, engine: 8, cost: 190000, tag: 'CROWN CARRIER', cell: 42, guns: 6, drive: { thrust: 4, turn: 6, demand: 2, mass: 1.8 }, shape: 'carrier', description: 'Swept open wings around a sheltered launch court. Heavy flight decks, oversized service drives and a modest dual-purpose battery. Exhausted decks stop drawing launch power; the ship becomes a mobile fire-support platform.' },
    needle: { name: 'Needle', nx: 13, ny: 7, bays: 1, engine: 1, cost: 180, tag: 'INTERCEPTOR' },
    cormorant: { name: 'Cormorant', nx: 25, ny: 13, bays: 2, engine: 3, cost: 680, tag: 'CORVETTE' },
    bastion: { name: 'Bastion', nx: 37, ny: 19, bays: 3, engine: 4, cost: 1900, tag: 'HEAVY CORVETTE' },
    leviathan: { name: 'Leviathan', nx: 51, ny: 27, bays: 5, engine: 6, cost: 5300, tag: 'PATROL FRIGATE' },
    lancer: { name: 'Lancer', nx: 21, ny: 9, bays: 2, engine: 3, cost: 570, tag: 'STRIKE CORVETTE' },
    bulwark: { name: 'Bulwark', nx: 27, ny: 21, bays: 3, engine: 3, cost: 1450, tag: 'SCREEN CORVETTE' },
    tender: { name: 'Pilgrim', nx: 33, ny: 15, bays: 3, engine: 3, cost: 1300, tag: 'SUPPORT CORVETTE' },
    atlas: { name: 'Atlas', nx: 39, ny: 17, bays: 4, engine: 5, cost: 16000, tag: 'FRIGATE', cell: 21, guns: 8 },
    regent: { name: 'Regent', nx: 55, ny: 23, bays: 6, engine: 7, cost: 64000, tag: 'CRUISER', cell: 42, guns: 12 },
    dominion: { name: 'Dominion', nx: 71, ny: 31, bays: 8, engine: 10, cost: 220000, tag: 'BATTLESHIP', cell: 63, guns: 16 },
    sovereign: { name: 'Sovereign', nx: 91, ny: 39, bays: 10, engine: 12, cost: 780000, tag: 'DREADNOUGHT', cell: 84, guns: 20 },
    wayfarer: { name: 'Wayfarer', nx: 61, ny: 49, bays: 8, engine: 0, cost: 380000, tag: 'SMALL STATION', cell: 126, guns: 24, station: true },
    orison: { name: 'Orison Basilica', nx: 121, ny: 91, bays: 12, engine: 0, cost: 2600000, tag: 'HABITAT FORTRESS', cell: 280, guns: 40, station: true },
    district: { name: 'Arcology district', nx: 45, ny: 29, bays: 6, engine: 0, cost: 190000, tag: 'STATION SECTOR', cell: 140, guns: 12, station: true },
    ...drift_pack_1.DRIFT_HULLS
};
exports.DEFAULT_POWER = { engines: .34, weapons: .4, shields: .26 };
exports.DOCTRINES = {
    triage: { id: 'triage', name: 'Triage marshal', behavior: 'triage', range: .8, aggression: .15, retreat: .16, orbit: 0, leash: 10000, focus: 'center', approach: { engines: .55, weapons: .15, shields: .3 }, attack: { engines: .25, weapons: .2, shields: .55 }, withdraw: { engines: .65, weapons: .05, shields: .3 } },
    picket: { id: 'picket', name: 'Electronic / interception picket', behavior: 'picket', range: .65, aggression: .4, retreat: .12, orbit: 0, leash: 10000, focus: 'weapons', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .3, weapons: .5, shields: .2 }, withdraw: { engines: .65, weapons: .15, shields: .2 } },
    crossfire: { id: 'crossfire', name: 'Committed crossfire', behavior: 'crossfire', range: .65, aggression: .7, retreat: .1, orbit: 0, leash: 16000, focus: 'weapons', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .3, weapons: .6, shields: .1 }, withdraw: { engines: .7, weapons: .2, shields: .1 } },
    siege: { id: 'siege', name: 'Brace, volley, displace', behavior: 'siege', range: .82, aggression: .4, retreat: .18, orbit: 0, leash: 16000, focus: 'reactors', approach: { engines: .55, weapons: .3, shields: .15 }, attack: { engines: .1, weapons: .68, shields: .22 }, withdraw: { engines: .65, weapons: .2, shields: .15 } },
    mauler: { recovery: { enter: .68, exit: .91, reserveLow: .18, reserveReady: .65, min: 4, max: 18, cooldown: 14 }, id: 'mauler', name: 'Mandible hunter', behavior: 'melee', range: .25, aggression: 1, retreat: 0, orbit: 0, leash: 8000, focus: 'center', approach: { engines: .65, weapons: .35, shields: 0 }, attack: { engines: .35, weapons: .65, shields: 0 }, withdraw: { engines: .8, weapons: .2, shields: 0 } },
    stalker: { recovery: { enter: .78, exit: .94, reserveLow: .30, reserveReady: .72, min: 4, max: 22, cooldown: 12 }, id: 'stalker', name: 'Feed, mend, return', behavior: 'regenerate', range: .72, aggression: .6, retreat: 0, orbit: 0, leash: 8500, focus: 'weapons', approach: { engines: .5, weapons: .5, shields: 0 }, attack: { engines: .25, weapons: .75, shields: 0 }, withdraw: { engines: .75, weapons: .25, shields: 0 } },
    broodguard: { id: 'broodguard', name: 'Living perimeter', behavior: 'guard', range: .7, aggression: .5, retreat: 0, orbit: 0, leash: 6000, focus: 'center', approach: { engines: .45, weapons: .55, shields: 0 }, attack: { engines: .25, weapons: .75, shields: 0 }, withdraw: { engines: .7, weapons: .3, shields: 0 } },
    balanced: { id: 'balanced', name: 'Line commander', range: .77, aggression: .5, retreat: .18, orbit: 0, leash: 1000, focus: 'center', approach: { engines: .54, weapons: .24, shields: .22 }, attack: { engines: .2, weapons: .48, shields: .32 }, withdraw: { engines: .62, weapons: .1, shields: .28 } },
    interceptor: { id: 'interceptor', name: 'Knife fighter', range: .55, aggression: .8, retreat: .12, orbit: 1, leash: 1800, focus: 'engines', approach: { engines: .65, weapons: .2, shields: .15 }, attack: { engines: .4, weapons: .45, shields: .15 }, withdraw: { engines: .7, weapons: .05, shields: .25 } },
    artillery: { id: 'artillery', name: 'Long-range kiter', range: .94, aggression: .2, retreat: .35, orbit: .1, leash: 750, focus: 'weapons', approach: { engines: .4, weapons: .35, shields: .25 }, attack: { engines: .22, weapons: .53, shields: .25 }, withdraw: { engines: .65, weapons: .05, shields: .3 } },
    escort: { id: 'escort', name: 'Close escort', range: .7, aggression: .3, retreat: .2, orbit: .3, leash: 500, focus: 'center', approach: { engines: .45, weapons: .25, shields: .3 }, attack: { engines: .25, weapons: .35, shields: .4 }, withdraw: { engines: .55, weapons: .1, shields: .35 } },
    aggressive: { id: 'aggressive', name: 'Breakthrough', range: .44, aggression: 1, retreat: 0, orbit: 0, leash: 2500, focus: 'engines', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .23, weapons: .64, shields: .13 }, withdraw: { engines: .5, weapons: .4, shields: .1 } },
    broadside: { id: 'broadside', name: 'Line-of-battle captain', range: .78, aggression: .5, retreat: .16, orbit: 0, leash: 18000, focus: 'center', approach: { engines: .45, weapons: .3, shields: .25 }, attack: { engines: .12, weapons: .59, shields: .29 }, withdraw: { engines: .6, weapons: .12, shields: .28 } },
    bomber: { id: 'bomber', name: 'Strike-run leader', range: .65, aggression: .75, retreat: .16, orbit: 0, leash: 16000, focus: 'center', approach: { engines: .68, weapons: .2, shields: .12 }, attack: { engines: .36, weapons: .52, shields: .12 }, withdraw: { engines: .72, weapons: .1, shields: .18 } },
    carrier: { id: 'carrier', name: 'Wing marshal', range: 1, aggression: .15, retreat: .3, orbit: 0, leash: 20000, focus: 'center', approach: { engines: .35, weapons: .5, shields: .15 }, attack: { engines: .1, weapons: .66, shields: .24 }, withdraw: { engines: .3, weapons: .5, shields: .2 } },
    pusher: { id: 'pusher', name: 'Wreck marshal', range: .65, aggression: .3, retreat: .2, orbit: 0, leash: 22000, focus: 'center', approach: { engines: .55, weapons: .25, shields: .2 }, attack: { engines: .65, weapons: .20, shields: .15 }, withdraw: { engines: .65, weapons: .15, shields: .2 } },
    sentry: { id: 'sentry', name: 'Hold the line', range: .85, aggression: 0, retreat: 0, orbit: 0, leash: 0, focus: 'center', approach: { engines: .15, weapons: .5, shields: .35 }, attack: { engines: .08, weapons: .57, shields: .35 }, withdraw: { engines: .1, weapons: .55, shields: .35 } }
};
function batteryColumn(key) {
    return Object.fromEntries(Object.entries(drift_pack_1.DRIFT_BATTERIES).map(([id, entry]) => [id, entry[key]]));
}
exports.DRIFT_WEAPONS = batteryColumn('profile');
exports.PARTS = {
    lance: { label: 'Focused lance', hp: 52, mass: 10, demand: 105, output: 0, color: '#bceaff' },
    sabot: { label: 'Siege accelerator', hp: 72, mass: 15, demand: 76, output: 0, color: '#ffca9b' },
    flechette: { label: 'Flechette fan', hp: 44, mass: 6, demand: 40, output: 0, color: '#d8efb4' },
    siphon: { label: 'Suppression emitter', hp: 45, mass: 7, demand: 72, output: 0, color: '#dda5f3' },
    nanoforge: { label: 'Remote nanoforge', hp: 90, mass: 24, demand: 80, output: 0, color: '#83e7ba' },
    firecontrol: { label: 'Fire-control computer', hp: 36, mass: 7, demand: 34, output: .55, color: '#a5cbff' },
    heatsink: { label: 'Defense heat exchanger', hp: 65, mass: 13, demand: 28, output: .8, color: '#84d1d3' },
    relay: { label: 'Fleet relay mast', hp: 32, mass: 9, demand: 30, output: 0, color: '#e9d79c' },
    brain: { label: 'Ganglion brain', hp: 85, mass: 12, demand: 12, output: 0, color: '#fac2dc' },
    claw: { label: 'Mandible organ', hp: 100, mass: 8, demand: 32, output: 0, color: '#e7e8bd' },
    spore: { label: 'Spore cyst', hp: 65, mass: 7, demand: 38, output: 0, color: '#b7e880' },
    grapple: { label: 'Induction grapple', hp: 140, mass: 42, demand: 100, output: 4000, color: '#eac28a' },
    ion: { label: 'Ion siphon', hp: 42, mass: 6, demand: 62, output: 0, color: '#b5a2ff' },
    shard: { label: 'Shard fan', hp: 42, mass: 5, demand: 34, output: 0, color: '#8aefd3' },
    hangar: { label: 'Flight deck', hp: 170, mass: 95, demand: 100, output: 0, color: '#d6b270' },
    resonator: { label: 'Resonance vane', hp: 35, mass: 12, demand: 44, output: 0, color: '#ecbaff' },
    armor: { label: 'Armor plate', hp: 62, mass: 2.1, demand: 0, output: 0, color: '#566574' },
    structure: { label: 'Structural frame', hp: 28, mass: .8, demand: 0, output: 0, color: '#263843' },
    reactor: { label: 'Reactor', hp: 120, mass: 8, demand: 0, output: 100, color: '#e4ae55' },
    capacitor: { label: 'Capacitor', hp: 55, mass: 3, demand: 0, output: 0, color: '#b5a8ef' },
    bus: { label: 'Power bus', hp: 45, mass: 1.5, demand: 0, output: 0, color: '#f1c875' },
    engine: { label: 'Main drive', hp: 80, mass: 5, demand: 35, output: 0, color: '#63daf0' },
    thruster: { label: 'Maneuvering drive', hp: 38, mass: 2, demand: 8, output: 0, color: '#52aec2' },
    railgun: { label: 'Rail battery', hp: 60, mass: 5, demand: 35, output: 0, color: '#cedee5' },
    beam: { label: 'Beam emitter', hp: 50, mass: 4, demand: 45, output: 0, color: '#97ded6' },
    missile: { label: 'Missile rack', hp: 45, mass: 5, demand: 23, output: 0, color: '#e49668' },
    pd: { label: 'Point defense', hp: 38, mass: 2.5, demand: 12, output: 0, color: '#eac98c' },
    shield: { label: 'Shield emitter', hp: 60, mass: 4, demand: 24, output: 0, color: '#78a9ef' },
    sensor: { label: 'Sensor array', hp: 35, mass: 2, demand: 8, output: 0, color: '#c4badc' },
    comms: { label: 'Communications', hp: 40, mass: 2, demand: 5, output: 0, color: '#b6caab' },
    jammer: { label: 'Jammer', hp: 42, mass: 3, demand: 28, output: 0, color: '#c58cd9' },
    plasma: { label: 'Plasma accelerator', hp: 54, mass: 6, demand: 55, output: 0, color: '#c791ff' },
    torpedo: { label: 'Siege torpedo tube', hp: 42, mass: 8, demand: 30, output: 0, color: '#efa771' },
    flak: { label: 'Flak battery', hp: 48, mass: 4, demand: 26, output: 0, color: '#f4d098' },
    repair: { label: 'Repair fabricator', hp: 48, mass: 9, demand: 30, output: 0, color: '#91d3a9' },
    scanner: { label: 'Deep-scan array', hp: 32, mass: 5, demand: 24, output: 0, color: '#9ed2ff' },
    cargo: { label: 'Mission cargo vault', hp: 200, mass: 28, demand: 0, output: 0, color: '#d6b877' },
    bomb: { label: 'Breach-bomb bay', hp: 40, mass: 11, demand: 28, output: 0, color: '#ffbc85' },
    anchor: { label: 'Structural anchor', hp: 1200, mass: 120, demand: 0, output: 0, color: '#7ba99e' },
    ...batteryColumn('part')
};
exports.WEAPONS = {
    lance: { label: 'Focused lance', description: 'Long, narrow, penetrating beam. Requires continuous powered tracking to wind up; losing the solution cancels charge. Slow reload and fragile hardware.', range: 1050, speed: 0, damage: 155, cooldown: 6.2, arc: .72, penetration: 4, shieldFactor: .8, armorFactor: .95, splash: 0, turnRate: 0, color: '#bceaff', delivery: 'beam', damageType: 'energy', windup: 1.1, premium: .22 },
    sabot: { label: 'Siege sabot', description: 'Heavy unguided kinetic penetrator. Deep local penetration, poor shield efficiency, narrow arc and a long reload. No homing or splash.', range: 1320, speed: 570, damage: 225, cooldown: 8.5, arc: .95, penetration: 8, shieldFactor: .52, armorFactor: 1.05, splash: 0, turnRate: 0, color: '#ffca9b', premium: .2 },
    flechette: { label: 'Flechette fan', description: 'Seven physical projectiles in a wide fan. Strong close coverage, poor armor penetration and deliberately short caliber-scaled reach.', range: 390, speed: 940, damage: 16, cooldown: 1.55, arc: 2.9, penetration: 0, shieldFactor: .6, armorFactor: .24, splash: 0, turnRate: 0, color: '#d8efb4', pattern: { count: 7, spacing: .05, jitter: .012 }, reachCurve: 'fan', premium: .06 },
    siphon: { label: 'Suppression beam', description: 'Short accurate beam. Drains shields and briefly suppresses the struck sector; a hull hit drains only that power island. Does not steal energy or disable an entire ship.', range: 560, speed: 0, damage: 20, cooldown: 1.5, arc: 2.25, penetration: 0, shieldFactor: 3.1, armorFactor: .15, splash: 0, turnRate: 0, color: '#dda5f3', delivery: 'beam', damageType: 'energy', drainFactor: 9, shieldDisruption: 2.8, premium: .12 },
    claw: { delivery: 'contact', label: 'Contact mandibles', description: 'Powered articulated mandibles. Three short physical cutting traces share one damage budget; they cannot reach through a gap, rock or friendly hull. Strong sustained contact, no automatic latch or ramming bonus.', range: 100, speed: 0, damage: 210, cooldown: .85, arc: 1.65, penetration: 5, shieldFactor: .65, armorFactor: .95, traverse: 4.8, traverseScaling: .25, contactSweep: { rays: 3, arc: .28 }, splash: 0, turnRate: 0, color: '#e8edb4' },
    spore: { guided: true, interceptable: true, label: 'Guided spore cysts', description: 'Slow, interceptable cysts with local splash. Fresh observed tracks guide them; a severed launcher is inert.', range: 730, speed: 170, damage: 95, cooldown: 3.2, arc: 2.2, penetration: 0, shieldFactor: .85, armorFactor: .8, splash: 22, turnRate: 1.1, color: '#b7e880' },
    ion: { damageType: 'energy', drainFactor: 7, shieldDisruption: 2.4, label: 'Ion siphon', description: 'Very low structural damage; 3.6× shield drain. A hull hit bleeds a finite amount of capacitor energy in the STRUCK power island. No global shutdown.', range: 850, speed: 520, damage: 24, cooldown: 2.6, arc: 2.1, penetration: 0, shieldFactor: 3.6, armorFactor: .22, splash: 0, turnRate: 0, color: '#c8a4ff' },
    shard: { pattern: { count: 5, spacing: .042, jitter: .022 }, reachCurve: 'fan', label: 'Shard fan', description: 'Five independent close-range shards. Wide shot pattern and good anti-craft coverage; poor armor penetration and short reach.', range: 480, speed: 850, damage: 18, cooldown: 1.4, arc: 2.9, penetration: 0, shieldFactor: .65, armorFactor: .25, splash: 0, turnRate: 0, color: '#8ef5c9' },
    bomb: { interceptable: true, reachCurve: 'bomb', premium: .18, label: 'Breach bombs', description: 'Short-range inertial demolition charge. Long reload; fly beneath a shield, release, and escape. Can be intercepted.', range: 480, speed: 420, damage: 920, cooldown: 18, arc: 3.14, penetration: 0, shieldFactor: .38, armorFactor: 1.05, splash: 95, turnRate: 0, color: '#ffa870' },
    railgun: { label: 'Rail battery', description: 'Fast penetrator. Breaches armor; narrow forward fire arc.', range: 770, speed: 800, damage: 86, cooldown: 2.4, arc: 1.8, penetration: 4, shieldFactor: 1, armorFactor: .72, splash: 0, turnRate: 0, color: '#acefff' },
    beam: { delivery: 'beam', damageType: 'energy', premium: .09, label: 'Beam emitter', description: 'Accurate, frequent fire. No travel time; short reach and little penetration.', range: 510, speed: 0, damage: 34, cooldown: .68, arc: 2.2, penetration: 0, shieldFactor: 1, armorFactor: .72, splash: 0, turnRate: 0, color: '#77e4df' },
    missile: { guided: true, interceptable: true, premium: .05, label: 'Guided missiles', description: 'Mobile long-range attack. Tracking needs fresh shared contacts; vulnerable to point defense.', range: 950, speed: 210, damage: 110, cooldown: 4.5, arc: 3.14, penetration: 0, shieldFactor: 1, armorFactor: .72, splash: 25.6, turnRate: 2.2, color: '#ffe5ac' },
    plasma: { damageType: 'energy', premium: .12, label: 'Plasma accelerator', description: '2.2× shield drain, weak against armor. Slow unguided bolts; high power demand.', range: 640, speed: 310, damage: 65, cooldown: 2.1, arc: 1.6, penetration: 0, shieldFactor: 2.2, armorFactor: .38, splash: 0, turnRate: 0, color: '#d29cff' },
    torpedo: { guided: true, interceptable: true, premium: .15, label: 'Siege torpedoes', description: 'Heavy local blast. Slow reload and turn; dodge or intercept them before impact.', range: 1150, speed: 135, damage: 230, cooldown: 9, arc: 1.35, penetration: 0, shieldFactor: .85, armorFactor: .92, splash: 39, turnRate: .58, color: '#ffb875' },
    flak: { label: 'Flak battery', description: 'Area interception first, short-range hull fire second. Low penetration; slow sustained interception.', range: 420, speed: 640, damage: 24, cooldown: .85, arc: 3.14, penetration: 0, shieldFactor: .7, armorFactor: .4, splash: 10, turnRate: 0, color: '#ffe1a2' },
    ...exports.DRIFT_WEAPONS
};
function isWeapon(kind) { return Object.prototype.hasOwnProperty.call(exports.WEAPONS, kind); }
function weaponDelivery(kind) { return isWeapon(kind) ? exports.WEAPONS[kind].delivery || 'projectile' : 'projectile'; }
function isGuided(kind) { return isWeapon(kind) && exports.WEAPONS[kind].guided === true; }
function isInterceptable(kind) { return isWeapon(kind) && exports.WEAPONS[kind].interceptable === true; }
exports.UTILITIES = {
    nanoforge: { label: 'Remote nanoforges', description: 'Powered short-range service beams spend finite maintenance charges to restore surviving allied material. No missing-part reconstruction, brain revival, ammunition or biomass resupply. Solid obstacles block service.', cost: 1300 },
    firecontrol: { label: 'Fire-control computers', description: 'Powered local-island targeting support improves turret traverse and defense acquisition. Does not reveal hidden contacts or exceed the quality of an earned report.', cost: 430 },
    heatsink: { label: 'Defense heat exchangers', description: 'Powered heat exchangers increase cooling of close-defense mounts in the SAME electrical island. They do not remove primary-gun reloads or change damage.', cost: 390 },
    relay: { label: 'Fleet relay masts', description: 'A long-range communications link for sharing earned reports. Does not create contacts, extend a sensor beam or bypass terrain occlusion.', cost: 350 },
    grapple: { label: 'Salvage grapples', description: 'Short-range powered coupling. Moves wrecks by spending thrust and power; reaction force, torque and collision damage remain real.', cost: 2400 },
    carrier: { label: 'Flight decks / finite wing', description: 'Physical stocked craft, heavy decks and continuous weapon-bus power. Auto launches from clear hull ports; Hold preserves reserves; Recall regroups survivors without repairing or refunding them.', cost: 3800 },
    resonator: { label: 'Resonance vanes', description: 'Fragile, power-hungry utility nodes boost shield capacity and regeneration in the SAME power island. Costs space that could hold a scanner, repair fabricator or flight deck.', cost: 260 },
    standard: { label: 'Standard systems', description: 'No additional utility mass or power demand.', cost: 0 },
    repair: { label: 'Repair fabricators', description: 'Finite material repairs surviving damaged parts on this hull. Cannot replace a destroyed part. Draws shared utility power.', cost: 150 },
    scanner: { label: 'Deep-scan arrays', description: 'Powered long-range observation. Fragile, heavier, and competing for utility power; does not bypass occlusion.', cost: 120 },
    cargo: { label: 'Cargo vault', description: 'A heavy physical payload. Used by extraction objectives; no direct combat bonus.', cost: 100 },
    ...drift_pack_1.MODULE_PACKAGES
};
exports.FITTINGS = [];
function blueprint(hull, patch = {}) {
    const bp = { wing: 'interceptor', flightMode: 'auto', hull, name: exports.HULLS[hull].name, batteryLayout: exports.HULLS[hull].station ? 'distributed' : (exports.HULLS[hull].cell || 7) >= 42 ? 'broadside' : 'axial', armor: 1, reactor: 1, engine: 1, weapon: 'railgun', defense: 'shield', utility: hull === 'eidolon' || hull === 'umbra' ? 'carrier' : 'standard', reactorType: 'stable', armorLayout: 'uniform', armorMaterial: 'steel', armorLayers: 1, tileStyle: 'plates', shieldRadius: 1.08, targetPolicy: 'threat', redundancy: true, doctrine: exports.HULLS[hull].station ? 'sentry' : (patch.utility === 'carrier' || hull === 'eidolon') ? 'carrier' : patch.weapon === 'bomb' ? 'bomber' : (exports.HULLS[hull].cell || 7) >= 42 ? 'broadside' : hull === 'needle' ? 'interceptor' : hull === 'leviathan' ? 'artillery' : 'balanced', ...exports.HULLS[hull].defaults, ...patch, ...(exports.HULLS[hull].anatomy ? { defense: 'none' } : {}) };
    if (bp.utility === 'carrier' && bp.wingMix !== undefined)
        bp.wing = bp.wingMix === 4 ? 'bomber' : 'interceptor';
    return bp;
}
function cost(bp) { return Math.round((exports.REACTORS[bp.reactorType || 'stable'].cost) * exports.HULLS[bp.hull].cost * (.45 + .22 * bp.armor + .2 * bp.reactor + .1 * bp.engine + (bp.redundancy ? .09 : 0) + (bp.batteryLayout === 'broadside' ? .18 : 0) + (exports.WEAPONS[bp.weapon].premium || 0)) + exports.UTILITIES[bp.utility || 'standard'].cost * exports.HULLS[bp.hull].bays + exports.HULLS[bp.hull].cost * ((bp.armorLayers || 1) - 1) * .14 + exports.HULLS[bp.hull].cost * Math.max(0, (bp.shieldRadius || 1.08) - 1.08) * .2) + Math.round(exports.HULLS[bp.hull].cost * .15 * (bp.mods?.length ?? 0)) + (bp.utility === 'carrier' ? carrierBayCount(bp) * carriedCost(bp) : 0); }
// Presets are ordinary editable fittings, not class-specific combat rules.
exports.FITTINGS.push({ name: 'Wisp / knife fighter', hint: 'Beam interceptor; speed and close-range pressure.', blueprint: blueprint('needle', { name: 'Wisp', weapon: 'beam', armor: .7, engine: 1.45 }) }, { name: 'Lancer / siege strike', hint: 'Fragile torpedo corvette. Flank, launch, break away.', blueprint: blueprint('lancer', { name: 'Lancer', weapon: 'torpedo', armor: .8, engine: 1.4, doctrine: 'artillery' }) }, { name: 'Vesper / shield breaker', hint: 'Plasma strips shields; use a kinetic wing to exploit the opening.', blueprint: blueprint('cormorant', { name: 'Vesper', weapon: 'plasma', reactor: 1.35 }) }, { name: 'Bulwark / flak screen', hint: 'Broad, heavy escort. Keep attackers inside the defensive envelope.', blueprint: blueprint('bulwark', { name: 'Bulwark', weapon: 'railgun', defense: 'flak', utility: 'repair', doctrine: 'escort' }) }, { name: 'Pilgrim / pathfinder', hint: 'A fragile long-range sensor platform. Protect its arrays.', blueprint: blueprint('tender', { name: 'Pilgrim', weapon: 'missile', defense: 'pd', utility: 'scanner', doctrine: 'artillery' }) }, { name: 'Cathedral / line anchor', hint: 'Capital firepower with redundant buses and repair reserves.', blueprint: blueprint('leviathan', { name: 'Cathedral', weapon: 'railgun', utility: 'repair', doctrine: 'balanced' }) });
/** Game tuning, not claimed engineering units. Breach energy is a finite damage reservoir. */
exports.REACTORS = {
    stable: { label: 'Distributed fission', description: 'Compact and forgiving. Low output; a local breach stays small.', output: 1, storage: 1, discharge: 1, hp: 1, mass: 1, breach: 1, radius: 1, cost: 1 },
    fusion: { label: 'Heavy fusion plant', description: '3.2× sustained output. Heavy shielding and a wider local breach; lower output per tonne than antimatter.', output: 3.2, storage: 1.3, discharge: 1.5, hp: 2.8, mass: 4.5, breach: 3, radius: 1.8, cost: 1.55 },
    volatile: { label: 'Antimatter furnace', description: '6× output in a vulnerable core. A containment failure can cut the hull and strike nearby vessels.', output: 6, storage: 1.5, discharge: 2, hp: .85, mass: 2.2, breach: 24, radius: 5.5, cost: 2.15 },
    pulse: { label: 'Pulse plant + capacitor bank', description: 'Only 0.72× sustained generation. 12× energy storage and 8× discharge support brief overdrive windows.', output: .72, storage: 12, discharge: 8, hp: 1.2, mass: 2.4, breach: 1.7, radius: 1.6, cost: 1.35 }
};
exports.ARMORS = {
    steel: { label: 'Steel composite', mass: 1, hp: 1, kinetic: 1, energy: 1 },
    ceramic: { label: 'Ceramic laminate', mass: .8, hp: .85, kinetic: .72, energy: 1.12 },
    ablative: { label: 'Ablative layers', mass: 1.15, hp: 1.25, kinetic: 1.15, energy: .65 }
};
exports.ARMOR_LAYOUTS = {
    uniform: 'Even coverage; no favored approach.',
    citadel: 'A second internal armored box protects core power systems. Ends remain expendable.',
    prow: 'Deep forward armor at the expense of stern protection. Facing becomes a commitment.',
    spaced: 'An outer skin, air gap and inner belt connected by occasional ribs. Blasts and penetrators must cross actual layers.'
};
exports.TILE_STYLES = {
    plates: 'Compact square and wedge plates. More pieces; local damage stays local.',
    bulkheads: 'Long armored plates and transverse beams. Fewer seams and heavier frames; losing a beam opens a larger area.',
    truss: 'Light long frames. Less mass and less structural HP; fragile links can detach large assemblies.'
};
exports.CONTACT_TTL = 40;
exports.FITTINGS.push({ name: 'Atlas / armored spear', hint: 'Three forward ceramic belts; fast shield stripping with plasma.', blueprint: blueprint('atlas', { name: 'Armored Spear', armorLayout: 'prow', armorLayers: 3, armorMaterial: 'ceramic', weapon: 'plasma', reactorType: 'fusion', tileStyle: 'bulkheads' }) }, { name: 'Regent / held lightning', hint: 'Charge finite reserves, then burst during a committed firing pass.', blueprint: blueprint('regent', { name: 'Held Lightning', reactorType: 'pulse', armorLayout: 'citadel', armorLayers: 2, weapon: 'railgun' }) }, { name: 'Regent / unquiet heart', hint: 'Exceptional sustained generation with a catastrophic containment risk.', blueprint: blueprint('regent', { name: 'Unquiet Heart', reactorType: 'volatile', armorLayout: 'spaced', armorLayers: 2, weapon: 'plasma' }) }, { name: 'Sovereign / moving fortress', hint: 'Kilometer hull; layered citadel, broad shields, separate batteries and repair stock.', blueprint: blueprint('sovereign', { name: 'Moving Fortress', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 3, shieldRadius: 1.4, tileStyle: 'bulkheads', utility: 'repair' }) }, { name: 'Wayfarer / small station', hint: 'Anchored perimeter defense with a wide shield that attackers can enter.', blueprint: blueprint('wayfarer', { name: 'Wayfarer Gate', reactorType: 'fusion', armorLayout: 'spaced', armorLayers: 3, shieldRadius: 1.65, weapon: 'railgun', doctrine: 'sentry' }) });
exports.BATTERY_LAYOUTS = {
    axial: { label: 'Axial / chase guns', description: 'Forward-facing main battery. Chase or present the armored prow.' },
    recessed: { label: 'Recessed / fork guns', description: 'Set a pair of guns back in the fork. They keep firing after a tip breaks, but the spars block crossing shots. Carriers bring their remaining pair inside.' },
    broadside: { label: 'Broadside / line battery', description: '50% more physical primary mounts down the flanks, with restricted arcs. More mass and power demand; needs a beam-on bearing.' },
    distributed: { label: 'Distributed coverage', description: 'Primary mounts cover multiple bearings. Less concentrated fire on one face.' }
};
function supportsRecessed(hull) { return exports.HULLS[hull].shape === 'fork'; }
exports.FITTINGS.push({ name: 'Judgement / broadside battleship', hint: 'Heavy fusion, layered citadel, long-range lateral rail batteries. Use Broadside or select a firing side.', blueprint: blueprint('dominion', { name: 'Judgement', weapon: 'railgun', reactorType: 'fusion', armorLayers: 3, armorLayout: 'citadel', batteryLayout: 'broadside', doctrine: 'broadside' }) }, { name: 'Moth / breach bomber', hint: 'Accelerate in, release beneath the shield, withdraw during its 18-second reload.', blueprint: blueprint('lancer', { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse', doctrine: 'bomber' }) }, { name: 'Orison / traversable fortress', hint: 'A continuous 34 km C-shaped habitat: a real gate, nave, piers and interior docks. Compound collision respects the empty space.', blueprint: blueprint('orison', { name: 'Orison Basilica', weapon: 'railgun', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 2, defense: 'flak', tileStyle: 'bulkheads', doctrine: 'sentry' }) });
exports.WINGS = {
    interceptor: { label: 'Mote interceptor', description: 'Twelve stored craft per bay, four active. Prepare coordinated groups; launch replacements over several minutes. Defend screens the carrier; Assault commits grouped strikes.', stock: 12, active: 4, cycle: 12 },
    bomber: { label: 'Wraith bomber', description: 'Eight stored bombers per bay, three active. Slow deck cycles and coordinated waves rather than single-ship feeding. All reserves remain finite.', stock: 8, active: 3, cycle: 17 }
};
function wingBlueprint(wing) {
    return blueprint('needle', { name: wing === 'bomber' ? 'Wraith' : 'Mote', weapon: wing === 'bomber' ? 'bomb' : 'beam', armor: .65, engine: 1.7, reactor: 1.25, doctrine: wing === 'bomber' ? 'bomber' : 'interceptor', utility: 'standard', defense: 'shield' });
}
function carrierBayCount(bp) { return bp.utility === 'carrier' ? (exports.HULLS[bp.hull].shape === 'core' ? 8 : Math.min(4, Math.max(1, Math.floor(exports.HULLS[bp.hull].bays / 2)))) : 0; }
exports.FITTINGS.push({ name: 'Mule / wreck driver', hint: 'Induction grapples, oversized engines and reinforced jaws. Push spent hulks into enemy formations; movement orders still override.', blueprint: blueprint('mule', { name: 'Wreck Driver', utility: 'grapple', weapon: 'beam', engine: 2, reactor: 1.8, reactorType: 'fusion', armor: 1.3, armorLayout: 'prow', armorLayers: 2, doctrine: 'pusher' }) }, { name: 'Sickle / glass knife', hint: 'Swept wings and short-range shards. Fragile but agile; choose when to commit.', blueprint: blueprint('crescent', { name: 'Glass Knife', weapon: 'shard', armor: .7, engine: 1.7, doctrine: 'interceptor', tileStyle: 'truss' }) }, { name: 'Talon / empty quiver', hint: 'Forked torpedo corvette. Less dead mass; a bad hit can sever a weapon boom.', blueprint: blueprint('talon', { name: 'Empty Quiver', weapon: 'torpedo', armor: .8, engine: 1.4, doctrine: 'artillery', tileStyle: 'truss' }) }, { name: 'Lyra / velvet eclipse', hint: 'Ion siphons strip shields; breached power islands lose capacitor reserves. Needs hull-killing allies.', blueprint: blueprint('lyra', { name: 'Velvet Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .8, shieldRadius: 1.04 }) }, { name: 'Seraph / wind through gold', hint: 'A mobile open capital: broadside spars, lighter ceramic layers and fragile necks.', blueprint: blueprint('seraph', { name: 'Wind Through Gold', weapon: 'railgun', reactorType: 'fusion', armor: .75, armorMaterial: 'ceramic', tileStyle: 'truss', batteryLayout: 'broadside', doctrine: 'broadside', engine: 1.5 }) }, { name: 'Aureole / rim of heaven', hint: 'Close-fitting perimeter shields, outboard vanes and a hollow court. Enter a gate or strip its exposed field nodes.', blueprint: blueprint('aureole', { name: 'Rim of Heaven', weapon: 'shard', reactorType: 'fusion', utility: 'resonator', armorLayout: 'uniform', armorLayers: 2, shieldRadius: 1.03, batteryLayout: 'distributed', doctrine: 'sentry' }) }, { name: 'Eidolon / twelve little suns', hint: 'Thirty-six finite beam fighters across three powered decks; twelve active at once. Recall regroups; it does not regenerate the wing.', blueprint: blueprint('eidolon', { name: 'Twelve Little Suns', weapon: 'ion', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', armor: .8, tileStyle: 'truss', doctrine: 'carrier', batteryLayout: 'distributed' }) }, { name: 'Eidolon / carried thunder', hint: 'Twenty-four finite breach bombers across three powered decks. Launch behind an escort; protect flight-deck power and irreplaceable reserve craft.', blueprint: blueprint('eidolon', { name: 'Carried Thunder', weapon: 'railgun', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', armor: .85, doctrine: 'carrier', batteryLayout: 'distributed' }) });
/** Each quarter of physical magazine space takes three Motes or two Wraiths.
 * Deep magazines triple stock without tripling the number of active berths. */
function baseLoadout(bp) {
    const quarters = bp.wingMix ?? (bp.wing === 'bomber' ? 4 : 0), deep = exports.HULLS[bp.hull].shape === 'core';
    const scale = (deep ? 3 : 1) / 4;
    return { interceptors: (4 - quarters) * exports.WINGS.interceptor.stock * scale, bombers: quarters * exports.WINGS.bomber.stock * scale,
        active: (quarters === 4 ? exports.WINGS.bomber.active : exports.WINGS.interceptor.active) - (deep ? 1 : 0) };
}
function deckLoadout(bp) {
    if (bp.utility !== 'carrier')
        return { interceptors: 0, bombers: 0, active: 0 };
    const base = baseLoadout(bp);
    return { ...base, active: base.active + (0, hull_mods_1.rankOf)(bp, 'deck') };
}
function carriedCost(bp) {
    const { interceptors, bombers } = baseLoadout(bp);
    return (interceptors && interceptors * cost(wingBlueprint('interceptor'))) + (bombers && bombers * cost(wingBlueprint('bomber')));
}
// Hardware upgrades are applied once, by installMods, after construction.
function deckSpecification(bp) {
    const { interceptors, bombers, active } = baseLoadout(bp);
    const first = interceptors ? exports.WINGS.interceptor : exports.WINGS.bomber;
    return { stock: interceptors + bombers, interceptors, bombers, active, cycle: first.cycle * (exports.HULLS[bp.hull].shape === 'core' ? 1.5 : 1) };
}
// The expansion is four ordinary hull/fitting records. Runtime systems never name these hulls.
for (const hull of ['gnath', 'vesper', 'bastionleaf', 'myriarch'])
    exports.FITTINGS.push({ name: exports.HULLS[hull].name + ' / The Threnody', hint: exports.HULLS[hull].description, blueprint: blueprint(hull) });
// Counterpoint specialists use exactly the same editable blueprint and fitting path.
for (const hull of ['saros', 'moraine', 'hospice', 'bellwether', 'censer', 'veilfin']) {
    exports.FITTINGS.push({ name: exports.HULLS[hull].name + ' / Counterpoint', hint: exports.HULLS[hull].description, blueprint: blueprint(hull) });
}
exports.DRIFT_FITTINGS = Object.keys(drift_pack_1.DRIFT_HULLS).map(id => {
    const h = drift_pack_1.DRIFT_HULLS[id];
    return { name: h.name + ' / ' + h.tag, hint: h.description, blueprint: blueprint(id) };
});
exports.FITTINGS.push(...exports.DRIFT_FITTINGS);
