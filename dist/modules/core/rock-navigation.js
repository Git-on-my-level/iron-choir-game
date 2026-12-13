"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rockLeg = rockLeg;
const math_1 = require("./math");
function rockLeg(w, s, goal, station) {
    const clearance = s.radius + Math.max(38, Math.min(100, s.radius * .22));
    const horizon = 1800 + clearance * 2;
    const near = [];
    let blocked = false;
    for (const r of w.terrain) {
        if (r.kind !== 'asteroid' || (r.hp ?? 1) <= 0 || (0, math_1.dist)(r, s) > horizon + r.radius)
            continue;
        near.push(r);
        // An autonomous approach ends at its firing station. Commit to a
        // detour only for a blocked hull path. Local steering handles margins.
        if ((0, math_1.pointSegment)(r, s, station ?? goal) < r.radius + (station ? s.radius : clearance))
            blocked = true;
    }
    if (!blocked)
        return;
    // Bound graph size independently of the amount of debris on the map.
    const rocks = near.sort((a, b) => (0, math_1.dist)(a, s) - a.radius - ((0, math_1.dist)(b, s) - b.radius)).slice(0, 8);
    const inside = rocks.filter(r => (0, math_1.dist)(s, r) < r.radius + clearance);
    const nodes = [s, goal];
    const add = (p) => {
        if (rocks.every(r => (0, math_1.dist)(r, p) >= r.radius + clearance))
            nodes.push(p);
    };
    for (const r of rocks) {
        // The polygon is circumscribed so adjacent samples also have clearance.
        const reach = (r.radius + clearance) / Math.cos(Math.PI / 8) + 16;
        for (let i = 0; i < 8; i++) {
            const a = -i * math_1.TAU / 8;
            add({ x: r.x + reach * Math.cos(a), y: r.y + reach * Math.sin(a) });
        }
    }
    // A ship already between two inflated envelopes may only be able to back
    // straight out. Include both normals to the line joining their centres.
    if (inside.length >= 2) {
        const [a, b] = inside, n = (0, math_1.normalize)(a.y - b.y, b.x - a.x);
        const reach = Math.max(a.radius, b.radius) + clearance + 20;
        for (const side of [-1, 1])
            add({ x: s.x + side * reach * n.x, y: s.y + side * reach * n.y });
    }
    function clear(a, b) {
        for (const r of rocks) {
            if (a === s && inside.includes(r)) {
                // First leg may leave a safety margin, never drive deeper into it.
                if ((b.x - s.x) * (s.x - r.x) + (b.y - s.y) * (s.y - r.y) < -.001)
                    return false;
            }
            else if ((0, math_1.pointSegment)(r, a, b) < r.radius + clearance)
                return false;
        }
        return true;
    }
    const costs = nodes.map(() => Infinity), first = nodes.map(() => -1), done = new Set();
    costs[0] = 0;
    for (let k = 0; k < nodes.length; k++) {
        let u = -1, best = Infinity;
        for (let i = 0; i < nodes.length; i++)
            if (!done.has(i)) {
                const estimate = costs[i] + (0, math_1.dist)(nodes[i], goal);
                if (estimate < best) {
                    best = estimate;
                    u = i;
                }
            }
        if (u < 0)
            return;
        if (u === 1)
            return { point: nodes[first[u]], extract: inside.length > 0 };
        done.add(u);
        for (let v = 1; v < nodes.length; v++) {
            if (done.has(v))
                continue;
            const cost = costs[u] + (0, math_1.dist)(nodes[u], nodes[v]);
            if (cost >= costs[v] || !clear(nodes[u], nodes[v]))
                continue;
            costs[v] = cost;
            first[v] = u === 0 ? v : first[u];
        }
    }
}
