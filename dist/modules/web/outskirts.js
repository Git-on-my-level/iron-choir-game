"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.overviewScale = overviewScale;
exports.stormWarning = stormWarning;
exports.drawDrift = drawDrift;
exports.drawFissures = drawFissures;
const math_1 = require("../core/math");
// Both minimap rendering and picking use the same transform, including the navigable belt.
function overviewScale(w, width, height) {
    const radius = w.bounds?.stormRadius;
    return radius ? Math.min(width, height) / (2.18 * radius) : Math.min(width / w.width, height / w.height);
}
function stormWarning(w, selected) {
    const b = w.bounds;
    if (!b?.stormRadius)
        return '';
    let nearest = Infinity, name = '';
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || !s.parts.length || (!selected.has(s.id) && !s.cap.armed && !s.cap.generation))
            continue;
        const gap = b.stormRadius - (0, math_1.dist)(s, b.center) - s.radius;
        if (gap < nearest) {
            nearest = gap;
            name = s.name;
        }
    }
    if (nearest > b.band * .45)
        return '';
    return nearest <= 0 ? `ION DRIFT  ·  ${name}  /  Hull exposed — turn back` :
        `ION DRIFT  ·  ${Math.ceil(nearest)} m to corrosive gas`;
}
function drawDrift(c, w, z, left, top, right, bottom) {
    const b = w.bounds;
    if (!b?.stormRadius)
        return;
    const r = b.stormRadius, { x, y } = b.center;
    const far = Math.hypot(Math.max(Math.abs(left - x), Math.abs(right - x)), Math.max(Math.abs(top - y), Math.abs(bottom - y)));
    if (far < r - .22 * b.band)
        return;
    c.save();
    c.translate(x, y);
    const g = c.createRadialGradient(0, 0, r - b.band * .22, 0, 0, r + b.band * 1.7);
    g.addColorStop(0, '#955dbe00');
    g.addColorStop(.115, '#c588db42');
    g.addColorStop(.4, '#8043a370');
    g.addColorStop(1, '#5424609c');
    c.fillStyle = g;
    c.fillRect(left - x, top - y, right - left, bottom - top);
    // Wisps stay fixed in world space when the camera moves.
    for (let i = 0; i < 96; i++) {
        const a = math_1.TAU * (i + (0, math_1.hash)(i * 11)) / 96, d = r + b.band * (.12 + (0, math_1.hash)(i + 704) * .95);
        const px = d * Math.cos(a), py = d * Math.sin(a), size = b.band * (.25 + (0, math_1.hash)(i + 22) * .62);
        if (px + size < left - x || px - size > right - x || py + size < top - y || py - size > bottom - y)
            continue;
        const mist = c.createRadialGradient(px, py, 0, px, py, size);
        mist.addColorStop(0, i % 2 ? '#fba0cb33' : '#8885f747');
        mist.addColorStop(1, '#9b72df00');
        c.fillStyle = mist;
        c.fillRect(px - size, py - size, 2 * size, 2 * size);
    }
    c.strokeStyle = '#e2a8ec95';
    c.lineWidth = 1.25 / z;
    c.setLineDash([4 / z, 9 / z]);
    c.beginPath();
    c.arc(0, 0, r, 0, math_1.TAU);
    c.stroke();
    c.setLineDash([]);
    if (r * z > 170) {
        const n = Math.min(36, Math.max(4, Math.floor(r * z / 70)));
        c.font = `bold ${10 / z}px ui-monospace,monospace`;
        c.fillStyle = '#f4c5f4';
        c.textAlign = 'center';
        for (let i = 0; i < n; i++) {
            const a = i * math_1.TAU / n;
            c.save();
            c.rotate(a);
            c.translate(0, -r - 14 / z);
            if (Math.cos(a) < 0)
                c.rotate(Math.PI);
            c.fillText('ION DRIFT  /  HULL EROSION', 0, 0);
            c.restore();
        }
    }
    c.restore();
}
function drawFissures(c, t, z) {
    if (!t.maxHp || !t.hp || t.hp >= t.maxHp || t.radius * z < 4)
        return;
    const wear = (0, math_1.clamp)(1 - t.hp / t.maxHp, 0, 1);
    c.save();
    c.lineWidth = Math.min(t.radius * .09, (.8 + wear) / z);
    c.strokeStyle = `rgba(255,186,115,${.42 + wear * .5})`;
    for (let i = 0; i < Math.ceil(wear * 6); i++) {
        c.rotate(1.9 + (0, math_1.hash)(t.seed + i));
        c.beginPath();
        c.moveTo(t.radius * .9, 0);
        c.lineTo(t.radius * .62, t.radius * .1);
        c.lineTo(t.radius * .48, -t.radius * .04);
        c.lineTo(t.radius * (.4 - wear * .4), t.radius * .1);
        c.stroke();
    }
    c.restore();
}
