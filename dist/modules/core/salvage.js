"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.availableWreck = availableWreck;
exports.salvageOpportunity = salvageOpportunity;
exports.ballisticEstimate = ballisticEstimate;
exports.planPusher = planPusher;
exports.updateGrapples = updateGrapples;
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const math_1 = require("./math");
const fire_control_1 = require("./fire-control");
const navigation_1 = require("./navigation");
const tiles_1 = require("./tiles");
const ships_1 = require("./ships");
function availableWreck(c) {
    return !c.neutral && c.quality > .55 && c.assessment === 'unarmed' && !!c.snapshot && c.radius > 65 &&
        (c.mobilityEstimate || 0) < .15 && !c.snapshot.tiles.some(t => t.kind === 'anchor');
}
/** An observed ballistic opportunity, not "the closest debris". Farther ammunition earns
 * value from available acceleration distance; already-at-target rubble is a poor investment. */
function salvageOpportunity(s, wreck, enemy, help = 0) {
    const goal = (0, fire_control_1.targetSurface)(wreck, enemy), runway = (0, math_1.dist)(wreck, goal) - wreck.radius - 300;
    if (runway < Math.max(1500, wreck.radius * 1.1) || (0, math_1.dist)(s, wreck) > 60000 || Math.hypot(enemy.vx, enemy.vy) > 100)
        return;
    const force = Math.min(s.cap.grappleForce || 0, s.cap.thrust * 18 * .72) * .62 * (1 + help * .7);
    const mass = Math.max(50, wreck.massEstimate || wreck.radius * wreck.radius * .03), acc = force / mass;
    if (acc < .045)
        return; // An effectively immovable mountain is not good ammunition for this fitting.
    const speed = Math.min(200, s.cap.maxSpeed * .68, Math.sqrt(2 * acc * runway * .60));
    if (speed < 55)
        return;
    const retrieve = (0, math_1.dist)(s, wreck) / Math.max(20, s.cap.maxSpeed * .65), spin = Math.hypot(wreck.vx, wreck.vy) * .15;
    const drive = speed / acc, coast = runway / Math.max(40, speed);
    // Log mass benefits avoid every tug piling onto a body it cannot appreciably accelerate.
    const value = Math.sqrt(mass) * speed / (35 + retrieve + drive * .4 + coast * .12 + spin);
    return { score: value / (1 + help * .4), speed, runway, goal: { x: goal.x, y: goal.y } };
}
function ballisticEstimate(wreck, goal, targetVelocity = { x: 0, y: 0 }) {
    const dir = (0, math_1.normalize)(goal.x - wreck.x, goal.y - wreck.y), vx = wreck.vx - targetVelocity.x, vy = wreck.vy - targetVelocity.y;
    const speed = vx * dir.x + vy * dir.y, flightTime = speed > 1 ? (0, math_1.dist)(wreck, goal) / speed : Infinity;
    return { speed, flightTime, miss: Number.isFinite(flightTime) ? Math.hypot(goal.x - wreck.x - vx * flightTime, goal.y - wreck.y - vy * flightTime) : Infinity };
}
function clearOfShot(s, wreck) {
    const n = (0, math_1.normalize)(s.x - wreck.x, s.y - wreck.y), side = s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1;
    const point = { x: s.x + n.x * 500 - n.y * 450 * side, y: s.y + n.y * 500 + n.x * 450 * side };
    return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(point.y - s.y, point.x - s.x), trace: 'Released wreck · stand clear / acquire next load' };
}
/** Stock policy memory stays on the tug; it can be overridden through the normal movement
 * channel. Only fresh reports select loads/targets, and explicit Push keeps its given goal. */
