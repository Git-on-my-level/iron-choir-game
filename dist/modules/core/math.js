"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deepClone = exports.finite = exports.key = exports.rotate = exports.normalize = exports.normAngle = exports.dist = exports.lerp = exports.clamp = exports.CELL = exports.DT = exports.TAU = void 0;
exports.random = random;
exports.hash = hash;
exports.pointSegment = pointSegment;
exports.segmentCircle = segmentCircle;
exports.TAU = Math.PI * 2, exports.DT = 1 / 30, exports.CELL = 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
exports.clamp = clamp;
const lerp = (a, b, t) => a + (b - a) * t;
exports.lerp = lerp;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
exports.dist = dist;
const normAngle = (a) => ((a + Math.PI) % exports.TAU + exports.TAU) % exports.TAU - Math.PI;
exports.normAngle = normAngle;
const normalize = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
exports.normalize = normalize;
const rotate = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
exports.rotate = rotate;
const key = (x, y) => `${x},${y}`;
exports.key = key;
function random(w) { let t = w.rng += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); w.rng >>>= 0; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function hash(n) { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function pointSegment(p, a, b) { const x = b.x - a.x, y = b.y - a.y; const t = (0, exports.clamp)(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y); }
function segmentCircle(a, b, c, r) {
    const dx = b.x - a.x, dy = b.y - a.y, fx = a.x - c.x, fy = a.y - c.y;
    const A = dx * dx + dy * dy;
    if (A < 1e-10)
        return fx * fx + fy * fy <= r * r ? 0 : null;
    const B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - r * r, D = B * B - 4 * A * C;
    if (C < 0)
        return 0;
    if (D < 0)
        return null;
    const t = (-B - Math.sqrt(D)) / (2 * A);
    return t >= 0 && t <= 1 ? t : null;
}
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
exports.finite = finite;
const deepClone = (x) => JSON.parse(JSON.stringify(x));
exports.deepClone = deepClone;
