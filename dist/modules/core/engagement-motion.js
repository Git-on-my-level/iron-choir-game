"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.meleeMotion = meleeMotion;
exports.screeningMotion = screeningMotion;
exports.supportBatteryMotion = supportBatteryMotion;
exports.recoveryMotion = recoveryMotion;
const content_1 = require("./content");
const fire_control_1 = require("./fire-control");
const navigation_1 = require("./navigation");
const math_1 = require("./math");
const traffic_1 = require("./traffic");
const components_1 = require("./components");
/** The target face is queried from a MOUNT, then the required body pose is solved. A long
 * horn elsewhere on the hull cannot masquerade as a weapon or force backing out of reach.
 */
function meleeMotion(w, s, target) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => (0, content_1.isWeapon)(p.kind) && (0, content_1.weaponDelivery)(p.kind) === 'contact' && (0, components_1.systemEnabled)(p) && p.connected);
    if (!mounts.length)
        return;
    target = (0, fire_control_1.predictedContact)(target, w.time);
    const bearing = Math.atan2(target.y - s.y, target.x - s.x);
    const choices = mounts.map(p => {
        const committed = s.engagement?.target === target.id && s.engagement.mount === p.id ? s.engagement.heading : undefined;
        // Commit a contact approach axis. Re-aiming the BODY at the target while sliding an
        // off-axis mandible into place creates an endless self-induced orbit.
        const wanted = (0, math_1.normAngle)(bearing - (p.mountHeading || 0));
        const heading = committed === undefined ? wanted : Math.abs((0, math_1.normAngle)(wanted - committed)) > .55 ? (0, math_1.normAngle)(committed + (0, math_1.clamp)((0, math_1.normAngle)(wanted - committed), -.12, .12)) : committed;
        const offset = (0, math_1.rotate)(p.x, p.y, heading);
        const origin = { x: s.x + offset.x, y: s.y + offset.y };
        const face = (0, fire_control_1.contactSurface)(origin, target), n = (0, math_1.normalize)(face.x - origin.x, face.y - origin.y);
        const reach = (0, fire_control_1.mountStats)(p).range * .55;
        const point = { x: face.x - n.x * reach - offset.x, y: face.y - n.y * reach - offset.y };
        const sticky = s.engagement?.target === target.id && s.engagement.mount === p.id;
        return { p, heading, point, face, n, reach, score: (0, math_1.dist)(s, point) + Math.abs((0, math_1.normAngle)(heading - s.angle)) * s.radius * .35 - (sticky ? Math.max(80, s.radius * .35) : 0) + (s.engagement?.failedMount === p.id ? s.radius * 2 : 0) };
    }).sort((a, b) => a.score - b.score || a.p.id - b.p.id);
    const chosen = choices[0];
    if (s.engagement?.target !== target.id || s.engagement.mount !== chosen.p.id)
        s.engagement = { target: target.id, mount: chosen.p.id, since: w.time, heading: chosen.heading };
    else
        s.engagement.heading = chosen.heading;
    const { point, heading, face } = chosen, d = (0, math_1.dist)(s, point);
    const n = (0, math_1.normalize)(point.x - s.x, point.y - s.y), speed = Math.min(s.cap.maxSpeed, d * 1.15, Math.sqrt(Math.max(0, 2 * s.cap.acceleration * .32 * d)));
    const v = { x: n.x * speed, y: n.y * speed }, match = (0, math_1.clamp)(1 - d / Math.max(400, chosen.reach * 4), 0, 1), follow = (0, navigation_1.limited)({ x: target.vx, y: target.vy }, s.cap.maxSpeed * .95);
    // Feedforward is bounded and LOCAL: a distant fleeing target cannot drag a capital backwards.
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + follow.x * match, y: v.y + follow.y * match }, s.cap.maxSpeed), heading,
        trace: d < chosen.reach * .45 ? 'Mandibles working · physical contact geometry' : `Committed approach · mandible ${chosen.p.id}` };
}
function screeningMotion(w, s, target, ally) {
    const n = (0, math_1.normalize)(target.x - ally.x, target.y - ally.y), lane = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `screen:${ally.root}`));
    const stand = ally.radius + s.radius + Math.max(90, s.radius * .12), spacing = s.radius * 1.25 + 80;
    const point = { x: ally.x + n.x * stand - n.y * lane * spacing, y: ally.y + n.y * stand + n.x * lane * spacing };
    const strongest = s.cap.shieldMax.map((max, i) => ({ i, score: s.shields[i] + s.cap.shieldRegen[i] * 4 + max * .1 })).sort((a, b) => b.score - a.score || a.i - b.i)[0].i;
    const heading = Math.atan2(n.y, n.x) - strongest * Math.PI / 2, v = (0, navigation_1.arrivalVelocity)(s, point);
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + ally.vx, y: v.y + ally.vy }, s.cap.maxSpeed), heading, trace: `Shield interposition · protecting ${ally.name}` };
}
function supportBatteryMotion(w, s, target) {
    const bank = (0, fire_control_1.broadsideBearing)(s, target), envelope = (0, fire_control_1.batteryEnvelope)(s, target, bank.heading, .72);
    const n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), range = envelope.range;
    const point = { x: target.x - n.x * range, y: target.y - n.y * range }, d = (0, math_1.dist)(s, target);
    return { point, velocity: (0, navigation_1.combatVelocity)(s, target, range, 0, 1), heading: d > range * 1.25 ? Math.atan2(n.y, n.x) : bank.heading, trace: ((s.cap.reserveCraft || 0) > 0 ? 'Wing deployed' : 'Deck exhausted') + (d > range * 1.1 ? ' · advancing to support battery' : ' · supporting fire / local defense') };
}
/** Fixed withdrawal anchor and deadline belong to policy, not a waypoint receding forever. */
function recoveryMotion(w, s, target) {
    const memory = s.behaviorMemory ?? (s.behaviorMemory = { resting: true, since: w.time });
    if (!memory.anchor) {
        const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), distance = Math.min(850, Math.max(180, s.cap.maxSpeed * 5));
        memory.anchor = { x: s.x + n.x * distance, y: s.y + n.y * distance };
    }
    const point = memory.anchor;
    return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: `Mending withdrawal · ${s.regeneration?.phase || s.growth?.phase || 'repairing'} / recharge and return` };
}
