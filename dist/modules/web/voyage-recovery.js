"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.drawRecovery = drawRecovery;
exports.pinRecovery = pinRecovery;
/** Charted salvage is an optional destination. All pickup decisions stay in the simulation. */
const math_1 = require("../core/math");
const outskirts_1 = require("./outskirts");
const brass = '#ffcf79', light = '#fff0b9', ink = '#101822';
function plate(c, w, h, cut) {
    c.beginPath();
    c.moveTo(-w + cut, -h);
    c.lineTo(w - cut, -h);
    c.lineTo(w, -h + cut);
    c.lineTo(w, h - cut);
    c.lineTo(w - cut, h);
    c.lineTo(-w + cut, h);
    c.lineTo(-w, h - cut);
    c.lineTo(-w, -h + cut);
    c.closePath();
}
function cache(c, r, pulse) {
    const glow = c.createRadialGradient(0, 0, 3, 0, 0, 36 + pulse * 4);
    glow.addColorStop(0, '#ffdf8e8c');
    glow.addColorStop(.45, '#ffad3433');
    glow.addColorStop(1, '#f69b2700');
    c.fillStyle = glow;
    c.fillRect(-41, -41, 82, 82);
    // The dashed line, unlike the icon, always has the physical pickup radius.
    c.beginPath();
    c.arc(0, 0, r, 0, math_1.TAU);
    c.fillStyle = '#ffc6660d';
    c.fill();
    c.setLineDash([5, 5]);
    c.lineWidth = 1.35;
    c.strokeStyle = '#ffdb91d9';
    c.stroke();
    c.setLineDash([]);
    c.save();
    const scale = (0, math_1.clamp)(r / 19, .67, 1.14);
    c.scale(scale, scale);
    // Battered brass capsule with the same folded-plate stencil as the yard.
    plate(c, 13, 10, 4);
    c.fillStyle = ink;
    c.fill();
    c.strokeStyle = brass;
    c.lineWidth = 1.5;
    c.stroke();
    for (const side of [-1, 1]) {
        c.fillStyle = '#ab6a32';
        c.fillRect(side * 10 - 1, -6, 2, 12);
        c.fillStyle = light;
        c.fillRect(side * 10 - 1, -6, 2, 3);
        c.fillStyle = brass;
        c.fillRect(side * 14 - 1, -3, 2, 6);
    }
    c.strokeStyle = light;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-4, -3);
    c.lineTo(-1, -6);
    c.lineTo(6, -6);
    c.lineTo(6, 1);
    c.lineTo(3, 4);
    c.lineTo(-4, 4);
    c.closePath();
    c.moveTo(-2, -1);
    c.lineTo(2, -1);
    c.lineTo(2, 2);
    c.moveTo(2, -1);
    c.lineTo(6, -6);
    c.moveTo(-6, 0);
    c.lineTo(-6, 6);
    c.lineTo(1, 6);
    c.stroke();
    c.restore();
}
function tag(c, x, y, text, hint, bearing) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.font = '600 12px -apple-system, system-ui, sans-serif';
    const arrow = bearing !== undefined, half = Math.ceil(c.measureText(text).width / 2) + 10 + (arrow ? 10 : 0);
    plate(c, half, hint ? 20 : 12, 4);
    c.fillStyle = '#09131fee';
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = '#f7c56e8a';
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = light;
    c.fillText(text, arrow ? 10 : 0, hint ? -7 : 0);
    if (hint) {
        c.font = '11px -apple-system, system-ui, sans-serif';
        c.fillStyle = '#dfc394';
        c.fillText(hint, 0, 8);
    }
    if (arrow) {
        c.translate(14 - half, 0);
        c.rotate(bearing);
        c.fillStyle = brass;
        c.beginPath();
        c.moveTo(7, 0);
        c.lineTo(-5, -5);
        c.lineTo(-2, 0);
        c.lineTo(-5, 5);
        c.closePath();
        c.fill();
    }
    c.restore();
}
function drawRecovery(renderer, d) {
    if (!d?.recovery || d.world.ended || renderer.status !== 'ready')
        return;
    const { world: w, recovery: p } = d, { ctx: c, view: v, width, height } = renderer;
    const age = p.tick === undefined ? -1 : w.tick - p.tick;
    if (age >= 75)
        return;
    const at = renderer.toScreen(p.x, p.y), r = p.radius * v.zoom, cx = width / 2, cy = height / 2;
    const dx = at.x - cx, dy = at.y - cy;
    const visible = at.x >= 12 && at.x <= width - 12 && at.y >= 12 && at.y <= height - 12;
    // Reserve the roster and lower control deck. A bearing stays in the
    // clear part of the chart, even when the camera has panned off the fleet.
    const left = Math.min(width * .37, 476), right = Math.max(width * .65, width - 352);
    // The helm sits above the playfield. A capsule can be inside the
    // canvas but obscured by the instruments or by the two skill buttons.
    const top = Math.min(height * .34, v.hero ? 192 : 128), bottom = Math.max(height * .57, height - (v.hero ? 240 : 120));
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.setLineDash([]);
    if (age >= 0) {
        const still = v.reducedMotion;
        if (visible && !still && age < 28) {
            c.globalAlpha = 1 - age / 28;
            c.strokeStyle = light;
            c.lineWidth = 2;
            c.beginPath();
            c.arc(at.x, at.y, 12 + (1 - (1 - age / 28) ** 2) * 48, 0, math_1.TAU);
            c.stroke();
        }
        c.globalAlpha = still ? 1 : Math.min(1, (75 - age) / 15);
        tag(c, visible ? (0, math_1.clamp)(at.x, left, right) : cx, visible ? (0, math_1.clamp)(at.y - 46 - (still ? 0 : age * .22), top, bottom) : top, (p.collectedBy ?? 'Salvage') + ' · +1 scrap');
    }
    else if (visible) {
        c.save();
        c.translate(at.x, at.y);
        cache(c, r, v.reducedMotion ? 0 : Math.sin(w.time * 3));
        c.restore();
        const hint = w.paused ? (v.hero ? 'Fly through the ring' : 'Right-click the ring') : undefined;
        const gap = (0, math_1.clamp)(r + (hint ? 26 : 17), hint ? 40 : 32, 76);
        const x = (0, math_1.clamp)(at.x, 82, right);
        const brief = x < Math.min(width * .32, 410) + 72;
        const floor = brief ? Math.min(height * .51, v.hero ? 400 : 280) : top;
        const y = (0, math_1.clamp)(at.y + gap > bottom ? at.y - gap : at.y + gap, floor, bottom);
        // Lead back to the actual pickup when the briefing or roster would
        // otherwise cover its label. Never move the physical ring.
        const length = Math.hypot(x - at.x, y - at.y);
        if (length > gap + 10) {
            c.strokeStyle = '#ffcf7999';
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(at.x + (x - at.x) * 14 / length, at.y + (y - at.y) * 14 / length);
            c.lineTo(x, y);
            c.stroke();
        }
        const obscured = v.hero && Math.abs(dx) < 250 && (at.y < top - 26 || at.y > bottom + 26);
        tag(c, x, y, 'Salvage · +1 scrap', hint, obscured ? Math.atan2(at.y - y, at.x - x) : undefined);
    }
    else {
        const scale = Math.min((dx > 0 ? right - cx : cx - left) / Math.abs(dx), (dy > 0 ? bottom - cy : cy - top) / Math.abs(dy));
        const pilot = w.ships.find(s => s.team === 0 && (v.hero ? s.id === v.hero : v.selected.has(s.id)));
        const metres = (0, math_1.dist)(pilot ?? v, p);
        const distance = metres < 1000 ? Math.round(metres) + ' m' : (metres / 1000).toFixed(1) + ' km';
        tag(c, cx + dx * scale, cy + dy * scale, 'Salvage · ' + distance, undefined, Math.atan2(dy, dx));
    }
    c.restore();
}
function pinRecovery(canvas, d) {
    if (!d?.recovery || d.world.ended || d.recovery.tick !== undefined && d.world.tick >= d.recovery.tick)
        return;
    const c = canvas.getContext('2d'), scale = (0, outskirts_1.overviewScale)(d.world, canvas.width, canvas.height);
    c.save();
    c.translate(canvas.width / 2 + d.recovery.x * scale, canvas.height / 2 + d.recovery.y * scale);
    plate(c, 4.5, 3.5, 1.5);
    c.fillStyle = ink;
    c.fill();
    c.strokeStyle = brass;
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = light;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
}
