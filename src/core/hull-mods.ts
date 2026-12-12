/** Construction options. No encounter or campaign state reaches the combat loop. */
import type { Blueprint, HullMod, Part } from './types';

export const modKinds:readonly HullMod[]=['caliber','field','plating','vector','screen','mender','dynamo'];
export const rankOf=(b:Blueprint,id:HullMod)=>b.mods?.filter(m=>m===id).length??0;
export const maxRank=2;

// Two disciplines together let the crew build an additional, ordinary
// support module. It uses the same power and can fail like any other part.
export const pairs=[
    {a:'caliber',b:'vector',part:'firecontrol',label:'Fire control',benefit:'Track targets faster'},
    {a:'field',b:'plating',part:'resonator',label:'Resonance vane',benefit:'Raise shield capacity and recharge'},
    {a:'screen',b:'mender',part:'heatsink',label:'Heat exchanger',benefit:'Cool interception guns faster'}
] as const;
export const activePairs=(mods:readonly HullMod[])=>pairs.filter(p=>mods.includes(p.a)&&mods.includes(p.b));

export function validateMods(value:unknown,organic:boolean):HullMod[] {
    if(!Array.isArray(value)||value.length>maxRank*modKinds.length)throw Error('Invalid hull upgrades');
    const mods:HullMod[]=[];
    for(const id of value){
        if(!modKinds.includes(id)||mods.filter(m=>m===id).length>=maxRank||
            (organic&&(id==='screen'||id==='field'||id==='mender')))throw Error('Invalid hull upgrade');
        mods.push(id);
    }
    return mods;
}

// Apply once to the bare recipe, before packing, electrical routing and
// morphology snapshots. A new module can occupy only an unused tile. Draw,
// aiming, repair stock, local failure and severance use the normal systems.
export function installMods(mods:readonly HullMod[],parts:Part[],
    place:(kind:'pd'|'repair'|typeof pairs[number]['part'],x:number,y:number)=>Part,hx:number,hy:number) {
    const n=(id:HullMod)=>mods.filter(m=>m===id).length;
    const bore=n('caliber'),field=n('field'),plate=n('plating'),drive=n('vector'),core=n('dynamo');
    for(const p of parts) {
        if(bore&&p.primary&&p.weaponScale) {
            p.weaponScale*=1+.16*bore;
            p.demand*=1+.3*bore;
            p.mass*=1+.2*bore;
        }
        if(field&&p.kind==='shield') {
            p.output*=1+.4*field;
            p.demand*=1+.25*field;
        }
        if(plate&&p.kind==='armor') {
            p.hp=p.maxHp=p.maxHp*(1+.32*plate);
            p.mass*=1+.2*plate;
        }
        if(drive&&(p.kind==='engine'||p.kind==='thruster')) {
            p.output*=1+.3*drive;
            p.demand*=1+.35*drive;
            p.mass*=1+.1*drive;
        }
        if(core&&p.kind==='reactor'){
            p.output*=1+.32*core;
            p.mass*=1+.22*core;
        }
    }
    let screen=0,mender=0;
    for(const mod of mods){
        if(mod==='screen'){
            const x=hx*(screen++?-.43:.43);
            for(const sign of [-1,1]){
                const p=place('pd',x,sign*hy*.4);
                p.closeDefense=true;p.defenseHeat=0;
            }
        }
        if(mod==='mender')place('repair',hx*(mender++?-.16:.16),0);
    }
    for(const pair of activePairs(mods))place(pair.part,0,hy*(pairs.indexOf(pair)-1)*.4);
}
