import { Blueprint, DoctrineId, Ship, World } from './types';
import { cost } from './content';
import { damagePart, makeShip, resolvePower } from './ships';
import { refreshSensors } from './observation';
import { buildMission, defaultEscorts, escortOptions, findFlagship, flagship, missions } from './first-command';

export const fits: {name:string, help:string, patch:Partial<Blueprint>}[] = [
    {name:'Railgun', help:'Pierce hull plating from range.', patch:{}},
    {name:'Beam', help:'Fast drives and accurate fire against small targets.', patch:{weapon:'beam', engine:1.4}},
    {name:'Plasma', help:'Trade range for shield pressure and a larger reactor.', patch:{weapon:'plasma', reactor:1.4}},
];
export const captains: DoctrineId[] = ['balanced', 'interceptor', 'artillery', 'aggressive'];
export interface Expedition {
    index: number;
    fit: number;
    doctrine: DoctrineId;
    escorts: number[];
    kits: number;
    repair: boolean;
    plates: number[];
    times: number[];
    previous?: {time:number, outcome:'Victory'|'Defeat'|'Draw'};
}
export const finalStage = missions.length - 1;
export const fitted = (s:Expedition):Blueprint => ({...flagship(), ...fits[s.fit].patch, doctrine:s.doctrine});
export const fleetCost = (s:Expedition) => s.escorts.reduce((n,i)=>n+cost(escortOptions[i]),cost(fitted(s)));
export const newExpedition = ():Expedition => ({
    index:0, fit:0, doctrine:flagship().doctrine, kits:2, repair:false, plates:[], times:[],
    escorts:defaultEscorts().map(bp=>escortOptions.findIndex(x=>x.name===bp.name))
});
const indexIn = (value:unknown, length:number) => Number.isInteger(value) && Number(value)>=0 && Number(value)<length;
const validTime = (t:number) => Number.isFinite(t) && t>=0 && t<1e7;

// The checkpoint holds a fitting and drydock inventory. A live world never crosses this boundary.
export function restoreExpedition(raw:string|null):Expedition {
    if (!raw) return newExpedition();
    try {
        const s=JSON.parse(raw);
        if (!s || !indexIn(s.index,missions.length+1) || !indexIn(s.fit,fits.length) ||
            !captains.includes(s.doctrine) || !indexIn(s.kits,3) || typeof s.repair!=='boolean' ||
            !Array.isArray(s.escorts) || s.escorts.length>escortOptions.length ||
            !s.escorts.every((n:number)=>indexIn(n,escortOptions.length)) ||
            new Set(s.escorts).size!==s.escorts.length || !Array.isArray(s.times) ||
            s.times.length!==s.index || !s.times.every(validTime) || !Array.isArray(s.plates) ||
            !s.plates.every((n:number)=>Number.isFinite(n)&&n>=.4&&n<=1) ||
            (s.repair && (!s.kits || !s.plates.some((n:number)=>n<1))) ||
            (s.previous!==undefined && (!s.previous || !validTime(s.previous.time) ||
                !['Victory','Defeat','Draw'].includes(s.previous.outcome)))) return newExpedition();
        if (s.plates.length && s.plates.length!==armor(makeShip(fitted(s),'preview',0,0,0)).length) return newExpedition();
        return s;
    } catch { return newExpedition(); }
}
const armor = (s:Ship) => s.parts.filter(p=>p.kind==='armor').sort((a,b)=>a.id-b.id);
export function readiness(s:Expedition) {
    return s.plates.length ? Math.round(100*s.plates.reduce((a,b)=>a+b,0)/s.plates.length) : 100;
}
export function deploy(s:Expedition):World {
    if (!missions[s.index]) throw Error('This tour is complete.');
    if (s.index===finalStage && fleetCost(s)>missions[s.index].budget) throw Error('Fleet exceeds the deployment budget.');
    const w=buildMission(s.index, fitted(s), s.index===finalStage ? s.escorts.map(i=>escortOptions[i]) : []);
    const ship=findFlagship(w);
    if (!ship) throw Error('Missing flagship at deployment');
    if (s.plates.length && !(s.repair && s.kits>0)) {
        const taken=ship.damageTaken, last=ship.lastHullDamage, flash=ship.hitFlash;
        armor(ship).forEach((p,i)=>damagePart(w,ship,p,Math.max(0,p.hp-p.maxHp*(s.plates[i]??1))));
        // Yard wear predates this sortie and must not register as incoming fire.
        ship.damageTaken=taken;ship.lastHullDamage=last;ship.hitFlash=flash;
        resolvePower(ship,0);
        refreshSensors(w);
    }
    return w;
}
export function outcome(w:World):NonNullable<Expedition['previous']> {
    return {time:w.time,outcome:w.winner===0?'Victory':w.winner===1?'Defeat':'Draw'};
}
export function advance(s:Expedition,w:World,root:string):Expedition {
    if (!w.ended || w.winner!==0 || !missions[s.index]) throw Error('Mission incomplete');
    // The yard rebuilds lost systems. Salvage surviving plates from every fragment, keyed by original ID.
    const recovered = new Map<number,number>();
    for (const body of w.ships) if (body.root===root && body.team===0)
        for(const p of armor(body)) recovered.set(p.id,p.hp/p.maxHp);
    const plates=armor(makeShip(fitted(s),'preview',0,0,0)).map(p=>Math.min(1,Math.max(.4,recovered.get(p.id)??0)));
    const {previous, ...loadout}=s;
    return {...loadout, index:s.index+1, kits:s.kits-(s.repair?1:0), repair:false, plates,
        times:[...s.times,w.time]};
}
