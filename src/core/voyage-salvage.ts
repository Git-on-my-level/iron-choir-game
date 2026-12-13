/** A chart marker outside the physics world. Only the first pickup changes it. */
import {canAct} from './components';
import {nearestMaterialPoint} from './material';
import {dist,hash,pointSegment} from './math';
import type {Vec,World} from './types';

export interface Recovery extends Vec {
    radius:number;
    collectedBy?:string;
    tick?:number;
}

/** Choose a flank without consuming a combat draw. Try a clear outbound lane
 * from the outer ship first so an escort can peel away from the main fight. */
export function cacheAt(w:World,roots:string[],seed:number,depth:number,fork:number):Recovery|undefined {
    if(depth%3===2)return;
    const friends=w.ships.filter(s=>s.team===0);
    const fleet=friends.filter(s=>roots.includes(s.id));
    if(!fleet.length)return;
    const contacts=[...w.contacts[0].values()];
    const preferred=hash(seed+Math.imul(depth+1,0x9e3779b1)+fork)<.5?1:-1;
    const radius=120;
    for(const side of [preferred,-preferred]){
        const wing=fleet.reduce((a,b)=>side*b.y>side*a.y?b:a);
        const y=side*Math.max(480,side*wing.y+wing.radius+540);
        for(const dx of [240,0,-240,-480,480,-720]){
            const pod={x:wing.x+dx,y,radius};
            if(w.bounds?.stormRadius&&dist(pod,w.bounds.center)+radius>=w.bounds.stormRadius)continue;
            if(w.objective&&dist(pod,w.objective.point)<radius+w.objective.radius)continue;
            if(friends.some(s=>dist(s,pod)<s.radius+radius))continue;
            if(contacts.some(c=>dist(c,pod)<c.radius+radius))continue;
            if(w.terrain.some(t=>t.kind==='asteroid'&&(t.hp??1)>0&&
                (dist(t,pod)<t.radius+radius+40||pointSegment(t,wing,pod)<t.radius+wing.radius+40)))continue;
            return pod;
        }
    }
}

/** Check at committed ticks, including the last one. A hollow hull's empty
 * center cannot reach the pod. A surviving powered section can. */
export function updateRecovery(w:World,roots:string[],recovery:Recovery|undefined):void {
    if(!recovery||recovery.tick!==undefined)return;
    for(const s of w.ships){
        if(s.team!==0||s.neutral||s.sortie||!roots.includes(s.root)||!s.parts.length)continue;
        if(!(s.cap.generation>0||s.cap.stored>0)||(s.morphology&&!s.cap.brains)||!canAct(s))continue;
        if(dist(s,recovery)>s.radius+recovery.radius)continue;
        const point=nearestMaterialPoint(s,recovery,recovery.radius);
        if(!point||dist(point,recovery)>recovery.radius)continue;
        recovery.collectedBy=s.initial.name;
        recovery.tick=w.tick;
        return;
    }
}
