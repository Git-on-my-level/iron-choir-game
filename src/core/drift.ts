import type {World} from './types';
import {clamp, dist, DT, hash} from './math';
import {damagePart} from './ships';
import {strikeRock} from './asteroids';

// Anchor the front beyond the initial belt. Destroying a rock must never move the hazard.
export function chartStorm(w:World) {
    const b=w.bounds;
    if (!b) return;
    let edge=b.radius+2*b.band;
    for (const t of w.terrain) if (t.rim) edge=Math.max(edge,dist(b.center,t)+t.radius);
    b.stormRadius=edge+Math.max(100,b.band*.15);
}

const pulseTicks=15;
export function erodeOutskirts(w:World) {
    const b=w.bounds;
    if (!b?.stormRadius || w.tick%pulseTicks) return;
    // Sample material, not the bounding circle. A bow can cross while the stern is safe.
    // Stable per-tile wear gives the hull time to shed parts instead of vanishing in one frame.
    const r=b.stormRadius;
    for (const s of w.ships) {
        if (!s.parts.length || dist(s,b.center)+s.radius<=r) continue;
        const cos=Math.cos(s.angle),sin=Math.sin(s.angle);
        for (const p of s.parts) {
            if (p.hp<=0) continue;
            const x=s.x-b.center.x+p.x*cos-p.y*sin, y=s.y-b.center.y+p.x*sin+p.y*cos;
            const depth=Math.hypot(x,y)-r;
            if (depth<=0) continue;
            const rate=.012+.055*clamp(depth/b.band,0,1);
            const dose=p.maxHp*(.8+.4*hash(p.id+317))*rate*pulseTicks*DT;
            const before=p.hp;
            damagePart(w,s,p,dose,undefined,'storm');
            w.metrics.stormDamage=(w.metrics.stormDamage||0)+before-p.hp;
        }
    }
    // Stray mineral fragments use the same fracture and dust accounting as impacts.
    for(const t of w.terrain) {
        if(t.kind!=='asteroid'||!t.hp||!t.maxHp) continue;
        const depth=dist(t,b.center)-r;
        if(depth>0)strikeRock(w,t,t.maxHp*(.012+.055*clamp(depth/b.band,0,1))*pulseTicks*DT);
    }
}
