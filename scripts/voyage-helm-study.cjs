#!/usr/bin/env node
'use strict';
// Run after npm run build. The live web helm generates every movement request.
// Only own ships, fresh reports and the public chart enter the steering policy.
const fs=require('node:fs');
const {parseArgs}=require('node:util');
const {sourceHash,sha256}=require('./fingerprint.cjs');

const usage=`node scripts/voyage-helm-study.cjs --starter tern --seeds 42,7104,4488 --strategy safe
  --starter berth key     --strategy safe | brave | mix
  --job 1, 2 or 3 selects an offered contract by position. Omit to fly independent.
  --veteran add a hunter who pursues until disabled or the sector ends
  --upgrades   prefer one workshop upgrade per wreck and buy useful refits with spare scrap
  --archive start with all patterns to test an earned ship
  --skirmish strafe across the contact and preserve the starting battery and flight deck
  --battery fly for the shorter bank, intercept guide and weapon windup, keep the starting weapons and utility
  --seeds 1 to 12 distinct unsigned 32-bit integers (default 42)
  --max-seconds total wall limit, 1 to 3600 (default 600)
JSON on stdout. Defeats finish normally. Incomplete studies exit nonzero.
Open battles still unresolved after 300 simulated seconds are incomplete.`;
const {values:args}=parseArgs({options:{
    starter:{type:'string',default:'tern'},seeds:{type:'string',default:'42'},
    strategy:{type:'string',default:'safe'},'max-seconds':{type:'string',default:'600'},
    job:{type:'string'},veteran:{type:'boolean',default:false},upgrades:{type:'boolean',default:false},archive:{type:'boolean',default:false},skirmish:{type:'boolean',default:false},
    battery:{type:'boolean',default:false},help:{type:'boolean',short:'h'}
}});
if(args.help){console.log(usage);process.exit(0);}
const {starter,strategy}=args;
const seeds=args.seeds.split(',').map(s=>/^\d+$/.test(s)?Number(s):NaN);
const maxSeconds=Number(args['max-seconds']);
if(args.job!==undefined&&!/^[123]$/.test(args.job)||args.skirmish&&args.battery||!['safe','brave','mix'].includes(strategy)||
    seeds.length>12||new Set(seeds).size!==seeds.length||seeds.some(n=>!Number.isInteger(n)||n>0xffffffff)||
    !Number.isInteger(maxSeconds)||maxSeconds<1||maxSeconds>3600)throw Error(usage);
const build=require('../dist/build.json');
if(build.sourceHash!==sourceHash())throw Error('Build the current source before running the study.');
const {freshProfile,startRun,chartSites,readRun,command,sail,endTick,receipt,finished,offers,workshop,secondChoices,secondPrice,endingAvailable,parseProfile,patterns,commandSection}=require('../dist/modules/core/voyage');
const {starters}=require('../dist/modules/core/voyage-fits');
if(!starters.some(s=>s.id===starter&&s.mode==='pilot')||(!args.archive&&Object.hasOwn(patterns,starter)))throw Error(usage);
const {guardianIntegrity}=require('../dist/modules/core/voyage-encounters');
const {storyChoices}=require('../dist/modules/core/voyage-stories');
const {burstSide,helm,pilotTracks}=require('../dist/modules/web/pilot');
const {step,weaponRange}=require('../dist/modules/core/simulation');
const {issue,winningIntent}=require('../dist/modules/core/permissions');
const {pilotSkills,pilotLoadout}=require('../dist/modules/core/abilities');
const {readBatteries}=require('../dist/modules/web/voyage-battery');
const {interceptPoint}=require('../dist/modules/core/fire-control');
const {assertWorld}=require('../dist/modules/core/invariants');
const {clamp,DT,dist,hash,normAngle,pointSegment,rotate}=require('../dist/modules/core/math');
const mode='pilot',cadence=3;
const seconds=ticks=>Number((ticks*DT).toFixed(3));
const expires=performance.now()+maxSeconds*1000;
const ready=a=>!a.blocked&&!a.remaining;

