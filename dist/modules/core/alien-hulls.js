"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shapeContains = shapeContains;
exports.routeMaterialPower = routeMaterialPower;
const content_1 = require("./content");
const math_1 = require("./math");
function shapeContains(shape, x, y, hx, hy) {
    const u = x / hx, v = y / hy, a = Math.abs(v), r = Math.hypot(u, v);
    if (shape === 'ray') {
        const mantle = ((u - .10) / .88) ** 2 + (v / .88) ** 2 < 1;
        const tail = u > -.98 && u < -.12 && a < .15;
        const slit = u > .38 && a < .14;
        return mantle && !slit || tail;
    }
    if (shape === 'arthropod') {
        const body = ((u + .3) / .60) ** 2 + (v / .42) ** 2 <= 1;
        const jaw = u > -.1 && u < 1 && Math.abs(a - (.27 + .38 * (u + .1))) < .135;
        const bridge = u > -.35 && u < .13 && a < .48;
        const leg = [-.68, -.38, -.08].some(k => Math.abs(u - (k + .23 * (a - .25))) < .095 && a > .25 && a < .91);
        return body || jaw || bridge || leg;
    }
    if (shape === 'polyp') {
        return ((u + .15) / .77) ** 2 + (v / .72) ** 2 < 1 || u > -.08 && u < .97 && Math.abs(a - (.36 + .15 * u)) < .15 || u > -.95 && u < -.25 && a < .19;
    }
    if (shape === 'medusa') {
        const head = ((u + .55) / .44) ** 2 + (v / .88) ** 2 < 1;
        const arm = u > -.5 && u < .98 && (Math.abs(v) < .11 || Math.abs(a - (.38 + .16 * (u + .5))) < .13);
        const neck = u > -.48 && u < -.24 && a < .76;
        return head || arm || neck;
    }
    if (shape === 'mantle') {
        const shell = ((u + .12) / .87) ** 2 + (v / .94) ** 2 < 1;
        const cleft = u > .1 && a < .18 + .13 * u;
        return shell && !cleft || u > -.83 && u < -.05 && a < .45;
    }
    if (shape === 'core') {
        // Thick annulus, wide western mouth, clear nave, and an eastern backbone to the core.
        const ring = r <= 1.01 && r >= .70 && !(u < -.62 && a < .145);
        // A containment collar is real layered cover, with an offset northern maintenance
        // aperture. The broad western trench remains; a direct center-line bomb hits armor.
        const collar = r >= .14 && r <= .205 && !(u < -.065 && v > .03 && v < .18);
        const servicePiers = u > .25 && u < .72 && Math.abs(a - .42) < .045;
        return ring || collar || servicePiers || (u > -.045 && u < .77 && a < .045) || r < .075;
    }
    if (shape === 'crescent')
        return r <= 1.03 && r >= .60 && !(u > .28 && a < .44) || u < -.35 && u > -.70 && a < .20;
    if (shape === 'fork') {
        const center = .39 + .34 * (u + 1) / 2;
        return u > -.98 && u < 1 && Math.abs(a - center) < .16 * (1.1 - u * .35) || u < -.45 && u > -.83 && a < center + .11 || u > -.63 && u < -.15 && a < .21;
    }
    if (shape === 'diamond') {
        const d = Math.abs(u) + Math.abs(v);
        return d <= 1.04 && (d >= .75 || Math.abs(u - v) < .105 || Math.abs(u + v) < .105 || d < .22);
    }
    if (shape === 'ring') {
        const gate = Math.abs(u) > .67 && a < .085;
        return r <= 1.015 && ((r >= .76 && !gate) || r < .19 || Math.abs(u - v) < .067 || Math.abs(u + v) < .067);
    }
    if (shape === 'carrier') {
        const rim = r <= 1.035 && r >= .66 && !(u > .45 && a < .32);
        return rim || u < -.28 && u > -.68 && a < .53 || Math.abs(u + .05) < .07 && a < .8;
    }
    return true;
}
/** Route power through surviving construction, never across a hollow hull's empty court.
 * Intermediate cells become actual destructible buses. Nonadjacent linking is forbidden.
 * Terminal loads are not preferred trunk junctions: intact service/drive hardware should not
 * depend on a gun socket when a material-only bypass exists. Narrow anatomy can still force a
 * shared junction. Redundancy closes physically adjacent junctions, never empty space.
 */
function routeMaterialPower(parts, unit, redundant) {
    const cells = new Map(parts.map(p => [(0, math_1.key)(p.gx, p.gy), p]));
    const hardware = parts.filter(p => p.kind !== 'armor' && p.kind !== 'structure');
    for (const p of parts) {
        p.links = [];
        p.bus = -1;
    }
    const backbone = (p) => ['bus', 'reactor', 'capacitor'].includes(p.kind);
    hardware.sort((a, b) => Number(backbone(b)) - Number(backbone(a)) || a.id - b.id);
    const network = new Set();
    if (!hardware.length)
        return;
    network.add(hardware[0].id);
    const connect = (a, b) => { if (!a.links.includes(b.id))
        a.links.push(b.id); if (!b.links.includes(a.id))
        b.links.push(a.id); };
    const convert = (p) => {
        if (p.kind === 'armor' || p.kind === 'structure') {
            const scale = unit / math_1.CELL, v = content_1.PARTS.bus;
            p.armored = p.kind === 'armor';
            p.kind = 'bus';
            p.shape = 'rect';
            // Preserve paid-for backing HP, mass and armor material. Conductor is an added load,
            // not a reason to replace a structural strut with a fragile bare electrical socket.
            p.mass += v.mass * scale * scale * .12;
        }
    };
    for (const start of hardware.slice(1)) {
        if (network.has(start.id))
            continue;
        let found;
        let previous = new Map();
        // Prefer independent leaf-load paths. A fallback allows physically unavoidable junctions
        // in single-cell bridges; it never grants nonadjacent or uncuttable links.
        for (const leafOnly of [true, false]) {
            const queue = [start], seen = new Set([start.id]);
            previous = new Map();
            for (let i = 0; i < queue.length && !found; i++) {
                const p = queue[i];
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = cells.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                    if (!n || seen.has(n.id))
                        continue;
                    if (leafOnly && n.kind !== 'armor' && n.kind !== 'structure' && !backbone(n))
                        continue;
                    seen.add(n.id);
                    previous.set(n.id, p);
                    if (network.has(n.id)) {
                        found = n;
                        break;
                    }
                    queue.push(n);
                }
            }
            if (found)
                break;
        }
        // A disconnected geometry is a generation error, not permission to teleport power.
        if (!found)
            throw Error('Disconnected hull socket during power routing');
        let p = found;
        while (p !== start) {
            const q = previous.get(p.id);
            convert(q);
            connect(p, q);
            network.add(q.id);
            p = q;
        }
    }
    if (redundant)
        for (const p of parts)
            if (network.has(p.id))
                for (const [dx, dy] of [[1, 0], [0, 1]]) {
                    const q = cells.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                    if (q && network.has(q.id))
                        connect(p, q);
                }
    for (const p of hardware)
        p.bus = p.links[0] ?? -1;
}
