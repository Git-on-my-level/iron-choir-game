"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.limited = limited;
exports.arrivalVelocity = arrivalVelocity;
exports.combatVelocity = combatVelocity;
exports.avoidTraffic = avoidTraffic;
exports.stoppingDistance = stoppingDistance;
exports.reportedStoppingDistance = reportedStoppingDistance;
exports.spreadVelocity = spreadVelocity;
const traffic_1 = require("./traffic");
const collisions_1 = require("./collisions");
const material_1 = require("./material");
const spatial_1 = require("./spatial");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const station_navigation_1 = require("./station-navigation");
const fire_control_1 = require("./fire-control");
const math_1 = require("./math");
const observation_1 = require("./observation");
const geometry_1 = require("./geometry");
function limited(v, speed) { const n = Math.hypot(v.x, v.y); return n > speed && n > 0 ? { x: v.x * speed / n, y: v.y * speed / n } : v; }
function arrivalVelocity(s, point) {
    const dx = point.x - s.x, dy = point.y - s.y, d = Math.hypot(dx, dy);
    // A smooth arrival envelope eliminates the discontinuous 8m on/off chase switch.
    const speed = Math.min(s.cap.maxSpeed, d * .28, Math.sqrt(Math.max(0, 2 * s.cap.acceleration * .14 * d)));
    return d < .4 ? { x: 0, y: 0 } : { x: dx / d * speed, y: dy / d * speed };
}
function combatVelocity(s, target, range, orbit, side, pursue = false) {
    const d = (0, math_1.dist)(s, target), n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), t = { x: -n.y, y: n.x };
    const error = d - range, band = Math.max(8, range * .035);
    const outside = Math.sign(error) * Math.max(0, Math.abs(error) - band);
    const braking = Math.sqrt(2 * Math.max(.01, s.cap.acceleration) * .14 * Math.abs(outside));
    const radial = (0, math_1.clamp)(outside * .42, -Math.min(s.cap.maxSpeed * .7, braking), Math.min(s.cap.maxSpeed, braking));
    // True orbit = bounded tangential velocity, NOT a waypoint that constantly moves sideways.
    // Reserve thrust for radial corrections and braking. Ordinary doctrine
    // strafing keeps its lower turn demand.
    const fraction = s.currentMission.kind === 'orbit' ? .38 : .22;
    const tangential = Math.min(s.cap.maxSpeed * .62, Math.sqrt(Math.max(0, s.cap.acceleration * fraction * range))) * orbit * side;
    // Matching the target's velocity removes incidental relative tangential drift for range keeping.
    // Match relative motion only after acquiring our firing envelope. Copying a rushing
    // opponent's world velocity from far away made slower capitals sail BACKWARDS.
    const match = (0, math_1.clamp)(1 - Math.max(0, Math.abs(error) - band) / Math.max(100, range * .40), 0, 1);
    const drift = limited({ x: target.vx, y: target.vy }, s.cap.maxSpeed * .85);
    // Two captains can choose the same world-space tangent. Copying that
    // velocity and adding another orbit burn each update accelerates both
    // straight out of the fight. Keep the radial and opposing components.
    const across = drift.x * t.x + drift.y * t.y;
    if (tangential * across > 0) {
        drift.x -= across * t.x;
        drift.y -= across * t.y;
    }
    // When a target is pulling away, a world-speed brake curve alone can stall at
    // exactly its retreat speed outside firing range. Match only its outward
    // component here. Incoming traffic still gets the normal approach controller.
    const follow = pursue && outside > 0 ? Math.max(0, drift.x * n.x + drift.y * n.y) * (1 - match) : 0;
    return limited({ x: drift.x * match + n.x * (radial + follow) + t.x * tangential,
        y: drift.y * match + n.y * (radial + follow) + t.y * tangential }, s.cap.maxSpeed);
}
// A mobile escort already steers relative to its anchor. It owns the formation
// offset, while both ships still reserve turn clearance and brake for traffic.
function screens(anchor, other) {
    return other.team === anchor.team && !other.neutral && other.cap.acceleration > .1
        && other.currentMission.kind === 'escort' && other.currentMission.target === anchor.id;
}
/** Test the small ally's swept disc against our actual plates in our local frame.
 * A projected hull width alone can stop both ships across a completely clear lane.
 * Turn clearance is reserved separately, even if this translation is safe. */
