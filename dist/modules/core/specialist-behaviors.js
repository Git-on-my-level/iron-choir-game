"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.picketAlly = picketAlly;
exports.specialistStation = specialistStation;
exports.specialistMotion = specialistMotion;
const navigation_1 = require("./navigation");
const fire_control_1 = require("./fire-control");
const traffic_1 = require("./traffic");
const math_1 = require("./math");
function following(s, point, ward, heading, trace) {
    const v = (0, navigation_1.arrivalVelocity)(s, point);
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + ward.vx, y: v.y + ward.vy }, s.cap.maxSpeed), heading, trace };
}
function picketAlly(w, s) {
    return w.ships.filter(a => a !== s && a.team === s.team && !a.neutral && a.cap.mass > s.cap.mass * 1.2 && (a.cap.armed > 0 || (a.cap.launchReady || 0) > 0))
        .map(a => ({ a, value: Math.sqrt(a.cap.mass) / (1 + (0, math_1.dist)(s, a) / 2200) / (1 + w.ships.filter(q => q !== s && q.team === s.team && q.tactical?.role === 'picket' && q.tactical.ally === a.id).length * .6) }))
        .sort((a, b) => b.value - a.value || a.a.id.localeCompare(b.a.id))[0]?.a;
}
/** A material-clear exterior station. Slots persist across losses; role selects placement,
 * not a damage bonus. Tenders stay aft; pickets cover near forward flanks. */
function specialistStation(w, s, ally, target, service) {
    const n = target ? (0, math_1.normalize)(target.x - ally.x, target.y - ally.y) : { x: Math.cos(ally.angle), y: Math.sin(ally.angle) };
    const slot = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `${service ? 'service' : 'picket'}:${ally.root}`));
    // A service station must fit within real beam reach, even when a large ward has a huge radius.
    const r = ally.radius + s.radius + (service ? Math.min(200, (s.cap.serviceRange || 800) * .22) : 190);
    const spacing = 2 * Math.asin((0, math_1.clamp)((s.radius * 2 + 130) / (2 * r), .12, .75));
    const ordinal = slot < 0 ? -slot - 1 : slot, contactWard = ally.tactical?.role === 'melee' || ally.currentMission.kind === 'ram';
    const angle = service ? Math.PI + slot * spacing : (slot < 0 ? -1 : 1) * ((contactWard ? Math.PI / 2 : .62) + ordinal * spacing);
    const axis = Math.atan2(n.y, n.x) + angle;
    const point = { x: ally.x + Math.cos(axis) * r, y: ally.y + Math.sin(axis) * r };
    return following(s, point, ally, target ? Math.atan2(target.y - s.y, target.x - s.x) : ally.angle, `${service ? 'Triage service station' : 'Electronic / interception picket'} · ${ally.name}`);
}
function specialistMotion(w, s, target) {
    // An autonomous muster point travels with the deck. Matching its velocity
    // leaves the exit clear for the next wave as the carrier moves ahead.
    if (s.sortie && s.currentMission.kind === 'move' && s.currentMission.point) {
        const home = w.ships.find(a => a.id === s.sortie.home && a.team === s.team && a.root === s.sortie.carrierRoot);
        if (home) {
            const point = s.currentMission.point;
            return following(s, point, home, Math.atan2(point.y - s.y, point.x - s.x), 'Wing · matching carrier station');
        }
    }
    const role = s.tactical?.role;
    if (role === 'triage' || role === 'picket') {
        const ally = w.ships.find(a => a.team === s.team && a.id === s.tactical?.ally);
        if (ally)
            return specialistStation(w, s, ally, target, role === 'triage');
    }
    if (!target || role !== 'crossfire' && role !== 'siege')
        return;
    const shots = s.combat?.primaryShots || 0;
    let memory = s.maneuver;
    if (!memory || memory.target !== target.id) {
        const lane = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `crossfire:${target.id}`)), side = lane < 0 ? -1 : 1;
        let bearing = Math.atan2(s.y - target.y, s.x - target.x) + (role === 'crossfire' ? side * (0, math_1.clamp)(.58 + Math.abs(lane) * .22, .58, 1.2) : 0);
        // Weak sectors may influence a nearby flank, never an orbit to the far side of a giant.
        if (role === 'crossfire' && target.quality > .7 && target.snapshot) {
            const shields = target.snapshot.shields, choices = shields.map((v, i) => ({ v, a: target.bearing + i * Math.PI / 2 })).filter(v => Math.abs((0, math_1.normAngle)(v.a - bearing)) < 1);
            const weak = choices.sort((a, b) => a.v - b.v)[0];
            if (weak && weak.v < .35)
                bearing += (0, math_1.clamp)((0, math_1.normAngle)(weak.a - bearing), -.4, .4);
        }
        memory = s.maneuver = { target: target.id, phase: 'approach', since: w.time, side, bearing, shots, cycles: 0 };
    }
    const heading = Math.atan2(target.y - s.y, target.x - s.x), fraction = role === 'siege' ? .78 : .62;
    const range = (0, fire_control_1.batteryEnvelope)(s, target, heading, fraction).range;
    let point = { x: target.x + Math.cos(memory.bearing) * range, y: target.y + Math.sin(memory.bearing) * range };
    // Two captains tracking offset stations on one another can amplify their
    // shared drift. Match retreat along the line of sight, but damp sideways
    // motion so the station error still has to justify sliding across the arena.
    const n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), radial = target.vx * n.x + target.vy * n.y;
    const track = { vx: (target.vx + n.x * radial) * .5, vy: (target.vy + n.y * radial) * .5 };
    if (role === 'crossfire')
        return following(s, point, track, heading, 'Crossfire · holding a committed observed bearing');
    const error = (0, math_1.dist)(s, point), arrived = error < Math.max(70, s.radius * .25);
    if (memory.phase === 'approach' && (arrived || shots > memory.shots)) {
        memory.phase = 'brace';
        memory.since = w.time;
        memory.shots = shots;
    }
    if (memory.phase === 'brace' && (shots > memory.shots && w.time - memory.since > 2 || w.time - memory.since > 12)) {
        memory.phase = 'relocate';
        memory.since = w.time;
        memory.bearing += memory.side * Math.min(.32, Math.max(.06, s.cap.maxSpeed * 5 / Math.max(1, range)));
        memory.side *= -1;
        memory.cycles++;
        w.metrics.siegeCycles = (w.metrics.siegeCycles || 0) + 1;
    }
    if (memory.phase === 'relocate' && (arrived && w.time - memory.since > 1 || w.time - memory.since > 9)) {
        memory.phase = 'approach';
        memory.since = w.time;
        memory.shots = shots;
    }
    point = { x: target.x + Math.cos(memory.bearing) * range, y: target.y + Math.sin(memory.bearing) * range };
    return following(s, point, track, heading, `Siege cycle · ${memory.phase === 'brace' ? 'brace and track' : memory.phase === 'relocate' ? 'bounded displacement' : 'acquire firing station'} · ${memory.cycles} completed`);
}
