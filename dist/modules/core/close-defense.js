"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.coolDefense = coolDefense;
exports.defenseReady = defenseReady;
exports.heatDefense = heatDefense;
const math_1 = require("./math");
function coolDefense(p, dt) {
    if (!p.closeDefense)
        return;
    p.defenseHeat = Math.max(0, (p.defenseHeat || 0) - dt * .085 * (p.coolingMultiplier || 1));
    if (p.defenseCooling && p.defenseHeat <= .32)
        p.defenseCooling = false;
    if (p.defenseHeat >= 1)
        p.defenseCooling = true;
}
function defenseReady(s, p, c, dt) {
    if (!p.closeDefense)
        return true;
    if (p.defenseCooling)
        return false;
    if (p.defenseTrack?.target !== c.id)
        p.defenseTrack = { target: c.id, lock: 0 };
    p.defenseTrack.lock = Math.min(2, p.defenseTrack.lock + dt * (0, math_1.clamp)(Math.min(c.quality, s.cap.tracking || .25), .1, 1) * (p.fireControl || 1));
    return p.defenseTrack.lock >= .45;
}
function heatDefense(p) {
    if (!p.closeDefense)
        return;
    p.defenseHeat = (p.defenseHeat || 0) + .36;
    if (p.defenseHeat >= 1)
        p.defenseCooling = true;
}
