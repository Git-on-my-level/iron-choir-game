"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetCharge = resetCharge;
exports.chargeReady = chargeReady;
exports.splitImpact = splitImpact;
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
/** Divide the post-shield budget before armor. Sparse hits can waste splash.
 * Existing profiles without a share retain their original area falloff. */
function splitImpact(kind, parts, hit, damage, scale) {
    const weapon = content_1.WEAPONS[kind], share = weapon.splashShare;
    if (share === undefined)
        return;
    const radius = weapon.splash * scale, neighbors = [];
    let weight = 0;
    for (const part of parts) {
        if (part === hit || part.hp <= 0)
            continue;
        const distance = Math.hypot(part.x - hit.x, part.y - hit.y);
        if (distance >= radius)
            continue;
        const falloff = 1 - distance / radius;
        neighbors.push([part, falloff]);
        weight += falloff;
    }
    const unit = damage * share / Math.max(1, weight);
    for (const entry of neighbors)
        entry[1] *= unit;
    return { direct: damage * (1 - share), neighbors };
}
