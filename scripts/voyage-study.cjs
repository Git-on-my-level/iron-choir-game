#!/usr/bin/env node
'use strict';
// Natural progression benchmark. Each seed gets a fresh profile. Run after npm run build.
const fs = require('node:fs');
const {parseArgs} = require('node:util');
const {sourceHash,sha256} = require('./fingerprint.cjs');

const usage = `node scripts/voyage-study.cjs --mode pilot --starter tern --seeds 42,7104,4488 --strategy safe
  --mode       pilot (default) or admiral
  --starter    berth key (default tern or watch)
  --upgrades   prefer one workshop upgrade per wreck and buy useful refits with spare scrap
  --archive    start with the full collection for a separate unlocked-build survey
  --direct     Admiral only. Issue a small set of group orders using current reports
  --seeds      comma-separated unsigned 32-bit integers (default 42)
  --strategy   safe, brave or mix (default safe)
Writes JSON to stdout. A legitimate defeat is a completed study run.`;

function options(args) {
    const {values:v}=parseArgs({args,options:{
        mode:{type:'string',default:'pilot'}, starter:{type:'string'},
        seeds:{type:'string',default:'42'}, strategy:{type:'string',default:'safe'},
        upgrades:{type:'boolean',default:false},archive:{type:'boolean',default:false},direct:{type:'boolean',default:false},help:{type:'boolean',short:'h'}
    }});
    if(v.help)return;
    if(!['pilot','admiral'].includes(v.mode)||!['safe','brave','mix'].includes(v.strategy))throw Error(usage);
    const seeds=v.seeds.split(',').map(x=>{
        if(!/^\d+$/.test(x)||Number(x)>0xffffffff)throw Error('Invalid voyage seed '+JSON.stringify(x));
        return Number(x);
    });
    if(new Set(seeds).size!==seeds.length)throw Error('Repeated seeds would double-count identical runs.');
    if(v.direct&&v.mode!=='admiral')throw Error('--direct requires Admiral mode');
    return {mode:v.mode,starter:v.starter??(v.mode==='pilot'?'tern':'watch'),strategy:v.strategy,seeds,upgrades:v.upgrades,archive:v.archive,direct:v.direct};
}

const settings=options(process.argv.slice(2));
if(!settings){console.log(usage);process.exit(0);}
const build=require('../dist/build.json');
if(build.sourceHash!==sourceHash())throw Error('Build the current source before running the study.');
const {starters}=require('../dist/modules/core/voyage-fits');
const {encounters}=require('../dist/modules/core/voyage-encounters');
const {guardianIntegrity}=require('../dist/modules/core/voyage-encounters');
const {freshProfile,startRun,command,readRun,parseProfile,sail,endTick,receipt,offers,workshop,spares,secondPrice,finished,endingAvailable,patterns,commandSection}=require('../dist/modules/core/voyage');
const {step}=require('../dist/modules/core/simulation');
const {issue}=require('../dist/modules/core/permissions');
const {contactsForActor}=require('../dist/modules/core/observation');
const {pilotSkills,pilotLoadout}=require('../dist/modules/core/abilities');
const {assertWorld}=require('../dist/modules/core/invariants');
const {DT,hash}=require('../dist/modules/core/math');
const {mode,starter,strategy,seeds}=settings;
if(!starters.some(s=>s.id===starter&&s.mode===mode)||(!settings.archive&&Object.hasOwn(patterns,starter)))
    throw Error('Choose an unlocked '+mode+' starter for a fresh profile.\n'+usage);

const seconds=ticks=>Number((ticks*DT).toFixed(3));
const contacts=w=>contactsForActor(w,w.actors.find(a=>a.id==='player'))
    .filter(c=>!c.neutral&&c.team!==0&&w.time-c.seen<=.5);