function planPusher(w, s, reports, mission) {
    if ((s.cap.grappleForce || 0) < 1) {
        s.pushPlan = undefined;
        return;
    }
    const fresh = reports.filter(c => w.time - c.seen < 1 && !c.neutral);
    s.salvageHistory = (s.salvageHistory || []).filter(h => h.until > w.time).slice(-24);
    let plan = s.pushPlan;
    const previous = plan ? fresh.find(c => c.id === plan.wreck) : undefined;
    if (plan?.phase === 'release' && previous && w.time - plan.began < 12)
        return clearOfShot(s, previous);
    if (plan?.phase === 'release') {
        s.pushPlan = undefined;
        plan = undefined;
    }
    let wreck = mission.target ? fresh.find(c => c.id === mission.target) : plan && previous && availableWreck(previous) ? previous : undefined;
    const enemies = fresh.filter(c => c.assessment !== 'unarmed' && c.radius > 150);
    let enemy = plan?.enemy ? enemies.find(c => c.id === plan.enemy) : undefined;
    if (!wreck && !mission.target) {
        if ((s.salvageRetry || 0) > w.time)
            return;
        s.salvageRetry = w.time + 2; // Bounded search, not every gun tick.
        let best = -Infinity;
        for (const c of fresh) {
            if (!availableWreck(c) || s.salvageHistory.some(h => h.root === c.root))
                continue;
            const peers = w.ships.filter(a => a !== s && a.team === s.team && a.pushPlan?.wreck === c.id && a.pushPlan.phase !== 'release');
            // Cooperation makes heavy loads viable, without stacking a fleet on a small scrap.
            if (peers.length >= Math.min(3, Math.max(1, Math.floor(c.radius / 500))))
                continue;
            for (const e of enemies) {
                const opportunity = salvageOpportunity(s, c, e, peers.length);
                if (!opportunity)
                    continue;
                // The same friendly team should not maneuver into another tug's ballistic corridor.
                const blocked = w.ships.some(a => a !== s && a.team === s.team && a.cap.anchored && (0, math_1.pointSegment)(a, c, opportunity.goal) < a.radius + c.radius * .35);
                if (blocked)
                    continue;
                if (opportunity.score > best) {
                    best = opportunity.score;
                    wreck = c;
                    enemy = e;
                }
            }
        }
    }
    if (!wreck) {
        s.pushPlan = undefined;
        return;
    }
    if (!enemy && !mission.point)
        enemy = enemies.filter(c => c.id !== wreck.id).sort((a, b) => {
            const aa = salvageOpportunity(s, wreck, a)?.score || 0, bb = salvageOpportunity(s, wreck, b)?.score || 0;
            return bb - aa || a.id.localeCompare(b.id);
        })[0];
    const opportunity = enemy ? salvageOpportunity(s, wreck, enemy) : undefined;
    const goal = mission.point || opportunity?.goal || plan?.goal;
    if (!goal)
        return;
    if (!plan || plan.wreck !== wreck.id) {
        plan = s.pushPlan = { wreck: wreck.id, enemy: enemy?.id, goal: { ...goal }, phase: 'approach', began: w.time, origin: { x: wreck.x, y: wreck.y },
            runway: opportunity?.runway ?? Math.max(0, (0, math_1.dist)(wreck, goal) - wreck.radius), plannedSpeed: opportunity?.speed ?? Math.min(160, s.cap.maxSpeed * .6), progressAt: w.time };
        (0, ships_1.event)(w, 'system', `${s.name}: acquiring ${wreck.name} · ${Math.round((plan.runway || 0) / 1000)} km acceleration lane`, s.team, s.id);
    }
    if (mission.point)
        plan.goal = { ...mission.point };
    else if (enemy) {
        const face = (0, fire_control_1.targetSurface)(wreck, enemy);
        const lead = Math.min(120, (0, math_1.dist)(wreck, face) / Math.max(60, plan.plannedSpeed || 100));
        plan.goal = { x: face.x + enemy.vx * lead, y: face.y + enemy.vy * lead };
    }
    // The goal already includes the observed lead; release is checked against that fixed point.
    const shot = ballisticEstimate(wreck, plan.goal);
    plan.flightTime = Number.isFinite(shot.flightTime) ? shot.flightTime : undefined;
    plan.miss = Number.isFinite(shot.miss) ? shot.miss : undefined;
    const dir = (0, math_1.normalize)(plan.goal.x - wreck.x, plan.goal.y - wreck.y), gap = (0, math_1.dist)(wreck, plan.goal) - wreck.radius;
    const tolerance = Math.max(100, wreck.radius * .3, (enemy?.radius || 0) * .06);
    // A surface is an area, not a pixel. Accept a ballistic centerline that actually crosses
    // the observed target material; do not keep pushing just to hit one arbitrary aim coordinate.
    const relative = enemy ? { x: wreck.vx - enemy.vx, y: wreck.vy - enemy.vy } : { x: wreck.vx, y: wreck.vy };
    const crosses = !mission.point && enemy && shot.speed > 1 && (0, fire_control_1.contactRayHits)(enemy, wreck, (0, math_1.normalize)(relative.x, relative.y), Math.min(60000, Math.hypot(relative.x, relative.y) * Math.min(260, shot.flightTime + 30)));
    const safeExit = Math.max(650, wreck.radius * .35);
    if ((shot.speed >= (plan.plannedSpeed || 100) * .94 && (shot.miss < tolerance || crosses) && shot.flightTime < 260) || gap < safeExit) {
        plan.phase = 'release';
        plan.began = w.time;
        s.grapple = undefined;
        s.salvageHistory.push({ root: wreck.root || wreck.id, until: w.time + Math.min(450, Math.max(150, (plan.flightTime || 0) + 70)) });
        (0, ships_1.event)(w, 'system', `${s.name}: ballistic release · ${Math.round(shot.speed)} m/s · ${Math.round(plan.flightTime || 0)} s to aim point`, s.team, s.id);
        w.metrics.wreckReleases = (w.metrics.wreckReleases || 0) + 1;
        w.metrics.fastestWreckRelease = Math.max(w.metrics.fastestWreckRelease || 0, shot.speed);
        return clearOfShot(s, wreck);
    }
    const peers = w.ships.filter(a => a.team === s.team && (a === s || a.pushPlan?.wreck === wreck.id && a.pushPlan.phase !== 'release')).sort((a, b) => a.id.localeCompare(b.id));
    const lane = (Math.max(0, peers.indexOf(s)) - (peers.length - 1) / 2) * Math.min(wreck.radius * .65, s.radius * 1.6 + 80);
    const probe = { x: wreck.x - dir.x * (wreck.radius + s.radius + 1500) - dir.y * lane, y: wreck.y - dir.y * (wreck.radius + s.radius + 1500) + dir.x * lane };
    const surface = (0, fire_control_1.targetSurface)(probe, wreck), stand = s.radius * .82 + 45;
    const point = { x: surface.x - dir.x * stand, y: surface.y - dir.y * stand };
    let waypoint = point;
    const localA = (0, math_1.rotate)(s.x - wreck.x, s.y - wreck.y, -wreck.bearing), localB = (0, math_1.rotate)(point.x - wreck.x, point.y - wreck.y, -wreck.bearing);
    const blocked = wreck.snapshot?.tiles.some(t => (0, math_1.pointSegment)(t, localA, localB) < Math.max(t.width, t.height) * .52 + s.radius * .7);
    const distance = (0, math_1.dist)(s, point);
    plan.phase = distance < Math.max(90, s.radius * .50) ? 'drive' : 'approach';
    if (blocked && distance > s.radius * 2) {
        const a = Math.atan2(s.y - wreck.y, s.x - wreck.x), b = Math.atan2(point.y - wreck.y, point.x - wreck.x), delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        const angle = a + Math.sign(delta || 1) * Math.min(.45, Math.abs(delta)), r = wreck.radius + s.radius + 260;
        waypoint = { x: wreck.x + Math.cos(angle) * r, y: wreck.y + Math.sin(angle) * r };
        plan.phase = 'approach';
    }
    if (plan.lastDistance === undefined || distance < plan.lastDistance - 20 || w.time - (plan.lastActive || -100) < 2) {
        plan.lastDistance = distance;
        plan.progressAt = w.time;
    }
    if (!mission.target && w.time - (plan.progressAt || w.time) > 60) {
        s.salvageHistory.push({ root: wreck.root || wreck.id, until: w.time + 40 });
        s.pushPlan = undefined;
        return;
    }
    const v = (0, navigation_1.arrivalVelocity)(s, waypoint);
    return { point: waypoint, velocity: (0, navigation_1.limited)({ x: v.x + wreck.vx, y: v.y + wreck.vy }, s.cap.maxSpeed), heading: plan.phase === 'drive' ? Math.atan2(dir.y, dir.x) : Math.atan2(waypoint.y - s.y, waypoint.x - s.x),
        trace: plan.phase === 'drive' ? `Accelerating ${wreck.name} · ${Math.round(shot.speed)} / ${Math.round(plan.plannedSpeed || 100)} m/s` : `Retrieving ${wreck.name} · ${Math.round(distance)} m to coupling station` };
}
/** Equal/opposite force along the actual module-to-material line conserves linear and angular
 * momentum. A finite electrical-work ceiling and propulsion reaction budget limit each tug. */
