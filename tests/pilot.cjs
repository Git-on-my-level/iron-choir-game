'use strict';
const assert = require('node:assert/strict');
const {test,done} = require('./harness.cjs')('pilot');
const {createWorld,step} = require('../dist/modules/core/simulation');
const {issue,winningIntent} = require('../dist/modules/core/permissions');
const {trialConfig} = require('../dist/modules/web/trials');
const {pilotSkills} = require('../dist/modules/core/abilities');
const {setVisibility} = require('../dist/modules/core/observation');
const {Pilot,helm,driveReadout,pilotTracks,pilotZoom,releaseHelm,skillState} = require('../dist/modules/web/pilot');

test('Assisted requests screen directions without a diagonal speed bonus',()=>{
    const steer=(...keys)=>helm('assisted',new Set(keys),1);
    assert.deepEqual(steer('w'),{heading:-Math.PI/2,throttle:1,strafe:0});
    assert.deepEqual(steer('s','d'),{heading:Math.PI/4,throttle:1,strafe:0});
    assert.deepEqual(steer('w','s'),{heading:1,throttle:0,strafe:0});
    assert.equal(steer('shift','d').throttle,0);
});

test('Classic retains independent turn, reverse and lateral control',()=>{
    const result=helm('classic',new Set(['s','d','q']),0);
    assert.ok(result.heading>0 && result.heading<.06);
    assert.equal(result.throttle,-1);
    assert.equal(result.strafe,-1);
    assert.deepEqual(helm('classic',new Set(['w','e','shift']),.5),{heading:.5,throttle:0,strafe:0});
});

test('Manual requests accelerate and brake through normal movement, preserving other orders',()=>{
    const world=createWorld({mode:'duel',seed:42});
    const s=world.ships.find(s=>s.id==='b1');
    const keys=new Set(['d']),pilot=new Pilot({world,keys,view:{hero:s.id}});
    assert.ok(issue(world,'player',{type:'mission',ships:[s.id],mission:{kind:'orbit',range:600}}).ok);
    assert.ok(issue(world,'player',{type:'target',ships:[s.id],targetPolicy:'nearest'}).ok);
    const mission=winningIntent(world,s,'movement'),aim=winningIntent(world,s,'targeting');
    const start=s.vx;
    pilot.tick();
    assert.equal(s.vx,start);
    assert.ok(winningIntent(world,s,'movement').manual);
    step(world,1);
    assert.ok(s.vx>start && s.vx<s.cap.maxSpeed);
    const prev=s.vx;
    keys.add('shift');
    pilot.tick();
    assert.equal(s.vx,prev);
    step(world,1);
    assert.ok(s.vx>0 && s.vx<prev);
    releaseHelm(s);
    assert.equal(winningIntent(world,s,'movement'),mission);
    assert.equal(winningIntent(world,s,'targeting'),aim);
});

test('Target picker excludes neutral, friendly and stale reports even under open visibility',()=>{
    const w=createWorld({mode:'duel',seed:42}),s=w.ships[0];
    setVisibility(w,'open');
    const live=pilotTracks(w,s)[0];
    assert.ok(live);
    w.contacts[s.team].set('old',{...live,id:'old',seen:w.time-.51});
    w.contacts[s.team].set('beacon',{...live,id:'beacon',neutral:true});
    w.contacts[s.team].set('ally',{...live,id:'ally',team:s.team});
    assert.deepEqual(pilotTracks(w,s).map(c=>c.id),[live.id]);
});

test('Instrument distinguishes missing engines, unsupplied drive and loss of turning',()=>{
    const display=cap=>driveReadout({cap});
    assert.equal(display({engines:0,acceleration:0}),'Drive lost');
    assert.equal(display({engines:1,acceleration:0}),'Drive offline');
    assert.equal(display({engines:1,acceleration:10,turn:0}),'Turn offline');
    assert.equal(display({anchored:true}),'Anchored');
});
test('Narrows entry fits the reported opponent while keeping a readable own hull',()=>{
    const world=createWorld({mode:'narrows',seed:42}),s=world.ships[0];
    const near=pilotTracks(world,s)[0];
    assert.ok(near);
    for(const [width,height] of [[1280,662],[1536,902]]) {
        const zoom=pilotZoom(world,s,width,height);
        assert.ok((Math.abs(near.x-s.x)+near.radius)*zoom<width/2);
        assert.ok(2*s.radius*zoom>90);
    }
});

test('Skill readouts distinguish active, cooling, blocked and ready states',()=>{
    const skill={active:false,remaining:0,cooldown:8};
    assert.equal(skillState(skill),'Ready');
    assert.equal(skillState({...skill,remaining:.025}),'0.1 s');
    assert.equal(skillState({...skill,remaining:7.7,active:true}),'Active');
    assert.equal(skillState({...skill,blocked:'No powered drive'}),'No powered drive');
});
test('Each helm trial starts with both skills available and a contact in frame',()=>{
    for(const id of ['fighter','heavy','carrier']){
        const w=createWorld(trialConfig(id));
        const s=w.ships.find(x=>x.team===0&&(id!=='carrier'||x.cap.hangars));
        const skills=pilotSkills(w,s);
        assert.deepEqual(skills.map(a=>a.id),['boost',id==='carrier'?'scramble':'salvo']);
        assert.deepEqual(skills.map(skillState),['Ready','Ready']);
        const z=pilotZoom(w,s,1280,662);
        assert.ok(pilotTracks(w,s).some(c=>(Math.abs(c.x-s.x)+c.radius)*z<640 &&
            (Math.abs(c.y-s.y)+c.radius)*z<331),id);
    }
});
done();
