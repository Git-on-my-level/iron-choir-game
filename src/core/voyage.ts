/** The chart is a short, replayable log of decisions. Only the adapter below reads a World.
 * Nothing in a save can introduce a hull recipe, evaluate code or replace simulation rules. */
import { buildEncounter, encounters, finishEncounter, hunterDisabled, Formation, Mode, Encounter } from './voyage-encounters';
import {hasStory,storyChoices,type StoryChoice} from './voyage-stories';
import { signals, endings, type Ending, idForSeed } from './voyage-arcs';
export {signals,endings,type Ending} from './voyage-arcs';
import {contracts,contractOffers,eligibleContracts,advanceContract,contractFleet} from './voyage-contracts';
import {cacheAt,updateRecovery} from './voyage-salvage';
import {applyCondition} from './voyage-conditions';
import { starters, upgrades, enhancements, fleetPackages, nextUpgrade, Upgrade, fit, canFit, Starter, setWingRatio, wingRatio, WingRatio } from './voyage-fits';
import { modKinds, pairs, supportsPair, nextPairMod } from './hull-mods';
import { startRecorder, sealIncidents, finalIncidents, recordPeak, INCIDENT_KINDS, CRITICAL_PARTS, Incident } from './flight-recorder';
import { hash } from './math';
import { damagePart, event, resolvePower } from './ships';
import { refreshSensors } from './observation';
import { combatPower } from './simulation';
import type { Blueprint, HullMod, Ship, World } from './types';

export const sectors=['Red Wake','Glass Sea','The Throat'];
export const tracks:Mode[]=['pilot','admiral'];
export const formations:Record<Formation,string>={
    spear:'Flagship leads. Keep light ships behind its armor.',
    line:'Start abreast. Bring every battery to bear at once.',
    screen:'Send the escorts ahead. Shelter a long-range flagship.'
};
export const kindName:Record<Encounter['kind'],string>={
    hunt:'Hunt',control:'Capture',raid:'Strike',survive:'Hold out',convoy:'Escort',guardian:'Guardian'
};
export const patterns:Record<string,string>={
    kite:'Win your first fight as Pilot.',flint:'Clear jump 6 as Pilot.',
    procession:'Win your first fight as Admiral.',shoal:'Clear jump 6 as Admiral.',
    arc:'Clear jump 2 as Pilot.',shrike:'Clear jump 4 as Pilot.',pall:'Clear jump 7 as Pilot.',
    latch:'Clear jump 2 as Admiral.',loom:'Clear jump 4 as Admiral.',anchor:'Clear jump 7 as Admiral.',
    votive:'Finish a Pilot voyage.',vigil:'Finish an Admiral voyage.',
    furnace:'Win a high-risk fork or find a reactor cache.',choir:'Keep the signal at jump 2.',
    lance:'Keep the signal at jump 4.',sabot:'Capture a relay or find its plans in transit.',
    bell:'Clear jump 3.',spore:'Keep the signal at jump 7.',bombers:'Win a fight with a carrier, escort a courier or recover flight plans.',gnath:'Reach the Throat as Admiral.'
};
export const patternName=(id:string)=>starters.find(s=>s.id===id)?.name??upgrades.find(u=>u.id===id)?.name??enhancements.find(u=>u.id===id)?.name??fleetPackages.find(u=>u.id===id)?.name??id;
export const title=(m:Mode)=>m==='pilot'?'Pilot':'Admiral';

export type Phase='story'|'route'|'deployed'|'draft'|'signal'|'choice'|'lost'|'won';
export type Cause='clear'|'adrift'|'lost'|'disarmed'|'clock'|'cargo'|'relay'|'tender'|'scuttled';
export const reason:Record<Cause,string>={
    clear:'Passage secured',adrift:'Your ship went dark',lost:'The fleet fell silent',clock:'The passage closed',
    cargo:'The courier lost its vault',relay:'The enemy took the ring',tender:'Lastlight’s core went dark',
    disarmed:'No working weapons left',scuttled:'You broke off the voyage'
};
type LossLog={index:number;rows:Incident[]};
type Battle={type:'result';ticks:number;plates:number[];cause:Cause;log?:LossLog;recovery?:string;hunterDown?:true};
export type Order=
    {type:'story';id:string}|{type:'launch';fork:number;formation:Formation}|Battle|{type:'repair';index:number}|
    {type:'draft';id:string;index?:number}|{type:'buy';id:string;index?:number}|{type:'reroll'}|{type:'signal';listen:boolean}|{type:'ending';id:Ending}|
    {type:'wing';index:number;ratio:WingRatio}|{type:'lead';index:number}|{type:'abandon'};
export interface Departure {remix?:true; veteran?:true; contract?:string}
export interface Ticket extends Departure {expanded?:true; edition?:2; starter:string; seed:number; known:string[]; orders:Order[]}
export interface RecordEntry extends Departure {
    signals?:boolean[]; recovered?:number; contracted?:true;
    starter:string;seed:number;cleared:number;ticks:number;ending?:Ending;
    cause:Cause;build:string[];losses:string[];
}
export interface Broadcast {seed:number;signals:boolean[];ending:Ending}
export interface Honors {legacy:Ending[];wins:string[];veterans:string[];jobs:string[];broadcasts:Broadcast[]}
export interface Profile {
    honors?:Honors;
    version:1;
    patterns:string[];
    endings:Ending[];
    runs:Partial<Record<Mode,Ticket>>;
    records:RecordEntry[];
    victories:number;
    defeats:number;
    cleared:number;
    last?:Mode;
}
export interface Run extends Departure {
    progress?:number; recovered?:number; hunterWins?:number[];
    expanded?:true; edition?:2;
    seed:number; starter:Starter; mode:Mode;
    fleet:Blueprint[]; armor:number[];
    formation:Formation; phase:Phase; depth:number; scrap:number; rerolls:number;
    picks:string[]; spares:string[]; workshop:HullMod[]; signals:boolean[]; unlocks:string[]; known:string[];
    path:number[]; lost:string[]; ticks:number; cause:Cause; ending?:Ending;
    last?:{encounter:Encounter;ticks:number;lost:string[];gains:string[];bounty:number;log?:{ship:Blueprint;rows:Incident[]};
        storyChoice?:StoryChoice; repairPoints?:number; recovery?:string;
        paidJob?:{ships:string[];mod:HullMod};
        signalArmor?:{name:string;before:number;after:number}[];
        fitted?:{before:Blueprint;ship:Blueprint;pick:Upgrade}[]};
}

