import { blueprint } from './content';
import { refreshSensors } from './observation';
import { damagePart, makeShip, resolvePower } from './ships';
import { createWorld } from './simulation';
import type { Blueprint, Ship, World } from './types';

export const legs = [
    { title:'The Toll', seed:83, objective:'Disable the toll ship.', story:'A single Lancer is collecting passage money at gunpoint. Your corvette Tern is the first ship in a month to turn and fight.', hint:'Let your captain open fire. Right-click a contact to concentrate fire, or open space to move.' },
    { title:'The Manifest', seed:57, objective:'Get Pilgrim’s vault to the eastern beacon in 180 seconds.', story:'The vault holds the names of everyone still waiting on the far shore. Two raiders know which ship carries it.', hint:'Pilgrim already has a course. Keep its lane clear and intercept the raiders with Tern.' },
    { title:'The Last Boat', seed:42, objective:'Disable the Gnath.', story:'The boats are away. A lone Gnath has picked up their trail. Turn the fleet back for one last stand.', hint:'Keep your distance from the Gnath. Focus fire so it has less time to regrow.' }
];

export const drafts = [['railgun','beam'],['broadside','pulse','scout'],['deck','control','torpedo']] as const;
export type Choice = typeof drafts[number][number];
export interface PassageState {
    index:number;
    choices:Choice[];
    times:number[];
    plates:number[];
}
export type Deployment = PassageState & { choice:Choice };
export const freshPassage = ():PassageState => ({index:0, choices:[], times:[], plates:[]});
export const available = (s:PassageState):readonly Choice[] => drafts[s.index]??[];
export function flagship(s:Deployment) {
    const picks=[...s.choices,s.choice];
    const patch:Partial<Blueprint>={name:'Tern',weapon:picks.includes('beam')?'beam':'railgun'};
    if(picks.includes('broadside'))Object.assign(patch,{batteryLayout:'broadside',doctrine:'broadside'});
    if(picks.includes('pulse'))Object.assign(patch,{reactorType:'pulse',engine:1.7});
    if(picks.includes('deck'))patch.utility='carrier';
    if(picks.includes('control'))patch.utility='firecontrol';
    return blueprint('cormorant',patch);
}
const armor = (ship:Ship) => ship.parts.filter(p=>p.kind==='armor').sort((a,b)=>a.id-b.id);
export const readiness = (s:PassageState) => s.plates.length?Math.round(100*s.plates.reduce((a,b)=>a+b,0)/s.plates.length):100;

// Derive the fitting and roster from prior draft picks. Only victories enter this ledger.
export function restorePassage(raw:string|null):PassageState {
    try {
        const s=JSON.parse(raw??'null');
        if(!s || !Number.isInteger(s.index) || s.index<1 || s.index>legs.length ||
            !Array.isArray(s.times) || s.times.length!==s.index || !s.times.every((t:number)=>Number.isFinite(t)&&t>0) ||
            !Array.isArray(s.choices) || s.choices.length!==s.index || !Array.isArray(s.plates) ||
            !s.plates.every((x:number)=>Number.isFinite(x)&&x>=.4&&x<=1))return freshPassage();
        const check=freshPassage();
        for(const c of s.choices) {
            if(!available(check).includes(c))return freshPassage();
            check.choices.push(c);
            check.index++;
        }
        if(s.plates.length!==armor(makeShip(flagship({...check,choice:check.choices[0]}),'preview',0,0,0)).length)return freshPassage();
        return {...check,plates:s.plates,times:s.times};
    } catch { return freshPassage(); }
}

export function sail(s:Deployment) {
    if(!available(s).includes(s.choice))throw Error('Invalid passage order.');
    const blue=[flagship(s)], orders=[...s.choices,s.choice];
    if(orders.includes('scout'))blue.push(blueprint('crescent',{name:'Pip',weapon:'railgun',engine:1.5,doctrine:'interceptor'}));
    if(orders.includes('torpedo'))blue.push(blueprint('lancer',{name:'Sable',weapon:'torpedo',doctrine:'artillery'}));
    if(s.index===2)blue.push(blueprint('needle',{name:'Lark',weapon:'beam'}));
    if(s.index===1)blue.unshift(blueprint('tender',{name:'Pilgrim',utility:'cargo',armor:1.4,engine:1.7,doctrine:'escort'}));
    const raider=blueprint('lancer',{name:'Harrier',weapon:'plasma'});
    const fighter=blueprint('needle',{name:'Shrike',weapon:'beam'});
    const red=s.index===0?[raider]:s.index===1?[{...raider,name:'Jackal'},fighter]:[blueprint('gnath')];
    const single=(blueprint:Blueprint)=>({blueprint,count:1});
    const world=createWorld({mode:s.index===1?'convoy':'custom',seed:legs[s.index].seed,blue:blue.map(single),red:red.map(single)});
    const manifest=[...blue,...red];
    world.ships.forEach((ship,i)=>ship.name=ship.initial.name=manifest[i].name);
    const lead=world.ships.find(ship=>ship.name==='Tern')!;
    if(s.index) {
        // A new mount can replace an armor socket. Match the old hull by grid location.
        const previous=makeShip(flagship({...s,choice:s.choices[0]}),'preview',0,0,0);
        const wear=new Map(armor(previous).map((p,i)=>[p.gx+','+p.gy,s.plates[i]]));
        const {damageTaken,lastHullDamage,hitFlash}=lead;
        armor(lead).forEach(p=>damagePart(world,lead,p,p.hp-p.maxHp*(wear.get(p.gx+','+p.gy)??1)));
        Object.assign(lead,{damageTaken,lastHullDamage,hitFlash});
        resolvePower(lead,0);
    }
    refreshSensors(world);
    return {world,lead};
}

export function dock(s:Deployment,w:World,root:string):PassageState {
    if(!available(s).includes(s.choice)||!w.ended||w.winner!==0||w.seed!==legs[s.index].seed)throw Error('Passage incomplete.');
    const recovered=new Map<number,number>();
    for(const body of w.ships)if(body.team===0 && body.root===root)
        for(const p of armor(body))recovered.set(p.id,p.hp/p.maxHp);
    const plates=armor(makeShip(flagship(s),'preview',0,0,0)).map(p=>Math.max(.4,Math.min(1,recovered.get(p.id)??0)));
    return {index:s.index+1,choices:[...s.choices,s.choice],times:[...s.times,w.time],plates};
}
