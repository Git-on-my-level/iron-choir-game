"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newExpedition = exports.fleetCost = exports.fitted = exports.finalStage = exports.captains = exports.fits = void 0;
exports.restoreExpedition = restoreExpedition;
exports.readiness = readiness;
exports.deploy = deploy;
exports.outcome = outcome;
exports.advance = advance;
const content_1 = require("./content");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const first_command_1 = require("./first-command");
exports.fits = [
    { name: 'Railgun', help: 'Pierce hull plating from range.', patch: {} },
    { name: 'Beam', help: 'Fast drives and accurate fire against small targets.', patch: { weapon: 'beam', engine: 1.4 } },
    { name: 'Plasma', help: 'Trade range for shield pressure and a larger reactor.', patch: { weapon: 'plasma', reactor: 1.4 } },
];
exports.captains = ['balanced', 'interceptor', 'artillery', 'aggressive'];
exports.finalStage = first_command_1.missions.length - 1;
const fitted = (s) => ({ ...(0, first_command_1.flagship)(), ...exports.fits[s.fit].patch, doctrine: s.doctrine });
exports.fitted = fitted;
const fleetCost = (s) => s.escorts.reduce((n, i) => n + (0, content_1.cost)(first_command_1.escortOptions[i]), (0, content_1.cost)((0, exports.fitted)(s)));
exports.fleetCost = fleetCost;
const newExpedition = () => ({
    index: 0, fit: 0, doctrine: (0, first_command_1.flagship)().doctrine, kits: 2, repair: false, plates: [], times: [],
    escorts: (0, first_command_1.defaultEscorts)().map(bp => first_command_1.escortOptions.findIndex(x => x.name === bp.name))
});
exports.newExpedition = newExpedition;
const indexIn = (value, length) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < length;
const validTime = (t) => Number.isFinite(t) && t >= 0 && t < 1e7;
// The checkpoint holds a fitting and drydock inventory. A live world never crosses this boundary.
function restoreExpedition(raw) {
    if (!raw)
        return (0, exports.newExpedition)();
    try {
        const s = JSON.parse(raw);
        if (!s || !indexIn(s.index, first_command_1.missions.length + 1) || !indexIn(s.fit, exports.fits.length) ||
            !exports.captains.includes(s.doctrine) || !indexIn(s.kits, 3) || typeof s.repair !== 'boolean' ||
            !Array.isArray(s.escorts) || s.escorts.length > first_command_1.escortOptions.length ||
            !s.escorts.every((n) => indexIn(n, first_command_1.escortOptions.length)) ||
            new Set(s.escorts).size !== s.escorts.length || !Array.isArray(s.times) ||
            s.times.length !== s.index || !s.times.every(validTime) || !Array.isArray(s.plates) ||
            !s.plates.every((n) => Number.isFinite(n) && n >= .4 && n <= 1) ||
            (s.repair && (!s.kits || !s.plates.some((n) => n < 1))) ||
            (s.previous !== undefined && (!s.previous || !validTime(s.previous.time) ||
                !['Victory', 'Defeat', 'Draw'].includes(s.previous.outcome))))
            return (0, exports.newExpedition)();
        if (s.plates.length && s.plates.length !== armor((0, ships_1.makeShip)((0, exports.fitted)(s), 'preview', 0, 0, 0)).length)
            return (0, exports.newExpedition)();
        return s;
    }
    catch {
        return (0, exports.newExpedition)();
    }
}
const armor = (s) => s.parts.filter(p => p.kind === 'armor').sort((a, b) => a.id - b.id);
function readiness(s) {
    return s.plates.length ? Math.round(100 * s.plates.reduce((a, b) => a + b, 0) / s.plates.length) : 100;
}
function deploy(s) {
    if (!first_command_1.missions[s.index])
        throw Error('This tour is complete.');
    if (s.index === exports.finalStage && (0, exports.fleetCost)(s) > first_command_1.missions[s.index].budget)
        throw Error('Fleet exceeds the deployment budget.');
    const w = (0, first_command_1.buildMission)(s.index, (0, exports.fitted)(s), s.index === exports.finalStage ? s.escorts.map(i => first_command_1.escortOptions[i]) : []);
    const ship = (0, first_command_1.findFlagship)(w);
    if (!ship)
        throw Error('Missing flagship at deployment');
    if (s.plates.length && !(s.repair && s.kits > 0)) {
        const taken = ship.damageTaken, last = ship.lastHullDamage, flash = ship.hitFlash;
        armor(ship).forEach((p, i) => (0, ships_1.damagePart)(w, ship, p, Math.max(0, p.hp - p.maxHp * (s.plates[i] ?? 1))));
        // Yard wear predates this sortie and must not register as incoming fire.
        ship.damageTaken = taken;
        ship.lastHullDamage = last;
        ship.hitFlash = flash;
        (0, ships_1.resolvePower)(ship, 0);
        (0, observation_1.refreshSensors)(w);
    }
    return w;
}
function outcome(w) {
    return { time: w.time, outcome: w.winner === 0 ? 'Victory' : w.winner === 1 ? 'Defeat' : 'Draw' };
}
function advance(s, w, root) {
    if (!w.ended || w.winner !== 0 || !first_command_1.missions[s.index])
        throw Error('Mission incomplete');
    // The yard rebuilds lost systems. Salvage surviving plates from every fragment, keyed by original ID.
    const recovered = new Map();
    for (const body of w.ships)
        if (body.root === root && body.team === 0)
            for (const p of armor(body))
                recovered.set(p.id, p.hp / p.maxHp);
    const plates = armor((0, ships_1.makeShip)((0, exports.fitted)(s), 'preview', 0, 0, 0)).map(p => Math.min(1, Math.max(.4, recovered.get(p.id) ?? 0)));
    const { previous, ...loadout } = s;
    return { ...loadout, index: s.index + 1, kits: s.kits - (s.repair ? 1 : 0), repair: false, plates,
        times: [...s.times, w.time] };
}
