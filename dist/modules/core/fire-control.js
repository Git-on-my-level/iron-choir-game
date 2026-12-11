"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasHeavyBank = void 0;
exports.mountStats = mountStats;
exports.interceptPoint = interceptPoint;
exports.predictedContact = predictedContact;
exports.contactSurface = contactSurface;
exports.targetSurface = targetSurface;
exports.contactApproachCost = contactApproachCost;
exports.targetScore = targetScore;
exports.chooseTarget = chooseTarget;
exports.inMountArc = inMountArc;
exports.broadsideBearing = broadsideBearing;
exports.contactRayHits = contactRayHits;
exports.guideProjectile = guideProjectile;
exports.mountMuzzle = mountMuzzle;
exports.mountHasLine = mountHasLine;
exports.chooseTacticalTarget = chooseTacticalTarget;
exports.batteryEnvelope = batteryEnvelope;
const content_1 = require("./content");
const math_1 = require("./math");
const tiles_1 = require("./tiles");
/** Derived immutable weapon data; cache lifetime follows the physical part, never a replay field. */
const weaponStatsCache = new WeakMap();
function mountStats(p) {
    const scale = p.weaponScale || 1, cached = weaponStatsCache.get(p);
    if (cached && cached.kind === p.kind && cached.scale === scale && cached.arc === p.mountArc && cached.closeDefense === p.closeDefense)
        return cached.value;
    const value = Object.freeze(deriveMountStats(p));
    weaponStatsCache.set(p, { kind: p.kind, scale, arc: p.mountArc, closeDefense: p.closeDefense, value });
    return value;
}
function deriveMountStats(p) {
    const base = content_1.WEAPONS[(0, content_1.isWeapon)(p.kind) ? p.kind : 'railgun'];
    const scale = Math.max(1, p.weaponScale || 1), heavy = Math.max(0, scale - 1);
    // Caliber creates reach and punch, not a faster fighter-killing version of every weapon.
    const rangeScale = (0, content_1.weaponDelivery)(p.kind) === 'contact' ? Math.sqrt(scale) : base.reachCurve === 'fan' ? 1 + .5 * Math.log2(scale) : base.reachCurve === 'bomb' ? 1 + .35 * Math.log2(scale) : 1 + 1.6 * Math.pow(heavy, .91);
    if (p.closeDefense)
        return { ...base, range: Math.min(1250, base.range * (1 + .45 * Math.log2(scale))), damage: Math.min(42, base.damage * 1.15),
            speed: base.speed, cooldown: Math.max(.95, base.cooldown), splash: base.splash, turnRate: base.turnRate,
            turretRate: 1.8, arc: p.mountArc ?? 1.6 };
    return { ...base, range: base.range * rangeScale, damage: base.damage * Math.pow(scale, 1.28),
        speed: base.speed * (1 + Math.log2(scale) * .22), cooldown: base.cooldown * (1 + Math.log2(scale) * .40),
        splash: base.splash * Math.sqrt(scale), turnRate: base.turnRate / Math.max(1, Math.sqrt(scale) * .7),
        turretRate: (base.traverse ?? 3.2) / Math.pow(scale, base.traverseScaling ?? .82), arc: p.mountArc ?? base.arc };
}
/** Constant-velocity intercept for projectiles with absolute (non-inherited) muzzle speed. */
function interceptPoint(origin, target, speed, maxTime = 20) {
    if (speed <= 0)
        return { ...target, time: 0, possible: true };
    const rx = target.x - origin.x, ry = target.y - origin.y;
    const a = target.vx ** 2 + target.vy ** 2 - speed ** 2, b = 2 * (rx * target.vx + ry * target.vy), c = rx * rx + ry * ry;
    let t = Infinity;
    if (Math.abs(a) < 1e-8) {
        if (Math.abs(b) > 1e-8)
            t = -c / b;
    }
    else {
        const d = b * b - 4 * a * c;
        if (d >= 0) {
            const q = Math.sqrt(d), ts = [(-b - q) / (2 * a), (-b + q) / (2 * a)].filter(v => v >= 0);
            t = Math.min(...ts);
        }
    }
    const possible = Number.isFinite(t) && t >= 0 && t <= maxTime;
    t = possible ? t : Math.min(maxTime, Math.sqrt(c) / speed);
    return { x: target.x + target.vx * t, y: target.y + target.vy * t, time: t, possible };
}
function predictedContact(c, time) {
    const dt = (0, math_1.clamp)(time - c.seen, 0, .35);
    return dt ? { ...c, x: c.x + c.vx * dt, y: c.y + c.vy * dt } : c;
}
function contactSurface(origin, c) { return targetSurface(origin, c, 'material'); }
/** An observed physical face, including interior walls; not a distant center or a filled hangar. */
function targetSurface(origin, c, focus = 'center') {
    const local = (0, math_1.rotate)(origin.x - c.x, origin.y - c.y, -c.bearing), snapshot = c.snapshot;
    // Ganglion focus is an aim point from a fresh, sufficiently detailed report.
    // Ray/material tests still hit intervening tissue first; this never bypasses armor.
    if (focus === 'brain' && c.quality > .65 && snapshot) {
        const brain = snapshot.tiles.filter(t => t.kind === 'brain').sort((a, b) => (a.x - local.x) ** 2 + (a.y - local.y) ** 2 - ((b.x - local.x) ** 2 + (b.y - local.y) ** 2))[0];
        if (brain) {
            const p = (0, math_1.rotate)(brain.x, brain.y, c.bearing);
            return { x: c.x + p.x, y: c.y + p.y, vx: c.vx, vy: c.vy };
        }
    }
    let point = { x: 0, y: 0 }, closest = Infinity, inside = { x: 0, y: 0 };
    if (snapshot && (snapshot.compound || focus === 'material')) {
        for (const tile of snapshot.tiles) {
            let x = (0, math_1.clamp)(local.x, tile.x - tile.width / 2, tile.x + tile.width / 2), y = (0, math_1.clamp)(local.y, tile.y - tile.height / 2, tile.y + tile.height / 2);
            if (tile.shape === 'wedge') {
                const poly = (0, tiles_1.tilePolygon)(tile);
                let best = Infinity;
                for (let i = 0; i < poly.length; i++) {
                    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dy = b.y - a.y, t = (0, math_1.clamp)(((local.x - a.x) * dx + (local.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = a.x + t * dx, py = a.y + t * dy, d = (local.x - px) ** 2 + (local.y - py) ** 2;
                    if (d < best) {
                        best = d;
                        x = px;
                        y = py;
                    }
                }
            }
            // Squared distances preserve the nearest-face ordering without millions of hypot calls.
            const dx = local.x - x, dy = local.y - y, d = dx * dx + dy * dy;
            if (d < closest) {
                closest = d;
                point = { x, y };
                inside = { x: tile.x, y: tile.y };
            }
        }
    }
    else if (snapshot?.hull.length) {
        const hull = snapshot.hull;
        for (let i = 0; i < hull.length; i++) {
            const a = hull[i], b = hull[(i + 1) % hull.length], dx = b.x - a.x, dy = b.y - a.y;
            const t = (0, math_1.clamp)(((local.x - a.x) * dx + (local.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            const q = { x: a.x + t * dx, y: a.y + t * dy }, d = (0, math_1.dist)(local, q);
            if (d < closest) {
                closest = d;
                point = q;
            }
        }
        if (focus !== 'center' && c.quality > .6)
            point.x += (focus === 'engines' ? -.12 : focus === 'weapons' ? .08 : 0) * c.radius;
    }
    if (Number.isFinite(closest)) {
        const n = (0, math_1.normalize)(inside.x - point.x, inside.y - point.y), amount = focus === 'material' ? .35 : Math.min(12, c.radius * .03);
        point.x += n.x * amount;
        point.y += n.y * amount;
        const world = (0, math_1.rotate)(point.x, point.y, c.bearing);
        return { x: c.x + world.x, y: c.y + world.y, vx: c.vx, vy: c.vy };
    }
    if (c.radius > 0) {
        const n = (0, math_1.normalize)(origin.x - c.x, origin.y - c.y), inset = Math.min(c.radius, Math.max(0, (0, math_1.dist)(origin, c) - 20));
        point = { x: n.x * inset, y: n.y * inset };
    }
    return { x: c.x + point.x, y: c.y + point.y, vx: c.vx, vy: c.vy };
}
const hasHeavyBank = (s) => (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.connected && p.primary && (p.weaponScale || 1) > 3);
exports.hasHeavyBank = hasHeavyBank;
/** Time-to-contact estimate from authorized kinematics and surviving contact mounts.
 * Hull radius alone is not melee reach. A fast lateral/receding escort can be a much
 * worse engagement than a farther capital; secondaries still defend against it locally.
 */
function contactApproachCost(s, c) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.connected && p.controlled !== false && (0, content_1.weaponDelivery)(p.kind) === 'contact');
    if (!mounts.length)
        return;
    const n = (0, math_1.normalize)(c.x - s.x, c.y - s.y), speed = Math.max(10, s.cap.maxSpeed);
    // Evaluate the closest two physical mounts, not every tile for every possible bank.
    const origins = mounts.map(p => { const o = (0, math_1.rotate)(p.x, p.y, s.angle); return { p, x: s.x + o.x, y: s.y + o.y }; }).sort((a, b) => (0, math_1.dist)(a, c) - (0, math_1.dist)(b, c) || a.p.id - b.p.id).slice(0, 2);
    const gap = Math.min(...origins.map(o => Math.max(0, (0, math_1.dist)(o, contactSurface(o, c)) - mountStats(o.p).range * .55)));
    const angle = Math.min(...origins.map(o => Math.abs((0, math_1.normAngle)(Math.atan2(c.y - o.y, c.x - o.x) - s.angle - (o.p.mountHeading || 0)))));
    const turnSeconds = 2 * Math.sqrt(angle / Math.max(.002, s.cap.turn));
    const receding = c.vx * n.x + c.vy * n.y, transverse = Math.abs(c.vx * n.y - c.vy * n.x);
    const closure = Math.max(speed * .12, speed - Math.max(0, receding));
    const pursuitPenalty = receding > speed * .85 ? 4 : 1;
    return (gap + 180 + turnSeconds * speed * .3) * (speed / closure) * pursuitPenalty * (1 + Math.min(3, transverse / speed) * .7);
}
function targetScore(s, c, policy = 'threat', heavyBank) {
    const distance = Math.max(25, (0, math_1.dist)(s, c) - c.radius - s.radius);
    if (policy === 'nearest')
        return distance;
    if (policy === 'finish')
        return distance * (c.assessment === 'unarmed' ? .18 : .9) * (c.id === s.aim ? .8 : 1);
    const threat = c.assessment === 'unarmed' ? .025 : Math.max(.3, c.threat ?? .7);
    const heavy = heavyBank ?? (0, exports.hasHeavyBank)(s);
    // Aimable target extent matters to a slow heavy bank. Small targets are still handled by
    // local secondary batteries, and explicit/Nearest/Finish targeting can override this preference.
    const suitability = heavy ? (0, math_1.clamp)(c.radius / Math.max(100, s.radius * .35), .09, 1) : 1;
    const approach = content_1.DOCTRINES[s.doctrine].behavior === 'melee' ? contactApproachCost(s, c) : undefined;
    return (approach ?? (distance + 180)) / (1 + Math.sqrt(Math.min(10, threat)) * 1.7) / suitability * (c.assessment === 'unarmed' ? 25 : 1) * (c.id === s.aim ? .87 : 1);
}
function chooseTarget(s, contacts, policy = 'threat', explicit) {
    const allowed = contacts.filter(c => !c.neutral);
    const chosen = explicit ? allowed.find(c => c.id === explicit) : undefined;
    if (chosen)
        return chosen;
    const heavy = (0, exports.hasHeavyBank)(s);
    return allowed.map(c => ({ c, score: targetScore(s, c, policy, heavy) })).sort((a, b) => a.score - b.score || a.c.id.localeCompare(b.c.id))[0]?.c;
}
function inMountArc(s, p, angle) {
    return Math.abs((0, math_1.normAngle)(angle - s.angle - (p.mountHeading || 0))) <= mountStats(p).arc;
}
/** Side is a firing side, +1 starboard / -1 port. No bonus; only real mounts count. */
function broadsideBearing(s, c, requestedSide) {
    const bearing = Math.atan2(c.y - s.y, c.x - s.x), values = [-1, 1].map(side => {
        const heading = (0, math_1.normAngle)(bearing - side * Math.PI / 2);
        let available = 0;
        for (const p of s.parts)
            if (p.hp > 0 && p.connected && (0, content_1.isWeapon)(p.kind)) {
                const stats = mountStats(p);
                if (Math.abs((0, math_1.normAngle)(bearing - heading - (p.mountHeading || 0))) <= stats.arc)
                    available += stats.damage / stats.cooldown;
            }
        const turn = Math.abs((0, math_1.normAngle)(heading - s.angle)), sticky = s.broadside?.target === c.id && s.broadside.side === side ? 1.15 : 1;
        return { heading, side, available, score: available * sticky / (1 + turn * .17) };
    });
    return requestedSide ? values.find(v => v.side === requestedSide) : values.sort((a, b) => b.score - a.score || a.side - b.side)[0];
}
function contactRayHits(c, origin, direction, length) {
    const a = (0, math_1.rotate)(origin.x - c.x, origin.y - c.y, -c.bearing), q = (0, math_1.rotate)(direction.x * length, direction.y * length, -c.bearing), b = { x: a.x + q.x, y: a.y + q.y };
    if (c.snapshot?.compound)
        return c.snapshot.tiles.some(t => (0, tiles_1.segmentPolygon)(a, b, (0, tiles_1.tilePolygon)(t)) !== undefined);
    if (c.snapshot?.hull.length)
        return (0, tiles_1.segmentPolygon)(a, b, c.snapshot.hull) !== undefined;
    return false;
}
/** Do not hunt for a different point on a plate when the present course will already hit it. */
function guideProjectile(p, c, dt) {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < .01)
        return;
    const dir = { x: p.vx / speed, y: p.vy / speed }, surface = targetSurface(p, c);
    const estimate = (0, math_1.clamp)((0, math_1.dist)(p, surface) / speed, 0, p.life);
    const predicted = { ...c, x: c.x + c.vx * estimate, y: c.y + c.vy * estimate };
    const reach = Math.min(speed * p.life, (0, math_1.dist)(p, c) + c.radius * 2 + speed);
    if (contactRayHits(predicted, p, dir, reach))
        return;
    if (!p.guidanceAim)
        p.guidanceAim = (0, math_1.rotate)(surface.x - c.x, surface.y - c.y, -c.bearing);
    const local = (0, math_1.rotate)(p.guidanceAim.x, p.guidanceAim.y, c.bearing);
    const aim = { x: c.x + local.x, y: c.y + local.y, vx: c.vx, vy: c.vy };
    const solution = interceptPoint(p, aim, speed, Math.max(.1, p.life));
    const current = Math.atan2(p.vy, p.vx), wanted = Math.atan2(solution.y - p.y, solution.x - p.x);
    const angle = current + (0, math_1.clamp)((0, math_1.normAngle)(wanted - current), -(p.guidanceTurn ?? content_1.WEAPONS[p.kind].turnRate) * dt, (p.guidanceTurn ?? content_1.WEAPONS[p.kind].turnRate) * dt);
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
}
/** A local turret solution must be attainable from its own position, not the fleet's center. */
function mountMuzzle(s, p, toward) {
    const local = (0, math_1.rotate)(toward.x - s.x, toward.y - s.y, -s.angle), n = (0, math_1.normalize)(local.x - p.x, local.y - p.y);
    const exit = Math.min(Math.abs(n.x) > 1e-8 ? (0, tiles_1.tileWidth)(p) / 2 / Math.abs(n.x) : Infinity, Math.abs(n.y) > 1e-8 ? (0, tiles_1.tileHeight)(p) / 2 / Math.abs(n.y) : Infinity) + .8;
    const v = (0, math_1.rotate)(p.x + n.x * exit, p.y + n.y * exit, s.angle);
    return { x: s.x + v.x, y: s.y + v.y };
}
function mountHasLine(s, p, toward) {
    if (!s.compound)
        return true; // Conventional hull weapons are deck mounted; compound arms are cover.
    return !(0, tiles_1.raycastTile)(s, mountMuzzle(s, p, toward), toward, p.id);
}
/** Spread comparable captains without forbidding focus fire. Only friendly assignments and
 * authorized reports enter this heuristic. Explicit targets and non-Threat policies bypass it. */
function chooseTacticalTarget(w, s, contacts, policy = 'threat', explicit) {
    if (explicit || policy !== 'threat')
        return chooseTarget(s, contacts, policy, explicit);
    const ion = (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind) && !!content_1.WEAPONS[p.kind].drainFactor);
    const loads = new Map(), heavy = (0, exports.hasHeavyBank)(s);
    for (const ally of w.ships)
        if (ally !== s && ally.team === s.team && ally.aim && ally.cap.armed > 0 && ally.radius < s.radius * 3 && ally.radius > s.radius / 3)
            loads.set(ally.aim, (loads.get(ally.aim) || 0) + 1);
    const ranked = contacts.filter(c => !c.neutral).map(c => {
        const load = loads.get(c.id) || 0;
        const shielded = c.snapshot?.shields.some(v => v > .12);
        return { c, score: targetScore(s, c, policy, heavy) * (1 + Math.min(4, load) * .32) * (ion && shielded === false ? 2.2 : 1) };
    });
    const best = ranked.sort((a, b) => a.score - b.score || a.c.id.localeCompare(b.c.id))[0];
    const current = ranked.find(r => r.c.id === s.targetCommit?.id && r.c.assessment !== 'unarmed');
    // A capital turn takes time. Switch immediately for a materially better opportunity,
    // not because an ally claimed the same target a fraction of a second later.
    const chosen = current && best && best.c.id !== current.c.id && best.score > current.score * (w.time - (s.targetCommit?.since || 0) < 7 ? .55 : .78) ? current.c : best?.c;
    if (chosen && s.targetCommit?.id !== chosen.id)
        s.targetCommit = { id: chosen.id, since: w.time };
    return chosen;
}
/** Standoff is measured from the selected bank's muzzles. A hull-center correction can
 * accidentally leave the entire battery out of range on a wide, hollow ship. */
function batteryEnvelope(s, c, heading, fraction) {
    const n = (0, math_1.normalize)(c.x - s.x, c.y - s.y), center = (0, math_1.dist)(s, c), face = targetSurface(s, c);
    const targetDepth = Math.max(0, center - (0, math_1.dist)(s, face));
    const options = [];
    for (const p of s.staticParts?.modules || s.parts) {
        if (!(0, content_1.isWeapon)(p.kind) || !p.primary || p.hp <= 0 || !p.connected)
            continue;
        const stats = mountStats(p), offset = (0, math_1.rotate)(p.x, p.y, heading);
        const along = offset.x * n.x + offset.y * n.y, across = offset.x * n.y - offset.y * n.x;
        if (Math.abs((0, math_1.normAngle)(Math.atan2(n.y, n.x) - heading - (p.mountHeading || 0))) > stats.arc)
            continue;
        const usable = stats.range * fraction;
        options.push({ reach: targetDepth + along + Math.sqrt(Math.max(0, usable * usable - across * across)), weight: stats.damage / stats.cooldown });
    }
    if (!options.length)
        return { range: targetDepth + 500 + s.radius * .6, mounts: 0 };
    options.sort((a, b) => a.reach - b.reach);
    const total = options.reduce((n, p) => n + p.weight, 0);
    let weight = 0, reach = options[0].reach;
    // A weighted lower quartile lets most of the useful bank fire, not just its longest gun.
    for (const option of options) {
        weight += option.weight;
        reach = option.reach;
        if (weight >= total * .25)
            break;
    }
    const forwardHull = Math.max(0, ...s.collisionHull.map(p => { const q = (0, math_1.rotate)(p.x, p.y, heading); return q.x * n.x + q.y * n.y; }));
    return { range: Math.max(targetDepth + forwardHull + 80, reach), mounts: options.length };
}
