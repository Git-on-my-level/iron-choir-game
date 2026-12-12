"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chartStorm = chartStorm;
exports.erodeOutskirts = erodeOutskirts;
const math_1 = require("./math");
const ships_1 = require("./ships");
const asteroids_1 = require("./asteroids");
// Anchor the front beyond the initial belt. Destroying a rock must never move the hazard.
function chartStorm(w) {
    const b = w.bounds;
    if (!b)
        return;
    let edge = b.radius + 2 * b.band;
    for (const t of w.terrain)
        if (t.rim)
            edge = Math.max(edge, (0, math_1.dist)(b.center, t) + t.radius);
    b.stormRadius = edge + Math.max(100, b.band * .15);
}
const pulseTicks = 15;
function erodeOutskirts(w) {
    const b = w.bounds;
    if (!b?.stormRadius || w.tick % pulseTicks)
        return;
    // Sample material, not the bounding circle. A bow can cross while the stern is safe.
    // Stable per-tile wear gives the hull time to shed parts instead of vanishing in one frame.
    const r = b.stormRadius;
    for (const s of w.ships) {
        if (!s.parts.length || (0, math_1.dist)(s, b.center) + s.radius <= r)
            continue;
        const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
        for (const p of s.parts) {
            if (p.hp <= 0)
                continue;
            const x = s.x - b.center.x + p.x * cos - p.y * sin, y = s.y - b.center.y + p.x * sin + p.y * cos;
            const depth = Math.hypot(x, y) - r;
            if (depth <= 0)
                continue;
            const rate = .012 + .055 * (0, math_1.clamp)(depth / b.band, 0, 1);
            const dose = p.maxHp * (.8 + .4 * (0, math_1.hash)(p.id + 317)) * rate * pulseTicks * math_1.DT;
            const before = p.hp;
            (0, ships_1.damagePart)(w, s, p, dose, undefined, 'storm');
            w.metrics.stormDamage = (w.metrics.stormDamage || 0) + before - p.hp;
        }
    }
    // Stray mineral fragments use the same fracture and dust accounting as impacts.
    for (const t of w.terrain) {
        if (t.kind !== 'asteroid' || !t.hp || !t.maxHp)
            continue;
        const depth = (0, math_1.dist)(t, b.center) - r;
        if (depth > 0)
            (0, asteroids_1.strikeRock)(w, t, t.maxHp * (.012 + .055 * (0, math_1.clamp)(depth / b.band, 0, 1)) * pulseTicks * math_1.DT);
    }
}