export const freshProfile=():Profile=>({version:1,patterns:[],endings:[],runs:{},records:[],victories:0,defeats:0,cleared:0});
export const finished=(r:Run)=>r.phase==='won'||r.phase==='lost';
// Each sector has one bounty pilot. Record the jump where they fell, so
// backtracking over the route log still shows who was there for the fight.
const pursued=(r:Run,depth:number)=>!!r.veteran&&!r.hunterWins?.some(i=>i<depth&&Math.floor(i/3)===Math.floor(depth/3));
export const chartSites=(r:Run,depth=r.depth)=>encounters(r.mode,r.seed,depth,endingAvailable(r,'open'),r.expanded,r.edition,r.remix,pursued(r,depth));
export const encounter=(r:Run)=>chartSites(r)[r.path[r.depth]];
export const salvage=(e:Encounter)=>e.risk===1?1:e.risk===2?2:3;
// The sheltered fork pays less cash. Its yard patches every surviving
// ship after the fight. Independent of the event, which may cost armor.
export const dockRepair=(r:Run,fork:number,depth=r.depth)=>r.expanded&&fork===0&&depth%3!==2?20:0;
export const spareCost=3;
// A rescued crew can help the flagship's engineers with a single upgrade.
// Both orders cost the same. Ordinary refit pairs keep their original price.
export const crewCost=1;
export const secondBasePrice=(r:Run,pick:Upgrade)=>r.edition===2&&pick.mod?2:spareCost;
export function secondPrice(r:Run,pick:Upgrade):number {
    if(r.last?.storyChoice?.discount)return 1;
    const first=r.last?.fitted?.[0]?.pick;
    return first&&(first.mod&&pick.recruit||first.recruit&&pick.mod)?crewCost:secondBasePrice(r,pick);
}
export const endingAvailable=(r:Run,id:Ending)=>id!=='open'||r.signals.filter(Boolean).length===3;
const check=(ok:unknown):void=>{if(!ok)throw Error('Invalid voyage record.')};
const int=(v:number,high:number,low=0)=>Number.isInteger(v)&&v>=low&&v<=high;
const has=(set:object,v:string)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(set,v);
const prefix=(xs:string[],max:number,all:(x:string)=>boolean)=>
    Array.isArray(xs)&&xs.length<=max&&new Set(xs).size===xs.length&&xs.every(x=>typeof x==='string'&&all(x));

// An absent edition is the original journal format. Never reinterpret an
// existing fork, insert a decision into a saved run or reroll its offers.
export function honors(p:Profile):Honors {
    return p.honors??{legacy:p.endings.slice(),wins:[...new Set(p.records.filter(x=>x.ending).map(x=>x.starter))],veterans:[],jobs:[],broadcasts:[]};
}
export function contractOf(r:Run){return r.contract?contracts.find(c=>c.id===r.contract):undefined;}
export function completedJob(r:Run){
    const job=contractOf(r);
    return !!job&&r.progress===job.target;
}
function validDeparture(p:Profile,s:Starter,n:number,edition:2|undefined,opt:Departure) {
    if(opt.remix===undefined)return opt.veteran===undefined&&opt.contract===undefined;
    if(opt.remix!==true||edition!==2||opt.veteran!==undefined&&opt.veteran!==true)return false;
    const id=opt.contract;
    if(id===undefined)return true;
    return typeof id==='string'&&(contractOffers(s,n).some(c=>c.id===id)||
        honors(p).jobs.includes(id)&&eligibleContracts(s).some(c=>c.id===id));
}
export function startRun(p:Profile,id:string,seed:number,expanded=false,edition?:2,opt:Departure={}):Profile {
    check(edition===undefined||edition===2&&expanded);
    const starter=starters.find(s=>s.id===id);
    if(!starter||!int(seed,0xffffffff)||(has(patterns,id)&&!p.patterns.includes(id)))throw Error('Unavailable departure.');
    check(validDeparture(p,starter,seed,edition,opt));
    const mode=starter.mode;
    const prev=readRun(p,mode);
    if(prev&&!finished(prev))throw Error('Voyage already underway.');
    return {...p,last:mode,runs:{...p.runs,[mode]:{starter:id,seed,...(opt.remix?{remix:true as const}:{}),
        ...(opt.contract?{contract:opt.contract}:{}),...(opt.veteran?{veteran:true as const}:{}),...(edition?{edition}:{}),...(expanded?{expanded:true as const}:{}),known:[...p.patterns],orders:[]}}};
}

function learn(r:Run,id:string) {
    if(!r.known.includes(id)){
        r.known.push(id);r.unlocks.push(id);
        if(r.last)r.last.gains.push(id);
    }
}

