#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {issue}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
const {trialConfig}=require('../dist/modules/web/trials');
const {Pilot}=require('../dist/modules/web/pilot');
const {sourceHash,sha256}=require('./fingerprint.cjs');
const build=require('../dist/build.json');
assert.equal(build.sourceHash,sourceHash(),'Rebuild the current source first.');
const study={build,runtime:process.version,studyHash:sha256(require('node:fs').readFileSync(__filename)),
    method:'Seed 42, unchanged trial fixtures. Orders measured after 5 s. Hold W at the helm, activate once at tick zero. Follow carrier deployments for 4 s.',
    orders:[],helm:[]};
const speed=s=>Math.round(Math.hypot(s.vx,s.vy));
const press=(w,s,o)=>assert(issue(w,'player',{...o,ships:[s.id]}).ok);
for(const kind of ['ram','engage','orbit','broadside']){
    const w=createWorld(trialConfig(kind)),[s,t]=w.ships;
    press(w,s,{type:'mission',mission:{kind,target:t.id}});
    let contactTick=null;
    while(!w.ended&&w.tick<150){
        step(w);
        if(w.metrics.collisions&&!contactTick)contactTick=w.tick;
    }
    assertWorld(w);
    const relative=s.angle-Math.atan2(t.y-s.y,t.x-s.x);
    study.orders.push({kind,tick:w.tick,contactTick,range:Math.round(Math.hypot(t.x-s.x,t.y-s.y)),
        angleToTarget:Math.round(Math.acos(Math.cos(relative))*180/Math.PI),speed:speed(s),shots:s.combat?.shots??0,
        integrity:[s,t].map(ship=>Math.round(100*ship.cap.integrity))});
}
for(const hull of ['fighter','heavy','carrier']){
    const carrier=hull==='carrier';
    for(const ability of ['none',hull==='fighter'?'boost':'reverse',carrier?'scramble':'salvo']){
        const world=createWorld(trialConfig(hull)),s=world.ships.find(s=>s.team===0&&(!carrier||s.cap.hangars));
        const pilot=new Pilot({keys:new Set(['w']),view:{hero:s.id},world});
        if(ability!=='none')press(world,s,{type:'ability',ability});
        const salvoRounds=world.projectiles.filter(p=>p.salvo).length;
        let speedAtOneSecond,forwardAtOneSecond;
        while(!world.ended&&world.tick<(carrier?120:30)){
            pilot.tick();
            step(world);
            if(world.tick===30){
                speedAtOneSecond=speed(s);
                forwardAtOneSecond=Math.round(s.vx*Math.cos(s.angle)+s.vy*Math.sin(s.angle));
            }
        }
        assertWorld(world);
        study.helm.push({hull,ability,tick:world.tick,speedAtOneSecond,forwardAtOneSecond,salvoRounds,launches:world.metrics.craftLaunched??0});
    }
}
console.log(JSON.stringify(study,null,2));
assert(study.orders[0].contactTick&&!study.orders[1].contactTick);
for(let i=0;i<9;i+=3){
    const [base,burst,special]=study.helm.slice(i,i+3);
    assert(base.forwardAtOneSecond>0);
    if(burst.ability==='reverse')assert(burst.forwardAtOneSecond<0);
    else assert(burst.forwardAtOneSecond>base.forwardAtOneSecond);
    assert(special.salvoRounds>0||special.launches>base.launches);
}
