"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newPair = exports.activePairs = exports.supportsPair = exports.pairs = exports.fittedMount = exports.maxRank = exports.rankOf = exports.modKinds = void 0;
exports.validateMods = validateMods;
exports.installMods = installMods;
exports.modKinds = ['caliber', 'field', 'plating', 'vector', 'screen', 'mender', 'dynamo', 'deck', 'relay'];
const rankOf = (b, id) => b.mods?.filter(m => m === id).length ?? 0;
exports.rankOf = rankOf;
exports.maxRank = 2;
// A dual-purpose ship can have several independent primary banks. Its
// manual special and bore upgrades belong to the one the player fitted.
const fittedMount = (b, p) => !!p.primary && !p.supportMount && p.kind === b.weapon;
exports.fittedMount = fittedMount;
// The first three pairs add destructible mounts. Launch rails work on each
// live deck. Replacing a host system leaves its upgrades dormant.
exports.pairs = [
    { a: 'caliber', b: 'vector', part: 'main', label: 'Extra bow mount', benefit: 'Fire one more main gun straight ahead' },
    { a: 'field', b: 'plating', part: 'shield', label: 'Bow shield', benefit: 'Double up on forward emitters' },
    { a: 'screen', b: 'mender', part: 'flak', label: 'Flak turret', benefit: 'Intercept volleys and fire on nearby ships' },
    { a: 'deck', b: 'dynamo', part: 'catapult', label: 'Launch rails', benefit: 'Cut deck cycle time by a third' }
];
const supportsPair = (b, p) => (p.part !== 'shield' || b.defense === 'shield') && (p.part !== 'catapult' || b.utility === 'carrier');
exports.supportsPair = supportsPair;
const activePairs = (b) => exports.pairs.filter(p => b.mods?.includes(p.a) && b.mods.includes(p.b) && (0, exports.supportsPair)(b, p));
exports.activePairs = activePairs;
const newPair = (before, after) => (0, exports.activePairs)(after).find(p => !(0, exports.activePairs)(before).includes(p));
exports.newPair = newPair;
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