// One combat option, one systems option, one wild berth. The two modes can
// discover each other's patterns, but a discovery never changes a pending hand.
export function offers(r:Run):Upgrade[] {
    if(r.phase!=='draft')return [];
    const available=upgrades.filter(x=>(!x.rare||r.known.includes(x.id))&&canFit(r.mode,r.fleet,x,r.picks));
    const salt=(r.seed^Math.imul(r.depth,0x7f4a7c15)^Math.imul(r.path[r.depth-1]+1,0x3087e1a3))>>>0;
    const rank=(u:Upgrade)=>hash(salt+Math.imul(upgrades.indexOf(u)+1,0x9e3779b1));
    const pool=available.sort((a,b)=>rank(a)-rank(b));
    let hand:Upgrade[]=[];
    for(let cycle=0;cycle<=r.rerolls;cycle++){
        hand=[];
        const take=(predicate:(u:Upgrade)=>boolean)=>{
            const at=pool.findIndex(predicate);
            if(at!==-1)hand.push(...pool.splice(at,1));
        };
        // Give carrier captains an early chance to mix their air group. This
        // uses a regular refit card, never an extra or unearned upgrade.
        if(r.edition===2&&!cycle&&r.depth===1&&r.fleet[0].utility==='carrier')take(x=>x.group==='wing');
        if(!cycle&&!hand.length&&r.last?.gains.length)take(x=>r.last!.gains.includes(x.id));
        if(r.mode==='admiral' && (r.fleet.length<3 || (r.depth+cycle)%2===1) && !hand.some(x=>x.recruit))take(x=>!!x.recruit);
        if(!hand.some(x=>x.group==='battery'))take(x=>x.group==='battery');
        if(hand.length<3)take(x=>x.group!=='battery'&&!x.recruit&&!hand.some(c=>c.group===x.group));
        if(hand.length<3)take(x=>!hand.some(c=>c.group===x.group));
        while(hand.length<3 && pool.length)take(()=>true);
    }
    return hand;
}

// A yard view moves the selected ship and its wear together. It never changes command.
export function forShip(r:Run,index:number):Run {
    check(int(index,r.fleet.length-1)&&(index===0||r.mode==='admiral'));
    const first=<T>(xs:T[])=>[xs[index],...xs.slice(0,index),...xs.slice(index+1)];
    return {...r,fleet:first(r.fleet),armor:first(r.armor)};
}

export function fleetChanges(r:Run,pick:Upgrade):{index:number;before:Blueprint;ship:Blueprint}[] {
    const mod=pick.fleetMod;
    if(r.mode!=='admiral'||!mod)return [];
    return r.fleet.flatMap((before,index)=>{
        const job=nextUpgrade(before,mod);
        return job?[{index,before,ship:fit(r.mode,[before],job)[0]}]:[];
    });
}

export function fleetOffers(r:Run):Upgrade[] {
    if(r.mode!=='admiral'||r.phase!=='draft')return [];
    const salt=(r.seed^Math.imul(r.depth,0x9e3779b1)^Math.imul(r.path[r.depth-1]+1,0x632be5ab))>>>0;
    const rotate=(pool:Upgrade[],stride:number)=>{
        const start=(Math.floor(hash(salt)*pool.length)+r.rerolls*stride)%Math.max(1,pool.length);
        return [...pool.slice(start),...pool.slice(0,start)];
    };
    const jobs=rotate(fleetPackages.filter(u=>r.fleet.filter(b=>nextUpgrade(b,u.fleetMod!)).length>=2),2);
    const crew=rotate(upgrades.filter(u=>u.recruit&&(!u.rare||r.known.includes(u.id))&&canFit(r.mode,r.fleet,u,r.picks)),1);
    const recruit=offers(r).find(u=>u.recruit)??crew[0];
    return [jobs[0],recruit,jobs[1]??crew.find(u=>u!==recruit)].filter(Boolean);
}

// Preserve the free draft and the original journals' one-upgrade limit.
export function workshop(r:Run):Upgrade[] {return workshopCards(r,false);}

function workshopCards(r:Run,preview:boolean):Upgrade[] {
    const b=r.fleet[0];
    if(!b)return [];
    const forHull=(ids:readonly HullMod[])=>ids.flatMap(id=>nextUpgrade(b,id)??[]);
    if(r.phase==='route')return forHull(r.workshop);
    if(r.phase!=='draft')return [];
    const salt=(r.seed^Math.imul(r.depth,0x4f1bbcdc)^Math.imul(r.path[r.depth-1]+1,0x632be5ab))>>>0;
    const rank=(m:HullMod)=>hash(salt+Math.imul(1+modKinds.indexOf(m),0x9e3779b1));
    const deck=modKinds.filter(m=>m!=='relay'&&(!preview||m!=='deck')).sort((a,b)=>rank(a)-rank(b));
    // The first win teaches the trade between the current battery, defenses
    // and a third system. Redraws cycle past the previous three options.
    if(r.depth===1&&!r.contract){
        const opening:HullMod[]=!preview&&b.utility==='carrier'?['deck','caliber']:['caliber','field'];
        deck.sort((a,b)=>Number(opening[0]===b)-Number(opening[0]===a)||Number(opening[1]===b)-Number(opening[1]===a));
    }
    // Allow players to pursue a pairing rather than hoping for lucky rolls.
    const ready=(id:HullMod)=>!b.mods?.includes(id)&&pairs.some(p=>supportsPair(b,p)&&
        ((p.a===id&&b.mods?.includes(p.b))||(p.b===id&&b.mods?.includes(p.a))));
    deck.sort((a,b)=>Number(ready(b))-Number(ready(a)));
    // After the first pair of upgrades, make room to buy back power headroom.
    if(!preview&&(b.mods?.length??0)>=2&&!b.mods?.includes('dynamo'))deck.sort((a,b)=>Number(b==='dynamo')-Number(a==='dynamo'));
    if(r.remix&&r.depth>1){
        const aim=nextPairMod(b,deck.filter(m=>!!nextUpgrade(b,m)));
        if(aim)deck.sort((a,b)=>Number(b===aim)-Number(a===aim));
    }
    // A client already offers a particular part as payment. Leave space
    // in a signed crew’s first draw for an independent second combination.
    const promised=contractOf(r)?.reward;
    if(r.depth===1&&promised&&!completedJob(r))deck.sort((a,b)=>Number(a===promised)-Number(b===promised));
    const cards=forHull(deck);
    const start=cards.length>3?(3*r.rerolls)%cards.length:0;
    return [...cards.slice(start),...cards.slice(0,start)].slice(0,3);
}

