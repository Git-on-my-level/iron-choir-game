"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escortOptions = exports.missions = void 0;
exports.flagship = flagship;
exports.findFlagship = findFlagship;
exports.defaultEscorts = defaultEscorts;
exports.buildMission = buildMission;
const content_1 = require("./content");
const observation_1 = require("./observation");
const ships_1 = require("./ships");
const simulation_1 = require("./simulation");
const validation_1 = require("./validation");
exports.missions = [
    {
        title: 'The Duel', seed: 42, budget: 0,
        objective: 'Disable the opposing Lancer.',
        briefing: 'A lone raider has challenged Resolute. Your captain can fight unaided. Watch the first exchange, then take command.',
        hint: 'Keep the raider at range. Release movement orders to let your captain choose the distance.'
    },
    {
        title: 'The Crossing', seed: 42, budget: 0,
        objective: 'Deliver Pilgrim’s cargo vault to the beacon within 180 seconds.',
        briefing: 'Pilgrim is already on course. Two raiders are closing on the transport. Resolute starts on escort duty.',
        hint: 'Keep Pilgrim moving east. Select Resolute alone to intercept a raider. You can extract while enemies are still firing.'
    },
    {
        title: 'The Broken Line', seed: 44, budget: 0,
        objective: 'Neutralize both attackers with your damaged group.',
        briefing: 'Resolute lost a gun and a main drive. Your torpedo escort also lost a drive. Both ships can still maneuver and fire.',
        hint: 'Inspect the surviving mounts. Concentrate fire on one contact and leave room for the torpedoes.'
    },
    {
        title: 'The First Hunger', seed: 26, budget: 0,
        objective: 'Survive the Gnath’s charge and stop its attacks.',
        briefing: 'The hunter has no shields. It regrows missing tissue while its brain survives. A torpedo escort has joined Resolute.',
        hint: 'Open distance before the jaws close. Keep both ships firing so the hunter has little time to mend.'
    },
    {
        title: 'Iron Choir', seed: 42, budget: 3600,
        objective: 'Break the opposing fleet’s offensive capability.',
        briefing: 'A Gnath trails a three-ship vanguard. Fit a fleet around Resolute. Each escort is available once and the flagship counts toward the budget.',
        hint: 'Focus fire on the vanguard before the hunter reaches your formation. Leave a clear lane for your own ships.'
    }
];
function flagship() {
    return (0, content_1.blueprint)('cormorant', { name: 'Resolute' });
}
function findFlagship(w) {
    return w.ships.find(s => s.team === 0 && s.id === s.root && s.name === 'Resolute');
}
const screen = (0, content_1.blueprint)('bulwark', { name: 'Ward', weapon: 'beam', defense: 'flak', doctrine: 'escort' });
const torpedo = (0, content_1.blueprint)('lancer', { name: 'Kestrel', weapon: 'torpedo', doctrine: 'artillery' });
const scout = (0, content_1.blueprint)('needle', { name: 'Wisp', weapon: 'beam' });
exports.escortOptions = [
    screen, torpedo, scout,
    (0, content_1.blueprint)('cormorant', { name: 'Ember', weapon: 'plasma' }),
    (0, content_1.blueprint)('crescent', { name: 'Hook', weapon: 'beam', engine: 1.5, doctrine: 'interceptor' })
];
function defaultEscorts() {
    return exports.escortOptions.slice(3).map(bp => ({ ...bp }));
}
function muster(ship, extras, budget) {
    const used = new Set();
    for (const input of extras) {
        const bp = (0, validation_1.validateBlueprint)(input);
        const option = exports.escortOptions.find(o => o.name === bp.name);
        if (!option || used.has(bp.name) || JSON.stringify((0, validation_1.validateBlueprint)(option)) !== JSON.stringify(bp))
            throw Error('Choose each listed escort at most once.');
        used.add(bp.name);
    }
    // Roster order determines formation, independent of the order in which boxes were checked.
    const escorts = exports.escortOptions.filter(option => used.has(option.name));
    if (escorts.reduce((total, escort) => total + (0, content_1.cost)(escort), (0, content_1.cost)(ship)) > budget)
        throw Error('Fleet exceeds the fitted-cost budget.');
    return escorts;
}
function breakLine(w) {
    for (const s of w.ships.filter(s => s.team === 0)) {
        const drive = s.parts.find(p => p.kind === 'engine');
        (0, ships_1.damagePart)(w, s, drive, drive.hp);
        if (s === findFlagship(w)) {
            const gun = s.parts.find(p => (0, content_1.isWeapon)(p.kind));
            (0, ships_1.damagePart)(w, s, gun, gun.hp);
        }
        (0, ships_1.splitDisconnected)(w, s);
        (0, ships_1.resolvePower)(s, 0);
    }
}
function buildMission(index, ship, extras) {
    if (!Number.isInteger(index) || !exports.missions[index])
        throw Error('Unknown First Command mission.');
    if (!Array.isArray(extras) || (index !== 4 && extras.length))
        throw Error('Escort selection is only available for Iron Choir.');
    const { seed, budget } = exports.missions[index];
    const lead = (0, validation_1.validateBlueprint)(ship);
    if (lead.hull !== 'cormorant' || lead.name !== 'Resolute')
        throw Error('First Command requires Resolute.');
    const raider = (0, content_1.blueprint)('lancer', { name: 'Reaver', weapon: 'plasma', armor: .85 });
    const fighter = (0, content_1.blueprint)('needle', { name: 'Ash', weapon: 'beam' });
    const corvette = (0, content_1.blueprint)('cormorant', { name: 'Cinder', weapon: 'plasma' });
    const gnath = (0, content_1.blueprint)('gnath');
    let blue = [lead], red = [raider];
    switch (index) {
        case 1:
            // The convoy operation assigns its route and physical payload to the first vessel.
            blue = [(0, content_1.blueprint)('tender', { name: 'Pilgrim', utility: 'cargo', armor: 1.4, engine: 1.7, doctrine: 'escort' }), lead];
            red = [raider, fighter];
            break;
        case 2:
            blue.push(torpedo);
            red = [corvette, fighter];
            break;
        case 3:
            blue.push(torpedo);
            red = [gnath];
            break;
        case 4:
            blue.push(...muster(lead, extras, budget));
            red = [corvette, raider, fighter, gnath];
            break;
    }
    const single = (blueprint) => ({ blueprint, count: 1 });
    const w = (0, simulation_1.createWorld)({ mode: index === 1 ? 'convoy' : 'custom', seed, blue: blue.map(single), red: red.map(single) });
    // createWorld numbers every vessel in multi-ship fleets, even singleton entries.
    for (const [i, s] of w.ships.entries()) {
        const name = (i < blue.length ? blue[i] : red[i - blue.length]).name;
        s.name = s.initial.name = name;
    }
    if (index === 2)
        breakLine(w);
    (0, observation_1.refreshSensors)(w);
    return w;
}
