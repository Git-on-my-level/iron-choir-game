"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.closingHull = closingHull;
exports.evasiveCue = evasiveCue;
exports.limitedPower = limitedPower;
// Support of the silhouette in a world direction. The flight display can use
// a dated outline to discard clear passes even when two large radii overlap.
// Concavities, holes, turning and acceleration still make this an estimate.
function reach(hull, angle, radius, x, y) {
    if (!hull?.length)
        return radius;
    const c = Math.cos(angle), s = Math.sin(angle), a = x * c + y * s, b = y * c - x * s;
    let far = -Infinity;
    for (const p of hull)
        far = Math.max(far, p.x * a + p.y * b);
    return far;
}
/** Only feed this function the pilot's reports and own-team bodies. Never look
 * up a report id on the world to refine a velocity or an outline. */
function closingHull(pilot, time, reports, allies, previous) {
    let best;
    function consider(other, hull, angle, age, fragment) {
        if (other.id === pilot.id || other.radius < (fragment ? 18 : 10))
            return;
        const x = other.x + other.vx * age - pilot.x, y = other.y + other.vy * age - pilot.y;
        const vx = pilot.vx - other.vx, vy = pilot.vy - other.vy;
        const d = Math.hypot(x, y), closing = (vx * x + vy * y) / d;
        // Start a little above docking speeds. Hysteresis prevents the same
        // contact flickering at the velocity and look-ahead thresholds.
        const held = other.id === previous;
        if (!d || closing < (held ? 26 : 32))
            return;
        const speed = Math.hypot(vx, vy), dx = vx / speed, dy = vy / speed;
        const along = x * dx + y * dy, across = y * dx - x * dy;
        const horizon = held ? 2.65 : 2.4;
        const radii = pilot.radius + other.radius + 4;
        if (Math.abs(across) >= radii || along > speed * horizon + radii)
            return;
        const span = (a, b) => reach(pilot.collisionHull, pilot.angle, pilot.radius, a, b)
            + reach(hull, angle, other.radius, -a, -b);
        const side = across < 0 ? -1 : 1;
        if (Math.abs(across) >= span(-dy * side, dx * side) + (held ? 5 : 2))
            return;
        // Test both longitudinal clearance and first entry into the combined
        // radii. A crossing contact far to one side should not warn early.
        const gap = along - Math.min(span(dx, dy), Math.sqrt(radii * radii - across * across));
        const seconds = Math.max(0, gap / speed);
        if (seconds > horizon || best && seconds >= best.seconds)
            return;
        best = { id: other.id, name: other.name, bearing: Math.atan2(y, x), closure: closing, seconds };
    }
    for (const t of reports) {
        const age = time - t.seen;
        if (age < 0 || age > .5 || t.neutral || t.signature === 'emission')
            continue;
        consider(t, t.snapshot?.hull, t.bearing, age, !!t.root && t.id !== t.root);
    }
    for (const s of allies) {
        if (s.team !== 0 || s.neutral || !s.parts.length)
            continue;
        if (s.root === pilot.root && Math.max(pilot.collisionGraceUntil, s.collisionGraceUntil) > time)
            continue;
        consider(s, s.collisionHull, s.angle, 0, s.root !== s.id);
    }
    return best;
}
function evasiveCue(pilot, bearing, drive, assisted) {
    if (!pilot.cap.acceleration)
        return 'Drive offline';
    const ahead = Math.cos(bearing - pilot.angle);
    if (drive.id === 'reverse' && ahead > .62) {
        if (drive.active)
            return 'Reversing';
        if (!drive.blocked && !drive.remaining)
            return '1 · Crash reverse';
    }
    if (drive.id === 'boost' && ahead > .62 && !drive.blocked && !drive.remaining && !drive.active)
        return 'Q or E + 1 · Dodge';
    const toward = pilot.vx * Math.cos(bearing) + pilot.vy * Math.sin(bearing);
    if (toward > 8)
        return 'Shift · Brake';
    if (assisted)
        return 'WASD · Dodge';
    if (ahead < -.62)
        return 'W · Pull clear';
    return Math.abs(ahead) < .62 ? 'W / S · Dodge' : 'Q / E · Strafe';
}
// Read actual local delivery. Electrical islands can starve a drive or a bank
// while another reactor still has spare capacity. Only measure propulsion
// and primary mounts. The existing deck indicator handles hangar availability.
function limitedPower(ship) {
    let need = 0, draw = 0, guns = 0, fed = 0;
    for (const p of ship.staticParts?.modules ?? ship.parts) {
        if (p.hp <= 0 || !p.demand)
            continue;
        if (p.kind === 'engine' || p.kind === 'thruster') {
            need += p.demand;
            draw += p.demand * p.supplied;
        }
        else if (p.primary) {
            guns += p.demand;
            fed += p.demand * p.supplied;
        }
    }
    const drive = need ? draw / need : 1, bank = guns ? fed / guns : 1;
    if (Math.min(drive, bank) >= .7)
        return '';
    return (drive <= bank ? 'Drive' : 'Battery') + ' power · ' + Math.round(Math.min(drive, bank) * 100) + '%';
}
