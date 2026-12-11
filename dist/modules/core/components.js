"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.needsControlRecovery = exports.systemEnabled = void 0;
exports.resolveControl = resolveControl;
exports.hasActiveSystems = hasActiveSystems;
exports.canAct = canAct;
exports.capabilityReason = capabilityReason;
const resources_1 = require("./resources");
const nerves = new WeakMap();
const controlKinds = new WeakMap();
function resolveControl(s, dt) {
    let kinds = controlKinds.get(s);
    const material = s.materialRevision ?? s.revision;
    if (!kinds || kinds.parts !== s.parts || kinds.revision !== material) {
        kinds = { parts: s.parts, revision: material, needed: s.parts.some(p => p.controlRequired || p.controlSource) };
        controlKinds.set(s, kinds);
    }
    if (!kinds.needed)
        return;
    const available = new Set();
    for (const group of s.powerGroups || []) {
        const energy = group.reduce((n, p) => n + (p.kind === 'reactor' ? p.output * Math.max(.15, p.hp / p.maxHp) : p.kind === 'capacitor' && dt > 0 && s.power.mode !== 'charge' ? (0, resources_1.dischargeAllowance)(p, dt) / dt : 0), 0);
        const sources = group.filter(p => p.controlSource && p.hp > 0), demand = sources.reduce((n, p) => n + p.demand, 0), supply = s.power.mode === 'charge' ? energy * .32 : energy;
        if (supply >= demand)
            for (const p of sources)
                available.add(p.id);
    }
    const sources = [...available].sort((a, b) => a - b).join(','), revision = s.materialRevision ?? s.revision;
    let cache = nerves.get(s);
    if (!cache || cache.revision !== revision || cache.sources !== sources || s.dirty) {
        const parts = new Map(s.parts.filter(p => p.hp > 0 && p.controlConductor).map(p => [p.id, p])), reached = new Set(), queue = [];
        for (const id of available) {
            const p = parts.get(id);
            if (p) {
                queue.push(p);
                reached.add(id);
            }
        }
        for (let i = 0; i < queue.length; i++)
            for (const id of s.structuralGraph?.get(queue[i].id) || []) {
                const p = parts.get(id);
                if (p && !reached.has(id)) {
                    reached.add(id);
                    queue.push(p);
                }
            }
        cache = { revision, sources, reached };
        nerves.set(s, cache);
    }
    for (const p of s.parts)
        p.controlled = !p.controlRequired || cache.reached.has(p.id);
}
const systemEnabled = (p) => p.hp > 0 && (!p.controlRequired || p.controlled === true);
exports.systemEnabled = systemEnabled;
function hasActiveSystems(s) {
    const c = s.cap;
    if (c.controlledFraction === 0)
        return false;
    return c.generation > 0 || c.stored > 0 || c.sensors > 0 || c.comms > 0 || c.acceleration > 0 || c.turn > 0 || c.firepower > 0 || c.repairRate > 0 || (c.serviceRate || 0) > 0 || (c.launchReady || 0) > 0;
}
function canAct(s) {
    const c = s.cap;
    return c.acceleration > 0 || c.turn > 0 || c.firepower > 0 || (c.serviceRate || 0) > 0 || (c.launchReady || 0) > 0 || (c.grappleForce || 0) > 0;
}
/** Explicit reason from present physical capabilities, not a cosmetic damage-state enum. */
function capabilityReason(s) {
    if (s.parts.some(p => p.controlRequired) && !s.parts.some(p => p.controlRequired && p.controlled))
        return 'Neural path lost · no powered brain in surviving tissue';
    if (!hasActiveSystems(s))
        return 'Passive wreck · no powered active systems';
    return undefined;
}
/** A surviving but browned-out brain may recover from a power order; a missing brain may not. */
const needsControlRecovery = (s) => s.cap.brains === 0 && (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.controlSource);
exports.needsControlRecovery = needsControlRecovery;
