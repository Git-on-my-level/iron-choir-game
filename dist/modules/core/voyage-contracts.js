"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contracts = void 0;
exports.eligibleContracts = eligibleContracts;
exports.contractOffers = contractOffers;
exports.contractFleet = contractFleet;
exports.advanceContract = advanceContract;
/** Departure jobs grant ordinary fittings. Only the voyage journal pays a completed job. */
const math_1 = require("./math");
const voyage_fits_1 = require("./voyage-fits");
exports.contracts = [
    { id: 'salvage', name: 'Lost and found', client: 'Magpie Salvage',
        quote: 'Our freight keeps falling off the tug. Finders get a share.',
        goal: 'Win 2 fights after collecting a cache in each.', target: 2, start: 'vector', reward: 'caliber' },
    { id: 'hazard', name: 'Double fare', client: 'Redline Express',
        quote: 'The long way round is lovely. Our ice cream will melt.',
        goal: 'Take the riskier route at 2 forks and win both fights.', target: 2, start: 'caliber', reward: 'vector' },
    { id: 'survey', name: 'Both sides', client: 'Two Rivers Charts',
        quote: 'The last surveyor drew half a map and folded it over.',
        goal: 'At forks, win a repair route and a riskier route.', target: 2, start: 'screen', reward: 'mender' },
    { id: 'yard', name: 'Shop local', client: 'Rivet Street Union',
        quote: 'Every second job keeps a second shift on the clock.',
        goal: 'Buy a second pick at 2 different wrecks.', target: 2, start: 'mender', reward: 'screen' },
    { id: 'clean', name: 'Fresh paint', client: 'Bluebird Enamel',
        quote: 'We need a picture for the tin. Try to keep the shine.',
        goal: 'Win twice with every ship at or above its starting armor.', target: 2, start: 'field', reward: 'plating' },
    { id: 'reserve', name: 'Rainy day', client: 'Ballast Mutual',
        quote: 'Carry a little extra. The sea has a long memory.',
        goal: 'Win 2 fights with at least 4 scrap at launch.', target: 2, start: 'plating', reward: 'field' },
    { id: 'shelter', name: 'Handle with care', client: 'Porcelain Freight',
        quote: 'We count the cups before and after every crossing.',
        goal: 'Win 2 repair routes with every ship at 80% armor or more before docking.', target: 2, start: 'mender', reward: 'screen' },
    { id: 'courier', name: 'Special collection', client: 'After Hours Mail',
        quote: 'One box. Wrong side of the channel. Double postage.',
        goal: 'Take the riskier route at a fork, collect a cache and win.', target: 1, start: 'caliber', reward: 'vector' },
    { id: 'formation', name: 'Dress rehearsal', client: 'Jubilee Parade Co.',
        quote: 'Line up for the portrait. Then spread out for the crowd.',
        goal: 'Win in Line formation, then win in Screen.', target: 2, start: 'screen', reward: 'mender' },
    { id: 'crew', name: 'Room for one more', client: 'Berth Four Ferries',
        quote: 'The band needs a fourth ship. The drummer insists.',
        goal: 'Win 2 fights with at least 4 ships surviving.', target: 2, start: 'vector', reward: 'caliber' },
    { id: 'carrier', name: 'Flight school', client: 'Skylark Academy',
        quote: 'Give the cadets somewhere to land. We’ll grade the rest.',
        goal: 'Win 2 fights with a carrier among the survivors.', target: 2, start: 'deck', reward: 'dynamo' },
    { id: 'airmail', name: 'Return to sender', client: 'Kestrel Air Post',
        quote: 'Our pilots lost the mailbag. Please be discreet.',
        goal: 'Collect a cache and win with a carrier surviving.', target: 1, start: 'dynamo', reward: 'deck' }
];
function eligibleContracts(starter) {
    // A contract must be capable of completing a real pair on the same hull.
    return exports.contracts.filter(c => (starter.mode === 'admiral' || (c.id !== 'formation' && c.id !== 'crew')) &&
        starter.fleet.some(b => (0, voyage_fits_1.nextUpgrade)(b, c.start) && (0, voyage_fits_1.nextUpgrade)(b, c.reward)));
}
function contractOffers(starter, seed) {
    const available = eligibleContracts(starter);
    let salt = seed;
    for (const ch of starter.id)
        salt = Math.imul(salt ^ ch.charCodeAt(0), 0x01000193);
    const rank = (c) => (0, math_1.hash)(salt ^ Math.imul(exports.contracts.indexOf(c) + 1, 0x9e3779b1));
    available.sort((a, b) => rank(a) - rank(b));
    // Keep one flight-deck job in a carrier hand. Prefer different pairs,
    // then fill a shieldless hull's third slot with a different starting part.
    const flight = available.find(c => c.start === 'deck' || c.reward === 'deck');
    const hand = flight ? [flight] : [];
    for (const distinctPairs of [true, false])
        for (const c of available) {
            if (hand.some(h => h.start === c.start || distinctPairs && h.reward === c.start))
                continue;
            hand.push(c);
            if (hand.length === 3)
                return hand;
        }
    return hand;
}
function contractFleet(fleet, mod) {
    return fleet.map(b => {
        const job = (0, voyage_fits_1.nextUpgrade)(b, mod);
        return job ? (0, voyage_fits_1.fit)('admiral', [b], job)[0] : b;
    });
}
// Evaluate against the state before the order. The caller commits this value
// only after validating and applying the order, including its price and target.
function advanceContract(c, r, a) {
    const n = r.progress ?? 0;
    if (n >= c.target)
        return c.target;
    if (c.id === 'yard') {
        const fitted = r.last?.fitted;
        return a.type === 'buy' && r.phase === 'route' && fitted?.length === 1 && !fitted[0].pick.fleetMod ? n + 1 : n;
    }
    if (a.type !== 'result' || r.phase !== 'deployed' || a.cause !== 'clear')
        return n;
    const fork = r.path[r.depth], ordinary = r.depth % 3 !== 2;
    const cache = ordinary && !!a.recovery;
    const carrier = r.fleet.some((b, i) => b.utility === 'carrier' && a.plates[i] > 0);
    switch (c.id) {
        case 'salvage': return n + Number(cache);
        case 'hazard': return n + Number(fork === 1);
        case 'survey': return ordinary ? new Set(r.path.filter((_, i) => i % 3 !== 2)).size : n;
        case 'clean': return n + Number(a.plates.every((hp, i) => hp > 0 && hp >= r.armor[i]));
        case 'reserve': return n + Number(r.scrap >= 4);
        case 'shelter': return n + Number(ordinary && fork === 0 && a.plates.every(hp => hp >= 80));
        case 'courier': return n + Number(cache && fork === 1);
        case 'formation': return n + Number(r.formation === (n ? 'screen' : 'line'));
        case 'crew': return n + Number(a.plates.filter(Boolean).length >= 4);
        case 'carrier': return n + Number(carrier);
        case 'airmail': return n + Number(cache && carrier);
        default: return n;
    }
}