// The radio can be tuned at any wreck. Keep it outside the seeded rolls
// so old voyage journals and redraws still produce their original hands.
export function tuning(r:Run):Upgrade[] {
    if(!r.fleet.length||!(r.phase==='draft'||(r.phase==='route'&&r.workshop.length)))return [];
    const job=nextUpgrade(r.fleet[0],'relay');
    return job?[job]:[];
}

export function redraw(r:Run){
    const next={...r,rerolls:r.rerolls+1},jobs=workshop(r);
    const upgradesChange=workshop(next).some(u=>!jobs.includes(u));
    const refits=offers(next);
    const cost=r.last?.storyChoice?.redraw&&!r.rerolls?0:1;
    return {cost,allowed:r.phase==='draft'&&r.rerolls<2&&r.scrap>=cost&&(refits.length>=2||upgradesChange),
        label:upgradesChange?(refits.length||offers(r).length?'Redraw both':'Redraw upgrades'):'Redraw refits'};
}

// Roll the paid hand separately from salvage. Ship identity follows a promotion,
// and neither opening the yard nor paying for repairs can reroll the cards.
function yardHand(r:Run,lead:boolean):Upgrade[] {
    const b=r.fleet[0],{pick:first,ship}=r.last!.fitted![0];
    let salt=r.seed^Math.imul(r.depth,0x4f1bbcdc)^Math.imul(r.path[r.depth-1]+1,0x632be5ab)^r.rerolls;
    for(const c of b.name)salt=Math.imul(salt^c.charCodeAt(0),0x01000193);
    const rank=(u:Upgrade)=>{
        let n=salt;
        for(const c of u.id)n=Math.imul(n^c.charCodeAt(0),0x01000193);
        return hash(n);
    };
    const roll=(a:Upgrade,b:Upgrade)=>rank(a)-rank(b);
    const jobs=modKinds.flatMap(m=>nextUpgrade(b,m)??[]).sort(roll);
    const pair=jobs.find(u=>!b.mods?.includes(u.mod!)&&pairs.some(p=>supportsPair(b,p)&&
        (p.a===u.mod&&b.mods?.includes(p.b)||p.b===u.mod&&b.mods?.includes(p.a))));
    const refits=upgrades.filter(u=>(!u.recruit||lead)&&(!u.rare||r.known.includes(u.id))&&
        canFit(r.mode,r.fleet,u,r.picks)).sort(roll);
    // Avoid immediately undoing the free fitting when another change fits.
    const installed=ship.name===b.name?Object.keys(first.patch??{}):[];
    const change=refits.find(u=>u.patch&&!installed.some(k=>k in u.patch!)&&
        (!b.mods?.includes('deck')||!u.patch?.utility||u.patch.utility==='carrier')&&
        (!b.mods?.includes('field')||!u.patch?.defense||u.patch.defense==='shield'))??refits.find(u=>!u.recruit);
    const crew=first.mod&&refits.find(u=>u.recruit);
    const pursuit=r.remix&&nextPairMod(b,jobs.map(u=>u.mod!));
    const hand=[(pursuit&&jobs.find(u=>u.mod===pursuit))||pair||jobs[0],change,crew,...jobs,...refits].filter((u):u is Upgrade=>!!u);
    return [...new Set(hand)].slice(0,3);
}

export function secondChoices(r:Run,index:number):Upgrade[] {
    if(r.phase!=='route'||!r.last?.fitted?.length)return [];
    const view=forShip(r,index);
    if(r.edition===2)return r.last.fitted.length===1&&!r.last.fitted[0].pick.fleetMod?yardHand(view,!index):[];
    return [...spares(view),...workshop(view),...tuning(view)].filter(u=>!index||!u.recruit);
}
export const hasSecondPick=(r:Run)=>r.fleet.some((_,i)=>secondChoices(r,i).length>0);
// Original journals draw second fittings from the free hand's leftovers.
export function spares(r:Run):Upgrade[] {
    if(r.phase!=='route')return [];
    return r.spares.flatMap(id=>{
        const u=upgrades.find(item=>item.id===id);
        return u&&canFit(r.mode,r.fleet,u,r.picks)?[u]:[];
    });
}

function install(r:Run,pick:Upgrade,index:number) {
    const before=r.fleet[index];
    if(pick.recruit){
        r.fleet=fit(r.mode,r.fleet,pick,r.edition===2);
        r.armor.push(100);
    }else r.fleet[index]=fit(r.mode,[before],pick,r.edition===2)[0];
    r.picks.push(pick.id);
    // Rebuilt from the order journal. No recipe or derived rating enters the save.
    (r.last!.fitted??=[]).push({before,ship:r.fleet[pick.recruit?r.fleet.length-1:index],pick});
}

