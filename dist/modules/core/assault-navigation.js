"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.observedClear = observedClear;
exports.toObservedWorld = toObservedWorld;
exports.findBreachRoute = findBreachRoute;
exports.gapRun = gapRun;
exports.weakpointAim = weakpointAim;
const math_1 = require("./math");
const navigation_1 = require("./navigation");
function boxHit(a, b, t, pad = 0) {
    let lo = 0, hi = 1;
    for (const [p, v, min, max] of [[a.x, b.x - a.x, t.x - t.width / 2 - pad, t.x + t.width / 2 + pad], [a.y, b.y - a.y, t.y - t.height / 2 - pad, t.y + t.height / 2 + pad]]) {
        if (Math.abs(v) < 1e-9) {
            if (p < min || p > max)
                return;
            continue;
        }
        let t1 = (min - p) / v, t2 = (max - p) / v;
        if (t1 > t2)
            [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
        if (lo > hi)
            return;
    }
    return lo;
}
function observedClear(c, a, b, pad) {
    return !!c.snapshot && !c.snapshot.tiles.some(t => boxHit(a, b, t, pad) !== undefined);
}
function firstMaterial(c, a, b) {
    let best = Infinity, chosen;
    for (const t of c.snapshot?.tiles || []) {
        const hit = boxHit(a, b, t);
        if (hit !== undefined && hit < best) {
            best = hit;
            chosen = t;
        }
    }
    return chosen;
}
const local = (s, c) => (0, math_1.rotate)(s.x - c.x, s.y - c.y, -c.bearing);
function toObservedWorld(p, c) { const v = (0, math_1.rotate)(p.x, p.y, c.bearing); return { x: c.x + v.x, y: c.y + v.y }; }
/** Dijkstra over <= 8,100 nodes; one construction per committed run, not per tick. */
function findBreachRoute(s, c, reactorsOnly = false) {
    if (!c.snapshot || !c.snapshot.compound || c.quality < .5 || c.radius < s.radius * 4 || (0, math_1.dist)(s, c) > c.radius + 4500)
        return;
    const pad = s.radius * 1.05 + 18, step = Math.max(pad * 1.2, c.radius * 2.5 / 76), half = Math.ceil((c.radius + pad * 3) / step), n = half * 2 + 1, total = n * n;
    if (total > 10000)
        return;
    const blocked = new Uint8Array(total), world = (id) => ({ x: (id % n - half) * step, y: (Math.floor(id / n) - half) * step });
    const cell = (p) => ({ x: (0, math_1.clamp)(Math.round(p.x / step) + half, 0, n - 1), y: (0, math_1.clamp)(Math.round(p.y / step) + half, 0, n - 1) });
    for (const t of c.snapshot.tiles) {
        const a = cell({ x: t.x - t.width / 2 - pad, y: t.y - t.height / 2 - pad }), b = cell({ x: t.x + t.width / 2 + pad, y: t.y + t.height / 2 + pad });
        for (let y = a.y; y <= b.y; y++)
            for (let x = a.x; x <= b.x; x++) {
                const p = world(y * n + x);
                if (Math.abs(p.x - t.x) <= t.width / 2 + pad && Math.abs(p.y - t.y) <= t.height / 2 + pad)
                    blocked[y * n + x] = 1;
            }
    }
    const startPos = local(s, c), at = cell(startPos);
    let start = at.y * n + at.x;
    if (blocked[start]) {
        let best = Infinity;
        for (let id = 0; id < total; id++) {
            if (blocked[id])
                continue;
            const p = world(id), d = (0, math_1.dist)(p, startPos);
            if (d < best && d < pad * 4 && observedClear(c, startPos, p, pad * .65)) {
                best = d;
                start = id;
            }
        }
        if (!Number.isFinite(best))
            return;
    }
    const costs = new Float64Array(total);
    costs.fill(Infinity);
    const prev = new Int32Array(total);
    prev.fill(-1);
    costs[start] = 0;
    const heap = [];
    const push = (id, cost) => { heap.push({ id, cost }); let i = heap.length - 1; while (i) {
        const p = (i - 1) >> 1;
        if (heap[p].cost <= cost)
            break;
        heap[i] = heap[p];
        i = p;
    } heap[i] = { id, cost }; };
    const pop = () => { const out = heap[0], v = heap.pop(); if (heap.length) {
        let i = 0;
        while (i * 2 + 1 < heap.length) {
            let j = i * 2 + 1;
            if (j + 1 < heap.length && heap[j + 1].cost < heap[j].cost)
                j++;
            if (heap[j].cost >= v.cost)
                break;
            heap[i] = heap[j];
            i = j;
        }
        heap[i] = v;
    } return out; };
    push(start, 0);
    while (heap.length) {
        const at = pop(), id = at.id;
        if (at.cost !== costs[id])
            continue;
        const x = id % n, y = Math.floor(id / n);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= n || yy >= n)
                continue;
            const v = yy * n + xx;
            if (blocked[v] || dx && dy && (blocked[y * n + xx] || blocked[yy * n + x]))
                continue;
            const cost = at.cost + step * (dx && dy ? 1.414214 : 1);
            if (cost < costs[v]) {
                costs[v] = cost;
                prev[v] = id;
                push(v, cost);
            }
        }
    }
    const priorities = { reactor: 10, hangar: 7, capacitor: 6, shield: 4.5, engine: 3.5, railgun: 3, beam: 3, flak: 3, bomb: 3, missile: 3, torpedo: 3 };
    let best = -Infinity, end = -1, weak;
    const hardware = c.snapshot.tiles.filter(t => (priorities[t.kind] || 0) > 0 && (!reactorsOnly || t.kind === 'reactor'));
    for (const t of hardware) {
        for (let i = 0; i < 12; i++) {
            const a = i / 12 * Math.PI * 2, stand = Math.max(t.width, t.height) * .5 + Math.max(pad + step * .6, 170), p = cell({ x: t.x + Math.cos(a) * stand, y: t.y + Math.sin(a) * stand }), id = p.y * n + p.x;
            if (blocked[id] || !Number.isFinite(costs[id]))
                continue;
            const vantage = world(id);
            if ((0, math_1.dist)(vantage, t) > 440 + Math.max(t.width, t.height) * .4 || (0, math_1.dist)(vantage, { x: 0, y: 0 }) > c.snapshot.shieldRadius * .97)
                continue;
            if (firstMaterial(c, vantage, t) !== t)
                continue;
            const interior = (0, math_1.clamp)(1 - Math.hypot(t.x, t.y) / c.radius, 0, 1), benefit = priorities[t.kind] * (1 + interior * 1.5) * (1 + (1 - t.health) * .35);
            const score = benefit / (1 + costs[id] / 4500);
            if (score > best) {
                best = score;
                end = id;
                weak = t;
            }
        }
    }
    if (end < 0 || !weak)
        return;
    const raw = [];
    for (let p = end; p >= 0; p = prev[p]) {
        raw.unshift(world(p));
        if (p === start)
            break;
    }
    // Keep wide-clearance turns but remove unnecessary grid micro-waypoints.
    const path = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
        let j = raw.length - 1;
        while (j > i + 1 && !observedClear(c, raw[i], raw[j], pad + step * .1))
            j--;
        path.push(raw[j]);
        i = j;
    }
    return { path, aim: { x: weak.x, y: weak.y }, kind: weak.kind };
}
function gapRun(w, s, c, reactorsOnly = false) {
    let a = s.assault;
    if (a && (a.target !== c.id || !c.snapshot || w.time - c.seen > 2)) {
        s.assault = undefined;
        return;
    }
    if (!a) {
        if (w.time < (s.assaultRetry || 0))
            return;
        s.assaultRetry = w.time + 7 + (s.parts.length % 4);
        const route = findBreachRoute(s, c, reactorsOnly);
        if (!route)
            return;
        a = s.assault = { ...route, target: c.id, revision: c.revision || 0, checked: w.time, cursor: route.path.length > 1 && observedClear(c, local(s, c), route.path[1], s.radius * 1.1 + 18) ? 1 : 0, phase: 'ingress', fired: s.lastBombRelease ?? s.lastFired ?? -1, began: w.time };
        w.metrics.weakpointRuns = (w.metrics.weakpointRuns || 0) + 1;
    }
    const here = local(s, c), tol = Math.max(45, s.radius * .65);
    if (a.phase === 'ingress') {
        while (a.cursor < a.path.length - 1 && (0, math_1.dist)(here, a.path[a.cursor]) < tol + 40)
            a.cursor++;
        if (a.cursor === a.path.length - 1 && ((0, math_1.dist)(here, a.path[a.cursor]) < tol + 75 || (0, math_1.dist)(here, a.aim) < 400 && firstMaterial(c, here, a.aim)?.kind === a.kind)) {
            a.phase = 'release';
            a.began = w.time;
            a.fired = s.lastBombRelease ?? s.lastFired ?? -1;
        }
    }
    const bomb = s.parts.some(p => p.hp > 0 && p.kind === 'bomb'), fired = bomb ? (s.lastBombRelease ?? -1) > a.fired : (s.lastFired ?? -1) > a.fired && w.time - a.began > 3;
    if (a.phase === 'release' && (fired || w.time - a.began > 12)) {
        a.phase = 'egress';
        a.cursor = a.path.length - 1;
        a.began = w.time;
        if (fired)
            w.metrics.weakpointReleases = (w.metrics.weakpointReleases || 0) + 1;
    }
    if (a.phase === 'egress') {
        while (a.cursor > 0 && (0, math_1.dist)(here, a.path[a.cursor]) < tol + 65)
            a.cursor--;
        if (a.cursor === 0 && (0, math_1.dist)(here, a.path[0]) < tol + 90) {
            s.assault = undefined;
            s.attackRun = undefined;
            s.assaultRetry = w.time + 4;
            return;
        }
    }
    // Abort a stale or no-longer-clear plan rather than inventing a hull phase-through power.
    if (w.time - a.checked > 3) {
        a.checked = w.time;
        const to = a.path[a.cursor];
        if (!observedClear(c, here, to, s.radius * .9 + 8) && (0, math_1.dist)(here, to) > s.radius * 2) {
            s.assault = undefined;
            s.assaultRetry = w.time + 2;
            return;
        }
    }
    const goal = toObservedWorld(a.path[a.cursor], c), velocity = (0, navigation_1.arrivalVelocity)(s, goal);
    const maxPass = Math.max(55, Math.min(160, s.cap.maxSpeed * .34, Math.sqrt(Math.max(1, s.cap.acceleration) * Math.max(120, (0, math_1.dist)(s, goal)) * .24)));
    const relative = (0, navigation_1.limited)(velocity, maxPass), v = (0, navigation_1.limited)({ x: relative.x + c.vx, y: relative.y + c.vy }, s.cap.maxSpeed);
    const aim = toObservedWorld(a.aim, c), heading = a.phase === 'release' ? Math.atan2(aim.y - s.y, aim.x - s.x) : Math.atan2(v.y, v.x);
    return { point: goal, velocity: v, heading, trace: a.phase === 'ingress' ? `Breach approach · clear gap → ${a.kind}` : a.phase === 'release' ? `Inside shield · ${a.kind} release solution` : 'Breach egress · retracing clear corridor' };
}
function weakpointAim(s, c) {
    const a = s.assault;
    if (!a || a.target !== c.id || a.phase !== 'release' || !c.snapshot)
        return;
    const t = c.snapshot.tiles.find(t => (0, math_1.dist)(t, a.aim) < 2 && t.kind === a.kind);
    if (!t)
        return;
    const pos = toObservedWorld(a.aim, c);
    return { ...pos, vx: c.vx, vy: c.vy };
}