function crossesMaterial(s, other, relative) {
    // Include reaction time and the weaker lateral braking axis. The captain
    // revisits this local prediction every steering update.
    const horizon = (0, math_1.clamp)(1 + Math.hypot(relative.x, relative.y) / Math.max(1, s.cap.acceleration * .4), 1, 12);
    const a = (0, math_1.rotate)(other.x - s.x, other.y - s.y, -s.angle), v = (0, math_1.rotate)(relative.x, relative.y, -s.angle);
    const b = { x: a.x - v.x * horizon, y: a.y - v.y * horizon }, pad = other.radius + 35;
    const parts = (0, material_1.materialCandidates)(s, { minX: Math.min(a.x, b.x) - pad, maxX: Math.max(a.x, b.x) + pad,
        minY: Math.min(a.y, b.y) - pad, maxY: Math.max(a.y, b.y) + pad });
    return parts.some(p => (0, math_1.segmentCircle)(a, b, p, pad + Math.hypot((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)) / 2) !== null);
}
function avoidTraffic(w, s, desired, candidates) {
    let velocity = { ...desired }, obstacle, mostUrgent = 0, turnBlocked = false, turnConflict = false;
    const visible = (0, observation_1.contactsForShip)(w, s).filter(c => w.time - c.seen < .8);
    const stopping = stoppingDistance(s), trafficReach = s.radius + Math.max(850, stopping * 1.4);
    // Never use hidden hostile velocity to steer. Contacts supply approximate geometry.
    const traffic = [];
    for (const o of candidates) {
        if (o === s || !o.parts.length || o.root === s.root && w.time < Math.max(o.collisionGraceUntil, s.collisionGraceUntil))
            continue;
        if (o.compound && w.chart?.structures.some(st => st.id === o.root))
            continue; // Moving hollow hulls are traffic too; only surveyed walls use local material avoidance.
        if (o.team === s.team || o.neutral) {
            // A pilot in a working gallery tracks its local moving lane. Do not
            // brake the whole deck against the empty court's convex projection.
            // Revert to ordinary traffic near actual plating or on override.
            if ((0, traffic_1.inLaunchLane)(w, s, o) && !(0, material_1.nearestMaterialPoint)(s, o, o.radius + 45))
                continue;
            if (o.radius > s.radius * 3) {
                // A hollow friend is material, not a force field occupying its entire court.
                // Reserve a stopping corridor through actual material, including the small
                // hull's beam. A nearest-point repulsion alone misses a long spar at speed.
                const transit = (0, traffic_1.inLaunchLane)(w, o, s);
                // Predict a gallery collision in the same frame as its pilot.
                const vx = o.vx - (transit ? o.omega * (s.y - o.y) : 0), vy = o.vy + (transit ? o.omega * (s.x - o.x) : 0);
                const rv = { x: s.vx - vx, y: s.vy - vy }, speed = Math.hypot(rv.x, rv.y);
                if (speed > 12) {
                    const dir = (0, math_1.normalize)(rv.x, rv.y), brake = Math.max(.05, s.cap.acceleration * .24), stop = speed * speed / (2 * brake) + speed * 2 + 90;
                    let clearance = Infinity;
                    for (const offset of [-s.radius * .9, 0, s.radius * .9]) {
                        const a = { x: s.x - dir.y * offset, y: s.y + dir.x * offset }, b = { x: a.x + dir.x * (stop + s.radius), y: a.y + dir.y * (stop + s.radius) }, hit = (0, tiles_1.raycastTile)(o, a, b);
                        if (hit)
                            clearance = Math.min(clearance, (0, math_1.dist)(a, hit.point) - s.radius);
                    }
                    if (clearance < stop) {
                        const allowed = Math.sqrt(2 * brake * Math.max(0, clearance - 90)) * .72, toward = (velocity.x - vx) * dir.x + (velocity.y - vy) * dir.y;
                        if (toward > allowed) {
                            velocity.x -= dir.x * (toward - allowed);
                            velocity.y -= dir.y * (toward - allowed);
                            obstacle = 'braking for friendly material';
                            mostUrgent = 1;
                        }
                    }
                }
                const nearest = (0, material_1.nearestMaterialPoint)(o, s, Math.max(320, s.radius * 3));
                if (nearest) {
                    const q = { x: nearest.x - o.x, y: nearest.y - o.y };
                    traffic.push({ id: o.id, ...nearest, vx: o.vx - o.omega * q.y, vy: o.vy + o.omega * q.x, radius: 10, label: 'friendly hull surface' });
                }
                // A small mobile escort must see the material swept by a large ally's
                // requested turn, otherwise only the capital waits and neither yields.
                const yaw = (0, math_1.normAngle)(o.desiredAngle - o.angle);
                if (s.currentMission.kind !== 'hold' && o.cap.turn > .001 && Math.abs(yaw) > .12 && !transit) {
                    for (const fraction of [.5, 1]) {
                        const planned = { ...o, angle: o.angle + yaw * fraction }, face = (0, material_1.nearestMaterialPoint)(planned, s, Math.max(180, s.radius * 2));
                        if (face)
                            traffic.push({ id: o.id + ':turn', ...face, vx: o.vx, vy: o.vy, radius: 12, label: 'reserved friendly turn' });
                    }
                }
            }
            else
                traffic.push({ id: o.id, x: o.x, y: o.y, vx: o.vx, vy: o.vy, radius: o.radius, body: o, label: 'friendly traffic' });
        }
    }
    const closingForContact = s.currentMission.kind === 'engage' && s.currentMission.range === undefined && (s.tactical?.role === 'melee' || (!s.tactical && content_1.DOCTRINES[s.doctrine].behavior === 'melee') ||
        (s.tactical?.role === 'ordered' && !!s.aim && s.engagement?.target === s.aim));
    for (const c of visible) {
        // Only reports close enough to contribute may pay for an observed material face.
        if ((s.x - c.x) ** 2 + (s.y - c.y) ** 2 > (trafficReach + c.radius) ** 2)
            continue;
        // Contact attackers accept hostile body contact as combat, not a traffic violation.
        // Otherwise a passing escort can make a mauler reverse away from the whole battle.
        // Tiny hostile wrecks retain real impact damage but no capital-sized
        // steering exclusion. Larger wrecks and charted walls still need clearance.
        if (s.currentMission.kind === 'ram' || closingForContact && (c.assessment !== 'unarmed' || c.radius * 6 < s.radius) || s.pushPlan?.wreck === c.id && s.pushPlan.phase !== 'release')
            continue;
        if (w.chart?.structures.some(st => st.id === c.root))
            continue; // Charted local material is handled below.
        const face = (0, fire_control_1.targetSurface)(s, c);
        if ((0, math_1.dist)(s, face) < trafficReach)
            traffic.push({ id: c.id, x: face.x, y: face.y, vx: c.vx, vy: c.vy, radius: 8, observedRadius: c.radius, label: 'hostile hull' });
    }
    for (const wall of (0, station_navigation_1.nearbyChartWalls)(w, s, s.radius + Math.max(650, Math.min(6000, stopping * 1.6))))
        traffic.push({ ...wall, vx: 0, vy: 0, label: 'charted station wall' });
    for (const t of w.terrain)
        if (t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.dist)(s, t) < trafficReach + t.radius)
            traffic.push({ ...t, vx: t.vx || 0, vy: t.vy || 0, rock: true, label: 'drifting asteroid' });
    for (const o of traffic) {
        const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
        if (d < .001)
            continue;
        const n = { x: dx / d, y: dy / d };
        // Projected extents prevent long ships from needing absurd broadside spacing.
        const current = (0, geometry_1.projectedRadius)(s, n) + (o.body ? (0, geometry_1.projectedRadius)(o.body, n) : o.radius);
        // Reserve the swept envelope before a long friendly hull yaws across an escort lane.
        const forecast = o.body ? Math.max((0, geometry_1.projectedRadius)(s, n), (0, geometry_1.projectedRadius)(s, n, s.desiredAngle)) + Math.max((0, geometry_1.projectedRadius)(o.body, n), (0, geometry_1.projectedRadius)(o.body, n, o.body.desiredAngle)) : current;
        const extent = Math.max(current, forecast);
        const rightOfWay = !!o.body && s.cap.mass > o.body.cap.mass * 8;
        if (o.body && d < forecast + Math.max(35, s.radius * .10) && forecast > current + 10) {
            turnConflict = true;
            s.turnWaitSince ?? (s.turnWaitSince = w.time);
            // Preserve immediate swept clearance; give a mobile escort a yielding window.
            // A deliberately held/immobile friend never loses its physical protection.
            const cannotYield = o.body.currentMission.kind === 'hold' || o.body.cap.acceleration < .1;
            if (!rightOfWay || cannotYield || w.time - s.turnWaitSince < 3)
                turnBlocked = true;
        }
        // Reserve reaction space from relative motion, not only hull size. A freshly
        // disarmed escort changing stations must not cut through a faster wingmate.
        const friendlyMargin = o.body ? Math.min(240, Math.hypot(s.vx - o.vx, s.vy - o.vy) * .35) : 0;
        const safe = extent + Math.max(35, Math.min(240, s.radius * .2 + friendlyMargin));
        const actual = { x: s.vx - o.vx, y: s.vy - o.vy }, requested = { x: velocity.x - o.vx, y: velocity.y - o.vy };
        // Braking a request does not erase existing momentum. Predict from whichever
        // velocity is still carrying us toward the obstruction, not their average.
        const rel = actual.x * n.x + actual.y * n.y > requested.x * n.x + requested.y * n.y ? actual : requested;
        const closing = rel.x * n.x + rel.y * n.y;
        const horizon = (0, math_1.clamp)(Math.max(7, Math.abs(closing) / Math.max(.1, s.cap.acceleration * .35) + 2), 7, 28);
        const look = (0, math_1.clamp)((dx * rel.x + dy * rel.y) / (rel.x * rel.x + rel.y * rel.y + 1), 0, horizon);
        const miss = Math.hypot(dx - rel.x * look, dy - rel.y * look);
        // A planned bend already picks a side. Don't add competing sideways
        // impulses from each rock, but keep braking for real closing trajectories.
        const routedRock = s.navigation.rockRoute && o.rock;
        if (routedRock && (closing <= 0 || miss >= extent + 12))
            continue;
        const proximity = (0, math_1.clamp)((safe + 35 - d) / 65, 0, 1);
        const projected = closing > 1 && look > 0 && miss < safe ? (0, math_1.clamp)((horizon - look) / (horizon * .75), 0, 1) : 0;
        const threat = Math.max(proximity, projected);
        if (threat < .01)
            continue;
        if (closingForContact && rightOfWay && o.body && !o.body.neutral && o.body.currentMission.kind !== 'hold' && o.radius * 3 < s.radius
            && !crossesMaterial(s, o.body, requested) && !crossesMaterial(s, o.body, actual))
            continue;
        if (threat > mostUrgent) {
            mostUrgent = threat;
            obstacle = o.label;
        }
        // Right of way belongs to the much more inertial hull. Small craft yield;
        // a parked carrier must not flee its own screen one nudge at a time.
        // Apply the same conservative size-only rule to observed tiny intruders.
        // Their pilot must evade; a capital cannot sidestep a fighter in its own court.
        // This affects steering only: actual contacts still exchange momentum and damage.
        // A drifting section of a different ship cannot obey right of way.
        // When it overtakes us, braking the approach alone cannot help.
        // Even a light, fast chip can damage a local fitting with very little
        // change in the victim's speed. Use closing speed, not transferred drift.
        const impactSpeed = actual.x * n.x + actual.y * n.y;
        const incomingWreck = o.body && o.body.root !== s.root && o.body.cap.acceleration < .1 &&
            s.vx * n.x + s.vy * n.y < -collisions_1.IMPACT.harmlessSpeed &&
            impactSpeed > collisions_1.IMPACT.harmlessSpeed && miss < extent;
        if (rightOfWay && !incomingWreck || o.observedRadius !== undefined && s.radius > o.observedRadius * 6) {
            // Small escorts already reserve our swept envelope; they must yield to our turn.
            // Holding both bodies here caused an indefinite captain/escort deadlock.
            if (Math.hypot(desired.x, desired.y) > 5) {
                // A contact attacker must keep pace with a screen drifting
                // away from it. Braking to zero in world space can pin a
                // whole pursuit behind one disabled escort. Close the last
                // gap slowly, then match the screen without pushing it.
                const follow = closingForContact && rightOfWay && o.body && !o.body.neutral &&
                    o.body.cap.acceleration < .1 && o.body.currentMission.kind !== 'hold' && o.radius * 3 < s.radius;
                const pace = follow ? Math.max(0, o.vx * n.x + o.vy * n.y +
                    (0, math_1.clamp)((d - extent) / 2, 0, collisions_1.IMPACT.harmlessSpeed * .5)) : 0;
                const excess = velocity.x * n.x + velocity.y * n.y - pace;
                if (excess > 0) {
                    velocity.x -= n.x * excess * threat;
                    velocity.y -= n.y * excess * threat;
                }
            }
            continue;
        }
        // Deterministic starboard convention: oncoming ships choose opposite WORLD sides.
        const side = { x: n.y, y: -n.x };
        // An anchor accelerating toward a screen should pace it, not sidestep
        // every escort in the same direction. Keep braking on the predicted
        // course and dodge when existing momentum outruns the requested close.
        const pace = o.body && screens(s, o.body) && rel === requested;
        const lateral = pace || routedRock ? 0 : Math.min(s.cap.maxSpeed * .65, 25 + Math.max(0, closing) * .4) * threat;
        velocity.x += side.x * lateral;
        velocity.y += side.y * lateral;
        const gap = Math.max(0, d - safe), allowed = Math.sqrt(2 * Math.max(.01, s.cap.acceleration * .32) * gap) * .75;
        const brake = Math.max(0, closing - allowed) * threat + Math.max(0, safe - d) * 1.2;
        velocity.x -= n.x * brake;
        velocity.y -= n.y * brake;
    }
    if (!turnConflict)
        s.turnWaitSince = undefined;
    return { velocity: limited(velocity, s.cap.maxSpeed), obstacle, turnBlocked };
}
function stoppingDistance(s) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < .1)
        return 0;
    const dir = (0, math_1.rotate)(s.vx / speed, s.vy / speed, -s.angle);
    const decel = s.cap.acceleration * Math.max(.05, Math.min(Math.abs(dir.x) > 1e-5 ? .78 / Math.abs(dir.x) : Infinity, Math.abs(dir.y) > 1e-5 ? .4 / Math.abs(dir.y) : Infinity));
    return decel > .001 ? speed * speed / (2 * decel) : Infinity;
}
/** JSON-safe telemetry: null means current drives cannot stop this motion. */
function reportedStoppingDistance(s) { const d = stoppingDistance(s); return Number.isFinite(d) ? d : null; }
/** Formation pressure acts before collision avoidance. Spread among friendly neighbors, never
 * invent adversary positions. No repulsion across station walls or from a huge mother hull. */
function spreadVelocity(w, s, desired) {
    let vx = desired.x, vy = desired.y;
    for (const a of (0, spatial_1.queryBodies)(w, s.x, s.y, s.radius * 5.4 + 100)) {
        if (a === s || a.team !== s.team || a.neutral || a.cap.acceleration < .1 || a.radius > s.radius * 3 || a.radius < s.radius / 3)
            continue;
        if (screens(s, a))
            continue;
        const d = (0, math_1.dist)(s, a), comfort = (s.radius + a.radius) * 1.35 + 65;
        if (d >= comfort || d < 1)
            continue;
        const n = (0, math_1.normalize)(s.x - a.x, s.y - a.y), push = Math.min(s.cap.maxSpeed * .32, (comfort - d) * .38);
        vx += n.x * push;
        vy += n.y * push;
    }
    return limited({ x: vx, y: vy }, s.cap.maxSpeed);
}
