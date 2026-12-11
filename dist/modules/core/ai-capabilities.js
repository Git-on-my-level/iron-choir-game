"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assessShip = assessShip;
exports.usefulWeaponRange = usefulWeaponRange;
exports.survivingBatteryHeading = survivingBatteryHeading;
exports.canRecoverOffense = canRecoverOffense;
/** Captain-facing affordances derived from our own parts, not class or damage-state labels.
 * Installed != connected != currently supplied. Cooling or deprioritizing guns is NOT disarmament.
 */
const math_1 = require("./math");
const content_1 = require("./content");
const components_1 = require("./components");
const fire_control_1 = require("./fire-control");
function assessShip(s) {
    const parts = s.parts.filter(p => p.hp > 0), modules = s.staticParts?.modules || parts;
    const installed = parts.filter(p => (0, content_1.isWeapon)(p.kind)), usable = installed.filter(p => (0, components_1.systemEnabled)(p) && p.connected);
    const primary = usable.filter(p => p.primary);
    const contactBattery = primary.length > 0 && primary.every(p => (0, content_1.weaponDelivery)(p.kind) === 'contact');
    const work = parts.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) ? p.maxHp - p.hp : 0), 0);
    const stock = modules.filter(p => p.kind === 'hangar').reduce((n, p) => n + (p.deck?.stock || 0), 0);
    const living = new Map(parts.map(p => [p.anatomySlot, p]));
    const frontier = s.morphology?.slots.filter(q => !q.part.controlSource && !living.has(q.part.id) && q.neighbors.some(id => { const p = living.get(id); return p && (0, components_1.systemEnabled)(p); })) || [];
    return { contactBattery, installedWeapons: installed.length, usableWeapons: usable.length, melee: usable.filter(p => (0, content_1.weaponDelivery)(p.kind) === 'contact').length, ranged: usable.filter(p => (0, content_1.weaponDelivery)(p.kind) !== 'contact').length,
        mobile: !s.cap.anchored && modules.some(p => p.kind === 'engine' && p.output > 0 && p.connected && (0, components_1.systemEnabled)(p)),
        shielding: s.cap.shieldMax.reduce((a, b) => a + b, 0), shieldReserve: s.shields.reduce((a, b) => a + b, 0), decks: modules.filter(p => p.kind === 'hangar').length, stock,
        repairWork: work, missing: s.cap.missingTissue || 0, repairRate: s.cap.repairRate, biomass: s.cap.repairStock,
        canRegrow: !!s.cap.brains && s.cap.repairRate > 0 && frontier.some(q => q.part.mass <= (s.cap.regrowthMass || 0)) };
}
/** A representative fitted range, rather than one anomalously long gun dictating every role. */
function usefulWeaponRange(s, primaryOnly = false) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => (0, components_1.systemEnabled)(p) && p.connected && (0, content_1.isWeapon)(p.kind) && (!primaryOnly || p.primary));
    if (!mounts.length)
        return 0;
    const ranges = mounts.map(p => ({ range: (0, fire_control_1.mountStats)(p).range, weight: (0, fire_control_1.mountStats)(p).damage / (0, fire_control_1.mountStats)(p).cooldown })).sort((a, b) => a.range - b.range);
    const total = ranges.reduce((n, v) => n + v.weight, 0);
    let n = 0;
    for (const v of ranges) {
        n += v.weight;
        if (n >= total * .35)
            return v.range;
    }
    return ranges[0].range;
}
/** If the bow has gone silent, turn the nearest surviving primary bank into arc.
 * Keep a forward solution when it works. A cooldown is not loss of a gun. */
function survivingBatteryHeading(s, bearing) {
    let best, turn = Infinity;
    for (const p of s.staticParts?.modules || s.parts) {
        if (!p.primary || !p.connected || !(0, components_1.systemEnabled)(p) || !(0, content_1.isWeapon)(p.kind))
            continue;
        const axis = p.mountHeading || 0;
        if (Math.abs((0, math_1.normAngle)(axis)) <= (0, fire_control_1.mountStats)(p).arc)
            return;
        const heading = (0, math_1.normAngle)(bearing - axis), delta = Math.abs((0, math_1.normAngle)(heading - s.angle));
        if (delta < turn) {
            turn = delta;
            best = heading;
        }
    }
    return best;
}
/** Can finite controlled material still rebuild an offensive organ? Used only for battle
 * continuation, not enemy observation or damage. Weighted anatomy paths prevent a tiny
 * reserve plus a distant missing gun from counting as an immortal combatant. */
function canRecoverOffense(s) {
    if (!s.morphology || !s.cap.brains || s.cap.repairRate <= 0 || (s.cap.regrowthMass || 0) <= 0)
        return false;
    const slots = s.morphology.slots, map = new Map(slots.map(q => [q.part.id, q])), present = new Map(s.parts.filter(p => p.hp > 0).map(p => [p.anatomySlot, p]));
    const cost = new Map(), queue = [], limit = s.cap.regrowthMass || 0;
    for (const [id, p] of present)
        if (id !== undefined && (0, components_1.systemEnabled)(p)) {
            cost.set(id, 0);
            queue.push({ id, cost: 0 });
        }
    // Dijkstra over only the authored root anatomy, stopping at the first affordable weapon.
    while (queue.length) {
        queue.sort((a, b) => b.cost - a.cost || b.id - a.id);
        const q = queue.pop();
        if (q.cost !== cost.get(q.id))
            continue;
        const slot = map.get(q.id);
        if (!slot)
            continue;
        if (q.cost > 0 && (0, content_1.isWeapon)(slot.part.kind))
            return true;
        for (const id of slot.neighbors) {
            const next = map.get(id);
            if (!next || next.part.controlSource && !present.has(id))
                continue;
            const charge = present.has(id) ? 0 : next.part.mass, n = q.cost + charge;
            if (n <= limit && n < (cost.get(id) ?? Infinity)) {
                cost.set(id, n);
                queue.push({ id, cost: n });
            }
        }
    }
    return false;
}
