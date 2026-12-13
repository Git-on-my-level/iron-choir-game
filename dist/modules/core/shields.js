"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHIELD_DOWN_MJ = exports.SHIELD_LOW_FRACTION = void 0;
exports.absorbShield = absorbShield;
exports.SHIELD_LOW_FRACTION = .4;
exports.SHIELD_DOWN_MJ = .1;
// Charge is tracked per face. If multiple powered islands contribute to either
// face, their shares cannot be distinguished safely. Keep that charge local.
function sharedBus(s, a, b) {
    let bus, hasA = false, hasB = false;
    for (const group of s.powerGroups ?? [])
        for (const p of group) {
            if (p.kind !== 'shield' || p.hp <= 0 || !p.connected || p.supplied <= .01 || (p.sector !== a && p.sector !== b))
                continue;
            if (bus && bus !== group)
                return false;
            bus = group;
            if (p.sector === a)
                hasA = true;
            else
                hasB = true;
            if (hasA && hasB && s.cap.networks === 1)
                return true;
        }
    return hasA && hasB;
}
/** Only the portion striking the last 40% of a live field can load its
 * neighbors. Each can spend up to 7.5% of that portion, keeping 60% in
 * reserve. No recharge, revival, or payment from the opposite face. */
function absorbShield(s, face, demand) {
    const charge = s.shields[face], max = s.cap.shieldMax;
    if (charge <= exports.SHIELD_DOWN_MJ)
        return 0;
    const exposed = Math.min(charge, demand) - Math.max(0, charge - max[face] * exports.SHIELD_LOW_FRACTION);
    let shared = 0;
    if (exposed > 0 && !s.dirty && !s.shieldDisruption?.[face]) {
        for (const i of [(face + 1) % 4, (face + 3) % 4]) {
            const spare = s.shields[i] - max[i] * (1 - exports.SHIELD_LOW_FRACTION);
            if (spare <= 0 || !max[i] || s.shieldDisruption?.[i] || !sharedBus(s, face, i))
                continue;
            const transfer = Math.min(spare, exposed * .075);
            s.shields[i] -= transfer;
            shared += transfer;
        }
    }
    const local = Math.min(charge, demand - shared);
    s.shields[face] -= local;
    return local + shared;
}
