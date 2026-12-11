"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blackwakeRules = void 0;
exports.blackwakePositions = blackwakePositions;
exports.flagshipOperational = flagshipOperational;
exports.buildBlackwake = buildBlackwake;
const ai_capabilities_1 = require("./ai-capabilities");
const content_1 = require("./content");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const simulation_1 = require("./simulation");
exports.blackwakeRules = {
    seed: 73, duration: 30, deadline: 120, radius: 330,
    rendezvous: { point: { x: -1200, y: 0 }, radius: 350, required: 2, seconds: 45 }
};
function blackwakePositions(plan) {
    if (plan !== 'line' && plan !== 'flank')
        throw Error('Unknown Blackwake deployment.');
    return [
        { name: 'Resolute', x: -870, y: -125 },
        { name: 'Ember', ...(plan === 'line' ? { x: -870, y: 125 } : { x: -280, y: 865 }) },
        { name: 'Kestrel', x: -1130, y: -310 },
        { name: 'Wisp', ...(plan === 'line' ? { x: -730, y: 340 } : { x: 80, y: 730 }) }
    ];
}
// The same hull must retain both systems. Separate fragments cannot combine their capabilities.
function flagshipOperational(w) {
    const lead = w.ships.find(s => s.team === 0 && s.id === s.root && s.name === 'Resolute');
    if (!lead)
        return false;
    const { mobile, usableWeapons } = (0, ai_capabilities_1.assessShip)(lead);
    return mobile && usableWeapons > 0;
}
function buildBlackwake(plan) {
    const positions = blackwakePositions(plan);
    const blue = [
        (0, content_1.blueprint)('cormorant', { name: positions[0].name }),
        (0, content_1.blueprint)('cormorant', { name: positions[1].name, weapon: 'plasma' }),
        (0, content_1.blueprint)('lancer', { name: positions[2].name, weapon: 'torpedo', doctrine: 'artillery' }),
        (0, content_1.blueprint)('needle', { name: positions[3].name, weapon: 'beam', engine: 1.6 })
    ];
    const red = [
        (0, content_1.blueprint)('cormorant', { name: 'Gallows', weapon: 'plasma' }),
        (0, content_1.blueprint)('needle', { name: 'Rook', weapon: 'beam' }),
        (0, content_1.blueprint)('cormorant', { name: 'Scour', weapon: 'railgun' }),
        (0, content_1.blueprint)('lancer', { name: 'Vigil', weapon: 'torpedo', doctrine: 'artillery' })
    ];
    const single = (blueprint) => ({ blueprint, count: 1 });
    const { seed, duration, deadline, radius } = exports.blackwakeRules;
    const w = (0, simulation_1.createWorld)({ mode: 'custom', seed, blue: blue.map(single), red: red.map(single) });
    w.objective = { kind: 'control', title: 'BLACKWAKE RELAY', point: { x: 0, y: 0 },
        radius, duration, deadline, progress: [0, 0], contested: false };
    const rally = exports.blackwakeRules.rendezvous;
    w.afterControl = { ...rally, point: { ...rally.point } };
    w.terrain.push({ id: 'blackwake-north', kind: 'asteroid', x: 10, y: -530, radius: 105, seed: 12 }, { id: 'blackwake-spur', kind: 'asteroid', x: -545, y: 535, radius: 95, seed: 18 });
    const eastern = [{ x: 560, y: -115 }, { x: 490, y: 145 }, { x: 920, y: 350 }, { x: 1090, y: -325 }];
    const fleet = [...blue, ...red];
    for (const [i, s] of w.ships.entries()) {
        const { x, y } = positions[i] ?? eastern[i - blue.length];
        s.name = s.initial.name = fleet[i].name;
        s.x = x;
        s.y = y;
        s.home = { x, y };
        s.desired = { x, y };
        s.angle = s.desiredAngle = Math.atan2(-y, -x);
    }
    // Discard all observations earned at the underlying custom scenario's temporary spawn points.
    (0, observation_1.setVisibility)(w, 'sensors');
    const stations = [{ x: 125, y: -120 }, { x: 125, y: 120 }, { x: 245, y: 0 }];
    const attackers = w.ships.filter(s => s.team === 1);
    for (const [i, point] of stations.entries()) {
        const receipt = (0, permissions_1.issue)(w, 'opponent', { type: 'mission', ships: [attackers[i].id],
            mission: { kind: 'move', point } });
        if (!receipt.ok)
            throw Error(receipt.message);
    }
    return w;
}
