"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROCK_LIMIT = void 0;
exports.prepareRock = prepareRock;
exports.rockBody = rockBody;
exports.saveRock = saveRock;
exports.rockPolygon = rockPolygon;
exports.strikeRock = strikeRock;
exports.advanceRocks = advanceRocks;
exports.fractureRocks = fractureRocks;
exports.seedOutskirts = seedOutskirts;
const ships_1 = require("./ships");
const math_1 = require("./math");
exports.ROCK_LIMIT = 420;
function prepareRock(t) {
    if (t.kind !== 'asteroid')
        return;
    t.mass ?? (t.mass = Math.max(4, Math.pow(t.radius, 3) * .014));
    t.maxHp ?? (t.maxHp = Math.max(45, Math.pow(t.radius, 1.45) * 2.2));
    t.hp ?? (t.hp = t.maxHp);
    t.vx ?? (t.vx = ((0, math_1.hash)(t.seed + 70) - .5) * 3);
    t.vy ?? (t.vy = ((0, math_1.hash)(t.seed + 81) - .5) * 3);
    t.angle ?? (t.angle = (0, math_1.hash)(t.seed + 33) * Math.PI * 2);
    t.omega ?? (t.omega = ((0, math_1.hash)(t.seed + 43) - .5) * .025);
    t.fracture ?? (t.fracture = 0);
}
/** A one-piece boulder proxy keeps terrain out of captains, victory logic and fleet permissions. */
function rockBody(w, t) {
    prepareRock(t);
    const cache = w.rockBodies ?? (w.rockBodies = new Map());
    let s = cache.get(t.id);
    if (!s) {
        const p = { id: 0, gx: 0, gy: 0, x: 0, y: 0, width: t.radius * 2, height: t.radius * 2, kind: 'structure', hp: t.hp, maxHp: t.maxHp, mass: t.mass, demand: 0, output: 0, charge: 0, maxCharge: 0, supplied: 0, cooldown: 0, sector: 0, links: [], bus: -1, connected: false };
        s = { id: t.id, root: t.id, name: 'Drifting rock', neutral: true, hull: 'needle', team: 0, x: t.x, y: t.y, vx: 0, vy: 0, angle: 0, omega: 0, parts: [p], grid: new Map(), offsetX: 0, offsetY: 0, radius: t.radius, collisionHull: [], inertia: 1, collisionGraceUntil: 0, navigation: { phase: 'Ballistic material', brakingDistance: null }, originalMass: t.mass, originalParts: 1, cap: (0, ships_1.emptyCapabilities)(), shields: [0, 0, 0, 0], flash: [0, 0, 0, 0], power: { engines: 0, weapons: 0, shields: 0 }, doctrine: 'sentry', intents: [], currentMission: { kind: 'hold' }, activeBy: { movement: 'physics', targeting: 'physics', power: 'physics', doctrine: 'physics' }, trace: 'Ballistic material', desired: { x: t.x, y: t.y }, desiredAngle: 0, throttle: 0, dirty: false, revision: 0, hitFlash: 0, initial: {}, damageDealt: 0, damageTaken: 0, captainMemory: null, cellSize: t.radius };
        cache.set(t.id, s);
    }
    s.x = t.x;
    s.y = t.y;
    s.vx = t.vx;
    s.vy = t.vy;
    s.angle = t.angle;
    s.omega = t.omega;
    s.cap.mass = t.mass;
    s.inertia = t.mass * t.radius * t.radius * .4;
    s.parts[0].hp = t.hp;
    return s;
}
function saveRock(t, s) { t.x = s.x; t.y = s.y; t.vx = s.vx; t.vy = s.vy; t.angle = s.angle; t.omega = s.omega; t.hp = s.parts[0].hp; }
function rockPolygon(t) {
    const points = [];
    for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + (t.angle || 0), r = t.radius * (.88 + (0, math_1.hash)(t.seed + i) * .12);
        points.push({ x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r });
    }
    return points;
}
function strikeRock(w, t, energy, source, velocity) {
    const s = rockBody(w, t), before = s.parts[0].hp;
    (0, ships_1.damagePart)(w, s, s.parts[0], Math.max(0, energy), undefined);
    w.metrics.rockDamage = (w.metrics.rockDamage || 0) + before - s.parts[0].hp;
    // Bounded projectile impulse; not a free source of capital-scale collision energy.
    if (velocity) {
        const speed = Math.hypot(velocity.x, velocity.y) || 1, j = Math.sqrt(Math.max(0, energy)) * .4;
        s.vx += velocity.x / speed * j / s.cap.mass;
        s.vy += velocity.y / speed * j / s.cap.mass;
    }
    saveRock(t, s);
}
function advanceRocks(w, dt) {
    for (const t of w.terrain)
        if (t.kind === 'asteroid') {
            prepareRock(t);
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.angle += t.omega * dt;
        }
}
function fractureRocks(w) {
    const survivors = w.terrain.filter(t => t.kind !== 'asteroid' || (t.hp ?? 1) > 0), broken = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) <= 0);
    for (const t of broken) {
        prepareRock(t);
        w.rockBodies?.delete(t.id);
        w.metrics.rocksFractured = (w.metrics.rocksFractured || 0) + 1;
        w.asteroidRevision = (w.asteroidRevision || 0) + 1;
        w.effects.push({ kind: 'blast', x: t.x, y: t.y, vx: t.vx, vy: t.vy, size: t.radius, life: .65, maxLife: .65, team: 0 });
        if (t.radius < 22 || t.fracture >= 3 || survivors.length + 2 > exports.ROCK_LIMIT) {
            w.asteroidMassDust = (w.asteroidMassDust || 0) + t.mass;
            continue;
        }
        const f = .42 + (0, math_1.hash)(t.seed + 19) * .16, angle = (0, math_1.hash)(t.seed + 117) * Math.PI * 2, n = { x: Math.cos(angle), y: Math.sin(angle) };
        // Existing momentum partitions exactly. Very small separating impulse comes from fracture work.
        for (let i = 0; i < 2; i++) {
            const fraction = i === 0 ? f : 1 - f, sign = i === 0 ? -1 : 1, r = t.radius * Math.cbrt(fraction) * .85, offset = sign * t.radius * (i === 0 ? 1 - f : f) * 1.25;
            const child = { id: `rock-${++w.nextId}`, kind: 'asteroid', x: t.x + n.x * offset, y: t.y + n.y * offset, radius: r, seed: t.seed + 101 + i * 53,
                mass: t.mass * fraction, maxHp: t.maxHp * fraction * .36, hp: t.maxHp * fraction * .36,
                vx: t.vx + n.x * sign * .6 / fraction, vy: t.vy + n.y * sign * .6 / fraction, angle: t.angle, omega: t.omega, fracture: t.fracture + 1, rim: t.rim };
            survivors.push(child);
        }
    }
    w.terrain = survivors;
}
/** Clumped, multi-depth outskirts with clear navigable channels, not equally spaced giant beads. */
function seedOutskirts(w, extent) {
    if (!w.bounds)
        return;
    const b = w.bounds;
    for (let cluster = 0; cluster < 24; cluster++) {
        const angle = cluster / 24 * Math.PI * 2 + ((0, math_1.random)(w) - .5) * .16, depth = b.radius + b.band * (.30 + (0, math_1.random)(w) * 1.3);
        const count = 5 + Math.floor((0, math_1.random)(w) * 6);
        for (let i = 0; i < count; i++) {
            const a = angle + ((0, math_1.random)(w) - .5) * .18, r = depth + ((0, math_1.random)(w) - .5) * b.band * .85;
            const size = (0, math_1.clamp)(extent * .007, 24, 145) * (.35 + Math.pow((0, math_1.random)(w), 2) * 3.3);
            const t = { id: `rim-${cluster}-${i}`, kind: 'asteroid', x: Math.cos(a) * r, y: Math.sin(a) * r, radius: size, seed: Math.floor((0, math_1.random)(w) * 100000), rim: true };
            if (w.terrain.some(q => q.kind === 'asteroid' && Math.hypot(q.x - t.x, q.y - t.y) < q.radius + t.radius + 12))
                continue;
            prepareRock(t);
            w.terrain.push(t);
        }
    }
    for (const t of w.terrain)
        prepareRock(t);
}
