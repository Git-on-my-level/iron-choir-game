"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.strikeRun = strikeRun;
const fire_control_1 = require("./fire-control");
const math_1 = require("./math");
const content_1 = require("./content");
const navigation_1 = require("./navigation");
function strikeRun(w, s, target, side = 1) {
    // Coarse radar bounds are not a hull face. Acquire a silhouette before planning a close pass.
    // Otherwise a point guessed inside a station's bounding circle becomes an accidental ram order.
    if (!target.snapshot) {
        s.attackRun = undefined;
        const out = (0, math_1.normalize)(s.x - target.x, s.y - target.y), stand = target.radius + Math.max(240, s.radius * 3);
        const point = { x: target.x + out.x * stand, y: target.y + out.y * stand };
        return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: 'Strike run · acquiring a close hull solution' };
    }
    let run = s.attackRun;
    const surface = (0, fire_control_1.targetSurface)(s, target), normal = (0, math_1.normalize)(s.x - surface.x, s.y - surface.y);
    const tangent = { x: -normal.y * side, y: normal.x * side };
    const clearance = Math.max(90, s.radius * 1.8), span = Math.max(500, s.cap.maxSpeed * 1.25);
    const bomb = s.parts.some(p => p.hp > 0 && p.kind === 'bomb');
    const range = bomb ? clearance : Math.max(clearance, 210);
    if (!run || run.target !== target.id || w.time - run.began > 70) {
        const release = { x: surface.x + normal.x * range, y: surface.y + normal.y * range };
        run = s.attackRun = { target: target.id, phase: 'approach', side, surface: { x: surface.x, y: surface.y }, normal, tangent,
            start: { x: release.x - tangent.x * span * .7, y: release.y - tangent.y * span * .7 }, release,
            exit: { x: release.x + tangent.x * span + normal.x * Math.max(1100, s.cap.maxSpeed * 2.8), y: release.y + tangent.y * span + normal.y * Math.max(1100, s.cap.maxSpeed * 2.8) },
            began: w.time, firedAtStart: s.lastBombRelease ?? -1 };
    }
    const ready = s.parts.some(p => p.hp > 0 && p.connected && (bomb ? p.kind === 'bomb' : (0, content_1.isWeapon)(p.kind)) && p.cooldown < .3);
    if (run.phase === 'approach' && (0, math_1.dist)(s, run.start) < Math.max(120, s.cap.maxSpeed * .32)) {
        run.phase = 'release';
        run.began = w.time;
    }
    if (run.phase === 'release' && ((bomb && (s.lastBombRelease ?? -1) > run.firedAtStart) || !bomb && w.time - run.began > 6 && (0, math_1.dist)(s, run.release) < 500 || w.time - run.began > 20))
        run.phase = 'egress';
    if (run.phase === 'egress' && (0, math_1.dist)(s, run.exit) < Math.max(220, s.cap.maxSpeed)) {
        run.phase = 'rearm';
        run.began = w.time;
    }
    if (run.phase === 'rearm' && ready && w.time - run.began >= .3) {
        s.attackRun = undefined;
        return strikeRun(w, s, target, -side);
    }
    const point = run.phase === 'approach' ? run.start : run.phase === 'release' ? { x: run.release.x + run.tangent.x * span * .55, y: run.release.y + run.tangent.y * span * .55 } : run.exit;
    let velocity = (0, navigation_1.arrivalVelocity)(s, point);
    if (run.phase === 'release') {
        // Keep passing the face, not braking to zero against the armor. Inertial bombs inherit this motion.
        const n = (0, math_1.normalize)(point.x - s.x, point.y - s.y), speed = Math.min(s.cap.maxSpeed * .55, Math.max(120, span * .28));
        velocity = (0, navigation_1.limited)({ x: n.x * speed + target.vx, y: n.y * speed + target.vy }, s.cap.maxSpeed);
    }
    const heading = Math.atan2(velocity.y, velocity.x);
    const traces = { approach: 'Strike run · entering shield perimeter', release: bomb ? 'Strike run · bomb release window' : 'Strike run · strafing the exposed face', egress: 'Strike run · weapons away / breaking clear', rearm: 'Strike run · rearming beyond the hull' };
    return { point, velocity, heading, trace: traces[run.phase] };
}
