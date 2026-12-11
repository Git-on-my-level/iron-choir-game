"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.convexHull = convexHull;
exports.rebuildHull = rebuildHull;
exports.worldHull = worldHull;
exports.polygonContact = polygonContact;
exports.projectedRadius = projectedRadius;
exports.materialPolygonContact = materialPolygonContact;
exports.bodyContact = bodyContact;
const math_1 = require("./math");
const material_1 = require("./material");
const tiles_1 = require("./tiles");
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function convexHull(points) {
    const p = points.sort((a, b) => a.x - b.x || a.y - b.y).filter((v, i, a) => !i || v.x !== a[i - 1].x || v.y !== a[i - 1].y);
    if (p.length < 3)
        return p;
    const lo = [], hi = [];
    for (const v of p) {
        while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], v) <= 0)
            lo.pop();
        lo.push(v);
    }
    for (let i = p.length - 1; i >= 0; i--) {
        const v = p[i];
        while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], v) <= 0)
            hi.pop();
        hi.push(v);
    }
    lo.pop();
    hi.pop();
    return lo.concat(hi);
}
function rebuildHull(s) {
    const points = [];
    let inertia = 0;
    for (const p of s.parts) {
        if (p.hp <= 0)
            continue;
        inertia += p.mass * (p.x * p.x + p.y * p.y + ((0, tiles_1.tileWidth)(p) ** 2 + (0, tiles_1.tileHeight)(p) ** 2) / 12);
        // Mixed plates contribute their actual outer shape; no re-expansion into fine cells.
        points.push(...(0, tiles_1.tilePolygon)(p));
    }
    s.materialRevision = (s.materialRevision || 0) + 1;
    s.collisionHull = convexHull(points);
    s.inertia = Math.max(1, inertia);
}
const hullCache = new WeakMap();
function worldHull(s) {
    const revision = s.materialRevision ?? s.revision, c = hullCache.get(s);
    if (c && c.revision === revision && c.x === s.x && c.y === s.y && c.angle === s.angle)
        return c.hull;
    const hull = s.collisionHull.map(p => { const v = (0, math_1.rotate)(p.x, p.y, s.angle); return { x: s.x + v.x, y: s.y + v.y }; });
    hullCache.set(s, { revision, x: s.x, y: s.y, angle: s.angle, hull });
    return hull;
}
function projection(p, n) { let lo = Infinity, hi = -Infinity; for (const v of p) {
    const d = v.x * n.x + v.y * n.y;
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
} return [lo, hi]; }
/** Convex SAT with the contact located in the intersection, not at either body's origin. */
function polygonContact(a, b) {
    if (a.length < 3 || b.length < 3)
        return;
    let depth = Infinity, normal = { x: 1, y: 0 };
    for (const poly of [a, b])
        for (let i = 0; i < poly.length; i++) {
            const p = poly[i], q = poly[(i + 1) % poly.length], len = Math.hypot(q.x - p.x, q.y - p.y);
            if (len < 1e-8)
                continue;
            const n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
            const [al, ah] = projection(a, n), [bl, bh] = projection(b, n);
            if (ah <= bl || bh <= al)
                return;
            const left = ah - bl, right = bh - al, overlap = Math.min(left, right);
            if (overlap < depth) {
                depth = overlap;
                normal = left < right ? n : { x: -n.x, y: -n.y };
            }
        }
    // Clip A by B (both CCW from the monotone hull) to get a stable contact patch.
    let patch = a.slice();
    for (let i = 0; i < b.length && patch.length; i++) {
        const p = b[i], q = b[(i + 1) % b.length], input = patch;
        patch = [];
        for (let j = 0; j < input.length; j++) {
            const x = input[j], y = input[(j + 1) % input.length], dx = cross(p, q, x), dy = cross(p, q, y);
            if (dx >= -1e-7)
                patch.push(x);
            if ((dx >= 0) !== (dy >= 0)) {
                const t = dx / (dx - dy);
                patch.push({ x: x.x + (y.x - x.x) * t, y: x.y + (y.y - x.y) * t });
            }
        }
    }
    if (!patch.length)
        return;
    // Mean of extreme tangent coordinates avoids vertex-density bias along flat bows.
    const tangent = { x: -normal.y, y: normal.x };
    const [nl, nh] = projection(patch, normal), [tl, th] = projection(patch, tangent);
    const n = (nl + nh) * .5, t = (tl + th) * .5;
    return { normal, depth, point: { x: normal.x * n + tangent.x * t, y: normal.y * n + tangent.y * t } };
}
function projectedRadius(s, n, angle = s.angle) {
    const local = (0, math_1.rotate)(n.x, n.y, -angle);
    let r = 0;
    for (const v of s.collisionHull)
        r = Math.max(r, Math.abs(v.x * local.x + v.y * local.y));
    return r;
}
/** SAT against actual material. Convex broadphase never fills hangars or navigation channels. */
function materialPolygonContact(wall, polygon) {
    const local = (0, material_1.localPolygon)(wall, polygon);
    if (!local.length)
        return;
    let best;
    for (const part of (0, material_1.materialCandidates)(wall, (0, material_1.localBounds)(local))) {
        const contact = polygonContact((0, tiles_1.tilePolygon)(part), local);
        if (contact && (!best || contact.depth > best.depth))
            best = contact;
    }
    if (!best)
        return;
    const n = (0, math_1.rotate)(best.normal.x, best.normal.y, wall.angle), p = (0, math_1.rotate)(best.point.x, best.point.y, wall.angle);
    return { depth: best.depth, normal: n, point: { x: wall.x + p.x, y: wall.y + p.y } };
}
/** Every hull is a union of surviving plates, regardless of its authored shape/class.
 * Convex SAT rejects candidates only. A destroyed corridor in a formerly solid hull
 * is as real as a purpose-built station gate. */
function bodyContact(a, b) {
    const ah = worldHull(a), bh = worldHull(b);
    if (!polygonContact(ah, bh))
        return;
    const other = a.parts.length <= b.parts.length ? a : b, wall = other === a ? b : a;
    const wallHull = wall === a ? ah : bh;
    let best;
    for (const part of (0, material_1.materialCandidates)(other, (0, material_1.localBounds)((0, material_1.localPolygon)(other, wallHull)))) {
        const m = materialPolygonContact(wall, (0, material_1.worldPart)(other, part));
        if (m && (!best || m.depth > best.depth))
            best = m;
    }
    if (!best)
        return;
    return { ...best, normal: wall === a ? best.normal : { x: -best.normal.x, y: -best.normal.y } };
}
