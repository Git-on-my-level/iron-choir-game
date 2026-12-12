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

test('Direct helm sends signed ship axes, with no stored heading to wind up',()=>{
    const steer=(...keys)=>helm('inertial',new Set(keys),.5);
    assert.deepEqual(steer('w','a','e'),{heading:.5,throttle:1,turn:-1,strafe:1,brake:false});
    assert.deepEqual(steer('s','d','q'),{heading:.5,throttle:-1,turn:1,strafe:-1,brake:false});
    assert.deepEqual(steer('w','s','a','d','q','e'),steer());
    assert(steer('shift').brake);
});

function flight(){
    const world=createWorld(trialConfig('fighter')),s=world.ships[0],keys=new Set();
    const pilot=new Pilot({world,keys,view:{hero:s.id}});
    const fly=(ticks,...held)=>{
        keys.clear();for(const key of held)keys.add(key);
        for(let i=0;i<ticks;i++){pilot.tick();step(world);}
    };
    return {world,s,pilot,fly};
}

test('W follows a rotated bow, turning while coasting preserves both velocity components, Shift stops without reversal',()=>{
    const {s,pilot,fly}=flight();
    assert.equal(pilot.style,'inertial');
    s.angle=Math.PI/2;
    fly(12,'w');
    assert(s.vy>20&&Math.abs(s.vx)<1e-8);
    const velocity=[s.vx,s.vy],heading=s.angle;
    fly(10,'a');
    assert(s.angle<heading-.01);
    fly(12);
    assert(Math.abs(s.omega)<1e-8);
    assert.deepEqual([s.vx,s.vy],velocity);
    fly(28,'shift');
    assert(Math.hypot(s.vx,s.vy)<1e-7);
    fly(3,'s');
    assert(s.vy<0);
});

test('Strafe starts perpendicular to the bow and does not consume existing momentum',()=>{
    for(const [key,sign] of [['q',-1],['e',1]]){
        const {s,fly}=flight();
        fly(4,'w');
        const forward=s.vx;
        fly(6,key);
        assert.equal(s.vx,forward);
        assert(s.vy*sign>0);
        const drift=[s.vx,s.vy];
        fly(9);
        assert.deepEqual([s.vx,s.vy],drift);
    }
});

test('Malformed direct controls cannot replace a valid lease. Legacy heading control still slows on release',()=>{
    const {world,s,fly}=flight();
    fly(5,'w');
    const prev=s.vx,lease=winningIntent(world,s,'movement');
    const send=patch=>issue(world,'player',{type:'manual',ships:[s.id],manual:{heading:0,throttle:0,strafe:0,...patch}});
    for(const patch of [{turn:1.01},{turn:NaN},{turn:0,brake:'on'},{brake:true}])assert(!send(patch).ok);
    assert.equal(winningIntent(world,s,'movement'),lease);
    assert(send({}).ok);
    step(world);
    assert(s.vx>0&&s.vx<prev);
});

test('Braking cuts an active burst without refunding its cooldown',()=>{
    const {world,s,fly}=flight();
    assert(issue(world,'player',{type:'ability',ability:'boost',ships:[s.id]}).ok);
    fly(5);
    const before=s.vx;
    assert(before>0 && pilotSkills(world,s)[0].active);
    fly(1,'shift');
    assert(s.vx<before);
    assert(!pilotSkills(world,s)[0].active);
    assert(pilotSkills(world,s)[0].remaining>7);
    const after=s.vx;
    fly(4);
    assert.equal(s.vx,after);
});

test('Screen steering also brakes an active burst without refunding the charge',()=>{
    const {world,s,pilot,fly}=flight();
    pilot.style='assisted';
    assert(issue(world,'player',{type:'ability',ability:'boost',ships:[s.id]}).ok);
    fly(5,'d');
    const before=s.vx;
    fly(2,'shift','d');
    assert(s.vx<before && !pilotSkills(world,s)[0].active);
    assert(pilotSkills(world,s)[0].remaining>7);
});