function update(r:Run,a:Order,savedJob?:HullMod) {
    check(a&&typeof a==='object'&&!finished(r));
    const chart=r.phase==='route', draft=r.phase==='draft';
    // Only successful journal orders can commit progress. Replaying rederives
    // the payment from the one transition across the target.
    const job=contractOf(r),progress=job&&advanceContract(job,r,a);
    switch(a.type){
        case 'wing':{
            check(chart&&r.edition===2&&int(a.index,r.fleet.length-1)&&int(a.ratio,4));
            r.fleet[a.index]=setWingRatio(r.fleet[a.index],a.ratio);
            break;
        }
        case 'launch':{
            check(chart&&has(formations,a.formation)&&(r.mode==='admiral'||a.formation==='spear'));
            check(int(a.fork,chartSites(r).length-1));
            r.spares=[];r.workshop=[];r.path.push(a.fork);r.formation=a.formation;r.phase='deployed';break;
        }
        case 'abandon':{
            check(r.phase!=='choice');
            r.phase='lost';r.cause='scuttled';break;
        }
        case 'result':{
            check(r.phase==='deployed');
            const target=encounter(r);
            // Older journals can still carry a clock loss on a now untimed fight.
            const limit=target.deadline===undefined?Number.MAX_SAFE_INTEGER:target.deadline*30+1;
            check(int(a.ticks,limit,1)&&Number.isSafeInteger(r.ticks+a.ticks)&&has(reason,a.cause)&&a.cause!=='scuttled');
            check(Array.isArray(a.plates)&&a.plates.length===r.fleet.length&&a.plates.every(hp=>hp===0||int(hp,100,40)));
            if(a.recovery!==undefined)check(r.remix&&r.depth%3!==2&&a.cause==='clear'&&r.fleet.some(b=>b.name===a.recovery));
            if(a.hunterDown!==undefined)check(a.hunterDown===true&&!!target.hunter&&a.cause==='clear');
            const lost=r.fleet.filter((_,i)=>!a.plates[i]).map(s=>s.name);
            r.last={encounter:target,ticks:a.ticks,gains:[],lost,bounty:a.cause==='clear'?salvage(target):0};
            if(a.log!==undefined){
                const log=a.log;
                check(log&&int(log.index,r.fleet.length-1)&&(a.plates[log.index]===0||a.cause==='disarmed')&&a.cause!=='clear'&&
                    Array.isArray(log.rows)&&log.rows.length>=1&&log.rows.length<=6);
                let tick=0;
                for(const row of log.rows){
                    check(row&&int(row.tick,a.ticks,tick)&&INCIDENT_KINDS.includes(row.kind)&&Number.isFinite(row.damage)&&
                        row.damage>0&&row.damage<=1e10&&prefix(row.lost,CRITICAL_PARTS.length,k=>CRITICAL_PARTS.some(id=>id===k)));
                    tick=row.tick;
                }
                r.last.log={ship:r.fleet[log.index],rows:log.rows};
            }
            r.ticks+=a.ticks;r.lost.push(...lost);r.cause=a.cause;
            r.fleet=r.fleet.filter((_,i)=>a.plates[i]>0);
            r.armor=a.plates.filter(Boolean);
            if(a.cause!=='clear'){r.phase='lost';break;}
            check(r.fleet.length>0);
            if(a.recovery){
                r.last.recovery=a.recovery;
                r.last.bounty++;r.scrap++;r.recovered=(r.recovered??0)+1;
            }
            if(a.hunterDown)(r.hunterWins??=[]).push(r.depth);
            const repair=dockRepair(r,r.path[r.depth]);
            if(repair){
                const before=r.armor;
                r.armor=before.map(value=>Math.min(100,value+repair));
                r.last.repairPoints=r.armor.reduce((sum,value,i)=>sum+value-before[i],0);
            }
            r.depth++; r.scrap+=salvage(target); r.rerolls=0;
            if(r.depth===1)learn(r,r.mode==='pilot'?'kite':'procession');
            if(target.kind==='control')learn(r,'sabot');
            if(target.kind==='convoy'||r.edition===2&&r.fleet.some(b=>b.utility==='carrier'))learn(r,'bombers');
            if(r.path[r.depth-1]===1)learn(r,'furnace');
            if(r.depth===3)learn(r,'bell');
            if(r.depth===6){
                learn(r,r.mode==='pilot'?'flint':'shoal');
                if(r.mode==='admiral')learn(r,'gnath');
            }
            if(r.expanded){
                const milestone=r.depth===2?0:r.depth===4?1:r.depth===7?2:-1;
                if(milestone>=0)learn(r,(r.mode==='pilot'?['arc','shrike','pall']:['latch','loom','anchor'])[milestone]);
            }
            r.phase=r.depth===9?'choice':signals[r.depth]?'signal':r.expanded&&hasStory(r.depth)?'story':'draft';
            break;
        }
        case 'repair':
            check((chart||draft)&&int(a.index,r.fleet.length-1)&&r.armor[a.index]<100&&r.scrap>=2);
            r.scrap-=2;r.armor[a.index]=100;break;
        case 'lead':{
            check((chart||draft)&&r.mode==='admiral'&&int(a.index,r.fleet.length-1,1));
            r.fleet.unshift(r.fleet.splice(a.index,1)[0]);r.armor.unshift(r.armor.splice(a.index,1)[0]);break;
        }
        case 'story':{
            check(r.phase==='story'&&r.expanded);
            const choice=storyChoices(r).find(c=>c.id===a.id&&!c.disabled);
            if(!choice)throw Error('Unavailable encounter response.');
            r.scrap+=choice.scrap;
            r.armor=choice.armor.slice();
            if(choice.learn)learn(r,choice.learn);
            r.last!.storyChoice=choice;
            r.phase='draft';break;
        }
        case 'signal':{
            check(r.phase==='signal'&&typeof a.listen==='boolean');
            r.signals.push(a.listen);
            if(a.listen)learn(r,signals[r.depth].pattern);
            else {
                r.scrap+=2;
                // Journal replay recreates the receipt even after repairs or a change of command.
                r.last!.signalArmor=r.armor.map((before,i)=>({name:r.fleet[i].name,before,after:Math.min(100,before+20)}));
                r.armor=r.last!.signalArmor.map(row=>row.after);
            }
            r.phase='draft';break;
        }
        case 'reroll':
            check(redraw(r).allowed);
            r.scrap-=redraw(r).cost;r.rerolls++;break;
        case 'draft':{
            check(draft);
            if(a.id==='scrap'){
                check(a.index===undefined);
                r.scrap+=2;
            }else {
                const index=a.index===undefined?0:a.index;
                const view=forShip(r,index),hand=offers(view),current=workshop(view);
                // Only unindexed legacy journals can request the seven-job preview.
                const legacy=savedJob&&savedJob!=='relay'&&!current.some(u=>u.mod===savedJob)&&
                    (hand.some(u=>u.id===a.id)||enhancements.some(u=>u.id===a.id));
                const jobs=legacy?workshopCards(view,true):current;
                const pick=[...hand,...jobs,...tuning(view)].find(u=>u.id===a.id)??fleetOffers(r).find(u=>u.id===a.id);
                if(!pick)throw Error('That salvage was not recovered.');
                if(pick.recruit||pick.fleetMod)check(a.index===undefined);
                if(pick.fleetMod){
                    const changes=fleetChanges(r,pick);
                    check(changes.length>=2);
                    for(const change of changes)r.fleet[change.index]=change.ship;
                    r.last!.fitted=changes.map(({before,ship})=>({before,ship,pick}));
                    r.picks.push(pick.id);
                    r.spares=[];r.workshop=[];
                }else{
                    r.spares=hand.filter(u=>u!==pick).map(u=>u.id);
                    r.workshop=pick.mod?[]:jobs.map(u=>u.mod!);
                    install(r,pick,index);
                }
            }
            r.phase='route';break;
        }
        case 'buy':{
            check(chart);
            const index=a.index===undefined?0:a.index;
            const pick=secondChoices(r,index).find(u=>u.id===a.id);
            if(!pick||r.scrap<secondPrice(r,pick))throw Error('Spare fitting unavailable.');
            if(pick.recruit)check(a.index===undefined);
            r.scrap-=secondPrice(r,pick);
            install(r,pick,index);r.spares=[];r.workshop=[];break;
        }
        case 'ending':
            check(r.phase==='choice'&&has(endings,a.id)&&endingAvailable(r,a.id));
            learn(r,r.mode==='pilot'?'votive':'vigil');
            r.ending=a.id;r.phase='won';break;
        default:throw Error('Unknown voyage order.');
    }
    if(job&&progress!==undefined){
        if(progress===job.target&&!completedJob(r)){
            check(!!r.last&&r.phase!=='lost');
            const prior=r.fleet;
            r.fleet=contractFleet(prior,job.reward);
            const ships=r.fleet.filter((b,i)=>(b.mods?.length??0)>(prior[i].mods?.length??0)).map(b=>b.name);
            r.last!.paidJob={ships,mod:job.reward};
            r.scrap+=2;
        }
        r.progress=progress;
    }
}

