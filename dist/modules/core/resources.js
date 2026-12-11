"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dischargeAllowance = dischargeAllowance;
exports.dischargePower = dischargePower;
exports.drawCapacitors = drawCapacitors;
function dischargeAllowance(p, dt) {
    if (!Number.isFinite(dt) || dt <= 0 || p.hp <= 0)
        return 0;
    return Math.max(0, Math.min(p.charge, Math.max(0, p.dischargeRate ?? 45) * dt));
}
function dischargePower(parts, dt) {
    return dt > 0 && Number.isFinite(dt) ? parts.reduce((n, p) => n + dischargeAllowance(p, dt), 0) / dt : 0;
}
/** Returns actual MJ spent; every source obeys its own MW ceiling. */
function drawCapacitors(parts, energy, dt) {
    if (!Number.isFinite(energy) || energy <= 0)
        return 0;
    let remaining = energy;
    for (const p of parts) {
        const use = Math.min(remaining, dischargeAllowance(p, dt));
        p.charge -= use;
        remaining -= use;
        if (remaining <= 1e-9)
            break;
    }
    return energy - remaining;
}