function updateGrapples(w, dt) {
    for (const s of w.ships) {
        s.grapple = undefined;
        const plan = s.pushPlan, lease = (0, permissions_1.winningIntent)(w, s, 'movement');
        if (!plan || plan.phase !== 'drive' || (lease && (lease.manual || lease.mission?.kind !== 'push')))
            continue;
        const report = (0, observation_1.contactsForShip)(w, s).find(c => c.id === plan.wreck && w.time - c.seen < .8);
        if (!report || !report.snapshot)
            continue;
        const target = w.ships.find(t => t.id === report.id && t.parts.length > 0);
        if (!target || target.cap.anchored)
            continue;
        const modules = (s.staticParts?.modules || s.parts).filter(p => p.kind === 'grapple' && p.hp > 0 && p.connected && p.supplied > .02);
        let budget = Math.min(s.cap.grappleForce || 0, s.cap.thrust * 18 * .72), applied = 0;
        for (const p of modules) {
            const local = (0, math_1.rotate)(p.x, p.y, s.angle), at = { x: s.x + local.x, y: s.y + local.y }, face = (0, fire_control_1.targetSurface)(at, report), d = (0, math_1.dist)(at, face), range = s.cap.grappleRange || 300;
            if (d > range || d < 1 || !(0, fire_control_1.mountHasLine)(s, p, face))
                continue;
            const hit = (0, tiles_1.raycastTile)(target, at, { x: face.x + (face.x - at.x) * .10, y: face.y + (face.y - at.y) * .10 });
            if (!hit)
                continue;
            const n = (0, math_1.normalize)(hit.point.x - at.x, hit.point.y - at.y), goal = (0, math_1.normalize)(plan.goal.x - report.x, plan.goal.y - report.y);
            if (n.x * goal.x + n.y * goal.y < .78)
                continue;
            if (w.ships.some(o => o !== s && o !== target && o.parts.length && (0, tiles_1.raycastTile)(o, at, hit.point)) || w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.pointSegment)(t, at, hit.point) < t.radius))
                continue;
            const ra = { x: at.x - s.x, y: at.y - s.y }, rb = { x: hit.point.x - target.x, y: hit.point.y - target.y };
            const va = { x: s.vx - s.omega * ra.y, y: s.vy + s.omega * ra.x }, vb = { x: target.vx - target.omega * rb.y, y: target.vy + target.omega * rb.x };
            const relative = (vb.x - va.x) * n.x + (vb.y - va.y) * n.y;
            if (Math.abs(relative) > 80)
                continue; // Cannot catch high-speed wrecks without matching velocity.
            const force = Math.min(budget, p.output * p.supplied, p.demand * p.supplied * 1000 / Math.max(20, Math.abs(relative))) * (0, math_1.clamp)(1 - d / range * .55, .2, 1);
            if (force <= 0)
                continue;
            const impulse = force * dt;
            s.vx -= n.x * impulse / Math.max(1, s.cap.mass);
            s.vy -= n.y * impulse / Math.max(1, s.cap.mass);
            target.vx += n.x * impulse / Math.max(1, target.cap.mass);
            target.vy += n.y * impulse / Math.max(1, target.cap.mass);
            s.omega -= (ra.x * n.y - ra.y * n.x) * impulse / Math.max(1, s.inertia);
            target.omega += (rb.x * n.y - rb.y * n.x) * impulse / Math.max(1, target.inertia);
            budget -= force;
            applied += force;
            s.grapple = { target: target.id, part: p.id, point: hit.point, force };
            plan.lastActive = w.time;
            target.lastPushedBy = { id: s.id, team: s.team, time: w.time };
            if (w.tick % 3 === 0)
                w.effects.push({ kind: 'grapple', x: at.x, y: at.y, vx: s.vx, vy: s.vy, to: { ...hit.point }, life: .16, maxLife: .16, size: 2.5, team: s.team });
        }
        if (applied > 0) {
            w.metrics.grappleSeconds = (w.metrics.grappleSeconds || 0) + dt;
            w.metrics.grappleImpulse = (w.metrics.grappleImpulse || 0) + applied * dt;
        }
    }
}