export function readRun(p:Profile,mode:Mode):Run|undefined {
    const t=p.runs[mode];
    if(t===undefined)return;
    const s=starters.find(s=>s.mode===mode&&s.id===t.starter);
    if((t.edition!==undefined&&(t.edition!==2||!t.expanded))||(t.expanded!==undefined&&t.expanded!==true)||!s||!int(t.seed,0xffffffff)||!prefix(t.known,Object.keys(patterns).length,id=>p.patterns.includes(id))||
        (has(patterns,s.id)&&!t.known.includes(s.id))||!Array.isArray(t.orders)||t.orders.length>384)throw Error('Unknown voyage.');
    check(validDeparture(p,s,t.seed,t.edition,t));
    const r:Run={...(t.remix?{remix:true as const,recovered:0}:{}),...(t.veteran?{veteran:true as const}:{}),
        ...(t.contract?{contract:t.contract,progress:0}:{}),expanded:t.expanded,edition:t.edition,starter:s,mode,seed:t.seed,fleet:s.fleet.map(b=>({...b})),armor:s.fleet.map(()=>100),formation:'spear',
        phase:'route',depth:0,scrap:1,rerolls:0,picks:[],spares:[],workshop:[],signals:[],unlocks:[],known:[...t.known],path:[],lost:[],ticks:0,cause:'clear'};
    const job=contractOf(r);
    if(job)r.fleet=contractFleet(r.fleet,job.start);
    // A paid job comes from the hand at the original draft, even after a
    // promotion. Restore that hand before replaying intervening orders.
    for(const [i,a] of t.orders.entries()){
        let savedJob:HullMod|undefined;
        if(!t.edition&&a?.type==='draft'&&a.index===undefined){
            let pick:Order|undefined=a;
            if(!enhancements.some(u=>u.id===a.id))
                pick=t.orders.slice(i+1).find(o=>o?.type==='buy'||o?.type==='launch');
            if((pick?.type==='buy'||pick?.type==='draft')&&pick.index===undefined){
                const id=pick.id;
                savedJob=enhancements.find(u=>u.id===id)?.mod;
            }
        }
        update(r,a,savedJob);
    }
    return r;
}

