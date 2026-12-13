"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shieldNames = void 0;
exports.shieldFaceState = shieldFaceState;
exports.fittedFaces = fittedFaces;
exports.shieldReadout = shieldReadout;
const shields_1 = require("../core/shields");
// Clockwise from the bow, matching the four physical interception arcs.
exports.shieldNames = ['Bow', 'Starboard', 'Stern', 'Port'];
function shieldFaceState(charge, max) {
    if (max <= 0)
        return 'offline';
    if (charge <= shields_1.SHIELD_DOWN_MJ)
        return 'down';
    return charge <= max * shields_1.SHIELD_LOW_FRACTION ? 'low' : 'ready';
}
// Remember which faces were fitted at launch. A two-emitter escort never had
// side coverage. A severed emitter on a four-face ship is a real outage.
function fittedFaces(ship) {
    let mask = 0;
    for (const p of ship.staticParts?.modules ?? ship.parts)
        if (p.kind === 'shield')
            mask |= 1 << p.sector;
    return mask;
}
function shieldReadout(ship, fitted) {
    const faces = exports.shieldNames.map((name, i) => {
        const charge = ship.shields[i], max = ship.cap.shieldMax[i];
        const state = max > 0 || fitted & (1 << i) ? shieldFaceState(charge, max) : 'none';
        const fraction = max > 0 ? charge / max : 0;
        const label = state === 'none' ? 'None' : state === 'offline' ? 'Off' : state === 'down' ? 'Down' :
            fraction < .01 ? '<1%' : Math.round(fraction * 100) + '%';
        return { name, state, fraction, label };
    });
    // A permanent outage stays marked, but never masks a new breach elsewhere.
    let weak;
    for (const f of faces) {
        if (f.state === 'down') {
            weak = f;
            break;
        }
        if (f.state === 'offline' && !weak || f.state === 'low' &&
            (!weak || weak.state === 'offline' || f.fraction < weak.fraction))
            weak = f;
    }
    return { faces, weak };
}
