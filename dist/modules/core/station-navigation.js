"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.surveyStation = surveyStation;
exports.chartSegmentBlocked = chartSegmentBlocked;
exports.chartPath = chartPath;
exports.routeWaypoint = routeWaypoint;
exports.nearbyChartWalls = nearbyChartWalls;
const math_1 = require("./math");
const tiles_1 = require("./tiles");
function surveyStation(s) {
    return { id: s.root, name: s.name, x: s.x, y: s.y, angle: s.angle, radius: s.radius,
        walls: s.parts.filter(p => p.hp > 0).map(p => ({ x: p.x, y: p.y, width: (0, tiles_1.tileWidth)(p), height: (0, tiles_1.tileHeight)(p) })) };
}
function rayBox(a, b, x, y, hw, hh) {
    let lo = 0, hi = 1;
    for (const [p, v, min, max] of [[a.x, b.x - a.x, x - hw, x + hw], [a.y, b.y - a.y, y - hh, y + hh]]) {
        if (Math.abs(v) < 1e-8) {
            if (p < min || p > max)
                return false;
            continue;
        }
        let t1 = (min - p) / v, t2 = (max - p) / v;
        if (t1 > t2)
            [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
        if (lo > hi)
            return false;
    }
    return true;
}
function chartSegmentBlocked(w, a, b, clearance = 0) {
    for (const s of w.chart?.structures || []) {
        const p = (0, math_1.rotate)(a.x - s.x, a.y - s.y, -s.angle), q = (0, math_1.rotate)(b.x - s.x, b.y - s.y, -s.angle);
        for (const wall of s.walls) {
            if (rayBox(p, q, wall.x, wall.y, wall.width / 2 + clearance, wall.height / 2 + clearance))
                return true;
        }
    }
    return false;
}
/** Small visibility-graph route search. Graph edges must have real hull clearance. */
function chartPath(w, start, goal, clearance) {
    if (!chartSegmentBlocked(w, start, goal, clearance))
        return [goal];
    const nodes = [start, goal, ...(w.chart?.nodes || [])], costs = nodes.map(() => Infinity), prev = nodes.map(() => -1), closed = new Set();
    costs[0] = 0;
    for (let k = 0; k < nodes.length; k++) {
        let u = -1;
        for (let i = 0; i < nodes.length; i++)
            if (!closed.has(i) && (u < 0 || costs[i] < costs[u]))
                u = i;
        if (u < 0 || !Number.isFinite(costs[u]))
            break;
        if (u === 1) {
            const path = [];
            for (let j = 1; j > 0; j = prev[j])
                path.unshift({ ...nodes[j] });
            return path;
        }
        closed.add(u);
        for (let v = 1; v < nodes.length; v++) {
            if (closed.has(v))
                continue;
            const distance = (0, math_1.dist)(nodes[u], nodes[v]);
            if (costs[u] + distance >= costs[v])
                continue;
            if (chartSegmentBlocked(w, nodes[u], nodes[v], clearance))
                continue;
            costs[v] = costs[u] + distance;
            prev[v] = u;
        }
    }
    return undefined;
}
function routeWaypoint(w, s, goal) {
    if (!w.chart?.structures.length || s.compound || s.cap.anchored)
        return { point: goal, routed: false, blocked: false };
    const clearance = Math.max(30, s.radius * .92), r = s.chartRoute;
    if (!r || (0, math_1.dist)(r.goal, goal) > Math.max(200, s.radius * .4) || w.time - r.checked > 4) {
        const path = chartPath(w, s, goal, clearance);
        s.chartRoute = { goal: { ...goal }, points: path || [], checked: w.time, blocked: !path };
    }
    const route = s.chartRoute;
    while (route.points.length > 1 && (0, math_1.dist)(s, route.points[0]) < Math.max(100, s.radius * .6))
        route.points.shift();
    if (route.blocked)
        return { point: { x: s.x, y: s.y }, routed: true, blocked: true };
    return { point: route.points[0] || goal, routed: route.points.length > 1, blocked: false };
}
/** Local chart material for collision avoidance inside a station's convex envelope. */
function nearbyChartWalls(w, s, distance) {
    const out = [];
    for (const st of w.chart?.structures || []) {
        const local = (0, math_1.rotate)(s.x - st.x, s.y - st.y, -st.angle);
        // A single closest point per wall prevents the outer bounding circle from filling the nave.
        for (let i = 0; i < st.walls.length; i++) {
            const wall = st.walls[i];
            const p = { x: (0, math_1.clamp)(local.x, wall.x - wall.width / 2, wall.x + wall.width / 2), y: (0, math_1.clamp)(local.y, wall.y - wall.height / 2, wall.y + wall.height / 2) };
            if ((0, math_1.dist)(local, p) > distance)
                continue;
            const v = (0, math_1.rotate)(p.x, p.y, st.angle);
            out.push({ x: st.x + v.x, y: st.y + v.y, radius: 5, id: st.id + ':' + i });
        }
    }
    return out;
}
