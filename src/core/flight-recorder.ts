/** Optional, player-side damage history. Kept outside World so reading or arming
 * it never changes a checkpoint, observation, replay identity or simulation input. */
import type {Blueprint,HullMod,Part,Projectile,Ship,World} from './types';
import {activePairs, pairs} from './hull-mods';

export const INCIDENT_KINDS=['impact','rock','fire','own-reactor','nearby-reactor','own-capacitor','nearby-capacitor','breach','storm','other'] as const;
export const CRITICAL_PARTS=['reactor','capacitor','brain','hangar','engine','shield','battery'] as const;
export type IncidentKind=typeof INCIDENT_KINDS[number];
export type CriticalPart=typeof CRITICAL_PARTS[number];
export interface Incident {tick:number;kind:IncidentKind;damage:number;lost:CriticalPart[]}

// Extra detail belongs only to the local flight export, never the saved result.
export interface FlightIncident extends Incident {
    contact?:{tick:number;id:string;speed:number;other?:string;closure?:number};
}

type PairPart=typeof pairs[number]['part'];
interface Track {
    rows:FlightIncident[];groupStart?:number;sealedAt?:number;volley?:Volley;
    hull:Blueprint;activity:Partial<Record<HullMod|PairPart,number>>;
}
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
    if(w.visibility!=='open'){forgetVolleys(w);return;}
    shot[what]+=amount;shot.tick=w.tick;
}
export function forgetVolleys(w:World) {
    for(const t of recorders.get(w)?.values()??[]){
        for(const p of t.volley?.rounds??[])fired.delete(p);
        t.volley=undefined;
    }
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
        tracks.set(s.root,{rows:[],hull:s.initial,activity:{}});
    recorders.set(w,tracks);
}

// Show one measured result from an upgraded system at the end of the fight.
// A total belongs to the whole system, never a guess at the extra HP a mod
// "saved". A sortie's own guns belong to its home wing, not the main bank.
export function recordWork(w:World,s:Ship,id:'relay'|'field'|'screen'|'mender'|'caliber'|PairPart,amount:number) {
    if(s.team||s.neutral||amount<=0||w.visibility!=='open')return;
    if(s.sortie&&id!=='caliber')return;
    const track=recorders.get(w)?.get(s.sortie?.carrierRoot??s.root);
    if(!track)return;
    const key=s.sortie?'deck':id;
    track.activity[key]=(track.activity[key]??0)+amount;
}
export function recordBattery(w:World,source:Ship|undefined,target:Ship,p:Projectile,damage:number) {
    if(!source||target.neutral||target.team===source.team)return;
    if(!source.sortie&&(p.bank==='auxiliary'||p.kind!==source.initial.weapon))return;
    recordWork(w,source,'caliber',damage);
    if(p.bank==='extra')recordWork(w,source,'main',damage);
}
export function recordPeak(w:World,s:Ship) {
    const track=recorders.get(w)?.get(s.root);
    if(!track?.hull.mods?.length)return;
    const a=track.activity;
    a.vector=Math.max(a.vector??0,Math.hypot(s.vx,s.vy));
    a.dynamo=Math.max(a.dynamo??0,s.cap.powerUse);
}
export function fittingHighlight(w:World){
    if(w.visibility!=='open')return;
    for(const {hull,activity} of recorders.get(w)?.values()??[]){
        const mods=hull.mods??[];
        // Only the original four systems have dedicated measured events.
        const paired=activePairs(hull).filter((p):p is typeof pairs[number]=>!('aRank' in p));
        for(let i=mods.length-1;i>=0;i--){
            const id=mods[i],pair=paired.find(p=>p.a===id||p.b===id);
            const bonus=pair&&activity[pair.part];
            if(bonus&&bonus>=1)return {hull,id,amount:bonus,pair};
            const amount=activity[id];
            if(amount&&amount>=1)return {hull,id,amount,pair:undefined};
        }
    }
}

/** Called at the committed boundary where a command section ceases to exist.
 * Later damage to its drifting wreck must not overwrite what happened before. */
export function sealIncidents(w:World,root:string):void {
    const track=recorders.get(w)?.get(root);
    if(track)track.sealedAt??=w.tick;
}

// Called after local damage, before the impulse changes either velocity.
// A burst may include several partners. Identify only its first damaging contact.
export function recordImpact(w:World,s:Ship,other:Ship|undefined,closure:number):void {
    if(s.team||s.neutral||s.sortie)return;
    const track=recorders.get(w)?.get(s.root);
    if(!track||track.sealedAt!==undefined)return;
    const row=track.rows[track.rows.length-1];
    if(!row||row.tick!==w.tick||row.contact||(row.kind!=='impact'&&row.kind!=='rock'))return;
    const contact:FlightIncident['contact']={tick:w.tick,id:s.id,speed:Math.hypot(s.vx,s.vy)};
    if(other&&(w.visibility==='open'||!other.team&&!other.neutral||row.kind==='rock')){
        contact.other=other.id;
        contact.closure=closure;
    }
    row.contact=contact;
}

export function finalIncidents(w:World,root:string,details=false):FlightIncident[] {
    const track=recorders.get(w)?.get(root);
    if(!track)return [];
    const since=(track.sealedAt??w.tick)-windowTicks;
    return track.rows.filter(r=>r.tick>=since).map(({contact,...r})=>{
        const copy:FlightIncident={...r,lost:r.lost.slice()};
        if(details&&contact)copy.contact={...contact};
        return copy;
    });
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
    if(p.kind==='armor')track.activity.plating=(track.activity.plating??0)+dealt;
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