// Keep a moving contact until a substantially closer threat appears. For rescue
// missions, distance to the protected ship matters more than distance to us.
function choose(tracks,s,escort,mark,last) {
    const score=c=>(mark&&c.name===mark?-10000:0)+(c.assessment==='unarmed'?5000:0)
        +dist(c,s)*.4+dist(c,escort||s)*.6-(c.id===last?180:0)-Math.min(c.radius,180);
    return tracks.reduce((best,c)=>!best||score(c)<score(best)?c:best,undefined);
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

function steer(s,target,tracks,escort,objective,rocks,flank,skills,time) {
    const keys=new Set();
    const a=Math.max(.1,s.cap.acceleration);
    const [drive,second]=skills;
    const range=target?dist(s,target):Infinity;
    // The HUD's heavy round travels faster than a normal rail shot. Use
    // reported velocity for a short lead, without predicting the enemy's plan.
    const lead=target?Math.min(1.25,range/1120):0;
    const banks=args.battery?readBatteries(s,time):[];
    const charging=banks.some(b=>b.lamps.some(l=>l.state==='charging'));
    const aim=args.battery&&target?(second.speed&&ready(second)?interceptPoint(s,target,second.speed,second.range/second.speed):target):
        target?{x:target.x+target.vx*lead,y:target.y+target.vy*lead}:objective?.point||s;
    const bearing=Math.atan2(aim.y-s.y,aim.x-s.x);
    const stopYaw=s.omega*Math.abs(s.omega)/(2*Math.max(.001,s.cap.turn));
    const error=normAngle(bearing-s.angle-stopYaw);
    if(Math.abs(error)>.012)keys.add(error>0?'d':'a');

    const local=p=>rotate(p.x-s.x,p.y-s.y,-s.angle);
    const sight=local(aim);
    const clear=!rocks.some(r=>pointSegment(r,s,aim)<r.radius);
    const secondReady=target&&ready(second)&&(second.id==='scramble'||
        clear&&sight.x>0&&sight.x<second.range&&Math.abs(sight.y)<Math.max(9,target.radius*.48));

    // Station on the home side of the capture ring. Leave the courier its
    // center lane. Elsewhere, close to useful range and match some drift.
    let goal=s,follow={x:0,y:0};
    if(objective?.kind==='rendezvous'){
        goal=objective.point;
    }else if(objective?.kind==='control'){
        goal={x:objective.point.x-objective.radius*.54,y:objective.point.y};
    }else if(escort&&objective.kind==='extract'){
        goal={x:Math.min(objective.point.x,escort.x+480),y:escort.y+flank*(s.radius+escort.radius+65)};
        follow={x:escort.vx,y:escort.vy};
    }else if(target){
        // Compare the original standoff plan with a pilot who closes far
        // enough to use both banks and leaves a margin for target motion.
        const desired=args.battery?Math.min(860,Math.min(...banks.map(b=>b.meters),weaponRange(s))*.59):
            args.skirmish?(s.cap.hangars?955:Math.min(950,weaponRange(s)*.8)):Math.min(650,weaponRange(s)*.76);
        const span=Math.max(s.radius+target.radius+125,desired);
        const u=(range-span)/Math.max(1,range);
        goal={x:s.x+(target.x-s.x)*u,y:s.y+(target.y-s.y)*u};
        follow={x:target.vx*.55,y:target.vy*.55};
        if((args.skirmish||args.battery&&!charging)&&!escort&&range<span*1.65) {
            // Cross the incoming line of fire while keeping the bow on the
            // current bearing. Faster ships can sustain a larger lateral drift.
            const lateral=flank*Math.min(130,Math.sqrt(span*a*.18),span*.21);
            follow.x-=Math.sin(bearing)*lateral;
            follow.y+=Math.cos(bearing)*lateral;
        }
        if(escort){
            goal.x=clamp(goal.x,escort.x+240,escort.x+940);
            goal.y=clamp(goal.y,escort.y-310,escort.y+310);
        }
    }
    const delta=local(goal),v=rotate(s.vx,s.vy,-s.angle),drift=rotate(follow.x,follow.y,-s.angle);
    // Reserve room to brake on the weaker reverse and strafe axes. Clip
    // closing rates when a reported hull, protected ship or rock is in the way.
    const approach=(d,acc)=>Math.sign(d)*Math.min(Math.abs(d)*.95,Math.sqrt(1.35*acc*Math.abs(d)),245);
    let x=approach(delta.x,a*.78)+drift.x, y=approach(delta.y,a*.4)+drift.y;
    let avoiding=false,collision=false;
    for(const o of [...rocks,...tracks,...(escort?[escort]:[])]){
        const q=local(o),len=Math.max(1,Math.hypot(q.x,q.y));
        if(closingAhead(s,o))collision=true;
        const gap=len-o.radius-s.radius-34;
        if(gap>420)continue;
        const other=rotate(o.vx||0,o.vy||0,-s.angle);
        const nx=q.x/len,ny=q.y/len;
        const relative=(x-other.x)*nx+(y-other.y)*ny;
        const safe=gap<0?Math.max(-100,gap*2):Math.sqrt(gap*a*.7);
        if(relative<=safe)continue;
        x-=(relative-safe)*nx;
        y-=(relative-safe)*ny;
        avoiding=true;
    }
    const dx=x-v.x,dy=y-v.y;
    // Shift cancels a drive. Let a committed stop or breach finish its
    // braking phase. Cut a slide once the requested lateral drift is reached.
    const reverse=drive.id==='reverse'&&ready(drive)&&collision;
    const reversing=drive.id==='reverse'&&drive.active;
    let brake=Math.hypot(v.x,v.y)>10 && (Math.hypot(x,y)<10||
        drive.active&&dx<-a*.12||avoiding&&v.x*dx+v.y*dy<0&&Math.hypot(dx,dy)>45);
    if(reversing)brake=!collision&&v.x<Math.min(-40,x);
    else if(drive.active&&drive.id==='slide')brake=!collision&&Math.abs(v.y)>Math.max(100,Math.abs(y)+20);
    else if(drive.active&&(drive.id!=='boost'||s.boostSide))brake=false;
    if(!reverse&&brake)keys.add('shift');
    else {
        if(!reverse&&!reversing&&Math.abs(dx)>Math.max(5,a*.055))keys.add(dx>0?'w':'s');
        if(Math.abs(dy)>Math.max(3,a*.025))keys.add(dy>0?'e':'q');
    }
    // Short bursts are cut with the real brake. No synthetic velocity changes.
    const boost=drive.id==='boost'&&ready(drive)&&keys.has('w')&&!avoiding&&dx>Math.max(72,a*.55)&&
        delta.x>250&&Math.abs(delta.y)<delta.x*.65;
    const dodge=drive.id==='boost'&&ready(drive)&&collision;
    if(dodge||boost){
        keys.delete('q');keys.delete('e');
        if(dodge){
            keys.delete('shift');keys.delete('w');
            keys.add((dy||flank)>0?'e':'q');
        }
    }
    let first=boost||dodge||reverse?drive.id:undefined;
    if(ready(drive)){
        // Estimate distance for 1.4 s at 6× thrust and then a 12× counter-burn.
        // Leave a clear lane for the entire hull, including existing drift.
        const runway=9*a+Math.max(0,v.x)*2.2;
        if(drive.id==='breach'&&keys.has('w')&&!avoiding&&!collision&&delta.x>runway&&
            Math.abs(delta.y)<delta.x*.2&&Math.abs(v.y)<40&&
            !rocks.some(r=>pointSegment(r,s,goal)<r.radius+s.radius+25))first=drive.id;
        if(drive.id==='brake'&&Math.hypot(v.x,v.y)>50&&
            (collision||brake||target&&range<weaponRange(s)&&dx< -45))first=drive.id;
        const pivot=drive.id==='pivot'&&target&&Math.abs(normAngle(bearing-s.angle))>2.25;
        const slide=drive.id==='slide'&&(collision||target&&range<weaponRange(s)*1.2&&Math.abs(dy)>45);
        if(pivot||slide){
            keys.delete('q');keys.delete('e');
            keys.add((pivot?normAngle(bearing-s.angle):dy||flank)>0?'e':'q');
            first=drive.id;
        }
        if(first)keys.delete('shift');
    }
    return {keys,first,second:secondReady?second.id:undefined,avoiding};
}

function fly(d,entry) {
    const {world:w,site,roots}=d;
    const flagship=()=>commandSection(w,roots[0]);
    const flank=Math.sign(flagship().y)||1;
    const stats=entry.controls={decisions:0,manualTicks:0,coastTicks:0,avoidanceDecisions:0,
        keyTicks:{w:0,a:0,s:0,d:0,q:0,e:0,shift:0},changes:0,focus:0,
        boost:0,reverse:0,breach:0,slide:0,pivot:0,brake:0,salvo:0,scramble:0,barrage:0};
    entry.orders=[];
    let held=new Set(),last,aboard=roots[0];
    function order(s,request) {
        const r=issue(w,'player',{...request,ships:[s.id]});
        if(!r.ok||r.rejected.length)throw Error(JSON.stringify({tick:w.tick,request,r}));
        if(request.type!=='manual')entry.orders.push({tick:w.tick,ship:s.id,...request});
    }
    assertWorld(w);
    const limit=Math.ceil((site.deadline??300)/DT);
    while(!w.ended&&w.tick<limit){
        if(performance.now()>=expires)break;
        const s=flagship();
        if(!s)throw Error('Flagship no longer selectable before voyage termination');
        if(aboard!==s.id){
            aboard=s.id;last=undefined;
            (entry.transfers??=[]).push({tick:w.tick,section:aboard});
        }
        if(w.tick%cadence===0) {
            const tracks=pilotTracks(w,s);
            const escort=w.objective?.targetRoot&&w.ships.find(b=>b.team===0&&b.root===w.objective.targetRoot&&b.parts.length);
            const target=choose(tracks,s,escort,site.target,last);
            if(target&&target.id!==last){
                order(s,{type:'target',target:target.id,focus:target.snapshot?.organic?'brain':undefined,note:'Pilot priority'});
                last=target.id;stats.focus++;
            }
            const rocks=w.terrain.filter(t=>t.kind==='asteroid'&&(t.hp??1)>0);
            const plan=steer(s,target,tracks,escort,w.objective,rocks,flank,pilotSkills(w,s),w.time);
            stats.decisions++;
            if(plan.avoiding)stats.avoidanceDecisions++;
            if(held.size!==plan.keys.size||[...held].some(k=>!plan.keys.has(k))){
                stats.changes++;
                entry.orders.push({tick:w.tick,type:'keys',keys:[...plan.keys]});
            }
            held=plan.keys;
            for(const ability of [plan.first,plan.second])if(ability){
                const side=['boost','slide','pivot'].includes(ability)?burstSide(held):undefined;
                order(s,{type:'ability',ability,...(side?{boostSide:side}:{})});stats[ability]++;
            }
        }
        order(s,{type:'manual',manual:helm('inertial',held,s.angle)});
        const owner=winningIntent(w,s,'movement');
        if(owner?.actor!=='player'||!owner.manual)throw Error('Manual lease lost at tick '+w.tick);
        stats.manualTicks++;
        if(!held.size)stats.coastTicks++;
        for(const k of held)stats.keyTicks[k]++;
        step(w);endTick(d);
    }
    assertWorld(w);
    const s=flagship();
    // Terminal diagnostics only. Steering above has no access to this report.
    const damage=ships=>Object.fromEntries(['primaryShots','secondaryShots','shieldDamage','hullDamage']
        .map(key=>[key,Math.round(ships.reduce((n,b)=>n+(b.combat?.[key]||0),0))]));
    const home=w.ships.filter(b=>b.team===0);
    Object.assign(entry,{ticks:w.tick,seconds:seconds(w.tick),battleSeed:w.seed,
        fleetShots:w.metrics.shots,collisions:w.metrics.collisions,progress:w.objective?.progress,
        player:damage(home.filter(b=>b.root===roots[0])),wing:damage(home.filter(b=>b.sortie)),
        launches:w.metrics.craftLaunched||0,sorties:w.metrics.wingSorties||0,
        targetIntegrity:site.target||site.enemies.length===1?Math.round(1000*guardianIntegrity(w))/10:undefined,
        contested:w.objective?.contested,transmitter:w.objective?.beacon?{arrived:w.objective.arrived,required:w.objective.required}:undefined,
        flagship:{reason:s?.trace,shots:s?.combat?.shots,
            guns:s?.cap.armed,engines:s?.cap.engines,integrity:s?.cap.integrity}});
    if(!w.ended){
        if(w.tick>=limit&&site.deadline!==undefined)throw Error('Unresolved deadline: '+site.id);
        entry.cause=w.tick>=limit?'study-limit':'wall-limit';
    }
    return w.ended;
}

const priority=args.battery?
    ['double','prow','citadel','keel','ceramic','ablative','furnace']:args.skirmish?
    ['double','prow','citadel','halo','ceramic','ablative','keel','flywheel','skiff','furnace']:
    ['double','prow','rail','motes','ballast','glass','repair','citadel','bombers','keel'];
const {upgradePriority,summarize}=require('./voyage-workshop.cjs');

function run(seed) {
    const sites=[];
    const initial=freshProfile();
    if(args.archive)initial.patterns=Object.keys(patterns);
    const departure={remix:true};
    if(args.veteran)departure.veteran=true;
    if(args.job){
        const {contractOffers}=require('../dist/modules/core/voyage-contracts');
        const berth=require('../dist/modules/core/voyage-fits').starters.find(s=>s.id===starter);
        departure.contract=contractOffers(berth,seed)[Number(args.job)-1].id;
    }
    let profile=startRun(initial,starter,seed,true,2,departure),r=readRun(profile,mode);
    function act(a){profile=command(profile,mode,a);r=readRun(profile,mode);}
    while(!finished(r)){
        if(r.phase!=='route'||sites.length>=9)throw Error('Unexpected state '+r.phase);
        const repairs=[];
        if(r.armor[0]<95&&r.scrap>=2){
            repairs.push({index:0,from:r.armor[0]});
            act({type:'repair',index:0});
        }
        const forks=chartSites(r);
        const brave=strategy==='brave'||strategy==='mix'&&hash(seed+1009*r.depth)<.5;
        const fork=forks.length>1&&brave?1:0;
        act({type:'launch',fork,formation:'spear'});
        const d=sail(r),e=d.site;
        const entry={depth:r.depth,zone:e.zone,id:e.id,title:e.title,kind:e.kind,risk:e.risk,
            loadout:mode==='pilot'?pilotLoadout(r.fleet[0]).map(({id,name})=>({id,name})):undefined,
            fork,formation:r.formation,deadline:e.deadline,repairs,scrap:r.scrap,
            ship:r.fleet[0].name,weapon:r.fleet[0].weapon,mods:r.fleet[0].mods??[],armor:r.armor[0]};
        sites.push(entry);
        if(!fly(d,entry)){
            return {seed,starter,completed:false,cleared:r.depth,ticks:r.ticks+entry.ticks,cause:entry.cause,...summarize(sites),sites};
        }
        const result=receipt(d);
        if(e.hunter)Object.assign(entry,{hunter:e.hunter,hunterDown:!!result.hunterDown});
        act(result);
        Object.assign(entry,{cause:result.cause,won:result.cause==='clear',armorAfter:result.plates,
            losses:r.last.lost,bounty:r.last.bounty,lossLog:result.log});
        if(r.phase==='signal'){
            entry.listen=strategy==='brave'||strategy==='mix'&&r.armor[0]>=80;
            act({type:'signal',listen:entry.listen});
        }
        if(r.phase==='story'){
            entry.story=storyChoices(r).find(choice=>!choice.disabled).id;
            act({type:'story',id:entry.story});
        }
        if(r.phase==='draft'){
            entry.hands=[];entry.workshops=[];
            for(;;){
                const hand=offers(r),jobs=workshop(r);
                entry.hands.push(hand.map(c=>c.id));
                entry.workshops.push(jobs.map(c=>c.id));
                if(args.upgrades&&jobs.length){
                    const priority=upgradePriority(r);
                    const job=jobs.sort((a,b)=>priority.indexOf(a.mod)-priority.indexOf(b.mod))[0];
                    entry.lane='upgrade';entry.pick=job.id;
                    act({type:'draft',id:job.id});
                    const lead=r.fleet[0];
                    entry.upgrade={depth:entry.depth,ship:lead.name,id:job.id,mod:job.mod,
                        rank:lead.mods.filter(m=>m===job.mod).length};
                    break;
                }
                const pick=priority.find(id=>hand.some(c=>c.id===id));
                if(!pick&&r.rerolls<2&&r.scrap>=3&&offers({...r,rerolls:r.rerolls+1}).length>=2){
                    act({type:'reroll'});continue;
                }
                entry.pick=pick||'scrap';
                entry.lane=entry.pick==='scrap'?'scrap':'refit';
                act({type:'draft',id:entry.pick});break;
            }
        }
        const reserve=args.upgrades&&r.armor.some(h=>h<95)?2:0;
        if(strategy==='mix'||args.upgrades){
            const yard=secondChoices(r,0);
            const buy=priority.find(id=>yard.some(c=>c.id===id&&r.scrap>=secondPrice(r,c)+reserve));
            if(buy){entry.buy=buy;act({type:'buy',id:buy});}
        }
        if(r.phase==='choice')act({type:'ending',id:endingAvailable(r,'open')?'open':strategy==='safe'?'warn':'sever'});
        entry.scrapAfter=r.scrap;
    }
    const record=parseProfile(JSON.stringify(profile)).records[0];
    return {...record,completed:true,won:r.phase==='won',seconds:seconds(r.ticks),unlocks:r.unlocks,...summarize(sites),sites};
}

const runs=[];
for(const seed of seeds){
    const result=run(seed);
    runs.push(result);
    if(result.cause==='wall-limit')break;
}
const completed=runs.filter(r=>r.completed),wins=completed.filter(r=>r.won);
const sites=runs.flatMap(r=>r.sites),ticks=sites.reduce((n,s)=>n+s.ticks,0);
const bySite={};
for(const s of sites){
    const t=bySite[s.id]??={attempts:0,wins:0,ticks:0,defeats:{},incomplete:0};
    t.attempts++;t.ticks+=s.ticks;
    if(s.won)t.wins++;
    else if(s.cause==='wall-limit'||s.cause==='study-limit')t.incomplete++;
    else t.defeats[s.cause]=(t.defeats[s.cause]??0)+1;
}
const report={build,runtime:process.version,studyHash:sha256(fs.readFileSync(__filename)),
    settings:{mode,starter,strategy,seeds,maxSeconds,job:args.job,veteran:args.veteran,upgrades:args.upgrades,archive:args.archive,skirmish:args.skirmish,battery:args.battery},
    method:{pilot:'Inertial helm, held-key decisions at 10 Hz. Renew manual control each tick. Boost or breach on approach, pivot toward contacts behind, slide across the firing line, brake to aim or reverse to avoid a collision. Automatic crew fire. Aim and steer from fresh pilotTracks, own ships and public chart. Fly to the transmitter when revealed.',
        route:(args.archive?'Full collection fixture. ':'Fresh profile per seed. ')+'Choose the first available story option. Safe takes first forks and salvages. Brave takes alternate forks and listens. Mix uses seeded forks and listens above 79% armor.',
        approach:args.battery?'Bring the shorter guns in range. Follow the salvo guide and drop strafe on windup. Preserve the original battery and systems.':
            args.skirmish?'Strafe in firing range while keeping the original main battery and deck. Carriers hang back.':'Face the main contact and match part of its drift.',
        yard:{repairBelow:95,priority,reroll:'For refits without a priority card, reroll with at least three scrap. Otherwise take scrap. Mix may buy a second fitting.'},
        workshop:args.upgrades?'Take one visible upgrade per wreck. Prioritize power near capacity, pairs, repair below 80%, then flight control or guns. Buy remaining refits while reserving repair funds.':'Refit-only control.',
        timing:'Scripted input study. Combat seconds exclude menus, pauses and device limits. All ticks include incomplete runs, capped at 300 simulated seconds per open battle or the study wall limit. Winning times use only nine-jump clears.'},
    totals:{requested:seeds.length,completed:completed.length,victories:wins.length,defeats:completed.length-wins.length,
        wallLimited:runs.filter(r=>r.cause==='wall-limit').length,studyLimited:runs.filter(r=>r.cause==='study-limit').length,
        unstarted:seeds.slice(runs.length),battles:sites.length,
        cleared:sites.filter(s=>s.won).length,ticks,seconds:seconds(ticks),
        manualTicks:sites.reduce((n,s)=>n+s.controls.manualTicks,0),
        meanWinningMinutes:wins.length?Number((wins.reduce((n,r)=>n+r.ticks,0)*DT/(60*wins.length)).toFixed(2)):null},
    bySite,runs};
process.stdout.write(JSON.stringify(report,null,2)+'\n');
if(completed.length!==seeds.length)process.exitCode=2;