// Give a few deliberate fleet orders, then let them run. Only use positions
// and capabilities the commander can inspect. Don't tie escorts to a dead mark.
function directFleet(d,order,runners,previous) {
    const {world:w,roots,site}=d;
    const group=roots.map(id=>commandSection(w,id)).filter(s=>s&&!runners.has(s.root)&&
        s.cap.engines&&(s.cap.armed||s.cap.hangars));
    if(!group.length)return;
    const center=w.objective?.point??group[0];
    const distance=c=>Math.hypot(c.x-center.x,c.y-center.y);
    const visible=contacts(w).filter(c=>c.assessment!=='unarmed').sort((a,b)=>distance(a)-distance(b));
    const target=visible.find(c=>site.target&&c.name===site.target)??visible[0];
    if(!target)return;
    const ring=site.kind==='control';
    const focus=target.id;
    if(previous.focus!==focus){
        order({type:'target',ships:group.map(s=>s.id),target:focus,focus:target.snapshot?.organic?'brain':'center'});
        previous.focus=focus;
    }
    // Leave two ships on the capture stations and carriers behind the screen.
    const team=group.filter(s=>!s.cap.hangars&&(!ring||!roots.slice(0,2).includes(s.root)));
    const kind=w.time<30?'engage':w.time<60?'flank':'strike';
    if(team.length&&previous.order!==kind+focus){
        const mission={kind,target:focus};
        if(kind==='flank')mission.side=-1;
        order({type:'mission',ships:team.map(s=>s.id),mission});
        previous.order=kind+focus;
    }
}

// Emergency drive is useful only for a closing threat ahead. Predict the
// closest pass for the next 1.5 seconds from current reports, including
// lateral drift. Ignore parallel traffic and contacts already falling behind.
function closingAhead(s,o) {
    const x=o.x-s.x,y=o.y-s.y;
    const vx=s.vx-(o.vx??0),vy=s.vy-(o.vy??0);
    const speed2=vx*vx+vy*vy;
    const along=x*Math.cos(s.angle)+y*Math.sin(s.angle);
    if(speed2<25*25||along<.6*Math.hypot(x,y))return false;
    const t=Math.min(1.5,(x*vx+y*vy)/speed2);
    return t>0&&Math.hypot(x-vx*t,y-vy*t)<s.radius+o.radius+25;
}

// A human can see the same marker and order a focus. Leave helm and fire
// control to the stock captains. The pilot proxy checks fitted skills at 5 Hz.
function play(d) {
    const {world:w,roots,site}=d;
    const orders=[];
    function order(request) {
        const r=issue(w,'player',request);
        if(!r.ok||r.rejected.length)throw Error(JSON.stringify(r));
        orders.push({tick:w.tick,...request});
    }
    assertWorld(w);
    const mark=site.target&&contacts(w).find(c=>c.name===site.target);
    const runners=new Set(),previous={};
    if(mark&&!settings.direct)order({type:'target',target:mark.id,focus:mark.snapshot?.organic?'brain':undefined,ships:roots});
    if(w.objective?.beacon&&mode==='admiral'){
        // Detach the fastest pair through opposite lanes while the rest pin
        // the guardian. Use only starting positions and our own drive ratings.
        const fleet=roots.map(id=>w.ships.find(s=>s.id===id));
        const pair=fleet.sort((a,b)=>b.cap.acceleration-a.cap.acceleration).slice(0,2).sort((a,b)=>a.y-b.y);
        if(pair.length===2)for(const [i,ship] of pair.entries()){
            runners.add(ship.id);
            const point={x:w.objective.point.x,y:w.objective.point.y+(i?160:-160)};
            order({type:'mission',ships:[ship.id],mission:{kind:'move',point}});
        }
    }
    const limit=Math.round(site.deadline/DT),guardian=[];
    let low=1;
    const gate=site.kind==='guardian';
    while(!w.ended&&w.tick<limit){
        if(settings.direct&&w.tick%300===0)directFleet(d,order,runners,previous);
        const pilot=mode==='pilot'&&w.tick%6===0&&commandSection(w,roots[0]);
        if(pilot){
            const [drive,skill]=pilotSkills(w,pilot);
            const reports=contacts(w);
            if(drive.id==='reverse'&&!drive.blocked&&!drive.remaining&&reports.some(c=>closingAhead(pilot,c)))
                order({type:'ability',ability:drive.id,ships:[pilot.id]});
            if(!skill.blocked&&!skill.remaining){
                const tracks=reports.filter(c=>c.assessment==='armed');
                const aligned=tracks.some(c=>{
                    const dx=c.x-pilot.x,dy=c.y-pilot.y,cos=Math.cos(pilot.angle),sin=Math.sin(pilot.angle);
                    const ahead=dx*cos+dy*sin;
                    return ahead>0&&ahead<skill.range&&Math.abs(dy*cos-dx*sin)<c.radius*.55;
                });
                if(skill.id==='scramble'?tracks.length:aligned)
                    order({type:'ability',ability:skill.id,ships:[pilot.id]});
            }
        }
        step(w);
        endTick(d);
        if(gate){
            low=Math.min(low,guardianIntegrity(w));
            if(w.ended||w.tick%300===0)guardian.push({seconds:seconds(w.tick),low:Number(low.toFixed(3)),
                hull:Number(guardianIntegrity(w).toFixed(3)),armaments:w.ships.filter(s=>s.root==='r1').reduce((n,s)=>n+s.cap.armed,0)});
        }
    }
    if(!w.ended)throw Error('Missing deadline resolution at '+site.id+' seed '+w.seed);
    assertWorld(w);
    const o=w.objective;
    return {orders,guardian:gate?guardian:undefined,battleSeed:w.seed,shots:w.metrics.shots,collisions:w.metrics.collisions,
        progress:o?.progress,contested:o?.contested,transmitter:o?.beacon?{arrived:o.arrived,required:o.required}:undefined,
        survivors:contacts(w).filter(c=>c.assessment!=='unarmed').map(c=>({
            name:c.name,guns:c.armedEstimate,x:Math.round(c.x),y:Math.round(c.y)})),
        captains:roots.map(id=>{
            const ship=commandSection(w,id);
            return {id,reason:ship?.trace,guns:ship?.cap.armed,engines:ship?.cap.engines};
        })};
}

