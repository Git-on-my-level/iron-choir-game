"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localBounds = localBounds;
exports.partBounds = partBounds;
exports.materialCandidates = materialCandidates;
exports.localPolygon = localPolygon;
exports.worldPart = worldPart;
exports.nearestMaterialPoint = nearestMaterialPoint;
const math_1 = require("./math");
const tiles_1 = require("./tiles");
const spatial_1 = require("./spatial");
function localBounds(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
}
function partBounds(p) { return { minX: p.x - (0, tiles_1.tileWidth)(p) / 2, maxX: p.x + (0, tiles_1.tileWidth)(p) / 2, minY: p.y - (0, tiles_1.tileHeight)(p) / 2, maxY: p.y + (0, tiles_1.tileHeight)(p) / 2 }; }
function materialCandidates(s, b) {
    const unit = s.cellSize || math_1.CELL, x0 = Math.floor((b.minX + s.offsetX) / unit - .5), x1 = Math.ceil((b.maxX + s.offsetX) / unit + .5), y0 = Math.floor((b.minY + s.offsetY) / unit - .5), y1 = Math.ceil((b.maxY + s.offsetY) / unit + .5);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > s.grid.size * 2 + 8)
        return s.parts.filter(p => p.hp > 0 && (0, spatial_1.overlaps)(partBounds(p), b));
    const parts = new Map();
    for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
            const p = s.grid.get(`${x},${y}`);
            if (p && p.hp > 0 && (0, spatial_1.overlaps)(partBounds(p), b))
                parts.set(p.id, p);
        }
    return [...parts.values()].sort((a, b) => a.id - b.id);
}
function localPolygon(s, points) { return points.map(p => (0, math_1.rotate)(p.x - s.x, p.y - s.y, -s.angle)); }
function worldPart(s, p) { return (0, tiles_1.tilePolygon)(p).map(v => { const q = (0, math_1.rotate)(v.x, v.y, s.angle); return { x: s.x + q.x, y: s.y + q.y }; }); }
/** Nearest actual tissue/plate in a bounded neighborhood; no filled convex court. */
function nearestMaterialPoint(s, point, radius) {
    const local = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle);
    let best = Infinity, nearest;
    for (const p of materialCandidates(s, { minX: local.x - radius, minY: local.y - radius, maxX: local.x + radius, maxY: local.y + radius })) {
        const poly = (0, tiles_1.tilePolygon)(p);
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((local.x - a.x) * dx + (local.y - a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy))), q = { x: a.x + t * dx, y: a.y + t * dy }, d = (q.x - local.x) ** 2 + (q.y - local.y) ** 2;
            if (d < best) {
                best = d;
                nearest = q;
            }
        }
    }
    if (!nearest)
        return;
    const q = (0, math_1.rotate)(nearest.x, nearest.y, s.angle);
    return { x: s.x + q.x, y: s.y + q.y };
}
