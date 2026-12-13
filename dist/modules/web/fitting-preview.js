"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trial = trial;
exports.bestChange = bestChange;
exports.performanceRows = performanceRows;
exports.voyageGains = voyageGains;
exports.gridLine = gridLine;
exports.combination = combination;
/** Read-only refit illustrations. No World, ticking simulation, timers or input handlers. */
const content_1 = require("../core/content");
const hull_mods_1 = require("../core/hull-mods");
const voyage_fits_1 = require("../core/voyage-fits");
const voyage_diagrams_1 = require("./voyage-diagrams");
const voyage_shields_1 = require("./voyage-shields");
const dom_1 = require("./dom");
const burst = (x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})">
    <g class="ic-impact"><circle r="11" fill="#ec884a" opacity=".17"/>
    <path d="M-17 0H17M0-13V13M-9-8L9 8M-8 9L8-9" stroke="#ffcc80" stroke-width="1.2"/>
    <circle r="4" fill="#fff6d8"/></g></g>`;
const beam = (path, ink, width, kind = 'ic-trace') => `<path d="${path}" stroke="${ink}" opacity=".22"
    stroke-width="${width + 1}"/><path class="${kind}" d="${path}" stroke="${ink}" stroke-width="${width}"
    pathLength="100" stroke-dasharray="15 85" stroke-dashoffset="-54"/>`;
function volley(b) {
    const w = content_1.WEAPONS[b.weapon], energy = (0, content_1.weaponDelivery)(b.weapon) === 'beam';
    if ((0, content_1.weaponDelivery)(b.weapon) === 'contact')
        return '<path d="M148 30Q225 33 209 61M148 82Q225 79 209 51" stroke="#fcad85" stroke-width="4"/>' + burst(210, 56);
    // A section of one volley on a common range scale. Before and after
    // must visibly differ even if changing bore leaves the silhouette intact.
    const rank = (0, hull_mods_1.rankOf)(b, 'caliber'), far = 177 + Math.round(139 * Math.min(1, (0, voyage_diagrams_1.systems)(b).range / 1550));
    const n = w.pattern?.count ?? (b.batteryLayout === 'broadside' ? 2 : 1);
    let fire = '';
    for (let i = 0; i < n; i++) {
        const y = (i - (n - 1) / 2) / Math.max(1, (n - 1) / 2);
        const path = (0, content_1.isGuided)(b.weapon) ? `M143 ${56 + y * 9}Q202 ${56 + y * 64} ${far} ${56 + y * 4}` :
            `M144 ${56 + y * 5}L${far} ${56 + y * 36}`;
        fire += energy ? `<path class="ic-pulse" d="${path}" stroke="${w.color}" stroke-width="${4 + rank * 3}" opacity=".4"/>
            <path d="${path}" stroke="#ecfffa" stroke-width="1.6"/>` :
            beam(path, w.color, Math.min(5, (n > 3 ? 1.5 : 2) + rank * 1.35));
    }
    return `<path d="M177 98H316m-139 -4v8m46 -8v8m46 -8v8m47 -8v8" stroke="#618595"/>
       <path d="M177 98H${far}" stroke="${w.color}" stroke-width="2.5"/>` +
        fire + burst(far, 56, (w.splash > 0 ? 1.25 : n > 2 ? .65 : .77) + rank * .3);
}
/** Fixed schematic viewport. The hull itself is the exact factory drawing;
 * illustrated arcs and timing communicate roles, not a predicted hit. */
function trial(b, u, scale = false) {
    const s = (0, voyage_diagrams_1.systems)(b), m = u.mod;
    const linked = (0, hull_mods_1.activePairs)(b).filter(p => p.a === m || p.b === m);
    const defense = m === 'field' || m === 'screen' || (!m && u.patch?.defense !== undefined);
    const plate = u.group === 'armor', engine = m === 'vector' || (!m && u.group === 'drive' && u.patch?.engine !== undefined);
    const launch = b.utility === 'carrier' && (u.group === 'wing' || u.recruit);
    const left = engine || plate || m === 'mender' || m === 'dynamo' || u.group === 'drive' ? 171 : 100;
    const size = left === 171 ? 173 : 134;
    const r = Math.round(71 * (b.shieldRadius ?? 1.08) / 1.08);
    let under = '', over = '';
    if (s.shields > 0) {
        const emph = defense && m !== 'screen';
        // Draw just the fitted sectors. A bow/stern pair leaves the flanks open.
        const h = Math.min(53, r * .64);
        const edge = (a) => Math.round(left + r * Math.cos(a)) + ' ' + Math.round(56 + h * Math.sin(a));
        under += `<g data-field="shield" fill="none" stroke="#6be3eb" stroke-opacity="${emph ? '.94' : '.5'}"
          stroke-width="${emph ? 1.6 + (0, hull_mods_1.rankOf)(b, 'field') * 1.2 : 1.2}">`;
        for (const [i, name] of voyage_shields_1.shieldNames.entries()) {
            if (!s.shieldFaces.some(f => f.toLowerCase() === name.toLowerCase()))
                continue;
            const mid = i * Math.PI / 2;
            under += `<path data-face="${i}" d="M${edge(mid - .73)}A${r} ${h} 0 0 1 ${edge(mid + .73)}"/>`;
        }
        under += '</g>';
        if ((0, hull_mods_1.activePairs)(b).some(p => p.part === 'shield'))
            over += `<path d="M${left + r - 11} 27Q${left + r + 18} 56 ${left + r - 11} 85" stroke="#ffc066" stroke-width="3"/>`;
    }
    if (m === 'relay') {
        over += `<g transform="translate(243 56)" stroke="#8ce5df">
            <circle r="34" opacity=".25" stroke-width="4"/>
            <path class="ic-pulse" d="M0 -34 A34 34 0 1 1 -32 11" stroke-width="4"/>
            <path d="M-37 20l5 -10 9 6" stroke-width="3"/>
            <text y="6" text-anchor="middle" fill="#eff7f5" stroke="none" font-size="18">${s.special} s</text></g>`;
    }
    else if (launch) {
        const deck = (0, content_1.deckLoadout)(b);
        for (let i = 0; i < Math.min(12, s.active); i++) {
            const slot = i % deck.active;
            const bomber = !deck.interceptors || deck.bombers > 0 && (slot >= deck.interceptors * 2 || slot % 2 === 1 && slot < deck.bombers * 2);
            const col = Math.floor(i / 6), rows = Math.min(6, s.active - 6 * col), t = i % 6 - (rows - 1) / 2;
            over += `<g transform="translate(${250 + col * 58 - Math.abs(t) * 18} ${56 + t * 16})">
              <g class="ic-wing"><path d="M-32 0H0" stroke="#78e2e3" stroke-dasharray="3 5"/>
              <path data-craft="${bomber ? 'bomber' : 'fighter'}" d="${bomber ? 'M-11 -6L3 -6L11 0L3 6L-11 6L-8 0Z' : 'M-10 -6L12 0L-10 6L-5 0Z'}" fill="${bomber ? '#ffb671' : '#74e0df'}" stroke="#fff1ca"/></g></g>`;
        }
    }
    else if (defense) {
        const screen = s.intercepts > 0 && (m === 'screen' || b.defense !== 'shield');
        const end = screen ? 240 : s.shields ? left + r : 155;
        over += beam(`M321 56H${end}`, '#ff9072', 3, 'ic-incoming') + burst(end, 56, screen ? 1.2 : .85);
        if (screen)
            over += beam('M128 42L240 56M128 70L240 56', '#ffdb84', 1.7, 'ic-defense');
        else if (s.shields)
            over += `<path d="M${end - 15} 29Q${end + 14} 56 ${end - 15} 83" stroke="#b6fffd" stroke-width="3" class="ic-pulse"/>`;
    }
    else if (plate) {
        const inner = b.armorLayout === 'citadel';
        const x = inner ? 135 : 98, y = inner ? 34 : 17, w = inner ? 78 : 151, h = 112 - y * 2;
        for (let i = 0; i < (b.armorLayers ?? 1); i++)
            over += `<rect x="${x - i * 5}" y="${y - i * 5}" width="${w + i * 10}" height="${h + i * 10}"
          rx="8" stroke="#ffce80" stroke-width="${1.8 + (0, hull_mods_1.rankOf)(b, 'plating') * 1.4}" stroke-dasharray="14 4" class="ic-pulse"/>`;
        if (b.armorLayout === 'prow')
            over += '<path d="M238 21L258 32V80L238 91" stroke="#ffdda3" stroke-width="5"/>';
    }
    else if (engine) {
        for (const y of [42, 56, 70])
            under += beam(`M119 ${y}H${(y === 56 ? 52 : 68) - (0, hull_mods_1.rankOf)(b, 'vector') * 22}`, '#70edfe', 4);
    }
    else if (u.group === 'drive') {
        const c = b.reactorType === 'volatile' ? '#ff8867' : '#82edff';
        for (const x of [148, 196])
            over += `<circle cx="${x}" cy="56" r="13" stroke="${c}" fill="#081d30" stroke-width="2"/>
          <circle class="ic-pulse" cx="${x}" cy="56" r="${6 + (0, hull_mods_1.rankOf)(b, 'dynamo') * 2}" fill="${c}"/>`;
    }
    else if (m === 'mender' || (u.group === 'tech' && s.stock > 0)) {
        for (let i = 0; i < Math.min(4, Math.round(s.stock / 220)); i++)
            over += `<path class="ic-pulse"
          d="M${left - 32 + i * 31} 56h15m-7.5 -7.5v15" stroke="#7af9b2" stroke-width="5"/>`;
    }
    else if (u.group === 'tech')
        over += '<g stroke="#7af9e3" stroke-width="1.7"><circle cx="252" cy="56" r="22"/><path d="M220 56H284M252 24V88"/></g>';
    else
        over += volley(b);
    let badge = 0;
    for (const pair of linked) {
        // The gold trace belongs to the extra hardware. It appears only
        // in the preview for one of its two host upgrades.
        let trace = '';
        const bow = left + size * .41;
        if (pair.part === 'main') {
            trace = (0, content_1.weaponDelivery)(b.weapon) === 'contact' ?
                `<path d="M${bow - 8} 42q27 0 30 14M${bow - 8} 70q27 0 30-14" stroke="#ffc066" stroke-width="3"/>` + burst(bow + 22, 56) :
                beam(`M${bow} 56H305`, '#ffca70', 3.5) + burst(305, 56, .95);
        }
        else if (pair.part === 'flak')
            trace = beam(`M${bow - 22} 41L284 19`, '#ffca70', 2.5, 'ic-defense') + burst(284, 19, .83);
        else if (pair.part === 'catapult')
            for (const y of [34, 78])
                trace += beam(`M${bow - 42} ${y}h96`, '#ffca70', 3);
        else if ('aRank' in pair) {
            const symbol = {
                firecontrol: 'M-8 0H8M0 -8V8M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0',
                heatsink: 'M-7 -6H6Q9 -3 6 0H-6Q-9 3 -6 6H7',
                thruster: 'M7 -6L-7 0L7 6M7 0H1',
                repair: 'M-7 0H7M0 -7V7',
                capacitor: 'M-8 0H-3M-3 -7V7M3 -7V7M3 0H8'
            }[pair.part];
            trace = `<g transform="translate(${309 - badge++ * 29} 21)" stroke="#ffca70" stroke-width="2">
                <circle r="12" fill="#0a202c"/><path d="${symbol}"/></g>`;
        }
        if (trace)
            over += `<g data-pair="${pair.part}">${trace}</g>`;
    }
    return `<svg class="ic-trial" viewBox="0 0 336 112" aria-hidden="true" fill="none" stroke-linecap="round">
        <path d="M6 12V6H14M322 6H330V12M330 100V106H322M14 106H6V100" stroke="#93b7c0" opacity=".45"/>
        ${under}<svg x="${left - size / 2}" y="9" width="${size}" height="94">${(0, voyage_diagrams_1.diagram)(b, scale)}</svg>${over}</svg>`;
}
const metrics = {
    special: ['Skill 2 cooldown', ' s', 1, true], damage: ['Damage per hit', ''], cycle: ['Base reload', ' s', 2, true], range: ['Reach', ' m'], shots: ['Shots per volley', ''], guns: ['Main mounts', ''],
    armor: ['Armor', ' HP'], shields: ['Shields', ' MJ'], regen: ['Recharge', ' MJ/s', 1], mass: ['Mass', ' t', 1, true],
    tracking: ['Fire control', '×', 2], cooling: ['Defense cooling', '×', 2], power: ['Output', ' MW'], draw: ['Demand', ' MW', 0, true], speed: ['Speed', ' m/s'],
    turn: ['Turn', '°/s', 1], reserve: ['Reserve craft', ''], intercepts: ['Defense guns', ''], repair: ['Repair', ' HP/s', 1],
    stock: ['Repair stock', ''], kinetic: ['Kinetic taken', '×', 2, true], energy: ['Energy taken', '×', 2, true],
    stored: ['Storage', ' MJ'], penetration: ['Pierce', ''], splash: ['Blast', ' m'], shieldHit: ['Shield hit', ''],
    active: ['In flight', ''], launchCycle: ['Deck cycle', ' s', 1, true]
};
const pairMetric = {
    main: 'guns', shield: 'shields', flak: 'intercepts', catapult: 'launchCycle',
    firecontrol: 'tracking', heatsink: 'cooling', thruster: 'turn', repair: 'stock', capacitor: 'stored'
};
const priorities = {
    caliber: ['damage', 'range', 'cycle', 'draw'], field: ['shields', 'draw', 'regen'], screen: ['intercepts', 'draw', 'speed'],
    plating: ['armor', 'speed', 'turn'], vector: ['speed', 'turn', 'draw'], mender: ['stock', 'repair', 'draw'], dynamo: ['power', 'mass', 'speed'],
    relay: ['special', 'draw'], deck: ['active', 'launchCycle', 'draw']
};
function order(u) {
    if (u.mod)
        return priorities[u.mod];
    if (u.group === 'wing')
        return ['reserve', 'active', 'guns', 'speed', 'mass'];
    if (u.group === 'battery')
        return ['shots', 'splash', 'range', 'cycle', 'damage', 'shieldHit', 'guns', 'penetration'];
    if (u.group === 'armor')
        return ['kinetic', 'energy', 'armor', 'speed', 'turn'];
    if (u.group === 'drive')
        return ['power', 'stored', 'speed', 'turn', 'mass'];
    return ['intercepts', 'shields', 'stock', 'regen', 'tracking', 'draw', 'speed'];
}
const format = (k, n) => n.toLocaleString('en-US', { maximumFractionDigits: metrics[k][2] ?? 0 }) + metrics[k][1];
function differences(old, b, u) {
    const now = (0, voyage_diagrams_1.systems)(b), before = (0, voyage_diagrams_1.systems)(old);
    const keys = !u ? ['guns', 'active', 'special', 'damage', 'shots', 'shields', 'intercepts', 'armor', 'range', 'speed', 'repair', 'launchCycle', 'power', 'regen', 'cycle', 'turn', 'kinetic', 'energy', 'tracking'] :
        u.recruit ? ['guns', 'range', 'speed'] : [...order(u)];
    if (u?.mod) {
        for (const pair of (0, hull_mods_1.activePairs)(b))
            if (!(0, hull_mods_1.activePairs)(old).includes(pair))
                keys.unshift(pairMetric[pair.part]);
        keys.push('draw', 'speed', 'armor');
    }
    const changed = [...new Set(keys)].filter(k => u?.recruit || format(k, now[k]) !== format(k, before[k]));
    const gain = (k) => !!u?.recruit || (now[k] > before[k]) !== !!metrics[k][3];
    return { now, before, changed, gain };
}
function bestChange(old, b, u) {
    const { now, before, changed, gain } = differences(old, b, u), k = changed.find(gain);
    return k && !u.recruit ? metrics[k][0] + ' ' + format(k, before[k]) + ' → ' + format(k, now[k]) : u.summary;
}
function rows({ now, before, changed, gain }, recruit, limit) {
    // A useful comparison includes a downside when one exists, even if the
    // first three dimensions all improve.
    const show = changed.slice(0, limit);
    for (const value of [true, false]) {
        const key = changed.find(k => gain(k) === value);
        if (key && !show.some(k => gain(k) === value))
            show[show.length - 1] = key;
    }
    return `<span class="ic-metrics">${show.map(k => `<span class="ic-delta ${gain(k) ? 'ic-plus' : 'ic-minus'}">
        <span>${metrics[k][0]}</span>${recruit ? '' : `<span>${format(k, before[k])} <i>→</i></span>`}<b>${format(k, now[k])}</b></span>`).join('')}</span>`;
}
function performanceRows(old, b, u, limit = 3) {
    return rows(differences(old, b, u), !!u.recruit, limit);
}
/** Compare like-for-like shipyard ratings. Battle wear belongs to the damage log. */
function voyageGains(old, b) {
    const diff = differences(old, b);
    return diff.changed.length ? rows(diff, false, 3) : '';
}
function gridLine(b) {
    const { draw, power } = (0, voyage_diagrams_1.systems)(b);
    return `<span class="ic-gridline ${draw > power ? 'ic-minus' : ''}">${draw > power ? 'Over capacity' : 'Power'} &nbsp;${Math.round(draw).toLocaleString('en-US')} / ${format('power', power)}</span>`;
}
function combination(b, u) {
    const m = u.mod;
    if (!m)
        return '';
    const unlocks = (0, hull_mods_1.pairUnlocks)(b, m);
    if (unlocks.length)
        return unlocks.map(p => `<span class="ic-linkage paired"><b>+ ${(0, dom_1.esc)(p.label)}</b> · ${(0, dom_1.esc)(p.benefit)}</span>`).join('');
    const candidates = hull_mods_1.allPairs.filter(p => (p.a === m || p.b === m) && (0, hull_mods_1.supportsPair)(b, p));
    const online = (0, hull_mods_1.activePairs)(b), otherMod = (p) => p.a === m ? p.b : p.a;
    // Point toward the closest available combination, including an unfinished rank II.
    const missing = (p, id) => Math.max(0, (0, hull_mods_1.pairRank)(p, id) - (0, hull_mods_1.rankOf)(b, id) - (m === id ? 1 : 0));
    const pending = candidates.filter(p => !online.includes(p) && (!missing(p, otherMod(p)) || (0, voyage_fits_1.nextUpgrade)(b, otherMod(p))));
    const steps = (p) => missing(p, m) + missing(p, otherMod(p));
    const pair = pending.sort((a, b) => steps(a) - steps(b))[0] ?? candidates.find(p => online.includes(p));
    if (!pair)
        return '';
    const other = otherMod(pair);
    if (online.includes(pair))
        return `<span class="ic-linkage paired">${(0, dom_1.esc)(pair.label)} online · ${(0, dom_1.esc)(pair.benefit)}</span>`;
    if ('aRank' in pair) {
        return `<span class="ic-linkage"><b>${(0, voyage_fits_1.modName)(pair.a)} II + ${(0, voyage_fits_1.modName)(pair.b)} I</b> for ${(0, dom_1.esc)(pair.label)}</span>`;
    }
    const article = pair.part === 'main' ? 'an ' : pair.part === 'catapult' ? '' : 'a ';
    return `<span class="ic-linkage">Pair with <b>${(0, voyage_fits_1.modName)(other)}</b> for ${article}<b>${pair.label.toLowerCase()}</b></span>`;
}
