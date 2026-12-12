/** Optional, player-side damage history. Kept outside World so reading or arming
 * it never changes a checkpoint, observation, replay identity or simulation input. */
import type {Part,Ship,World} from './types';

export const INCIDENT_KINDS=['impact','rock','fire','own-reactor','nearby-reactor','own-capacitor','nearby-capacitor','breach','storm','other'] as const;
export const CRITICAL_PARTS=['reactor','capacitor','brain','hangar','engine','shield','battery'] as const;
export type IncidentKind=typeof INCIDENT_KINDS[number];
export type CriticalPart=typeof CRITICAL_PARTS[number];
export interface Incident {tick:number;kind:IncidentKind;damage:number;lost:CriticalPart[]}

interface Track {rows:Incident[];groupStart?:number;sealedAt?:number}
const recorders=new WeakMap<World,Map<string,Track>>();
const maxRows=6,windowTicks=30*12;

/** Arm after fitting and starting wear. Only the original player hulls are eligible. */
export function startRecorder(w:World,roots:readonly string[]):void {
    const tracks=new Map<string,Track>();
    for(const s of w.ships)if(!s.team&&!s.neutral&&!s.sortie&&s.id===s.root&&roots.includes(s.root))
        tracks.set(s.root,{rows:[]});
    recorders.set(w,tracks);
}

/** Called at the committed boundary where a command section ceases to exist.
 * Later damage to its drifting wreck must not overwrite what happened before. */
export function sealIncidents(w:World,root:string):void {
    const track=recorders.get(w)?.get(root);
    if(track)track.sealedAt??=w.tick;
}

export function finalIncidents(w:World,root:string):Incident[] {
    const track=recorders.get(w)?.get(root);
    if(!track)return [];
    const since=(track.sealedAt??w.tick)-windowTicks;
    return track.rows.filter(r=>r.tick>=since).map(r=>({...r,lost:r.lost.slice()}));
}

// The trigger (e.g. an incoming shell) is distinct from the body that stored
// the energy. Keep origin even if the owner splits or vanishes before dequeue.
type Blast=NonNullable<World['breachQueue']>[number];
interface Origin {root:string;kind:'reactor'|'capacitor'}
const origins=new WeakMap<Blast,Origin>();
export function tagBreach(w:World,blast:Blast,s:Ship,kind:Origin['kind']):void {
    if(recorders.has(w))origins.set(blast,{root:s.root,kind});
}
export type DamageCause='impact'|'rock'|'fire'|'storm'|'other'|'breach'|Origin;
export function breachCause(blast:Blast):DamageCause {return origins.get(blast)??'breach';}

/** Group a burst for up to half a second. A spray of fragments shouldn't
 * erase the impact that started it. Changes of cause always break a group. */
export function recordDamage(w:World,s:Ship,p:Part,dealt:number,cause:DamageCause):void {
    if(s.team!==0||s.neutral||s.sortie||!(dealt>0))return;
    const track=recorders.get(w)?.get(s.root);
    if(!track||track.sealedAt!==undefined)return;
    const kind:IncidentKind=typeof cause==='string'?cause:
        cause.root===s.root?`own-${cause.kind}`:`nearby-${cause.kind}`;
    const rows=track.rows;
    let row=rows[rows.length-1];
    if(!row||row.kind!==kind||w.tick-(track.groupStart??w.tick)>15){
        if(rows.length===maxRows)rows.shift();
        track.groupStart=w.tick;
        row={tick:w.tick,kind,damage:0,lost:[]};
        rows.push(row);
    }
    row.tick=w.tick;
    row.damage+=dealt;
    if(p.hp<=0){
        const critical=p.primary?'battery':CRITICAL_PARTS.find(k=>k===p.kind);
        if(critical&&!row.lost.includes(critical))row.lost.push(critical);
    }
}
