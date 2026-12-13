/** Route recommendations only. A copied numerical seed always describes
 * the same encounters, regardless of what the player has already seen. */
import {arcIds,idForSeed,type ArcId} from './voyage-arcs';
import {guardianLineup} from './voyage-encounters';

export function itinerary(seed:number){
    return {seed,arc:idForSeed(seed),guardians:guardianLineup(seed)};
}
export type Itinerary=ReturnType<typeof itinerary>;

// Try a different boss in every sector. The search is bounded and uses no
// world draws. Seeds 1, 2 and 3 cover the three stories as a fallback.
function alternate(anchor:number,arc:ArcId,avoid:Itinerary[]):Itinerary {
    let best:Itinerary|undefined,most=-1;
    for(let i=0;i<256;i++){
        const seed=(anchor+Math.imul(i,0x9e3779b9))>>>0;
        if(idForSeed(seed)!==arc)continue;
        const route=itinerary(seed);
        const score=route.guardians.filter((name,j)=>avoid.every(r=>r.guardians[j]!==name)).length;
        if(score===3)return route;
        if(score>most){most=score;best=route;}
    }
    return best??itinerary(1+arcIds.indexOf(arc));
}

export function routeChoices(seed:number):Itinerary[]{
    const first=itinerary(seed),list=[first];
    for(const id of arcIds)if(id!==first.arc)list.push(alternate(seed,id,list));
    return list;
}

/** Used for the New route button. Prefer the least-explored other story.
 * The hangar's typed seed and Try this route again both bypass this. */
export function freshRoute(seed:number,last:number,heard:readonly {seed:number}[]):number {
    const prior=itinerary(last);
    const count=(id:ArcId)=>heard.filter(x=>idForSeed(x.seed)===id).length;
    const next=arcIds.filter(id=>id!==prior.arc);
    if(seed%2)next.reverse();
    next.sort((a,b)=>count(a)-count(b));
    return alternate(seed,next[0],[prior]).seed;
}
