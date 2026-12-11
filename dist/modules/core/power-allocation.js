"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allocatePower = allocatePower;
const channels = ['engines', 'weapons', 'shields'];
function allocatePower(available, demand, weights) {
    const out = { engines: 0, weapons: 0, shields: 0 };
    let spare = Math.max(0, available);
    // Water-fill at most three saturated categories; determinism is independent of object order.
    for (let pass = 0; pass < 3 && spare > 1e-8; pass++) {
        const active = channels.filter(k => weights[k] > 0 && demand[k] - out[k] > 1e-8), sum = active.reduce((n, k) => n + weights[k], 0);
        if (!sum)
            break;
        const budget = spare;
        for (const k of active) {
            const amount = Math.min(demand[k] - out[k], budget * weights[k] / sum);
            out[k] += amount;
            spare -= amount;
        }
    }
    return out;
}
