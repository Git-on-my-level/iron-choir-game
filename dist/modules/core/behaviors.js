"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.behaviorMotion = behaviorMotion;
const engagement_motion_1 = require("./engagement-motion");
const navigation_1 = require("./navigation");
const math_1 = require("./math");
const traffic_1 = require("./traffic");
function behaviorMotion(w, s, d, target) {
    if (!d.behavior)
        return;
    if (d.behavior === 'regenerate')
        return s.tactical?.role === 'recover' && target ? (0, engagement_motion_1.recoveryMotion)(w, s, target) : undefined;
    if (d.behavior === 'guard') {
        const kin = w.ships.filter(a => a.team === s.team && !a.neutral && a.cap.mass > s.cap.mass * 1.5 && a.cap.firepower > 0).sort((a, b) => b.cap.mass - a.cap.mass || a.id.localeCompare(b.id))[0];
        if (kin) {
            const n = target ? (0, math_1.normalize)(target.x - kin.x, target.y - kin.y) : { x: Math.cos(kin.angle), y: Math.sin(kin.angle) }, slot = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `guard:${kin.root}`)), r = kin.radius + s.radius + 220;
            // A guardian must not stand in its ward's committed contact/ram corridor.
            const contactApproach = kin.tactical?.role === 'melee' || kin.currentMission.kind === 'ram', lane = contactApproach ? (slot >= 0 ? slot + 1 : slot) : slot;
            const ahead = contactApproach ? r * .12 : r, lateral = contactApproach ? lane * r : lane * (s.radius * 2.5 + 120);
            const point = { x: kin.x + n.x * ahead - n.y * lateral, y: kin.y + n.y * ahead + n.x * lateral };
            const v = (0, navigation_1.arrivalVelocity)(s, point);
            return { point, velocity: (0, navigation_1.limited)({ x: v.x + kin.vx, y: v.y + kin.vy }, s.cap.maxSpeed), heading: Math.atan2(n.y, n.x), trace: 'Living perimeter · persistent guard station' };
        }
    }
    if (d.behavior === 'melee' && target)
        return (0, engagement_motion_1.meleeMotion)(w, s, target);
    return;
}