test('A stationary heavy can back out without turning. Shift cancels the burn without refund',()=>{
    const world=createWorld(trialConfig('heavy')),s=world.ships[0],keys=new Set();
    const pilot=new Pilot({world,keys,view:{hero:s.id}});
    const ability=pilotSkills(world,s)[0];
    assert.equal(ability.id,'reverse');
    assert(issue(world,'player',{type:'ability',ability:ability.id,ships:[s.id]}).ok);
    assert.equal(s.vx,0);
    s.vy=15;
    for(let i=0;i<6;i++){pilot.tick();step(world);}
    assert(s.vx<-10&&s.vy===15&&s.angle===0);
    const backing=s.vx;
    keys.add('shift');pilot.tick();step(world);
    assert(s.vx>backing&&s.vx<0);
    assert(!pilotSkills(world,s)[0].active);
    assert(pilotSkills(world,s)[0].remaining>7);
    keys.clear();pilot.tick();
    const v=s.vx;step(world);
    assert.equal(s.vx,v);
});

test('At cruise and above it, strafe and a new bow bearing redirect velocity without adding speed',()=>{
    for(const factor of [1,1.45])for(const key of ['e','q','w']){
        const {s,fly}=flight();
        fly(3);
        if(key==='w')s.angle=Math.PI/2;
        const ceiling=s.vx=s.cap.maxSpeed*factor;
        fly(8,key);
        assert((key==='q'?-s.vy:s.vy)>1,key+' at '+factor);
        assert(Math.hypot(s.vx,s.vy)<=ceiling+1e-7);
        const v=[s.vx,s.vy];
        fly(5);
        assert.deepEqual([s.vx,s.vy],v);
    }
});

test('Manual requests accelerate and brake through normal movement, preserving other orders',()=>{
    const world=createWorld({mode:'duel',seed:42});
    const s=world.ships.find(s=>s.id==='b1');
    const keys=new Set(['w']),pilot=new Pilot({world,keys,view:{hero:s.id}});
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

test('The cockpit reads mixed battery reach, interrupted charges and actual reloads from own hardware',()=>{
    const {readBatteries}=require('../dist/modules/web/voyage-battery');
    const {starters}=require('../dist/modules/core/voyage-fits');
    const {makeShip}=require('../dist/modules/core/ships');
    const ship=id=>makeShip(starters.find(s=>s.id===id).fleet[0],'test',0,0,0);
    const carrier=readBatteries(ship('votive'),0);
    assert.equal(carrier.length,2);
    assert(carrier.some(b=>b.name==='Deck beams'));
    const flak=readBatteries(makeShip({...ship('tern').initial,weapon:'flak',defense:'flak'},'t',0,0,0),0);
    assert.equal(flak.length,2);assert(flak.every(b=>b.lamps.length===4));
    assert(flak.some(b=>b.name==='Defensive flak')&&flak.some(b=>b.name==='Flak battery'));
    assert(carrier.every(bank=>bank.lamps.length===2));
    assert.equal(Math.max(...carrier.map(b=>b.meters)),1320);
    const s=ship('flint'),guns=s.parts.filter(p=>p.primary);
    for(const p of guns)p.cooldown=0;
    const read=(time=5)=>readBatteries(s,time)[0];
    assert.equal(read().state,'4 loaded');
    guns[0].fireWarmup={target:'r1',lastValid:5,progress:.55};
    assert.equal(read().state,'Charge 50%');
    assert.equal(read(6).state,'4 loaded');
    guns[0].hp=0;
    guns[1].supplied=0;guns[2].connected=false;
    guns[3].lastShot=4;guns[3].cooldown=3;
    assert.equal(read().state,'Reloading');
    assert.equal(read().lamps.length,3);
    assert.equal(read().lamps.filter(l=>l.state==='offline').length,2);
    assert.equal(read().lamps.find(l=>l.state==='loading').fill,.25);
    guns[3].hp=0;
    assert.equal(read().state,'Offline');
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
        assert.deepEqual(skills.map(a=>a.id),[id==='fighter'?'boost':'reverse',id==='carrier'?'scramble':'salvo']);
        assert.deepEqual(skills.map(skillState),['Ready','Ready']);
        const z=pilotZoom(w,s,1280,662);
        assert.ok(pilotTracks(w,s).some(c=>(Math.abs(c.x-s.x)+c.radius)*z<640 &&
            (Math.abs(c.y-s.y)+c.radius)*z<331),id);
    }
});
done();
