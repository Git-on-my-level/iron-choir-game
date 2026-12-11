"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTACT_TTL = void 0;
exports.smooth = smooth;
exports.contactDisplay = contactDisplay;
const math_1 = require("../core/math");
exports.CONTACT_TTL = 40;
function smooth(a, b, x) { const v = (0, math_1.clamp)((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
function contactDisplay(c, now) {
    const age = Math.max(0, now - c.seen);
    const stale = smooth(.24, 1.25, age);
    const expiry = 1 - smooth(9, exports.CONTACT_TTL, age);
    return {
        age, stale, expiry,
        body: smooth(.34, .65, c.quality),
        uncertainty: Math.max(14, (1 - c.quality) * 55) + age * (40 + Math.hypot(c.vx, c.vy) * .15),
        confidence: c.confidence * (0, math_1.clamp)(1 - age / exports.CONTACT_TTL, 0, 1),
        label: age > .5 ? `LAST SEEN ${age.toFixed(1)}s` : c.quality < .5 ? 'UNRESOLVED TRACK' : 'SENSOR TRACK',
        // Forecast is an explicitly uncertain VECTOR, never a falsely live ship icon.
        forecast: { x: c.x + c.vx * Math.min(age, 3), y: c.y + c.vy * Math.min(age, 3) }
    };
}
