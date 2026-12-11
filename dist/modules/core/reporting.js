"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportFacts = reportFacts;
const observation_1 = require("./observation");
const math_1 = require("./math");
function reportFacts(w, actorId, limit = 100) {
    const observation = (0, observation_1.observe)(w, actorId), actor = w.actors.find(a => a.id === actorId);
    const allowed = new Set(observation.ships.map(s => s.id));
    const orders = w.commandLog.filter(entry => w.actors.find(a => a.id === entry.actor)?.team === actor.team && (actor.observe === 'fleet' || entry.actor === actor.id))
        .map(entry => ({ ...entry, order: { ...entry.order, ships: entry.order.ships.filter(id => actor.observe === 'fleet' || allowed.has(id)) } }))
        .filter(entry => entry.order.ships.length > 0);
    const count = Math.max(0, Math.min(20000, Number.isFinite(limit) ? Math.floor(limit) : 100));
    return { observation, metrics: w.ended || w.visibility === 'open' || w.omniscient ? { ...w.metrics } : null,
        commands: (0, math_1.deepClone)(count ? orders.slice(-count) : []),
        commandHistory: { retained: orders.length, exported: Math.min(count, orders.length), boundedLog: w.commandLog.length >= 20000, completeReplay: false },
        note: 'Actor-scoped diagnostic snapshot, not a save or complete replay. Hidden live global counters and opposing orders are withheld. Sandbox edits and asynchronous custom-code timing are not reconstructed.' };
}
