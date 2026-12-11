"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tileHeight = exports.tileWidth = void 0;
exports.tilePolygon = tilePolygon;
exports.populateGrid = populateGrid;
exports.mergeMundane = mergeMundane;
exports.segmentPolygon = segmentPolygon;
exports.raycastTile = raycastTile;
const math_1 = require("./math");
const tileWidth = (p) => p.width ?? math_1.CELL;
exports.tileWidth = tileWidth;
const tileHeight = (p) => p.height ?? math_1.CELL;
exports.tileHeight = tileHeight;
function tilePolygon(p) {
    const a = (p.width ?? math_1.CELL) / 2, b = (p.height ?? math_1.CELL) / 2;
    const local = p.shape === 'wedge' ? (p.wedgeSide === -1 ? [[-a, -b], [a, b], [-a, b]] : [[-a, -b], [a, -b], [-a, b]]) : [[-a, -b], [a, -b], [a, b], [-a, b]];
    return local.map(([x, y]) => ({ x: p.x + x, y: p.y + y }));
}
function populateGrid(s) {
    s.grid = new Map();
    for (const p of s.parts)
        if (p.hp > 0)
            for (let x = 0; x < (p.spanX ?? 1); x++)
                for (let y = 0; y < (p.spanY ?? 1); y++)
                    s.grid.set((0, math_1.key)(p.gx + x, p.gy + y), p);
    const neighbors = new Map();
    const connect = (p, q) => { if (!q || p === q)
        return; let set = neighbors.get(p.id); if (!set) {
        set = new Set();
        neighbors.set(p.id, set);
    } set.add(q.id); };
    for (const p of s.parts) {
        if (p.hp <= 0)
            continue;
        const sx = p.spanX ?? 1, sy = p.spanY ?? 1;
        for (let x = 0; x < sx; x++) {
            connect(p, s.grid.get((0, math_1.key)(p.gx + x, p.gy - 1)));
            connect(p, s.grid.get((0, math_1.key)(p.gx + x, p.gy + sy)));
        }
        for (let y = 0; y < sy; y++) {
            connect(p, s.grid.get((0, math_1.key)(p.gx - 1, p.gy + y)));
            connect(p, s.grid.get((0, math_1.key)(p.gx + sx, p.gy + y)));
        }
    }
    s.structuralGraph = new Map([...neighbors].map(([id, ns]) => [id, [...ns]]));
}
/** Greedy rectangular packing: hardware never merges, gaps stay gaps, mass and HP are conserved.
 * Truss/bulkhead material factors are applied during generation, not silently by the optimizer. */
function mergeMundane(parts, unit, style) {
    if (unit === math_1.CELL && style === 'plates')
        return parts;
    const map = new Map(parts.map(p => [(0, math_1.key)(p.gx, p.gy), p])), used = new Set(), out = [];
    for (const p of parts) {
        if (used.has(p.id))
            continue;
        if (!['armor', 'structure'].includes(p.kind) || p.shape === 'wedge') {
            out.push(p);
            used.add(p.id);
            continue;
        }
        const limits = p.kind === 'armor' ? [3, 1] : style === 'bulkheads' ? (Math.abs(p.gx) % 5 === 0 ? [1, 6] : [4, 1]) : style === 'truss' ? [4, 2] : [2, 2];
        const same = (q) => q && !used.has(q.id) && q.kind === p.kind && q.layer === p.layer && q.material === p.material && q.shape !== 'wedge' && Math.abs(q.maxHp - p.maxHp) < .001;
        let sx = 1, sy = 1;
        while (sx < limits[0] && same(map.get((0, math_1.key)(p.gx + sx, p.gy))))
            sx++;
        while (sy < limits[1] && Array.from({ length: sx }, (_, dx) => same(map.get((0, math_1.key)(p.gx + dx, p.gy + sy)))).every(Boolean))
            sy++;
        let mass = 0, hp = 0;
        for (let dx = 0; dx < sx; dx++)
            for (let dy = 0; dy < sy; dy++) {
                const q = map.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                used.add(q.id);
                mass += q.mass;
                hp += q.maxHp;
            }
        out.push({ ...p, x: (p.gx + (sx - 1) / 2) * unit, y: (p.gy + (sy - 1) / 2) * unit, width: sx * unit, height: sy * unit, spanX: sx, spanY: sy, mass, hp, maxHp: hp, shape: p.kind === 'structure' && style === 'truss' ? 'truss' : 'rect' });
    }
    return out;
}
/** Convex clipping returns the entering fraction, including exact triangular wedge boundaries. */
function segmentPolygon(a, b, poly) {
    let lo = 0, hi = 1;
    const vx = b.x - a.x, vy = b.y - a.y;
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], ex = q.x - p.x, ey = q.y - p.y;
        const c = ex * (a.y - p.y) - ey * (a.x - p.x), v = ex * vy - ey * vx;
        if (Math.abs(v) < 1e-12) {
            if (c < -.00001)
                return;
            continue;
        }
        const t = -c / v;
        if (v > 0)
            lo = Math.max(lo, t);
        else
            hi = Math.min(hi, t);
        if (lo > hi + 1e-8)
            return;
    }
    return lo >= 0 && lo <= 1 ? lo : undefined;
}
function raycastTile(s, a, b, ignorePart) {
    const p = (0, math_1.rotate)(a.x - s.x, a.y - s.y, -s.angle), q = (0, math_1.rotate)(b.x - s.x, b.y - s.y, -s.angle), u = s.cellSize ?? math_1.CELL;
    if (!s.collisionHull.length)
        return;
    const xs = s.collisionHull.map(v => v.x), ys = s.collisionHull.map(v => v.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    let lo = 0, hi = 1;
    for (const [x, d, min, max] of [[p.x, q.x - p.x, minX, maxX], [p.y, q.y - p.y, minY, maxY]]) {
        if (Math.abs(d) < 1e-9) {
            if (x < min || x > max)
                return;
        }
        else {
            let t1 = (min - x) / d, t2 = (max - x) / d;
            if (t1 > t2)
                [t1, t2] = [t2, t1];
            lo = Math.max(lo, t1);
            hi = Math.min(hi, t2);
            if (lo > hi)
                return;
        }
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) * (hi - lo) / (u * .42))), seen = new Set();
    let best;
    for (let i = 0; i <= steps; i++) {
        const t = lo + (hi - lo) * i / steps, lx = p.x + (q.x - p.x) * t, ly = p.y + (q.y - p.y) * t;
        const gx = Math.floor((lx + s.offsetX) / u + .5), gy = Math.floor((ly + s.offsetY) / u + .5), part = s.grid.get((0, math_1.key)(gx, gy));
        if (!part || part.id === ignorePart || part.hp <= 0 || seen.has(part.id))
            continue;
        seen.add(part.id);
        const hit = segmentPolygon(p, q, tilePolygon(part));
        if (hit !== undefined && (!best || hit < best.t))
            best = { part, t: hit, point: { x: a.x + (b.x - a.x) * hit, y: a.y + (b.y - a.y) * hit } };
        if (best && t > best.t + .01)
            break;
    }
    return best;
}
