"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROCK_LIMIT = void 0;
exports.prepareRock = prepareRock;
exports.rockBody = rockBody;
exports.saveRock = saveRock;
exports.rockPolygon = rockPolygon;
exports.liveRock = liveRock;
exports.firstRockHit = firstRockHit;
exports.strikeRock = strikeRock;
exports.advanceRocks = advanceRocks;
exports.fractureRocks = fractureRocks;
exports.seedOutskirts = seedOutskirts;
const ships_1 = require("./ships");
const math_1 = require("./math");
const tiles_1 = require("./tiles");
exports.ROCK_LIMIT = 420;
function prepareRock(t) {
    if (t.kind !== 'asteroid')
        return;
    t.mass ?? (t.mass = Math.max(4, Math.pow(t.radius, 3) * .014));
    // A through-crack follows the span of the boulder, while inertia still follows volume.
    t.maxHp ?? (t.maxHp = Math.max(36, t.radius * 2.4, t.hp ?? 0));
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
function liveRock(w, id) {
    return id ? w.terrain.find(t => t.kind === 'asteroid' && t.id === id && (t.hp ?? 1) > 0) : undefined;
}
/** A charted circle only rejects distant candidates. Clip the full segment against rotating material. */
function firstRockHit(w, a, b) {
    let hit;
    const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x), top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    for (const rock of w.terrain) {
        if (rock.kind !== 'asteroid' || (rock.hp ?? 1) <= 0 || rock.x + rock.radius < left || rock.x - rock.radius > right ||
            rock.y + rock.radius < top || rock.y - rock.radius > bottom || (0, math_1.segmentCircle)(a, b, rock, rock.radius) === null)
            continue;
        const t = (0, tiles_1.segmentPolygon)(a, b, rockPolygon(rock));
        if (t !== undefined && (!hit || t < hit.t))
            hit = { rock, t };
    }
    return hit;
}
function strikeRock(w, t, energy, source, velocity) {
    if (t.kind !== 'asteroid' || (t.hp ?? 1) <= 0 || !Number.isFinite(energy) || energy <= 0)
        return;
    const s = rockBody(w, t), before = s.parts[0].hp;
    (0, ships_1.damagePart)(w, s, s.parts[0], Math.max(0, energy), undefined);
    w.metrics.rockDamage = (w.metrics.rockDamage || 0) + before - s.parts[0].hp;
    // Bounded projectile impulse; not a free source of capital-scale collision energy.
    if (velocity) {
        const speed = Math.hypot(velocity.x, velocity.y) || 1, j = Math.sqrt(before - s.parts[0].hp) * .4;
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
    if (!broken.length)
        return;
    // A rock focus ends with that body. Do not release a pilot's other channels,
    // or a policy/flight setting sharing this same targeting lease.
    const gone = new Set(broken.map(t => t.id));
    for (const ship of w.ships)
        ship.intents = ship.intents.filter(intent => {
            if (intent.channel !== 'targeting' || !intent.target || !gone.has(intent.target))
                return true;
            delete intent.target;
            return !!(intent.flightMode || intent.targetPolicy || intent.focus);
        });
    let count = survivors.filter(t => t.kind === 'asteroid').length;
    for (const t of broken) {
        prepareRock(t);
        w.rockBodies?.delete(t.id);
        w.metrics.rocksFractured = (w.metrics.rocksFractured || 0) + 1;
        w.asteroidRevision = (w.asteroidRevision || 0) + 1;
        w.effects.push({ kind: 'blast', x: t.x, y: t.y, vx: t.vx, vy: t.vy, size: t.radius, life: .65, maxLife: .65, team: 0 });
        // Even a chip below the simulation cutoff scatters visible grit. Effects carry no mass.
        for (let i = 0; i < 7; i++) {
            const a = (i + (0, math_1.hash)(t.seed + 270 + i)) * Math.PI * 2 / 7, v = 12 + (0, math_1.hash)(t.seed + 310 + i) * 38;
            w.effects.push({ kind: 'debris', x: t.x, y: t.y, vx: t.vx + Math.cos(a) * v, vy: t.vy + Math.sin(a) * v,
                size: (0, math_1.clamp)(t.radius * .1, 2, 12), angle: a, life: 1.4, maxLife: 1.4, team: 0 });
        }
        if (t.radius < 22 || t.fracture >= 3 || count + 2 > exports.ROCK_LIMIT) {
            w.asteroidMassDust = (w.asteroidMassDust || 0) + t.mass;
            continue;
        }
        const f = .42 + (0, math_1.hash)(t.seed + 19) * .16, angle = (0, math_1.hash)(t.seed + 117) * Math.PI * 2, n = { x: Math.cos(angle), y: Math.sin(angle) };
        count += 2;
        // Disjoint children about the old centre of mass. Shared rotation includes orbital
        // inertia. At most 15% of spent fracture work becomes radial kinetic energy (MJ).
        const separation = t.radius * 1.15, scale = .8 * t.radius, reduced = f * (1 - f);
        const inertia = .4 * scale ** 2 * (f * f + (1 - f) ** 2) + reduced * separation ** 2;
        const spin = t.omega * .4 * t.radius ** 2 / inertia;
        const speed = Math.min(24, Math.sqrt(300 * t.maxHp / (t.mass * reduced)));
        for (let i = 0; i < 2; i++) {
            const fraction = i === 0 ? f : 1 - f, share = i === 0 ? f - 1 : f, offset = share * separation;
            const child = { id: `rock-${++w.nextId}`, kind: 'asteroid', x: t.x + n.x * offset, y: t.y + n.y * offset,
                radius: scale * Math.sqrt(fraction), seed: t.seed * 3 + 101 + i * 53, mass: t.mass * fraction,
                maxHp: t.maxHp * fraction * .55, hp: t.maxHp * fraction * .55,
                vx: t.vx + n.x * share * speed - n.y * offset * spin, vy: t.vy + n.y * share * speed + n.x * offset * spin,
                angle: t.angle, omega: spin, fracture: t.fracture + 1, rim: t.rim };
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
