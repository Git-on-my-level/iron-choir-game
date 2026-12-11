"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BodyIndex = exports.overlaps = exports.bodyBounds = void 0;
exports.indexPhase = indexPhase;
exports.endIndexPhase = endIndexPhase;
exports.queryBodies = queryBodies;
const bodyBounds = (s) => { const r = Math.max(s.radius, s.cap.shieldRadius || 0); return { minX: s.x - r, minY: s.y - r, maxX: s.x + r, maxY: s.y + r }; };
exports.bodyBounds = bodyBounds;
const overlaps = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
exports.overlaps = overlaps;
class BodyIndex {
    constructor(bodies, sweepSeconds = 0) {
        this.levels = new Map();
        for (let order = 0; order < bodies.length; order++) {
            const body = bodies[order];
            if (!body.parts.length)
                continue;
            const bounds = (0, exports.bodyBounds)(body);
            const pad = sweepSeconds * (Math.hypot(body.vx, body.vy) + Math.max(0, body.cap.acceleration) * sweepSeconds) + .01;
            if (sweepSeconds > 0) {
                bounds.minX -= pad;
                bounds.minY -= pad;
                bounds.maxX += pad;
                bounds.maxY += pad;
            }
            const diameter = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
            const size = 256 * 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(1, diameter / 256))));
            let level = this.levels.get(size);
            if (!level) {
                level = { size, cells: new Map(), entries: [] };
                this.levels.set(size, level);
            }
            const entry = { body, bounds, order };
            level.entries.push(entry);
            for (let x = Math.floor(bounds.minX / size); x <= Math.floor(bounds.maxX / size); x++)
                for (let y = Math.floor(bounds.minY / size); y <= Math.floor(bounds.maxY / size); y++) {
                    const key = `${x},${y}`, cell = level.cells.get(key);
                    if (cell)
                        cell.push(entry);
                    else
                        level.cells.set(key, [entry]);
                }
        }
    }
    query(bounds) {
        const found = new Map();
        for (const level of this.levels.values()) {
            const x0 = Math.floor(bounds.minX / level.size), x1 = Math.floor(bounds.maxX / level.size), y0 = Math.floor(bounds.minY / level.size), y1 = Math.floor(bounds.maxY / level.size);
            const add = (e) => { if (!found.has(e.order) && (0, exports.overlaps)(e.bounds, bounds))
                found.set(e.order, e); };
            // A system-wide scan is cheaper than visiting millions of absent cells in a huge query.
            if ((x1 - x0 + 1) * (y1 - y0 + 1) > level.cells.size * 2 + 8)
                for (const e of level.entries)
                    add(e);
            else
                for (let x = x0; x <= x1; x++)
                    for (let y = y0; y <= y1; y++)
                        for (const e of level.cells.get(`${x},${y}`) || [])
                            add(e);
        }
        return [...found.values()].sort((a, b) => a.order - b.order).map(e => e.body);
    }
    circle(x, y, r) { return this.query({ minX: x - r, minY: y - r, maxX: x + r, maxY: y + r }); }
}
exports.BodyIndex = BodyIndex;
// An index is valid only inside an explicitly bracketed simulation phase. Outside a
// phase (editor, test, bridge, manual damage) fall back to current truth, never stale data.
const active = new WeakMap();
function indexPhase(w, sweepSeconds = 0) { active.set(w, new BodyIndex(w.ships, sweepSeconds)); }
function endIndexPhase(w) { active.delete(w); }
function queryBodies(w, x, y, r) {
    const bounds = { minX: x - r, minY: y - r, maxX: x + r, maxY: y + r }, index = active.get(w);
    const result = index ? index.query(bounds) : w.ships.filter(s => s.parts.length && (0, exports.overlaps)((0, exports.bodyBounds)(s), bounds));
    if (w.diagnostics) {
        w.diagnostics.spatialQueries++;
        w.diagnostics.spatialCandidates += result.length;
        w.diagnostics.bruteCandidates += w.ships.length;
    }
    return result;
}
