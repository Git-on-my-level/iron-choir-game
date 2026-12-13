"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheAt = cacheAt;
exports.updateRecovery = updateRecovery;
/** A chart marker outside the physics world. Only the first pickup changes it. */
const components_1 = require("./components");
const material_1 = require("./material");
const math_1 = require("./math");
/** Choose a flank without consuming a combat draw. Try a clear outbound lane
 * from the outer ship first so an escort can peel away from the main fight. */
function cacheAt(w, roots, seed, depth, fork) {
    if (depth % 3 === 2)
        return;
    const friends = w.ships.filter(s => s.team === 0);
    const fleet = friends.filter(s => roots.includes(s.id));
    if (!fleet.length)
        return;
    const contacts = [...w.contacts[0].values()];
    const preferred = (0, math_1.hash)(seed + Math.imul(depth + 1, 0x9e3779b1) + fork) < .5 ? 1 : -1;
    const radius = 120;
    for (const side of [preferred, -preferred]) {
        const wing = fleet.reduce((a, b) => side * b.y > side * a.y ? b : a);
        const y = side * Math.max(480, side * wing.y + wing.radius + 540);
        for (const dx of [240, 0, -240, -480, 480, -720]) {
            const pod = { x: wing.x + dx, y, radius };
            if (w.bounds?.stormRadius && (0, math_1.dist)(pod, w.bounds.center) + radius >= w.bounds.stormRadius)
                continue;
            if (w.objective && (0, math_1.dist)(pod, w.objective.point) < radius + w.objective.radius)
                continue;
            if (friends.some(s => (0, math_1.dist)(s, pod) < s.radius + radius))
                continue;
            if (contacts.some(c => (0, math_1.dist)(c, pod) < c.radius + radius))
                continue;
            if (w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 &&
                ((0, math_1.dist)(t, pod) < t.radius + radius + 40 || (0, math_1.pointSegment)(t, wing, pod) < t.radius + wing.radius + 40)))
                continue;
            return pod;
        }
    }
}
/** Check at committed ticks, including the last one. A hollow hull's empty
 * center cannot reach the pod. A surviving powered section can. */
function updateRecovery(w, roots, recovery) {
    if (!recovery || recovery.tick !== undefined)
        return;
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || s.sortie || !roots.includes(s.root) || !s.parts.length)
            continue;
        if (!(s.cap.generation > 0 || s.cap.stored > 0) || (s.morphology && !s.cap.brains) || !(0, components_1.canAct)(s))
            continue;
        if ((0, math_1.dist)(s, recovery) > s.radius + recovery.radius)
            continue;
        const point = (0, material_1.nearestMaterialPoint)(s, recovery, recovery.radius);
        if (!point || (0, math_1.dist)(point, recovery) > recovery.radius)
            continue;
        recovery.collectedBy = s.initial.name;
        recovery.tick = w.tick;
        return;
    }
}
