/** Expanded charts only. These are starting conditions, with no ongoing
 * modifiers. The chart and deployment use the same draw, outside battle RNG. */
import { prepareRock } from './asteroids';
import { dist, hash } from './math';
import type { Terrain, World } from './types';
import type { Encounter } from './voyage-encounters';

const conditions = [
    [
        {id:'channel',name:'North channel',description:'Swing wide above the fight. No rocks up there to stop enemy fire.'},
        {id:'reef',name:'Twin reefs',description:'Rocks guard both flanks. Duck behind one to reload or shoot it apart.'}
    ],
    [
        {id:'ends',name:'Broken prow',description:'Both fleets start at 25% bow and stern shields. Turn a strong side to the enemy.'},
        {id:'sides',name:'Split mirror',description:'Both fleets start at 25% side shields. Keep your bow toward incoming fire.'}
    ],
    [
        {id:'inrush',name:'Inrush',description:'Both lines start closing at 35 m/s each. Use short-range guns and brake early.'},
        {id:'ebb',name:'Backwash',description:'Both lines drift apart at 35 m/s each. Take a long shot or burn to close.'}
    ]
] as const;

export function conditionAt(seed:number,depth:number,fork:number) {
    if(depth%3===2)return undefined;
    const flip=hash(seed+Math.imul(depth+1,0x27d4eb2d))<.5;
    return conditions[Math.floor(depth/3)][flip?1-fork:fork];
}

/** Apply once during sail, before refreshing contacts. Keep the courier and
 * Lastlight on their original trajectories with their original protection. */
export function applyCondition(w:World,site:Encounter,seed:number,depth:number,fork:number):void {
    const condition=conditionAt(seed,depth,fork);
    if(!condition)return;
    const {id}=condition;
    if(id==='channel'){
        // Leave mid-channel islands called out in the site's briefing intact.
        w.terrain=w.terrain.filter(t=>t.rim||t.kind!=='asteroid'||t.y>=-250);
    }else if(id==='reef'){
        // Keep both stones outside the control circle or the courier's 850 m lane.
        const y=site.kind==='convoy'?565:site.kind==='control'?440+Math.abs(w.objective?.point.y??0):370;
        for(const side of [-1,1]){
            const rock:Terrain={id:'reef-'+side,kind:'asteroid',x:0,y:side*y,radius:100,
                seed:Math.floor(hash(w.seed+side)*100000),vx:0,vy:0};
            if(w.ships.some(s=>dist(s,rock)<s.radius+rock.radius+70))continue;
            w.terrain=w.terrain.filter(t=>t.kind!=='asteroid'||dist(t,rock)>=t.radius+rock.radius+18);
            prepareRock(rock);
            w.terrain.push(rock);
        }
    }else for(const s of w.ships){
        if(s.root===w.objective?.targetRoot)continue;
        if(id==='ends'||id==='sides'){
            // Arcs run clockwise from the bow. Power can recharge them immediately.
            for(const arc of id==='ends'?[0,2]:[1,3])s.shields[arc]*=.25;
        }else{
            s.vx+=(id==='inrush'?35:-35)*(s.team===0?1:-1);
        }
    }
}
