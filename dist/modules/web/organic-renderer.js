"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tissue = tissue;
exports.pulse = pulse;
exports.living = living;
exports.budding = budding;
const tiles_1 = require("../core/tiles");
const math_1 = require("../core/math");
const health = (p) => 'hp' in p ? p.hp / p.maxHp : p.health;
function outline(c, p) {
    const w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), pad = Math.min(w, h) * .025;
    c.beginPath();
    if (p.shape === 'wedge') {
        (0, tiles_1.tilePolygon)(p).forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y));
        c.closePath();
    }
    else
        c.roundRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2, Math.min(w, h) * .22);
}
function tissue(c, tiles, internals = false) {
    const alpha = c.globalAlpha;
    for (const p of tiles) {
        if (health(p) <= 0)
            continue;
        const w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), u = Math.min(w, h), v = health(p), k = p.kind;
        const chitin = k === 'armor', bone = k === 'claw', brain = k === 'brain', sac = k === 'reactor' || k === 'capacitor' || k === 'repair' || k === 'spore';
        c.globalAlpha = alpha * (.48 + .52 * v);
        c.fillStyle = chitin ? '#708678' : bone ? '#d7d9ad' : brain ? '#e5a9b0' : sac ? '#75896b' : k === 'engine' ? '#687a78' : '#454c64';
        outline(c, p);
        c.fill();
        c.strokeStyle = chitin ? '#a4b79566' : '#b2c4a238';
        c.lineWidth = u * .055;
        c.stroke();
        // Ribbed cuticle and vascular fibers, always contained in surviving tissue.
        c.save();
        c.clip();
        if (chitin) {
            c.strokeStyle = '#c7d1a64b';
            c.lineWidth = u * .065;
            c.beginPath();
            c.moveTo(p.x - w * .39, p.y + h * .3);
            c.quadraticCurveTo(p.x - w * .04, p.y - h * .18, p.x + w * .39, p.y - h * .27);
            c.stroke();
        }
        else {
            c.strokeStyle = brain ? '#682c577e' : '#e5a2a244';
            c.lineWidth = u * .065;
            c.beginPath();
            c.moveTo(p.x - w * .5, p.y);
            c.bezierCurveTo(p.x - w * .16, p.y - h * .2, p.x + w * .12, p.y + h * .22, p.x + w * .5, p.y);
            c.moveTo(p.x, p.y);
            c.lineTo(p.x - u * .16, p.y - h * .5);
            c.stroke();
        }
        if (sac || brain) {
            c.fillStyle = brain ? '#f5dcbd' : '#c6d8a585';
            c.beginPath();
            c.ellipse(p.x, p.y, u * (brain ? .24 : .22), u * .29, 0, 0, math_1.TAU);
            c.fill();
            c.strokeStyle = brain ? '#a54c8588' : '#506446';
            c.lineWidth = u * .05;
            c.stroke();
        }
        if (k === 'claw') {
            c.fillStyle = '#f2e8c5';
            c.beginPath();
            c.moveTo(p.x - w * .38, p.y + h * .3);
            c.quadraticCurveTo(p.x + w * .4, p.y + h * .1, p.x + w * .48, p.y - h * .4);
            c.quadraticCurveTo(p.x, p.y - h * .08, p.x - w * .38, p.y - h * .1);
            c.closePath();
            c.fill();
        }
        if (k === 'engine') {
            c.strokeStyle = '#ccceae9c';
            c.lineWidth = u * .07;
            for (let i = -1; i <= 1; i++) {
                c.beginPath();
                c.ellipse(p.x + i * w * .19, p.y, w * .10, h * .30, 0, -Math.PI / 2, Math.PI / 2);
                c.stroke();
            }
        }
        if (v < .75) {
            c.fillStyle = '#9e577183';
            c.beginPath();
            c.ellipse(p.x - w * .15, p.y + h * .14, u * .2, u * .11, -.4, 0, math_1.TAU);
            c.fill();
        }
        if (internals && 'controlRequired' in p && p.controlRequired && p.controlled === false) {
            c.fillStyle = '#1b1d23ae';
            c.fillRect(p.x - w / 2, p.y - h / 2, w, h);
            c.strokeStyle = '#b38678';
            c.lineWidth = u * .05;
            c.beginPath();
            c.moveTo(p.x - u * .2, p.y - u * .2);
            c.lineTo(p.x + u * .2, p.y + u * .2);
            c.stroke();
        }
        c.restore();
    }
    c.globalAlpha = alpha;
}
/** A traveling peristaltic glow and contracting gills. Bounded O(organs), no sprite rebuild. */
function pulse(c, tiles, time, alive, intensity = 1) {
    if (!alive)
        return;
    const alpha = c.globalAlpha;
    let vein = 0;
    for (const p of tiles) {
        if (health(p) <= 0 || !['brain', 'reactor', 'repair', 'engine', 'spore', 'bus'].includes(p.kind))
            continue;
        if ('controlRequired' in p && p.controlRequired && p.controlled === false)
            continue;
        // Sparse vascular highlights carry the travelling wave; every powered organ
        // still breathes. Do not animate hundreds of microscopic bus dots per body.
        if (p.kind === 'bus' && ++vein % 12 !== 0)
            continue;
        const u = Math.min((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)), phase = time * 2.7 - p.x * .014 + p.y * .009, beat = .5 + .5 * Math.sin(phase);
        c.globalAlpha = alpha * intensity * (.12 + beat * .35);
        c.fillStyle = p.kind === 'brain' ? '#ffe7b7' : p.kind === 'spore' ? '#d1ef9a' : '#e1aece';
        c.beginPath();
        c.ellipse(p.x, p.y, u * (.12 + beat * .06), u * (p.kind === 'engine' ? .30 - .09 * beat : .19 + .05 * beat), 0, 0, math_1.TAU);
        c.fill();
    }
    c.globalAlpha = alpha;
}
function living(s) { return s.cap.brains !== undefined; }
/** A small, translucent bud precedes materialization; collider and mass change only on completion. */
function budding(c, s, time) {
    if (!s.cap.brains || !s.growth || !s.morphology)
        return;
    if (s.regeneration?.active) {
        c.save();
        c.strokeStyle = '#d7efb8';
        c.lineWidth = (s.cellSize || 7) * .07;
        c.globalAlpha *= .22 + .12 * Math.sin(time * 8);
        let drawn = 0;
        for (const p of s.parts)
            if (p.hp > 0 && p.hp < p.maxHp * .97 && (!p.controlRequired || p.controlled) && drawn++ < 60) {
                outline(c, p);
                c.stroke();
            }
        c.restore();
    }
    const g = s.growth, slot = s.morphology.slots.find(q => q.part.id === g.slot);
    if (slot && g.work > 0 && g.phase === 'budding') {
        const p = slot.part, f = .2 + .65 * Math.min(1, g.work / Math.max(1, g.needed)), x = p.x - s.offsetX, y = p.y - s.offsetY;
        c.save();
        c.translate(x, y);
        c.globalAlpha *= .24 + .10 * Math.sin(time * 4);
        c.fillStyle = '#e6b1c1';
        c.strokeStyle = '#c7e4ac';
        c.lineWidth = (s.cellSize || 7) * .045;
        c.beginPath();
        c.ellipse(0, 0, (0, tiles_1.tileWidth)(p) * f * .5, (0, tiles_1.tileHeight)(p) * f * .5, 0, 0, math_1.TAU);
        c.fill();
        c.stroke();
        c.restore();
    }
    for (const p of s.parts)
        if (p.hp > 0 && p.grownAt !== undefined && time - p.grownAt < 3) {
            c.save();
            c.globalAlpha *= Math.max(0, 1 - (time - p.grownAt) / 3) * .6;
            c.strokeStyle = '#ead2bb';
            c.lineWidth = (s.cellSize || 7) * .10;
            outline(c, p);
            c.stroke();
            c.restore();
        }
}
