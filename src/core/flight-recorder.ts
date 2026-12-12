/** Optional, player-side damage history. Kept outside World so reading or arming
 * it never changes a checkpoint, observation, replay identity or simulation input. */
import type {Part,Projectile,Ship,World} from './types';

export const INCIDENT_KINDS=['impact','rock','fire','own-reactor','nearby-reactor','own-capacitor','nearby-capacitor','breach','storm','other'] as const;
export const CRITICAL_PARTS=['reactor','capacitor','brain','hangar','engine','shield','battery'] as const;
export type IncidentKind=typeof INCIDENT_KINDS[number];
export type CriticalPart=typeof CRITICAL_PARTS[number];
export interface Incident {tick:number;kind:IncidentKind;damage:number;lost:CriticalPart[]}

interface Track {rows:Incident[];groupStart?:number;sealedAt?:number;volley?:Volley}
const recorders=new WeakMap<World,Map<string,Track>>();
const maxRows=6,windowTicks=30*12;

// Keep the actual rounds until this shot resolves. Other banks, ordinary
// automatic fire and secondary core blasts never count towards the result.
interface Volley {name:string;rounds:Projectile[];hull:number;shield:number;cover:number;tick:number}
const fired=new WeakMap<Projectile,Volley>();
export function followVolley(w:World,s:Ship,name:string,first:number):void {
    const track=recorders.get(w)?.get(s.root);
    if(!track||w.visibility!=='open'||first>=w.projectiles.length)return;
    const volley={name,rounds:w.projectiles.slice(first),hull:0,shield:0,cover:0,tick:w.tick};
    track.volley=volley;
    for(const p of volley.rounds)fired.set(p,volley);
}
export function volleyHit(w:World,p:Projectile,what:'hull'|'shield'|'cover',amount:number):void {
    const shot=fired.get(p);
    if(!shot)return;
    shot[what]+=amount;shot.tick=w.tick;
}
export function volleyResult(w:World,root:string) {
    const v=recorders.get(w)?.get(root)?.volley;
    if(!v||w.visibility!=='open'||(!w.ended&&v.rounds.some(p=>p.life>0)))return;
    const {name,hull,shield,cover,tick}=v;
    return {name,hull,shield,cover,tick,shots:v.rounds.length,id:v.rounds[0].id};
}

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