// A consistent yard policy isolates route risk. Recruits take priority,
// then armor and useful firing or repair hardware. Never inspect a future hand.
function value(card) {
    if(card.recruit)return 100;
    const priority=['double','prow','motes','ballast','rail','glass','repair','lance','beam','citadel','choir','bombers','keel'];
    const i=priority.indexOf(card.id);
    if(i>=0)return 90-i;
    return card.group==='armor'?65:card.group==='drive'?40:card.rare?45:25;
}

const {upgradePriority,summarize}=require('./voyage-workshop.cjs');

function voyage(seed) {
    const initial=freshProfile();
    if(settings.archive)initial.patterns=Object.keys(patterns);
    let profile=startRun(initial,starter,seed),r=readRun(profile,mode);
    const sites=[];
    function act(a) {
        profile=command(profile,mode,a);
        r=readRun(profile,mode);
    }
    while(!finished(r)){
        if(r.phase!=='route'||sites.length>=9)throw Error('Unexpected route state '+r.phase);
        const repairs=[];
        while(r.scrap>=2&&Math.min(...r.armor)<90){
            const index=r.armor.indexOf(Math.min(...r.armor));
            repairs.push({name:r.fleet[index].name,from:r.armor[index]});
            act({type:'repair',index});
        }
        const forks=encounters(mode,seed,r.depth);
        const brave=strategy==='brave'||(strategy==='mix'&&hash(seed+1009*r.depth)<.5);
        const fork=forks.length===1?0:Number(brave);
        const formation=mode==='pilot'?'spear':r.fleet[0].utility==='carrier'?'screen':'line';
        act({type:'launch',fork,formation});
        const d=sail(r),e=d.site;
        const entry={depth:r.depth,zone:e.zone,id:e.id,title:e.title,kind:e.kind,risk:e.risk,
            loadout:mode==='pilot'?pilotLoadout(r.fleet[0]).map(({id,name})=>({id,name})):undefined,
            fork,formation,deadline:e.deadline,repairs,scrap:r.scrap,
            fleet:r.fleet.map((s,i)=>({name:s.name,hull:s.hull,weapon:s.weapon,mods:s.mods??[],armor:r.armor[i]})),
            ...play(d)};
        const result=receipt(d);
        act(result);
        Object.assign(entry,{ticks:result.ticks,seconds:seconds(result.ticks),cause:result.cause,
            won:result.cause==='clear',armorAfter:result.plates,losses:r.last.lost,bounty:r.last.bounty,lossLog:result.log});
        if(r.phase==='signal'){
            entry.listen=strategy==='brave'||(strategy==='mix'&&Math.min(...r.armor)>=80);
            act({type:'signal',listen:entry.listen});
        }
        if(r.phase==='draft'){
            entry.hands=[];entry.workshops=[];
            for(;;){
                const hand=offers(r),jobs=workshop(r);
                entry.hands.push(hand.map(c=>c.id));
                entry.workshops.push(jobs.map(c=>c.id));
                if(settings.upgrades&&jobs.length){
                    const priority=upgradePriority(r);
                    const job=jobs.sort((a,b)=>priority.indexOf(a.mod)-priority.indexOf(b.mod))[0];
                    entry.lane='upgrade';entry.pick=job.id;
                    act({type:'draft',id:job.id});
                    const lead=r.fleet[0];
                    entry.upgrade={depth:entry.depth,ship:lead.name,id:job.id,mod:job.mod,
                        rank:lead.mods.filter(m=>m===job.mod).length};
                    break;
                }
                const best=hand.sort((a,b)=>value(b)-value(a))[0];
                if((!best||value(best)<50)&&r.rerolls<2&&r.scrap>=3&&offers({...r,rerolls:r.rerolls+1}).length>=2){
                    act({type:'reroll'});
                    continue;
                }
                entry.pick=best&&value(best)>=40?best.id:'scrap';
                entry.lane=entry.pick==='scrap'?'scrap':'refit';
                act({type:'draft',id:entry.pick});
                break;
            }
        }
        const reserve=settings.upgrades&&r.armor.some(h=>h<90)?2:0;
        if(strategy==='mix'||settings.upgrades){
            const buy=spares(r).sort((a,b)=>value(b)-value(a))[0];
            if(buy&&value(buy)>=50&&r.scrap>=secondPrice(r,buy)+(buy.recruit?0:reserve)){
                entry.buy=buy.id;entry.price=secondPrice(r,buy);act({type:'buy',id:buy.id});
            }
        }
        if(r.phase==='choice')act({type:'ending',id:endingAvailable(r,'open')?'open':strategy==='safe'?'warn':'sever'});
        entry.scrapAfter=r.scrap;
        sites.push(entry);
    }
    const record=parseProfile(JSON.stringify(profile)).records[0];
    return {...record,won:r.phase==='won',seconds:seconds(r.ticks),unlocks:r.unlocks,...summarize(sites),sites};
}

