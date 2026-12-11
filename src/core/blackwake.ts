import { assessShip } from './ai-capabilities';
import { blueprint } from './content';
import { setVisibility } from './observation';
import { issue } from './permissions';
import { createWorld } from './simulation';
import type { Blueprint, Vec, World } from './types';

export type BlackwakePlan = 'line' | 'flank';
export const blackwakeRules = {
    seed: 73, duration: 30, deadline: 120, radius: 330,
    rendezvous: { point: { x: -1200, y: 0 }, radius: 350, required: 2, seconds: 45 }
} as const;

export function blackwakePositions(plan: BlackwakePlan): (Vec & {name: string})[] {
    if (plan !== 'line' && plan !== 'flank') throw Error('Unknown Blackwake deployment.');
    return [
        { name: 'Resolute', x: -870, y: -125 },
        { name: 'Ember', ...(plan === 'line' ? { x: -870, y: 125 } : { x: -280, y: 865 }) },
        { name: 'Kestrel', x: -1130, y: -310 },
        { name: 'Wisp', ...(plan === 'line' ? { x: -730, y: 340 } : { x: 80, y: 730 }) }
    ];
}

// The same hull must retain both systems. Separate fragments cannot combine their capabilities.
export function flagshipOperational(w: World): boolean {
    const lead = w.ships.find(s => s.team === 0 && s.id === s.root && s.name === 'Resolute');
    if (!lead) return false;
    const { mobile, usableWeapons } = assessShip(lead);
    return mobile && usableWeapons > 0;
}

export function buildBlackwake(plan: BlackwakePlan): World {
    const positions = blackwakePositions(plan);
    const blue = [
        blueprint('cormorant', { name: positions[0].name }),
        blueprint('cormorant', { name: positions[1].name, weapon: 'plasma' }),
        blueprint('lancer', { name: positions[2].name, weapon: 'torpedo', doctrine: 'artillery' }),
        blueprint('needle', { name: positions[3].name, weapon: 'beam', engine: 1.6 })
    ];
    const red = [
        blueprint('cormorant', { name: 'Gallows', weapon: 'plasma' }),
        blueprint('needle', { name: 'Rook', weapon: 'beam' }),
        blueprint('cormorant', { name: 'Scour', weapon: 'railgun' }),
        blueprint('lancer', { name: 'Vigil', weapon: 'torpedo', doctrine: 'artillery' })
    ];
    const single = (blueprint: Blueprint) => ({ blueprint, count: 1 });
    const { seed, duration, deadline, radius } = blackwakeRules;
    const w = createWorld({ mode: 'custom', seed, blue: blue.map(single), red: red.map(single) });
    w.objective = { kind: 'control', title: 'BLACKWAKE RELAY', point: { x: 0, y: 0 },
        radius, duration, deadline, progress: [0, 0], contested: false };
    const rally = blackwakeRules.rendezvous;
    w.afterControl = { ...rally, point: { ...rally.point } };
    w.terrain.push(
        { id: 'blackwake-north', kind: 'asteroid', x: 10, y: -530, radius: 105, seed: 12 },
        { id: 'blackwake-spur', kind: 'asteroid', x: -545, y: 535, radius: 95, seed: 18 }
    );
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
    setVisibility(w, 'sensors');
    const stations = [{ x: 125, y: -120 }, { x: 125, y: 120 }, { x: 245, y: 0 }];
    const attackers = w.ships.filter(s => s.team === 1);
    for (const [i, point] of stations.entries()) {
        const receipt = issue(w, 'opponent', { type: 'mission', ships: [attackers[i].id],
            mission: { kind: 'move', point } });
        if (!receipt.ok) throw Error(receipt.message);
    }
    return w;
}
