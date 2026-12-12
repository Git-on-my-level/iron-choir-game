"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasSecondPick = exports.endingAvailable = exports.crewCost = exports.spareCost = exports.salvage = exports.encounter = exports.chartSites = exports.finished = exports.freshProfile = exports.reason = exports.title = exports.patternName = exports.patterns = exports.endings = exports.signals = exports.kindName = exports.formations = exports.tracks = exports.sectors = void 0;
exports.secondPrice = secondPrice;
exports.startRun = startRun;
exports.offers = offers;
exports.forShip = forShip;
exports.fleetChanges = fleetChanges;
exports.fleetOffers = fleetOffers;
exports.workshop = workshop;
exports.tuning = tuning;
exports.redraw = redraw;
exports.secondChoices = secondChoices;
exports.spares = spares;
exports.readRun = readRun;
exports.command = command;
exports.parseProfile = parseProfile;
exports.sail = sail;
exports.commandSection = commandSection;
exports.endTick = endTick;
exports.receipt = receipt;
/** The chart is a short, replayable log of decisions. Only the adapter below reads a World.
 * Nothing in a save can introduce a hull recipe, evaluate code or replace simulation rules. */
const voyage_encounters_1 = require("./voyage-encounters");
const voyage_fits_1 = require("./voyage-fits");
const hull_mods_1 = require("./hull-mods");
const flight_recorder_1 = require("./flight-recorder");
const math_1 = require("./math");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const simulation_1 = require("./simulation");
exports.sectors = ['Red Wake', 'Glass Sea', 'The Throat'];
exports.tracks = ['pilot', 'admiral'];
exports.formations = {
    spear: 'Flagship leads. Keep light ships behind its armor.',
    line: 'Start abreast. Bring every battery to bear at once.',
    screen: 'Send the escorts ahead. Shelter a long-range flagship.'
};
exports.kindName = {
    hunt: 'Hunt', control: 'Capture', raid: 'Strike', survive: 'Hold out', convoy: 'Escort', guardian: 'Guardian'
};
exports.signals = {
    2: { name: 'A little black box', story: 'It came out of the wreck still warm. Nine holes along the spine. A child on the other end counts them, slowly, in your voice.',
        take: 'Put it to your ear', leave: 'Strip it for wire', pattern: 'choir' },
    4: { name: 'The drowned observatory', story: 'A lens miles wide. No stars behind it, only the floor of a hospital ward. Someone has drawn your ship in the dust.',
        take: 'Look through the glass', leave: 'Salvage the silver', pattern: 'lance' },
    7: { name: 'The hollow diver', story: 'The suit swims to your airlock. There is no one inside. Its throat is a tiny copy of the sea you just crossed.',
        take: 'Let it sing', leave: 'Cut the tether', pattern: 'spore' }
};
exports.endings = {
    warn: { name: 'Nine years early', choice: 'Send the warning', story: 'You wire the distress call into the oldest bone in the room. Nine years away, your younger hands reach for the receiver. This time you include a map.' },
    sever: { name: 'A quiet sky', choice: 'Sever the line', story: 'The singing stops. Past the last reef something enormous rolls over in its sleep. At home, an empty frequency is given your name.' },
    open: { name: 'The tenth voice', choice: 'Answer in harmony', story: 'The three notes make a door. Behind it are all the ships that never answered. For the first time in nine years the rescue channel is full of ordinary voices.' }
};
exports.patterns = {
    kite: 'Win your first fight as Pilot.', flint: 'Break the Facet as Pilot.',
    procession: 'Win your first fight as Admiral.', shoal: 'Break the Facet as Admiral.',
    votive: 'Finish a Pilot voyage.', vigil: 'Finish an Admiral voyage.',
    furnace: 'Take the more dangerous fork and win.', choir: 'Listen to the black box.',
    lance: 'Look through the drowned lens.', sabot: 'Capture a relay.',
    bell: 'Defeat Old Iron.', spore: 'Hear the hollow diver sing.', bombers: 'Bring a courier through.', gnath: 'Reach the Throat as Admiral.'
};
const patternName = (id) => voyage_fits_1.starters.find(s => s.id === id)?.name ?? voyage_fits_1.upgrades.find(u => u.id === id)?.name ?? voyage_fits_1.enhancements.find(u => u.id === id)?.name ?? voyage_fits_1.fleetPackages.find(u => u.id === id)?.name ?? id;
exports.patternName = patternName;
const title = (m) => m === 'pilot' ? 'Pilot' : 'Admiral';
exports.title = title;
exports.reason = {
    clear: 'Passage secured', adrift: 'Your ship went dark', lost: 'The fleet fell silent', clock: 'The passage closed',
    cargo: 'The courier lost its vault', relay: 'The enemy took the ring', tender: 'Lastlight’s core went dark',
    disarmed: 'No working weapons left', scuttled: 'You broke off the voyage'
};
const freshProfile = () => ({ version: 1, patterns: [], endings: [], runs: {}, records: [], victories: 0, defeats: 0, cleared: 0 });
exports.freshProfile = freshProfile;
const finished = (r) => r.phase === 'won' || r.phase === 'lost';
exports.finished = finished;
const chartSites = (r, depth = r.depth) => (0, voyage_encounters_1.encounters)(r.mode, r.seed, depth, (0, exports.endingAvailable)(r, 'open'));
exports.chartSites = chartSites;
const encounter = (r) => (0, exports.chartSites)(r)[r.path[r.depth]];
exports.encounter = encounter;
const salvage = (e) => e.risk === 1 ? 1 : e.risk === 2 ? 2 : 3;
exports.salvage = salvage;
exports.spareCost = 3;
// A rescued crew can help the flagship's engineers with a single upgrade.
// Both orders cost the same. Ordinary refit pairs keep their original price.
exports.crewCost = 1;
function secondPrice(r, pick) {
    const first = r.last?.fitted?.[0]?.pick;
    return first && (first.mod && pick.recruit || first.recruit && pick.mod) ? exports.crewCost : exports.spareCost;
}
const endingAvailable = (r, id) => id !== 'open' || r.signals.filter(Boolean).length === 3;
exports.endingAvailable = endingAvailable;
const check = (ok) => { if (!ok)
    throw Error('Invalid voyage record.'); };