export function command(p:Profile,mode:Mode,a:Order):Profile {
    const r=readRun(p,mode), t=p.runs[mode];
    if(!r||!t)throw Error('No voyage.');
    // A change of flagship is a selection, not a new roll. Store only the
    // net permutations actually needed for that particular pause.
    let orders=t.orders.concat(a);
    if(a.type==='wing'){
        // A slider is one decision. Keep the last choice per deck until
        // the next non-wing order, regardless of how often it was adjusted.
        update(r,a);
        let base=t.orders.length;
        while(base&&t.orders[base-1].type==='wing')base--;
        orders=t.orders.slice(0,base);
        const prior=readRun({...p,runs:{[mode]:{...t,orders}}},mode)!;
        r.fleet.forEach((ship,index)=>{
            const ratio=wingRatio(ship);
            if(ratio!==wingRatio(prior.fleet[index]))orders.push({type:'wing',index,ratio});
        });
    } else if(a.type==='lead'){
        let base=t.orders.length;
        while(base&&t.orders[base-1].type==='lead')base--;
        const prior=readRun({...p,runs:{[mode]:{...t,orders:t.orders.slice(0,base)}}},mode)!;
        const fleet=prior.fleet;
        update(r,a);
        orders=t.orders.slice(0,base);
        // Ships in the longest already ordered suffix need no promotions.
        let head=r.fleet.length;
        for(let i=fleet.length-1;i>=0&&head;i--)if(fleet[i].name===r.fleet[head-1].name)head--;
        for(const b of r.fleet.slice(0,head).reverse()){
            const index=fleet.findIndex(item=>item.name===b.name);
            if(index>0){
                orders.push({type:'lead',index});fleet.unshift(fleet.splice(index,1)[0]);
            }
        }
    } else update(r,a);
    const next:Profile={...p,last:mode,runs:{...p.runs,[mode]:{...t,orders}},
        patterns:[...new Set([...p.patterns,...r.unlocks])]};
    if(a.type==='result'&&a.cause==='clear')next.cleared++;
    if(completedJob(r)||r.ending){
        const h=honors(p);
        const add=<T extends string>(xs:T[],id:T)=>xs.includes(id)?xs:xs.concat(id);
        const prizes={...h};
        if(completedJob(r))prizes.jobs=add(h.jobs,r.contract!);
        if(r.ending){
            prizes.wins=add(h.wins,r.starter.id);
            if(r.veteran)prizes.veterans=add(h.veterans,r.starter.id);
            if(r.remix){
                const ending=r.ending;
                prizes.broadcasts=[{seed:r.seed,signals:r.signals.slice(),ending},
                    ...h.broadcasts.filter(q=>q.ending!==ending||idForSeed(q.seed)!==idForSeed(r.seed))];
            }else prizes.legacy=add(h.legacy,r.ending);
        }
        next.honors=prizes;
    }
    if(finished(r)){
        if(r.ending){next.victories++;next.endings=[...new Set([...p.endings,r.ending])];}
        else next.defeats++;
        const entry:RecordEntry={...(r.remix?{remix:true as const,signals:r.signals.slice(),recovered:r.recovered}:{}),
            ...(r.contract?{contract:r.contract}:{}),...(completedJob(r)?{contracted:true as const}:{}),
            ...(r.veteran?{veteran:true as const}:{}),starter:r.starter.id,seed:r.seed,cleared:r.depth,ticks:r.ticks,...(r.ending?{ending:r.ending}:{}),cause:r.cause,build:r.picks,losses:r.lost};
        next.records=[entry,...p.records].slice(0,12);
    }
    return next;
}

export function parseProfile(raw:string):Profile {
    check(typeof raw==='string'&&raw.length>0&&raw.length<=160000);
    const p:Profile=JSON.parse(raw);
    check(p&&p.version===1&&p.runs&&typeof p.runs==='object'&&!Array.isArray(p.runs)&&Object.keys(p.runs).every(k=>tracks.includes(k as Mode)));
    check(prefix(p.patterns,Object.keys(patterns).length,id=>has(patterns,id))&&prefix(p.endings,3,id=>has(endings,id)));
    check([p.victories,p.defeats,p.cleared].every(i=>int(i,99999999))&&(p.last===undefined||(tracks.includes(p.last)&&p.runs[p.last])));
    check(Array.isArray(p.records)&&p.records.length<=12);
    const signalLog=(v:unknown):v is boolean[]=>Array.isArray(v)&&v.length<=3&&v.every(x=>typeof x==='boolean');
    if(p.honors!==undefined){
        const h=p.honors;
        check(h&&prefix(h.legacy,3,id=>p.endings.includes(id as Ending))&&prefix(h.wins,starters.length,id=>starters.some(s=>s.id===id))&&
            prefix(h.veterans,starters.length,id=>h.wins.includes(id))&&
            prefix(h.jobs,contracts.length,id=>contracts.some(c=>c.id===id)));
        check(Array.isArray(h.broadcasts)&&h.broadcasts.length<=9&&h.broadcasts.every(q=>q&&int(q.seed,0xffffffff)&&
            has(endings,q.ending)&&p.endings.includes(q.ending)&&signalLog(q.signals)&&q.signals.length===3&&
            (q.ending!=='open'||q.signals.every(Boolean))));
        check(new Set(h.broadcasts.map(q=>idForSeed(q.seed)+q.ending)).size===h.broadcasts.length);
    }
    const names=starters.flatMap(s=>s.fleet.map(b=>b.name)).concat(upgrades.filter(u=>u.recruit).map(u=>u.recruit!.name));
    for(const e of p.records) {
        check(starters.some(s=>s.id===e.starter)&&int(e.seed,0xffffffff)&&int(e.cleared,9)&&int(e.ticks,Number.MAX_SAFE_INTEGER)&&has(reason,e.cause));
        check(validDeparture(p,starters.find(s=>s.id===e.starter)!,e.seed,e.remix?2:undefined,e));
        if(e.remix)check(signalLog(e.signals)&&e.signals.length<=[2,4,7].filter(d=>d<=e.cleared).length&&
            int(e.recovered!,6)&&e.recovered!<=e.cleared&&(!e.ending||e.signals.length===3)&&
            (e.ending!=='open'||e.signals.every(Boolean)));
        check(e.contracted===undefined||e.contracted===true&&!!e.contract&&!!p.honors?.jobs.includes(e.contract));
        check(e.ending!==undefined?has(endings,e.ending)&&e.cleared===9&&e.cause==='clear':e.cause!=='clear');
        // Ranks can repeat across ships. Only a fleet package consumes both picks at a wreck.
        check(Array.isArray(e.build)&&e.build.length<=16&&prefix(e.losses,9,id=>names.includes(id)));
        const packages=e.build.filter(id=>fleetPackages.some(u=>u.id===id));
        if(packages.length)check(starters.some(s=>s.id===e.starter&&s.mode==='admiral')&&e.build.length+packages.length<=16);
        const singles=e.build.filter(id=>!enhancements.some(u=>u.id===id)&&!packages.includes(id));
        check(prefix(singles,16,id=>upgrades.some(u=>u.id===id)));
    }
    for(const m of tracks){
        const run=readRun(p,m);
        if(run)check(run.unlocks.every(id=>p.patterns.includes(id))&&(!run.ending||p.endings.includes(run.ending)));
    }
    return p;
}

