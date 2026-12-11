import { Vec, World } from './types';
export const TAU = Math.PI * 2, DT = 1 / 30, CELL = 7;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
export const normAngle = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const normalize = (x: number, y: number): Vec => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
export const rotate = (x: number, y: number, a: number): Vec => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
export const key = (x: number, y: number) => `${x},${y}`;
export function random(w: Pick<World, 'rng'>): number { let t = w.rng += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); w.rng >>>= 0; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
export function hash(n: number): number { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
export function pointSegment(p: Vec, a: Vec, b: Vec): number { const x = b.x - a.x, y = b.y - a.y; const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y); }
export function segmentCircle(a: Vec, b: Vec, c: Vec, r: number): number | null { const dx = b.x - a.x, dy = b.y - a.y, fx = a.x - c.x, fy = a.y - c.y; const A = dx * dx + dy * dy; if (A < 1e-10)
    return fx * fx + fy * fy <= r * r ? 0 : null; const B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - r * r, D = B * B - 4 * A * C; if (C < 0)
    return 0; if (D < 0)
    return null; const t = (-B - Math.sqrt(D)) / (2 * A); return t >= 0 && t <= 1 ? t : null; }
export const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
export const deepClone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
