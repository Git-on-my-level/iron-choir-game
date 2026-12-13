"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IMPACT = void 0;
exports.resolveImpact = resolveImpact;
exports.collideHulls = collideHulls;
const asteroids_1 = require("./asteroids");
const math_1 = require("./math");
const geometry_1 = require("./geometry");
const material_1 = require("./material");
const ships_1 = require("./ships");
const flight_recorder_1 = require("./flight-recorder");
exports.IMPACT = { restitution: .12, friction: .2, harmlessSpeed: 10, damagePerMJ: .9 };
const cross = (a, b) => a.x * b.y - a.y * b.x;
function localImpact(w, s, point, budget, other) {
    if (budget <= 0)
        return 0;
    const p = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle);
    const radius = (s.cellSize || math_1.CELL) * (4 + Math.min(5, Math.sqrt(budget / 55)));
    const candidates = (0, material_1.materialCandidates)(s, { minX: p.x - radius, minY: p.y - radius, maxX: p.x + radius, maxY: p.y + radius }).map(part => ({ part, d: Math.hypot(part.x - p.x, part.y - p.y) })).sort((a, b) => a.d - b.d || a.part.id - b.part.id);
    // Crush a local patch from the surface inward. Exhaustion cannot teleport damage to the far side.
    const reach = (s.cellSize || math_1.CELL) * (2 + Math.min(5, Math.sqrt(budget / 55)));
    const nearest = candidates[0]?.d ?? 0;
    const before = s.damageTaken;
    const cause = other && w.rockBodies?.get(other.id) === other ? 'rock' : 'impact';
    let remaining = budget;
    for (const { part, d } of candidates) {
        if (remaining < .01 || d > nearest + reach)
            break;
        if (part.hp <= 0)
            continue;
        const resistance = (part.kind === 'armor' || part.armored) ? .78 : 1;
        const cost = Math.min(remaining, part.hp / resistance);
        (0, ships_1.damagePart)(w, s, part, cost * resistance, other, cause);
        remaining -= cost;
    }
    return s.damageTaken - before;
}
function impactFeedback(w, a, b, m, speed, energy, da, db) {
    const key = b ? [a.id, b.id].sort().join('|') : `${a.id}|terrain`;
    const previous = w.impactPairs.get(key) ?? -10;
    if (speed < exports.IMPACT.harmlessSpeed)
        return;
    w.metrics.collisions++;
    w.metrics.collisionDamage += da + db;
    if (b) {
        const pushedA = a.lastPushedBy && w.time - a.lastPushedBy.time < 180 && a.lastPushedBy.team !== b.team && !b.neutral, pushedB = b.lastPushedBy && w.time - b.lastPushedBy.time < 180 && b.lastPushedBy.team !== a.team && !a.neutral;
        if (pushedA || pushedB) {
            w.metrics.debrisImpacts = (w.metrics.debrisImpacts || 0) + 1;
            w.metrics.debrisDamage = (w.metrics.debrisDamage || 0) + (pushedA ? db : 0) + (pushedB ? da : 0);
            w.metrics.debrisStationDamage = (w.metrics.debrisStationDamage || 0) + (pushedA && b.cap.anchored ? db : 0) + (pushedB && a.cap.anchored ? da : 0);
        }
    }
    if (b && !a.neutral && !b.neutral && a.team === b.team) {
        w.metrics.friendlyCollisionDamage = (w.metrics.friendlyCollisionDamage || 0) + da + db;
        // Keep the inclusive historic counter. A shattered body's own pieces can
        // recontact without any captain making a traffic decision. Distinguish that
        // work from collisions between independent fleet roots; never disable it.
        const metric = a.root === b.root ? 'friendlyFragmentCollisionDamage' : 'friendlyFleetCollisionDamage';
        w.metrics[metric] = (w.metrics[metric] || 0) + da + db;
    }
    a.lastImpact = { time: w.time, speed, damage: da };
    if (b)
        b.lastImpact = { time: w.time, speed, damage: db };
    // Damage is impulse-derived every time; cooldown only deduplicates sound/text/visual receipts.
    if (w.time - previous < .65)
        return;
    w.impactPairs.set(key, w.time);
    const size = (0, math_1.clamp)(18 + Math.sqrt(energy) * 2.4, 20, 145);
    const vx = b ? (a.vx + b.vx) * .5 : a.vx, vy = b ? (a.vy + b.vy) * .5 : a.vy;
    w.effects.push({ kind: 'impact', x: m.point.x, y: m.point.y, vx: vx * .2, vy: vy * .2, life: 1.15, maxLife: 1.15, size, team: a.team, angle: Math.atan2(m.normal.y, m.normal.x), strength: (0, math_1.clamp)(Math.sqrt(energy) / 20, .12, 1), ships: b ? [a.id, b.id] : [a.id] });
    for (let i = 0; i < 8; i++) {
        const sign = i % 2 ? 1 : -1, v = 18 + i * 7;
        w.effects.push({ kind: 'debris', x: m.point.x, y: m.point.y, vx: vx - m.normal.y * v * sign + m.normal.x * (i - 4) * 3, vy: vy + m.normal.x * v * sign + m.normal.y * (i - 4) * 3, life: 1.8 + i * .1, maxLife: 2.5, size: 2 + i % 3, team: a.team, angle: i });
    }
    if (!a.neutral)
        (0, ships_1.event)(w, 'damage', `${a.name}: HULL IMPACT · ${Math.round(speed)} m/s closure · ${Math.round(da)} structural damage`, a.team, a.id);
    if (b && !b.neutral)
        (0, ships_1.event)(w, 'damage', `${b.name}: HULL IMPACT · ${Math.round(speed)} m/s closure · ${Math.round(db)} structural damage`, b.team, b.id);
}
/** Resolves one contact. Exported to allow deterministic momentum/energy regression fixtures. */
function resolveImpact(w, a, b, m, remainingContact) {
    let residual = m;
    const n = m.normal, ra = { x: m.point.x - a.x, y: m.point.y - a.y }, rb = b ? { x: m.point.x - b.x, y: m.point.y - b.y } : { x: 0, y: 0 };
    const ma = a.cap.anchored ? Infinity : Math.max(1, a.cap.mass), mb = b && !b.cap.anchored ? Math.max(1, b.cap.mass) : Infinity, ia = a.cap.anchored ? Infinity : Math.max(1, a.inertia), ib = b && !b.cap.anchored ? Math.max(1, b.inertia) : Infinity;
    const invA = 1 / ma, invB = 1 / mb;
    const va = { x: a.vx - a.omega * ra.y, y: a.vy + a.omega * ra.x }, vb = b ? { x: b.vx - b.omega * rb.y, y: b.vy + b.omega * rb.x } : { x: 0, y: 0 };
    const rel = { x: vb.x - va.x, y: vb.y - va.y }, vn = rel.x * n.x + rel.y * n.y;
    const effectiveInv = invA + invB + cross(ra, n) ** 2 / ia + cross(rb, n) ** 2 / ib;
    if (vn < 0 && effectiveInv > 0) {
        const restitution = -vn < exports.IMPACT.harmlessSpeed ? 0 : -vn > 45 ? .015 : exports.IMPACT.restitution;
        // Crush FIRST. Never separate or reflect off material this impact already erased.
        const energy = .5 / effectiveInv * Math.max(0, vn * vn - exports.IMPACT.harmlessSpeed ** 2) * (1 - restitution ** 2) / 1000;
        const budget = energy * exports.IMPACT.damagePerMJ;
        const da = localImpact(w, a, m.point, b ? budget * .5 : budget, b);
        if (da > 0)
            (0, flight_recorder_1.recordImpact)(w, a, b, -vn);
        const db = b ? localImpact(w, b, m.point, budget * .5, a) : 0;
        if (b && db > 0)
            (0, flight_recorder_1.recordImpact)(w, b, a, -vn);
        if (a.dirty && !a.neutral)
            (0, geometry_1.rebuildHull)(a);
        if (b?.dirty && !b.neutral)
            (0, geometry_1.rebuildHull)(b);
        residual = remainingContact ? remainingContact() : b ? (0, geometry_1.bodyContact)(a, b) : m;
        // No surviving contact: pay the dissipated work with a reciprocal impulse, then
        // retain the remaining forward momentum. This is discrete crush, not soft-body.
        const spent = budget > 0 ? (0, math_1.clamp)((da + db) / budget, 0, 1) : 0;
        const response = residual ? 1 + restitution : 1 - Math.sqrt(Math.max(0, 1 - spent * (1 - restitution ** 2)));
        const j = -response * vn / effectiveInv;
        const apply = (impulse) => {
            a.vx -= impulse.x * invA;
            a.vy -= impulse.y * invA;
            a.omega -= cross(ra, impulse) / ia;
            if (b) {
                b.vx += impulse.x * invB;
                b.vy += impulse.y * invB;
                b.omega += cross(rb, impulse) / ib;
            }
        };
        apply({ x: n.x * j, y: n.y * j });
        const tangent = { x: -n.y, y: n.x };
        const nowA = { x: a.vx - a.omega * ra.y, y: a.vy + a.omega * ra.x }, nowB = b ? { x: b.vx - b.omega * rb.y, y: b.vy + b.omega * rb.x } : { x: 0, y: 0 };
        const vt = (nowB.x - nowA.x) * tangent.x + (nowB.y - nowA.y) * tangent.y;
        const jt = (0, math_1.clamp)(-vt / (invA + invB + cross(ra, tangent) ** 2 / ia + cross(rb, tangent) ** 2 / ib), -j * exports.IMPACT.friction, j * exports.IMPACT.friction);
        apply({ x: tangent.x * jt, y: tangent.y * jt });
        impactFeedback(w, a, b, m, -vn, energy, da, db);
    }
    // Positional correction does not create velocity or damage.
    if (invA + invB === 0 || !residual)
        return;
    const correction = Math.max(0, residual.depth - .12) * .75 / (invA + invB), rn = residual.normal;
    a.x -= rn.x * correction * invA;
    a.y -= rn.y * correction * invA;
    if (b) {
        b.x += rn.x * correction * invB;
        b.y += rn.y * correction * invB;
    }
}
function collideHulls(w) {
    const hulls = new Map();
    const hull = (s) => { let h = hulls.get(s.id); if (!h) {
        h = (0, geometry_1.worldHull)(s);
        hulls.set(s.id, h);
    } return h; };
    // Sweep-and-prune over extents; no thousands of empty 240m hash buckets around a station.
    const bodies = w.ships.filter(s => s.parts.length > 0).sort((a, b) => (a.x - a.radius) - (b.x - b.radius) || a.id.localeCompare(b.id));
    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            if (b.x - b.radius > a.x + a.radius + math_1.CELL)
                break;
            if (Math.abs(a.y - b.y) > a.radius + b.radius + math_1.CELL || (0, math_1.dist)(a, b) > a.radius + b.radius + math_1.CELL)
                continue;
            if (a.root === b.root && w.time < Math.max(a.collisionGraceUntil, b.collisionGraceUntil))
                continue;
            if (a.cap.anchored && b.cap.anchored)
                continue;
            const m = (0, geometry_1.bodyContact)(a, b);
            if (!m)
                continue;
            resolveImpact(w, a, b, m);
            hulls.delete(a.id);
            hulls.delete(b.id);
        }
        for (const t of w.terrain) {
            if (t.kind !== 'asteroid' || (0, math_1.dist)(a, t) > a.radius + t.radius + math_1.CELL)
                continue;
            if ((t.hp ?? 1) <= 0)
                continue;
            const polygon = (0, asteroids_1.rockPolygon)(t), m = (0, geometry_1.materialPolygonContact)(a, polygon);
            if (m) {
                const rock = (0, asteroids_1.rockBody)(w, t), before = rock.parts[0].hp;
                resolveImpact(w, a, rock, m, () => rock.parts[0].hp > 0 ? (0, geometry_1.materialPolygonContact)(a, (0, asteroids_1.rockPolygon)(t)) : undefined);
                w.metrics.rockDamage = (w.metrics.rockDamage || 0) + before - rock.parts[0].hp;
                (0, asteroids_1.saveRock)(t, rock);
                hulls.delete(a.id);
            }
        }
    }
    const rocks = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0).sort((a, b) => a.x - a.radius - (b.x - b.radius));
    for (let i = 0; i < rocks.length; i++)
        for (let j = i + 1; j < rocks.length; j++) {
            const a = rocks[i], b = rocks[j];
            if (b.x - b.radius > a.x + a.radius)
                break;
            // A previous pair in this same sweep may have consumed either body.
            if (a.hp <= 0)
                break;
            if (b.hp <= 0 || Math.abs(a.y - b.y) > a.radius + b.radius || (0, math_1.dist)(a, b) > a.radius + b.radius)
                continue;
            const m = (0, geometry_1.polygonContact)((0, asteroids_1.rockPolygon)(a), (0, asteroids_1.rockPolygon)(b));
            if (!m)
                continue;
            const A = (0, asteroids_1.rockBody)(w, a), B = (0, asteroids_1.rockBody)(w, b), before = a.hp + b.hp;
            resolveImpact(w, A, B, m, () => A.parts[0].hp > 0 && B.parts[0].hp > 0 ? (0, geometry_1.polygonContact)((0, asteroids_1.rockPolygon)(a), (0, asteroids_1.rockPolygon)(b)) : undefined);
            (0, asteroids_1.saveRock)(a, A);
            (0, asteroids_1.saveRock)(b, B);
            w.metrics.rockDamage = (w.metrics.rockDamage || 0) + Math.max(0, before - (a.hp + b.hp));
        }
    if (w.tick % 300 === 0)
        for (const [key, time] of w.impactPairs)
            if (w.time - time > 10)
                w.impactPairs.delete(key);
}
