"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetCharge = resetCharge;
exports.chargeReady = chargeReady;
const content_1 = require("./content");
function resetCharge(p) { p.fireWarmup = undefined; }
function chargeReady(p, target, time, dt) {
    const duration = (0, content_1.isWeapon)(p.kind) ? content_1.WEAPONS[p.kind].windup : undefined;
    if (!duration)
        return true;
    if (p.hp <= 0 || !p.connected || p.controlled === false || p.supplied < .03 || p.cooldown > 0) {
        resetCharge(p);
        return false;
    }
    let warm = p.fireWarmup;
    if (!warm || warm.target !== target || time - warm.lastValid > dt * 1.6)
        warm = p.fireWarmup = { target, progress: 0, lastValid: time };
    warm.lastValid = time;
    warm.progress += dt * Math.min(1, p.supplied) * Math.max(.2, p.hp / p.maxHp);
    if (warm.progress + 1e-8 < duration)
        return false;
    resetCharge(p);
    return true;
}
