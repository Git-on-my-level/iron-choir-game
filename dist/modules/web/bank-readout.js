"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bankReadout = bankReadout;
exports.jawReadout = jawReadout;
const components_1 = require("../core/components");
const asteroids_1 = require("../core/asteroids");
const fire_control_1 = require("../core/fire-control");
const hull_mods_1 = require("../core/hull-mods");
const math_1 = require("../core/math");
const voyage_shields_1 = require("./voyage-shields");
// Compare the two banks even mid-turn. The arc describes the reported center,
// not an intercept, a clear line through cover or a promise of automatic fire.
function bankReadout(s, track) {
    const faces = (0, voyage_shields_1.shieldReadout)(s, (0, voyage_shields_1.fittedFaces)(s)).faces;
    const port = { loaded: 0, live: 0, arc: false, reach: false }, starboard = { ...port };
    for (const p of s.staticParts?.modules ?? s.parts) {
        if (!(0, hull_mods_1.fittedMount)(s.initial, p) || !(0, components_1.systemEnabled)(p) || !p.connected || p.supplied < .03 || p.defenseCooling)
            continue;
        const side = Math.sin(p.mountHeading ?? 0);
        if (Math.abs(side) < .5)
            continue;
        const bank = side < 0 ? port : starboard;
        bank.live++;
        if (p.cooldown <= 0)
            bank.loaded++;
        if (!track)
            continue;
        const offset = (0, math_1.rotate)(p.x, p.y, s.angle);
        const dx = track.x - s.x - offset.x, dy = track.y - s.y - offset.y;
        if (!(0, fire_control_1.inMountArc)(s, p, Math.atan2(dy, dx)))
            continue;
        bank.arc = true;
        if (Math.hypot(dx, dy) <= (0, fire_control_1.mountStats)(p).range)
            bank.reach = true;
    }
    const label = (bank, index) => {
        const face = faces[index];
        return (bank.reach ? '▶ ' : '') + face.name + ' ' + (bank.live ? bank.loaded + ' loaded' : 'offline') +
            (face.state === 'none' ? '' : ' · ' + face.label + ' shield');
    };
    const bearing = !track || !port.live && !starboard.live ? undefined :
        port.reach ? 'Port in arc' : starboard.reach ? 'Starboard in arc' :
            port.arc || starboard.arc ? 'Out of range' : 'Turn side-on';
    return { line: label(port, 3) + '  /  ' + label(starboard, 1), bearing };
}
// The figure is the extra distance to close from a working claw, not
// center-to-center range. Cooldown stays separate from physical reach.
function jawReadout(w, s, report) {
    if (w.time - report.seen > .5 || !report.snapshot?.tiles.length)
        return;
    const c = (0, fire_control_1.predictedContact)(report, w.time);
    let gap = Infinity, live = false, aimed = false, covered = false;
    for (const p of s.staticParts?.modules ?? s.parts) {
        if (p.kind !== 'claw' || !(0, components_1.systemEnabled)(p) || !p.connected || p.supplied < .03)
            continue;
        live = true;
        const offset = (0, math_1.rotate)(p.x, p.y, s.angle), pos = { x: s.x + offset.x, y: s.y + offset.y };
        const face = (0, fire_control_1.contactSurface)(pos, c);
        if (!(0, fire_control_1.inMountArc)(s, p, Math.atan2(face.y - pos.y, face.x - pos.x)))
            continue;
        aimed = true;
        const extra = Math.hypot(face.x - pos.x, face.y - pos.y) - (0, fire_control_1.mountStats)(p).range;
        if (extra > 0) {
            gap = Math.min(gap, extra);
            continue;
        }
        if (!(0, fire_control_1.mountHasLine)(s, p, face) || (0, asteroids_1.firstRockHit)(w, pos, face)) {
            covered = true;
            continue;
        }
        return 'Bite range';
    }
    if (!live)
        return;
    if (!aimed)
        return 'Turn toward prey';
    if (covered)
        return 'Bite blocked';
    if (Number.isFinite(gap))
        return 'Close ' + Math.ceil(gap / 5) * 5 + ' m';
}