// In port the crew salvages the remaining armor and spreads it over the new
// shape. All other modules are rebuilt. A missing powered core costs the ship.
export function sail(r:Run) {
    if(r.phase!=='deployed')throw Error('No deployment.');
    const {world,roots}=buildEncounter(r.mode,r.seed,r.depth,r.path[r.depth],r.fleet,r.formation,endingAvailable(r,'open'),r.expanded,r.edition,r.remix,pursued(r,r.depth));
    const plates=roots.map((id,i)=>{
        const ship=world.ships.find(s=>s.id===id)!;
        const armor=ship.parts.filter(p=>p.kind==='armor');
        if(r.armor[i]<100){
            const {damageTaken,lastHullDamage,hitFlash}=ship;
            for(const p of armor)damagePart(world,ship,p,p.maxHp*(1-r.armor[i]/100));
            Object.assign(ship,{damageTaken,lastHullDamage,hitFlash});
            resolvePower(ship,0);
        }
        return armor.reduce((n,p)=>n+p.maxHp,0);
    });
    if(r.expanded)applyCondition(world,encounter(r),r.seed,r.depth,r.path[r.depth]);
    refreshSensors(world);
    startRecorder(world,roots);
    const recovery=r.remix?cacheAt(world,roots,r.seed,r.depth,r.path[r.depth]):undefined;
    return {world,roots,plates,site:encounter(r),mode:r.mode,recovery};
}
export type Deployment=ReturnType<typeof sail>;

// A ship can split along the bus with the reactor in the smaller section.
// Keep one command and one repair bill per original ship. Stay aboard the
// main body until it goes dark, then follow the largest working section.
export function commandSection(world:World,root:string):Ship|undefined {
    let survivor:Ship|undefined;
    for(const s of world.ships){
        if(s.root!==root||s.neutral||s.team!==0||s.sortie||!s.parts.length)continue;
        if(!(s.morphology?s.cap.brains:s.cap.generation>0||s.cap.stored>0))continue;
        if(!(s.cap.engines||s.cap.armed||combatPower(s)>0))continue;
        if(s.id===root)return s;
        if(!survivor||s.cap.mass>survivor.cap.mass)survivor=s;
    }
    return survivor;
}
export function endTick(d:Deployment) {
    const w=d.world;
    updateRecovery(w,d.roots,d.recovery);
    finishEncounter(w,d.site);
    // Auxiliary craft, courier and Lastlight are never replacement flagships.
    let command:Ship|undefined;
    for(const id of d.roots){
        const survivor=commandSection(w,id);
        if(!survivor)sealIncidents(w,id);
        else {recordPeak(w,survivor);command??=survivor;}
    }
    if(command)return command;
    if(!w.ended||w.winner===0)event(w,'system','No command ship remains.',0);
    w.ended=true;w.winner=1;
    if(w.objective)w.objective.outcome='failure';
}
export function receipt(d:Deployment):Battle {
    const w=d.world;
    if(!w.ended||!w.tick)throw Error('Battle in progress.');
    const plates=d.roots.map((id,i)=>{
        if(!commandSection(w,id))return 0;
        if(!d.plates[i])return 100;
        let hp=0;
        for(const s of w.ships)if(s.root===id)for(const p of s.parts)if(p.kind==='armor')hp+=Math.max(0,p.hp);
        return Math.min(100,Math.max(40,Math.round(100*hp/d.plates[i])));
    });
    // A vault destroyed on the last tick still counts as a cargo loss.
    const o=w.objective;
    const missedBeacon=o?.kind==='extract'&&o.deadline!==undefined&&w.time>=o.deadline&&
        w.ships.some(s=>s.root===o.targetRoot&&s.parts.some(p=>p.id===o.payloadId&&p.hp>0));
    const cause:Cause=w.winner===0&&plates.some(Boolean)?'clear':!plates.some(Boolean)?d.mode==='pilot'?'adrift':'lost':
        d.site.kind==='survive'?'tender':d.site.kind==='control'?'relay':
        d.site.kind==='convoy'?(missedBeacon?'clock':'cargo'):
        !w.ships.some(s=>s.team===0&&combatPower(s)>0)?'disarmed':d.mode==='pilot'?'adrift':'lost';
    let log:LossLog|undefined;
    if(cause!=='clear')for(const [index,root] of d.roots.entries()){
        if(plates[index]&&cause!=='disarmed')continue;
        const rows=finalIncidents(w,root);
        if(rows.length&&(!log||rows[rows.length-1].tick>log.rows[log.rows.length-1].tick))log={index,rows};
    }
    return {type:'result',ticks:w.tick,plates,cause,
        ...(cause==='clear'&&hunterDisabled(w,d.site)?{hunterDown:true as const}:{}),
        ...(cause==='clear'&&d.recovery?.collectedBy?{recovery:d.recovery.collectedBy}:{}),...(log?{log}:{})};
}