const runs=seeds.map(voyage);
const sum=f=>runs.reduce((n,r)=>n+f(r),0);
const victories=sum(r=>Number(r.won));
const totalTicks=sum(r=>r.ticks);
const bySite={};
for(const r of runs)for(const e of r.sites){
    const t=bySite[e.id]??={attempts:0,wins:0,ticks:0,defeats:{}};
    t.attempts++;t.ticks+=e.ticks;
    if(e.won)t.wins++;
    else t.defeats[e.cause]=(t.defeats[e.cause]??0)+1;
}
const report={build,runtime:process.version,studyHash:sha256(fs.readFileSync(__filename)),settings,
    method:{
        route:(settings.archive?'Full collection fixture. ':'Fresh profile per seed. ')+'Safe takes the first fork and salvages signals. Brave takes the second fork and listens. Mix uses seeded forks and listens at 80% minimum armor.',
        captain:settings.direct?'Admiral group focus on marked or nearest contact. Engage, flank after 30s and strike after 60s. Leave two at relays and keep carriers back. Send two ships to a revealed transmitter.':
            'Stock navigation and starting objective orders. Focus the advertised target when observed. Admiral sends the two quickest ships to a revealed transmitter. Pilot uses fitted reverse for a projected collision ahead, fires on aligned armed reports or scrambles a ready deck. No manual steering.',
        yard:'Repair lowest armor below 90% first. Prefer recruits, armor and selected systems. Reroll low-ranked hands with spare scrap. Mix can buy another fitting.',
        workshop:settings.upgrades?'Take one visible upgrade per wreck. Prioritize power near capacity, pairs, repair below 80%, then flight control or guns. Hire survivors before reserving scrap for repairs.':'Refit-only control.',
        timing:'Simulated combat only. Ideal speed estimates exclude menus, pauses and performance limits. Defeats end early. These are proxy runs, not human playtests.'
    },
    totals:{voyages:runs.length,victories,defeats:runs.length-victories,battles:sum(r=>r.sites.length),
        cleared:sum(r=>r.cleared),losses:sum(r=>r.losses.length),ticks:totalTicks,seconds:seconds(totalTicks),
        meanWinningMinutes:victories?Object.fromEntries([1,2].map(speed=>[speed+'x',Number((sum(r=>r.won?r.ticks:0)*DT/(60*speed*victories)).toFixed(2))])):null},
    bySite,runs};
process.stdout.write(JSON.stringify(report,null,2)+'\n');