const int = (v, high, low = 0) => Number.isInteger(v) && v >= low && v <= high;
const has = (set, v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(set, v);
const prefix = (xs, max, all) => Array.isArray(xs) && xs.length <= max && new Set(xs).size === xs.length && xs.every(x => typeof x === 'string' && all(x));
function startRun(p, id, seed) {
    const starter = voyage_fits_1.starters.find(s => s.id === id);
    if (!starter || !int(seed, 0xffffffff) || (has(exports.patterns, id) && !p.patterns.includes(id)))
        throw Error('Unavailable departure.');
    const mode = starter.mode;
    const prev = readRun(p, mode);
    if (prev && !(0, exports.finished)(prev))
        throw Error('Voyage already underway.');
    return { ...p, last: mode, runs: { ...p.runs, [mode]: { starter: id, seed, known: [...p.patterns], orders: [] } } };
}
function learn(r, id) {
    if (!r.known.includes(id)) {
        r.known.push(id);
        r.unlocks.push(id);
        if (r.last)
            r.last.gains.push(id);
    }
}
// One combat option, one systems option, one wild berth. The two modes can
// discover each other's patterns, but a discovery never changes a pending hand.
function offers(r) {
    if (r.phase !== 'draft')
        return [];
    const available = voyage_fits_1.upgrades.filter(x => (!x.rare || r.known.includes(x.id)) && (0, voyage_fits_1.canFit)(r.mode, r.fleet, x, r.picks));
    const salt = (r.seed ^ Math.imul(r.depth, 0x7f4a7c15) ^ Math.imul(r.path[r.depth - 1] + 1, 0x3087e1a3)) >>> 0;
    const rank = (u) => (0, math_1.hash)(salt + Math.imul(voyage_fits_1.upgrades.indexOf(u) + 1, 0x9e3779b1));
    const pool = available.sort((a, b) => rank(a) - rank(b));
    let hand = [];
    for (let cycle = 0; cycle <= r.rerolls; cycle++) {
        hand = [];
        const take = (predicate) => {
            const at = pool.findIndex(predicate);
            if (at !== -1)
                hand.push(...pool.splice(at, 1));
        };
        if (!cycle && r.last?.gains.length)
            take(x => r.last.gains.includes(x.id));
        if (r.mode === 'admiral' && (r.fleet.length < 3 || (r.depth + cycle) % 2 === 1) && !hand.some(x => x.recruit))
            take(x => !!x.recruit);
        if (!hand.some(x => x.group === 'battery'))
            take(x => x.group === 'battery');
        if (hand.length < 3)
            take(x => x.group !== 'battery' && !x.recruit && !hand.some(c => c.group === x.group));
        if (hand.length < 3)
            take(x => !hand.some(c => c.group === x.group));
        while (hand.length < 3 && pool.length)
            take(() => true);
    }
    return hand;
}
// A yard view moves the selected ship and its wear together. It never changes command.
function forShip(r, index) {
    check(int(index, r.fleet.length - 1) && (index === 0 || r.mode === 'admiral'));
    const first = (xs) => [xs[index], ...xs.slice(0, index), ...xs.slice(index + 1)];
    return { ...r, fleet: first(r.fleet), armor: first(r.armor) };
}
function fleetChanges(r, pick) {
    const mod = pick.fleetMod;
    if (r.mode !== 'admiral' || !mod)
        return [];
    return r.fleet.flatMap((before, index) => {
        const job = (0, voyage_fits_1.nextUpgrade)(before, mod);
        return job ? [{ index, before, ship: (0, voyage_fits_1.fit)(r.mode, [before], job)[0] }] : [];
    });
}
function fleetOffers(r) {
    if (r.mode !== 'admiral' || r.phase !== 'draft')
        return [];
    const salt = (r.seed ^ Math.imul(r.depth, 0x9e3779b1) ^ Math.imul(r.path[r.depth - 1] + 1, 0x632be5ab)) >>> 0;
    const rotate = (pool, stride) => {
        const start = (Math.floor((0, math_1.hash)(salt) * pool.length) + r.rerolls * stride) % Math.max(1, pool.length);
        return [...pool.slice(start), ...pool.slice(0, start)];
    };
    const jobs = rotate(voyage_fits_1.fleetPackages.filter(u => r.fleet.filter(b => (0, voyage_fits_1.nextUpgrade)(b, u.fleetMod)).length >= 2), 2);
    const crew = rotate(voyage_fits_1.upgrades.filter(u => u.recruit && (!u.rare || r.known.includes(u.id)) && (0, voyage_fits_1.canFit)(r.mode, r.fleet, u, r.picks)), 1);
    const recruit = offers(r).find(u => u.recruit) ?? crew[0];
    return [jobs[0], recruit, jobs[1] ?? crew.find(u => u !== recruit)].filter(Boolean);
}
// Upgrades use their own seeded deck so even mid-draft 1.0 saves keep their
// refits. Salvaging a workshop job consumes that wreck's only upgrade.
function workshop(r) { return workshopCards(r, false); }
function workshopCards(r, preview) {
    const b = r.fleet[0];
    if (!b)
        return [];
    const forHull = (ids) => ids.flatMap(id => (0, voyage_fits_1.nextUpgrade)(b, id) ?? []);
    if (r.phase === 'route')
        return forHull(r.workshop);
    if (r.phase !== 'draft')
        return [];
    const salt = (r.seed ^ Math.imul(r.depth, 0x4f1bbcdc) ^ Math.imul(r.path[r.depth - 1] + 1, 0x632be5ab)) >>> 0;
    const rank = (m) => (0, math_1.hash)(salt + Math.imul(1 + hull_mods_1.modKinds.indexOf(m), 0x9e3779b1));
    const deck = hull_mods_1.modKinds.filter(m => m !== 'relay' && (!preview || m !== 'deck')).sort((a, b) => rank(a) - rank(b));
    // The first win teaches the trade between the current battery, defenses
    // and a third system. Redraws cycle past the previous three options.
    if (r.depth === 1) {
        const opening = !preview && b.utility === 'carrier' ? ['deck', 'caliber'] : ['caliber', 'field'];
        deck.sort((a, b) => Number(opening[0] === b) - Number(opening[0] === a) || Number(opening[1] === b) - Number(opening[1] === a));
    }
    // Allow players to pursue a pairing rather than hoping for lucky rolls.
    const ready = (id) => !b.mods?.includes(id) && hull_mods_1.pairs.some(p => (0, hull_mods_1.supportsPair)(b, p) &&
        ((p.a === id && b.mods?.includes(p.b)) || (p.b === id && b.mods?.includes(p.a))));
    deck.sort((a, b) => Number(ready(b)) - Number(ready(a)));
    // After the first pair of upgrades, make room to buy back power headroom.
    if (!preview && (b.mods?.length ?? 0) >= 2 && !b.mods?.includes('dynamo'))
        deck.sort((a, b) => Number(b === 'dynamo') - Number(a === 'dynamo'));
    const cards = forHull(deck);
    const start = cards.length > 3 ? (3 * r.rerolls) % cards.length : 0;
    return [...cards.slice(start), ...cards.slice(0, start)].slice(0, 3);
}
// The radio can be tuned at any wreck. Keep it outside the seeded rolls
// so old voyage journals and redraws still produce their original hands.
function tuning(r) {
    if (!r.fleet.length || !(r.phase === 'draft' || (r.phase === 'route' && r.workshop.length)))
        return [];
    const job = (0, voyage_fits_1.nextUpgrade)(r.fleet[0], 'relay');
    return job ? [job] : [];
}
function redraw(r) {
    const next = { ...r, rerolls: r.rerolls + 1 }, jobs = workshop(r);
    const upgradesChange = workshop(next).some(u => !jobs.includes(u));
    const refits = offers(next);
    return { allowed: r.phase === 'draft' && r.rerolls < 2 && r.scrap >= 1 && (refits.length >= 2 || upgradesChange),
        label: upgradesChange ? (refits.length || offers(r).length ? 'Redraw both' : 'Redraw upgrades') : 'Redraw refits' };
}
function secondChoices(r, index) {
    if (r.phase !== 'route' || !r.last?.fitted?.length)
        return [];
    const view = forShip(r, index);
    return [...spares(view), ...workshop(view), ...tuning(view)].filter(u => !index || !u.recruit);
}
const hasSecondPick = (r) => r.fleet.some((_, i) => secondChoices(r, i).length > 0);
exports.hasSecondPick = hasSecondPick;
// The second fitting comes from the same wreck. A change of flagship can
// make an item fit, but cannot conjure another card or restore a sold berth.
function spares(r) {
    if (r.phase !== 'route')
        return [];
    return r.spares.flatMap(id => {
        const u = voyage_fits_1.upgrades.find(item => item.id === id);
        return u && (0, voyage_fits_1.canFit)(r.mode, r.fleet, u, r.picks) ? [u] : [];
    });
}
function install(r, pick, index) {
    var _a;
    const before = r.fleet[index];
    if (pick.recruit) {
        r.fleet = (0, voyage_fits_1.fit)(r.mode, r.fleet, pick);
        r.armor.push(100);
    }
    else
        r.fleet[index] = (0, voyage_fits_1.fit)(r.mode, [before], pick)[0];
    r.picks.push(pick.id);
    // Rebuilt from the order journal. No recipe or derived rating enters the save.
    ((_a = r.last).fitted ?? (_a.fitted = [])).push({ before, ship: r.fleet[pick.recruit ? r.fleet.length - 1 : index], pick });
}
function update(r, a, savedJob) {
    check(a && typeof a === 'object' && !(0, exports.finished)(r));
    const chart = r.phase === 'route', draft = r.phase === 'draft';
    switch (a.type) {
        case 'launch': {
            check(chart && has(exports.formations, a.formation) && (r.mode === 'admiral' || a.formation === 'spear'));
            check(int(a.fork, (0, voyage_encounters_1.encounters)(r.mode, r.seed, r.depth).length - 1));
            r.spares = [];
            r.workshop = [];
            r.path.push(a.fork);
            r.formation = a.formation;
            r.phase = 'deployed';
            break;
        }
        case 'abandon': {
            check(r.phase !== 'choice');
            r.phase = 'lost';
            r.cause = 'scuttled';
            break;
        }
        case 'result': {
            check(r.phase === 'deployed');
            const target = (0, exports.encounter)(r);
            check(int(a.ticks, target.deadline * 30 + 1, 1) && has(exports.reason, a.cause) && a.cause !== 'scuttled');
            check(Array.isArray(a.plates) && a.plates.length === r.fleet.length && a.plates.every(hp => hp === 0 || int(hp, 100, 40)));
            const lost = r.fleet.filter((_, i) => !a.plates[i]).map(s => s.name);
            r.last = { encounter: target, ticks: a.ticks, gains: [], lost, bounty: a.cause === 'clear' ? (0, exports.salvage)(target) : 0 };
            if (a.log !== undefined) {
                const log = a.log;
                check(log && int(log.index, r.fleet.length - 1) && (a.plates[log.index] === 0 || a.cause === 'disarmed') && a.cause !== 'clear' &&
                    Array.isArray(log.rows) && log.rows.length >= 1 && log.rows.length <= 6);
                let tick = 0;
                for (const row of log.rows) {
                    check(row && int(row.tick, a.ticks, tick) && flight_recorder_1.INCIDENT_KINDS.includes(row.kind) && Number.isFinite(row.damage) &&
                        row.damage > 0 && row.damage <= 1e10 && prefix(row.lost, flight_recorder_1.CRITICAL_PARTS.length, k => flight_recorder_1.CRITICAL_PARTS.some(id => id === k)));
                    tick = row.tick;
                }
                r.last.log = { ship: r.fleet[log.index], rows: log.rows };
            }
            r.ticks += a.ticks;
            r.lost.push(...lost);
            r.cause = a.cause;
            r.fleet = r.fleet.filter((_, i) => a.plates[i] > 0);
            r.armor = a.plates.filter(Boolean);
            if (a.cause !== 'clear') {
                r.phase = 'lost';
                break;
            }
            check(r.fleet.length > 0);
            r.depth++;
            r.scrap += (0, exports.salvage)(target);
            r.rerolls = 0;
            if (r.depth === 1)
                learn(r, r.mode === 'pilot' ? 'kite' : 'procession');
            if (target.kind === 'control')
                learn(r, 'sabot');
            if (target.kind === 'convoy')
                learn(r, 'bombers');
            if (r.path[r.depth - 1] === 1)
                learn(r, 'furnace');
            if (r.depth === 3)
                learn(r, 'bell');
            if (r.depth === 6) {
                learn(r, r.mode === 'pilot' ? 'flint' : 'shoal');
                if (r.mode === 'admiral')
                    learn(r, 'gnath');
            }
            r.phase = r.depth === 9 ? 'choice' : exports.signals[r.depth] ? 'signal' : 'draft';
            break;
        }
        case 'repair':
            check((chart || draft) && int(a.index, r.fleet.length - 1) && r.armor[a.index] < 100 && r.scrap >= 2);
            r.scrap -= 2;
            r.armor[a.index] = 100;
            break;
        case 'lead': {
            check((chart || draft) && r.mode === 'admiral' && int(a.index, r.fleet.length - 1, 1));
            r.fleet.unshift(r.fleet.splice(a.index, 1)[0]);
            r.armor.unshift(r.armor.splice(a.index, 1)[0]);
            break;
        }
        case 'signal': {
            check(r.phase === 'signal' && typeof a.listen === 'boolean');
            r.signals.push(a.listen);
            if (a.listen)
                learn(r, exports.signals[r.depth].pattern);
            else {
                r.scrap += 2;
                // Journal replay recreates the receipt even after repairs or a change of command.
                r.last.signalArmor = r.armor.map((before, i) => ({ name: r.fleet[i].name, before, after: Math.min(100, before + 20) }));
                r.armor = r.last.signalArmor.map(row => row.after);
            }
            r.phase = 'draft';
            break;
        }
        case 'reroll':
            check(redraw(r).allowed);
            r.rerolls++;
            r.scrap--;
            break;
        case 'draft': {
            check(draft);
            if (a.id === 'scrap') {
                check(a.index === undefined);
                r.scrap += 2;
            }
            else {
                const index = a.index === undefined ? 0 : a.index;
                const view = forShip(r, index), hand = offers(view), current = workshop(view);
                // Only unindexed legacy journals can request the seven-job preview.
                const legacy = savedJob && savedJob !== 'relay' && !current.some(u => u.mod === savedJob) &&
                    (hand.some(u => u.id === a.id) || voyage_fits_1.enhancements.some(u => u.id === a.id));
                const jobs = legacy ? workshopCards(view, true) : current;
                const pick = [...hand, ...jobs, ...tuning(view)].find(u => u.id === a.id) ?? fleetOffers(r).find(u => u.id === a.id);
                if (!pick)
                    throw Error('That salvage was not recovered.');
                if (pick.recruit || pick.fleetMod)
                    check(a.index === undefined);
                if (pick.fleetMod) {
                    const changes = fleetChanges(r, pick);
                    check(changes.length >= 2);
                    for (const change of changes)
                        r.fleet[change.index] = change.ship;
                    r.last.fitted = changes.map(({ before, ship }) => ({ before, ship, pick }));
                    r.picks.push(pick.id);
                    r.spares = [];
                    r.workshop = [];
                }
                else {
                    r.spares = hand.filter(u => u !== pick).map(u => u.id);
                    r.workshop = pick.mod ? [] : jobs.map(u => u.mod);
                    install(r, pick, index);
                }
            }
            r.phase = 'route';
            break;
        }
        case 'buy': {
            check(chart);
            const index = a.index === undefined ? 0 : a.index;
            const pick = secondChoices(r, index).find(u => u.id === a.id);
            if (!pick || r.scrap < secondPrice(r, pick))
                throw Error('Spare fitting unavailable.');
            if (pick.recruit)
                check(a.index === undefined);
            r.scrap -= secondPrice(r, pick);
            install(r, pick, index);
            r.spares = [];
            r.workshop = [];
            break;
        }
        case 'ending':
            check(r.phase === 'choice' && has(exports.endings, a.id) && (0, exports.endingAvailable)(r, a.id));
            learn(r, r.mode === 'pilot' ? 'votive' : 'vigil');
            r.ending = a.id;
            r.phase = 'won';
            break;
        default: throw Error('Unknown voyage order.');
    }
}
function readRun(p, mode) {
    const t = p.runs[mode];
    if (t === undefined)
        return;
    const s = voyage_fits_1.starters.find(s => s.mode === mode && s.id === t.starter);
    if (!s || !int(t.seed, 0xffffffff) || !prefix(t.known, Object.keys(exports.patterns).length, id => p.patterns.includes(id)) ||
        (has(exports.patterns, s.id) && !t.known.includes(s.id)) || !Array.isArray(t.orders) || t.orders.length > 384)
        throw Error('Unknown voyage.');
    const r = { starter: s, mode, seed: t.seed, fleet: s.fleet.map(b => ({ ...b })), armor: s.fleet.map(() => 100), formation: 'spear',
        phase: 'route', depth: 0, scrap: 1, rerolls: 0, picks: [], spares: [], workshop: [], signals: [], unlocks: [], known: [...t.known], path: [], lost: [], ticks: 0, cause: 'clear' };
    // A paid job comes from the hand at the original draft, even after a
    // promotion. Restore that hand before replaying intervening orders.
    for (const [i, a] of t.orders.entries()) {
        let savedJob;
        if (a?.type === 'draft' && a.index === undefined) {
            let pick = a;
            if (!voyage_fits_1.enhancements.some(u => u.id === a.id))
                pick = t.orders.slice(i + 1).find(o => o?.type === 'buy' || o?.type === 'launch');
            if ((pick?.type === 'buy' || pick?.type === 'draft') && pick.index === undefined) {
                const id = pick.id;
                savedJob = voyage_fits_1.enhancements.find(u => u.id === id)?.mod;
            }
        }
        update(r, a, savedJob);
    }
    return r;
}
function command(p, mode, a) {
    const r = readRun(p, mode), t = p.runs[mode];
    if (!r || !t)
        throw Error('No voyage.');
    // A change of flagship is a selection, not a new roll. Store only the
    // net permutations actually needed for that particular pause.
    let orders = t.orders.concat(a);
    if (a.type === 'lead') {
        let base = t.orders.length;
        while (base && t.orders[base - 1].type === 'lead')
            base--;
        const prior = readRun({ ...p, runs: { [mode]: { ...t, orders: t.orders.slice(0, base) } } }, mode);
        const fleet = prior.fleet;
        update(r, a);
        orders = t.orders.slice(0, base);
        // Ships in the longest already ordered suffix need no promotions.
        let head = r.fleet.length;
        for (let i = fleet.length - 1; i >= 0 && head; i--)
            if (fleet[i].name === r.fleet[head - 1].name)
                head--;
        for (const b of r.fleet.slice(0, head).reverse()) {
            const index = fleet.findIndex(item => item.name === b.name);
            if (index > 0) {
                orders.push({ type: 'lead', index });
                fleet.unshift(fleet.splice(index, 1)[0]);
            }
        }
    }
    else
        update(r, a);
    const next = { ...p, last: mode, runs: { ...p.runs, [mode]: { ...t, orders } },
        patterns: [...new Set([...p.patterns, ...r.unlocks])] };
    if (a.type === 'result' && a.cause === 'clear')
        next.cleared++;
    if ((0, exports.finished)(r)) {
        if (r.ending) {
            next.victories++;
            next.endings = [...new Set([...p.endings, r.ending])];
        }
        else
            next.defeats++;
        const entry = { starter: r.starter.id, seed: r.seed, cleared: r.depth, ticks: r.ticks, ...(r.ending ? { ending: r.ending } : {}), cause: r.cause, build: r.picks, losses: r.lost };
        next.records = [entry, ...p.records].slice(0, 12);
    }
    return next;
}
function parseProfile(raw) {
    check(typeof raw === 'string' && raw.length > 0 && raw.length <= 160000);
    const p = JSON.parse(raw);
    check(p && p.version === 1 && p.runs && typeof p.runs === 'object' && !Array.isArray(p.runs) && Object.keys(p.runs).every(k => exports.tracks.includes(k)));
    check(prefix(p.patterns, Object.keys(exports.patterns).length, id => has(exports.patterns, id)) && prefix(p.endings, 3, id => has(exports.endings, id)));
    check([p.victories, p.defeats, p.cleared].every(i => int(i, 99999999)) && (p.last === undefined || (exports.tracks.includes(p.last) && p.runs[p.last])));
    check(Array.isArray(p.records) && p.records.length <= 12);
    const names = voyage_fits_1.starters.flatMap(s => s.fleet.map(b => b.name)).concat(voyage_fits_1.upgrades.filter(u => u.recruit).map(u => u.recruit.name));
    for (const e of p.records) {
        check(voyage_fits_1.starters.some(s => s.id === e.starter) && int(e.seed, 0xffffffff) && int(e.cleared, 9) && int(e.ticks, 9 * 120 * 30 + 9) && has(exports.reason, e.cause));
        check(e.ending !== undefined ? has(exports.endings, e.ending) && e.cleared === 9 && e.cause === 'clear' : e.cause !== 'clear');
        // Ranks can repeat across ships. Only a fleet package consumes both picks at a wreck.
        check(Array.isArray(e.build) && e.build.length <= 16 && prefix(e.losses, 9, id => names.includes(id)));
        const packages = e.build.filter(id => voyage_fits_1.fleetPackages.some(u => u.id === id));
        if (packages.length)
            check(voyage_fits_1.starters.some(s => s.id === e.starter && s.mode === 'admiral') && e.build.length + packages.length <= 16);
        const singles = e.build.filter(id => !voyage_fits_1.enhancements.some(u => u.id === id) && !packages.includes(id));
        check(prefix(singles, 16, id => voyage_fits_1.upgrades.some(u => u.id === id)));
    }
    for (const m of exports.tracks) {
        const run = readRun(p, m);
        if (run)
            check(run.unlocks.every(id => p.patterns.includes(id)) && (!run.ending || p.endings.includes(run.ending)));
    }
    return p;
}
// In port the crew salvages the remaining armor and spreads it over the new
// shape. All other modules are rebuilt. A missing powered core costs the ship.
function sail(r) {
    if (r.phase !== 'deployed')
        throw Error('No deployment.');
    const { world, roots } = (0, voyage_encounters_1.buildEncounter)(r.mode, r.seed, r.depth, r.path[r.depth], r.fleet, r.formation, (0, exports.endingAvailable)(r, 'open'));
    const plates = roots.map((id, i) => {
        const ship = world.ships.find(s => s.id === id);
        const armor = ship.parts.filter(p => p.kind === 'armor');
        if (r.armor[i] < 100) {
            const { damageTaken, lastHullDamage, hitFlash } = ship;
            for (const p of armor)
                (0, ships_1.damagePart)(world, ship, p, p.maxHp * (1 - r.armor[i] / 100));
            Object.assign(ship, { damageTaken, lastHullDamage, hitFlash });
            (0, ships_1.resolvePower)(ship, 0);
        }
        return armor.reduce((n, p) => n + p.maxHp, 0);
    });
    (0, observation_1.refreshSensors)(world);
    (0, flight_recorder_1.startRecorder)(world, roots);
    return { world, roots, plates, site: (0, exports.encounter)(r), mode: r.mode };
}
// A ship can split along the bus with the reactor in the smaller section.
// Keep one command and one repair bill per original ship. Stay aboard the
// main body until it goes dark, then follow the largest working section.
function commandSection(world, root) {
    let survivor;
    for (const s of world.ships) {
        if (s.root !== root || s.neutral || s.team !== 0 || s.sortie || !s.parts.length)
            continue;
        if (!(s.morphology ? s.cap.brains : s.cap.generation > 0 || s.cap.stored > 0))
            continue;
        if (!(s.cap.engines || s.cap.armed || (0, simulation_1.combatPower)(s) > 0))
            continue;
        if (s.id === root)
            return s;
        if (!survivor || s.cap.mass > survivor.cap.mass)
            survivor = s;
    }
    return survivor;
}
function endTick(d) {
    const w = d.world;
    (0, voyage_encounters_1.finishEncounter)(w, d.site);
    // Auxiliary craft, courier and Lastlight are never replacement flagships.
    let command;
    for (const id of d.roots) {
        const survivor = commandSection(w, id);
        if (!survivor)
            (0, flight_recorder_1.sealIncidents)(w, id);
        else {
            (0, flight_recorder_1.recordPeak)(w, survivor);
            command ?? (command = survivor);
        }
    }
    if (command)
        return command;
    if (!w.ended || w.winner === 0)
        (0, ships_1.event)(w, 'system', 'No command ship remains.', 0);
    w.ended = true;
    w.winner = 1;
    if (w.objective)
        w.objective.outcome = 'failure';
}
function receipt(d) {
    const w = d.world;
    if (!w.ended || !w.tick)
        throw Error('Battle in progress.');
    const plates = d.roots.map((id, i) => {
        if (!commandSection(w, id))
            return 0;
        if (!d.plates[i])
            return 100;
        let hp = 0;
        for (const s of w.ships)
            if (s.root === id)
                for (const p of s.parts)
                    if (p.kind === 'armor')
                        hp += Math.max(0, p.hp);
        return Math.min(100, Math.max(40, Math.round(100 * hp / d.plates[i])));
    });
    const cause = w.winner === 0 && plates.some(Boolean) ? 'clear' : !plates.some(Boolean) ? d.mode === 'pilot' ? 'adrift' : 'lost' :
        w.time >= d.site.deadline ? 'clock' : d.site.kind === 'convoy' ? 'cargo' : d.site.kind === 'control' ? 'relay' : d.site.kind === 'survive' ? 'tender' :
            !w.ships.some(s => s.team === 0 && (0, simulation_1.combatPower)(s) > 0) ? 'disarmed' : d.mode === 'pilot' ? 'adrift' : 'lost';
    let log;
    if (cause !== 'clear')
        for (const [index, root] of d.roots.entries()) {
            if (plates[index] && cause !== 'disarmed')
                continue;
            const rows = (0, flight_recorder_1.finalIncidents)(w, root);
            if (rows.length && (!log || rows[rows.length - 1].tick > log.rows[log.rows.length - 1].tick))
                log = { index, rows };
        }
    return { type: 'result', ticks: w.tick, plates, cause, ...(log ? { log } : {}) };
}
