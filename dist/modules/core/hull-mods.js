"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activePairs = exports.allPairs = exports.advancedPairs = exports.pairs = exports.fittedMount = exports.maxRank = exports.rankOf = exports.modKinds = void 0;
exports.pairRank = pairRank;
exports.supportsPair = supportsPair;
exports.newPair = newPair;
exports.pairUnlocks = pairUnlocks;
exports.nextPairMod = nextPairMod;
exports.validateMods = validateMods;
exports.installMods = installMods;
const content_1 = require("./content");
exports.modKinds = ['caliber', 'field', 'plating', 'vector', 'screen', 'mender', 'dynamo', 'deck', 'relay'];
const rankOf = (b, id) => b.mods?.filter(m => m === id).length ?? 0;
exports.rankOf = rankOf;
exports.maxRank = 2;
// A dual-purpose ship can have several independent primary banks. Its
// manual special and bore upgrades belong to the one the player fitted.
const fittedMount = (b, p) => !!p.primary && !p.supportMount && p.kind === b.weapon;
exports.fittedMount = fittedMount;
// Keep the historical rank-I list separate. Its order also seeds saved hands.
exports.pairs = [
    { a: 'caliber', b: 'vector', part: 'main', label: 'Extra bow mount', benefit: 'Fire one more main gun straight ahead' },
    { a: 'field', b: 'plating', part: 'shield', label: 'Bow shield', benefit: 'Double up on forward emitters' },
    { a: 'screen', b: 'mender', part: 'flak', label: 'Flak turret', benefit: 'Intercept volleys and fire on nearby ships' },
    { a: 'deck', b: 'dynamo', part: 'catapult', label: 'Launch rails', benefit: 'Cut deck cycle time by a third' }
];
// Specializations require rank II in the first system and rank I in the second.
// The order of installation doesn't matter. A refit can put the extra equipment to sleep.
exports.advancedPairs = [
    { aRank: 2, a: 'relay', b: 'caliber', part: 'firecontrol', label: 'Lead computer', benefit: 'Track targets faster with powered turrets and defense posts' },
    { aRank: 2, a: 'screen', b: 'dynamo', part: 'heatsink', label: 'Heat exchanger', benefit: 'Cool defense guns faster on the same circuit' },
    { aRank: 2, a: 'vector', b: 'plating', part: 'thruster', label: 'Turning jet', benefit: 'Fit another powered jet for tighter turns' },
    { aRank: 2, a: 'mender', b: 'deck', part: 'repair', label: 'Hull workshop', benefit: 'Fit another fabricator with finite stock for the carrier' },
    { aRank: 2, a: 'field', b: 'dynamo', part: 'capacitor', label: 'Reserve cell', benefit: 'Store more energy in a capacitor that can burst if hit' }
];
exports.allPairs = [...exports.pairs, ...exports.advancedPairs];
function pairRank(p, id) {
    return p.a === id ? ('aRank' in p ? p.aRank : 1) : p.b === id ? 1 : 0;
}
function supportsPair(b, p) {
    switch (p.part) {
        case 'capacitor':
        case 'shield': return b.defense === 'shield';
        case 'repair':
        case 'catapult': return b.utility === 'carrier';
        case 'thruster': return !content_1.HULLS[b.hull].station;
        case 'firecontrol': return b.utility !== 'firecontrol' && b.utility !== 'sentinel' && (0, content_1.weaponDelivery)(b.weapon) !== 'contact';
        case 'heatsink': return b.utility !== 'heatsink' && b.utility !== 'sentinel';
        default: return true;
    }
}
const activePairs = (b) => exports.allPairs.filter(p => (0, exports.rankOf)(b, p.a) >= pairRank(p, p.a) && b.mods?.includes(p.b) && supportsPair(b, p));
exports.activePairs = activePairs;
function newPair(before, after) {
    const old = (0, exports.activePairs)(before);
    return (0, exports.activePairs)(after).find(p => !old.includes(p));
}
function pairUnlocks(b, mod) {
    const next = (0, exports.rankOf)(b, mod) + 1;
    return exports.allPairs.filter(p => {
        const other = p.a === mod ? p.b : p.a;
        return next === pairRank(p, mod) && (0, exports.rankOf)(b, other) >= pairRank(p, other) && supportsPair(b, p);
    });
}
/** Prefer an immediate rank-I match, then a specialization, then a step toward one. */
function nextPairMod(b, choices) {
    let advanced;
    for (const m of choices) {
        const ready = pairUnlocks(b, m);
        if (ready.some(p => !('aRank' in p)))
            return m;
        if (ready.length)
            advanced ?? (advanced = m);
    }
    return advanced ?? choices.find(m => exports.advancedPairs.some(p => (0, exports.rankOf)(b, m) < pairRank(p, m) &&
        b.mods?.includes(p.a === m ? p.b : p.a) && supportsPair(b, p)));
}
function validateMods(value, organic) {
    if (!Array.isArray(value) || value.length > exports.maxRank * exports.modKinds.length)
        throw Error('Invalid hull upgrades');
    const mods = [];
    for (const id of value) {
        if (!exports.modKinds.includes(id) || mods.filter(m => m === id).length >= exports.maxRank ||
            (organic && (id === 'screen' || id === 'field' || id === 'mender' || id === 'deck')))
            throw Error('Invalid hull upgrade');
        mods.push(id);
    }
    return mods;
}
// Install after the base equipment, before packing, routing and morphology
// snapshots. Compound ships need a clear outer face for each new weapon.
function installMods(b, parts, place, hx, hy) {
    const n = (id) => (0, exports.rankOf)(b, id);
    let screen = 0, mender = 0;
    for (const mod of b.mods ?? []) {
        if (mod === 'screen') {
            const x = hx * (screen++ ? -.43 : .43);
            for (const sign of [-1, 1]) {
                const p = place('pd', x, sign * hy * .4, sign * Math.PI / 2);
                p.closeDefense = true;
                p.defenseHeat = 0;
            }
        }
        if (mod === 'mender')
            place('repair', hx * (mender++ ? -.16 : .16), 0);
    }
    const live = (0, exports.activePairs)(b);
    for (const pair of live) {
        if (pair.part === 'main') {
            const p = place(b.weapon, hx * .82, 0, 0);
            p.mountHeading = 0;
            p.pairedMount = 'main';
        }
        else if (pair.part === 'shield')
            place('shield', hx * .78, 0).sector = 0;
        else if (pair.part === 'flak') {
            const p = place('flak', hx * .52, hy * .25, 0);
            p.primary = false;
            p.closeDefense = true;
            p.defenseHeat = 0;
            p.pairedMount = 'flak';
        }
        else if (pair.part === 'firecontrol')
            place('firecontrol', hx * .32, hy * .18);
        else if (pair.part === 'heatsink')
            place('heatsink', hx * .31, -hy * .32);
        else if (pair.part === 'thruster')
            place('thruster', -hx * .68, hy * .5);
        else if (pair.part === 'repair')
            place('repair', -hx * .36, hy * .12);
        else if (pair.part === 'capacitor')
            place('capacitor', hx * .5, -hy * .16);
    }
    const bore = n('caliber'), field = n('field'), plate = n('plating'), drive = n('vector'), core = n('dynamo'), deck = n('deck'), relay = n('relay');
    const rails = live.some(p => p.part === 'catapult');
    for (const p of parts) {
        // Each rank adds a controller drawing one more communications unit's load.
        if (relay && p.kind === 'comms')
            p.demand *= 1 + relay;
        if (deck && p.deck) {
            p.deck.activeLimit += deck;
            p.demand *= 1 + .35 * deck;
            if (rails)
                p.deck.cycle *= 2 / 3;
        }
        if (bore && (0, exports.fittedMount)(b, p) && p.weaponScale) {
            p.weaponScale *= 1 + .16 * bore;
            p.demand *= 1 + .3 * bore;
            p.mass *= 1 + .2 * bore;
        }
        if (field && p.kind === 'shield') {
            p.output *= 1 + .4 * field;
            p.demand *= 1 + .25 * field;
        }
        if (plate && p.kind === 'armor') {
            p.hp = p.maxHp = p.maxHp * (1 + .32 * plate);
            p.mass *= 1 + .2 * plate;
        }
        if (drive && (p.kind === 'engine' || p.kind === 'thruster')) {
            p.output *= 1 + .34 * drive;
            p.demand *= 1 + .22 * drive;
            p.mass *= 1 + .07 * drive;
        }
        if (core && p.kind === 'reactor') {
            p.output *= 1 + .32 * core;
            p.mass *= 1 + .22 * core;
        }
    }
}
