"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tugBlueprint = void 0;
exports.wreckFrom = wreckFrom;
exports.configureNewOperations = configureNewOperations;
exports.siegeWave = siegeWave;
exports.updateSiege = updateSiege;
const content_1 = require("./content");
const ships_1 = require("./ships");
const permissions_1 = require("./permissions");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const station_navigation_1 = require("./station-navigation");
const tugBlueprint = () => (0, content_1.blueprint)('mule', { name: 'Wreck Driver', utility: 'grapple', weapon: 'beam', engine: 2, reactor: 1.8, reactorType: 'fusion', armor: 1.3, armorLayout: 'prow', armorLayers: 2, doctrine: 'pusher' });
exports.tugBlueprint = tugBlueprint;
function wreckFrom(bp, id, x, y) {
    const s = (0, ships_1.makeShip)(bp, id, 1, x, y);
    s.name = bp.name;
    s.initial.name = bp.name;
    // A preexisting stripped hull: no functioning reactors, anchors, guns or stored reserve.
    for (const p of s.parts) {
        if (!['armor', 'structure'].includes(p.kind)) {
            p.kind = 'structure';
            p.output = 0;
            p.demand = 0;
            p.charge = p.maxCharge = 0;
            p.deck = undefined;
            p.links = [];
            p.breachEnergy = 0;
        }
        p.hp *= .65;
    }
    s.revision++;
    s.powerGroups = undefined;
    s.staticParts = undefined;
    (0, ships_1.rebuildGrid)(s);
    (0, ships_1.resolvePower)(s, 0);
    s.shields = [0, 0, 0, 0];
    s.initial.doctrine = s.doctrine = 'sentry';
    return s;
}
const put = (s, x, y, angle = 0) => { s.x = x; s.y = y; s.angle = angle; s.desired = { x, y }; s.desiredAngle = angle; s.home = { x, y }; };
function startOrder(w, s, mission) { (0, permissions_1.issue)(w, s.team === 0 ? 'player' : 'opponent', { type: 'mission', ships: [s.id], mission, priority: 15, note: 'Operation starting order; freely overridable' }); }
function configureNewOperations(w) {
    if (w.mode === 'salvage') {
        w.visibility = w.initialConfig.visibility || 'open';
        w.terrain = [];
        const target = w.ships.find(s => s.team === 1);
        put(target, 9500, 0, Math.PI);
        startOrder(w, target, { kind: 'hold' });
        const wreck = wreckFrom((0, content_1.blueprint)('regent', { name: 'Spent Inquisitor', armor: .8, armorLayers: 1, tileStyle: 'truss' }), 'ammunition', -9500, 0);
        w.ships.push(wreck);
        w.ships.filter(s => s.team === 0).forEach((s, i) => { put(s, -5400 - i * 650, (i === 0 ? -1 : 1) * 2700); });
        w.chart = { name: 'SALVAGE RANGE / KNOWN MASS', structures: [], nodes: [], labels: [{ text: 'SPENT CAPITAL · MOVABLE MATERIAL', point: { x: -9500, y: -2300 } }, { text: '19 km RANGE · ACCELERATE THEN RELEASE', point: { x: 0, y: 2900 } }, { text: 'FORTIFIED RECEIVER', point: { x: 9500, y: -3200 } }] };
        (0, ships_1.event)(w, 'system', 'Wreck drivers use powered short-range grapples. Take the stern, build velocity, release. Collision physics decides the damage.', 0);
    }
    if (w.mode === 'endless') {
        w.visibility = w.initialConfig.visibility || 'open';
        w.terrain = [];
        const station = w.ships.find(s => s.team === 0 && s.hull === 'umbra');
        put(station, 0, 0);
        startOrder(w, station, { kind: 'hold' });
        const core = station.parts.find(p => p.kind === 'reactor');
        w.objective = { kind: 'survival', title: 'LASTLIGHT · HOLD AGAINST THE SIEGE', point: { x: core.x, y: core.y }, radius: 350, targetRoot: station.root, payloadId: core.id, duration: 600, progress: [0, 0], contested: false, deadline: 1e9 };
        const defenders = w.ships.filter(s => s.team === 0 && s !== station);
        const placements = [[-7200, -6500], [-7500, 5000], [5000, 8000], [-6400, -2400], [-7000, 2500], [-6800, 1300]];
        defenders.forEach((s, i) => { const p = placements[i] || [-7000 - i * 300, 5500 + i * 400]; put(s, p[0], p[1], Math.PI); if (s.initial.doctrine !== 'carrier')
            startOrder(w, s, { kind: s.initial.batteryLayout === 'broadside' ? 'broadside' : 'engage', point: { x: s.x, y: s.y }, leash: 2600 }); });
        let y = -5000;
        for (const s of w.ships.filter(s => s.team === 1)) {
            put(s, -16000 - s.radius, y);
            y += s.radius * 2 + 300;
        }
        w.siege = { wave: 1, next: 55, interval: 55, activeLimit: 56, deferred: 0, arrived: w.ships.filter(s => s.team === 1).length, targetRoot: station.root };
        w.chart = { name: 'LASTLIGHT / PUBLIC STATION SURVEY', structures: [(0, station_navigation_1.surveyStation)(station)], nodes: [-10500, -6500, -4200, -2200].map(x => ({ x, y: 0 })), labels: [{ text: 'LASTLIGHT · FINITE DEFENDERS', point: { x: 0, y: -7000 } }, { text: 'WESTERN APERTURE', point: { x: -5200, y: 1400 } }, { text: 'SIEGE APPROACH / EXTERNAL WAVES', point: { x: -17500, y: -7800 } }] };
        (0, ships_1.event)(w, 'system', 'Lastlight has finite ships and hangar stock. Besiegers arrive from outside the map; later waves bring wreck drivers. Nothing is healed or destroyed by a timer.', 0);
    }
}
function siegeWave(wave) {
    const bomb = () => (0, content_1.blueprint)('lancer', { name: 'Breach wing', weapon: 'bomb', engine: 1.8, armor: 1.1, reactorType: 'pulse', doctrine: 'bomber' });
    const ion = () => (0, content_1.blueprint)('lyra', { name: 'Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .85 });
    const list = [ion(), (0, content_1.blueprint)('atlas', { name: 'Siege screen', weapon: 'plasma', reactorType: 'fusion', defense: 'flak' }), bomb(), bomb(), bomb()];
    if (wave >= 2)
        list.push((0, exports.tugBlueprint)());
    if (wave % 3 === 0)
        list.push((0, content_1.blueprint)('regent', { name: 'Thunder line', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }));
    if (wave >= 5)
        list.push((0, content_1.blueprint)(wave % 2 ? 'seraph' : 'dominion', { name: 'Siege capital', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }));
    if (wave % 4 === 0)
        list.push((0, content_1.blueprint)('eidolon', { name: 'Night carrier', utility: 'carrier', wing: 'bomber', weapon: 'ion', reactorType: 'fusion', doctrine: 'carrier', batteryLayout: 'distributed' }));
    return list;
}
/** Arrival is atomic. Backpressure postpones a wave; it never erases wrecks to buy frame time. */
function updateSiege(w) {
    const siege = w.siege;
    if (!siege || w.ended || w.time < siege.next)
        return;
    const active = new Set(w.ships.filter(s => s.team === 1 && !s.neutral && (s.cap.armed > 0 || (s.cap.launchReady || 0) > 0 || (s.cap.grappleForce || 0) > 0)).map(s => s.root)).size;
    const fleet = siegeWave(siege.wave + 1);
    if (active + fleet.length > siege.activeLimit || w.ships.filter(s => s.parts.length > 0).length > 220) {
        siege.next = w.time + 12;
        siege.deferred++;
        return;
    }
    // Search a published western entry band. Previous immobile arrivals must not
    // permanently block the exact coordinates of every later wave.
    let made;
    for (let attempt = 0; attempt < 12 && !made; attempt++) {
        const batch = [], center = ((siege.wave + attempt) % 5 - 2) * 2600, x = -17000 - Math.floor(attempt / 5) * 1800;
        let y = center - fleet.length * 450, clear = true;
        for (let i = 0; i < fleet.length; i++) {
            const s = (0, ships_1.makeShip)(fleet[i], `siege-${siege.wave + 1}-${w.nextId + i + 1}`, 1, x - i % 2 * 2100, y);
            y += s.radius * 2 + 450;
            s.name = `Wave ${siege.wave + 1} / ${fleet[i].name}`;
            s.initial.name = s.name;
            s.home = { x: s.x, y: s.y };
            if ([...w.ships, ...batch].some(o => o.parts.length && (0, math_1.dist)(s, o) < s.radius + o.radius + 20 && (0, geometry_1.bodyContact)(s, o)) || w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.dist)(s, t) < s.radius + t.radius + 20)) {
                clear = false;
                break;
            }
            batch.push(s);
        }
        if (clear)
            made = batch;
    }
    if (!made) {
        siege.next = w.time + 8;
        siege.deferred++;
        return;
    }
    w.nextId += made.length;
    w.ships.push(...made);
    siege.wave++;
    siege.arrived += made.length;
    siege.next = w.time + siege.interval;
    w.metrics.waves = (w.metrics.waves || 0) + 1;
    (0, ships_1.event)(w, 'system', `Siege wave ${siege.wave}: ${made.length} vessels crossing the approach. Defender reserves remain finite.`, 0);
}
