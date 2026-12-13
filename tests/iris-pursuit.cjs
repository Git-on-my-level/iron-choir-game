'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('iris-pursuit');
const {starters,upgrades,fit,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {buildEncounter,encounters,guardianIntegrity}=require('../dist/modules/core/voyage-encounters');
const {commandSection,endTick}=require('../dist/modules/core/voyage');
const {startRecorder,finalIncidents}=require('../dist/modules/core/flight-recorder');
const {createWorld,step,planCaptain}=require('../dist/modules/core/simulation');
const {avoidTraffic,stoppingDistance}=require('../dist/modules/core/navigation');
const {blueprint,isWeapon}=require('../dist/modules/core/content');
const {issue}=require('../dist/modules/core/permissions');
const {setVisibility}=require('../dist/modules/core/observation');
const {dist}=require('../dist/modules/core/math');
const {assertWorld}=require('../dist/modules/core/invariants');
const measurements={};

function mission(w,actor,ships,mission){
    assert(issue(w,actor,{type:'mission',ships,mission}).ok);
}

// Reconstruct the reported fleet on the legacy chart. Assume factory plate
// condition, spear formation and fleet pickets installed before hiring Opal.
for(const order of ['captains','engage'])test('Through the Eye / '+order+' / no rock impacts in the opening chase',()=>{
    const seed=2802611126,site=encounters('admiral',seed,3)[1];
    assert.equal(site.id,'iris');
    const pick=id=>upgrades.find(u=>u.id===id);
    let fleet=fit('admiral',starters.find(s=>s.id==='procession').fleet,pick('furnace'));
    fleet=fleet.map(b=>fit('admiral',[b],nextUpgrade(b,'screen'))[0]);
    fleet=fit('admiral',fleet,pick('opal'));
    const battle={...buildEncounter('admiral',seed,3,1,fleet),site};
    const {world:w,roots}=battle;
    assert.equal(Math.round(w.ships[0].cap.maxSpeed),489);
    assert.equal(w.ships[0].cap.generation,2400);
    assert.equal(w.ships[0].parts.filter(p=>p.kind==='pd').length,4);
    startRecorder(w,roots);
    if(order==='engage')mission(w,'player',roots,{kind:'engage',target:'r1'});
    let clearance=Infinity,peak=0;
    while(w.tick<1200&&!w.ended){
        step(w);endTick(battle);
        for(const root of roots){
            const s=commandSection(w,root);
            assert(!finalIncidents(w,root).some(row=>row.kind==='rock'),root+' hit rock at tick '+w.tick);
            if(!s)continue;
            clearance=Math.min(clearance,w.bounds.stormRadius-dist(s,w.bounds.center)-s.radius);
            peak=Math.max(peak,Math.hypot(s.vx,s.vy));
        }
    }
    const lost=roots.filter(root=>!commandSection(w,root));
    measurements[order]={seed,battleSeed:w.seed,tick:w.tick,clearance,peak,lost,iris:guardianIntegrity(w)};
    assert.equal(w.tick,1200);
    // The Engage trial is a control. Ordinary weapons can still kill escorts.
    if(order==='captains')assert.deepEqual(lost,[]);
    assert(clearance>w.bounds.band && w.metrics.shots>0);
    assertWorld(w);
});

function cutters(){
    const fleet=[{blueprint:blueprint('fulmar'),count:1}];
    const w=createWorld({mode:'custom',seed:42,visibility:'open',blue:fleet,red:fleet});
    for(const s of w.ships){
        s.x=s.team?230:-230;s.y=0;
        for(const p of s.parts)if(isWeapon(p.kind))p.cooldown=86400;
        mission(w,s.team?'opponent':'player',[s.id],{kind:'orbit',side:s.team?-1:1,range:380});
    }
    setVisibility(w,'open');
    return w;
}

test('Opposing orbit orders sharing one tangent do not amplify each other into the belt',()=>{
    const w=cutters(),[s,t]=w.ships;
    let peak=0;
    while(w.tick<750&&!w.ended){
        step(w);
        peak=Math.max(peak,Math.hypot(s.vx+t.vx,s.vy+t.vy)/2);
    }
    measurements.orbit={tick:w.tick,peak};
    assert.equal(w.tick,750);
    assert(peak>100&&peak<250);
    assert.equal(w.metrics.collisions,0);
    assertWorld(w);
});

test('A lateral skid sees a rock beyond the fixed neighborhood before it is too late to stop',()=>{
    const w=cutters(),s=w.ships[0];
    s.vy=470;
    const rock={kind:'asteroid',id:'crossing',x:s.x,y:1630,radius:115,vx:0,vy:0,seed:42};
    w.terrain=[rock];
    const gap=dist(s,rock)-s.radius-rock.radius;
    assert(gap>stoppingDistance(s)&&stoppingDistance(s)>850);
    const avoid=avoidTraffic(w,s,{x:0,y:s.vy},[]);
    assert.equal(avoid.obstacle,'drifting asteroid');
    assert(avoid.velocity.y<s.vy);
});

test('An ordered orbit brakes for the approaching belt. A deliberate ram stays committed',()=>{
    const w=cutters(),[s,t]=w.ships;
    s.y=t.y=w.bounds.radius-420;
    s.vy=260;
    setVisibility(w,'open');
    planCaptain(w,s);
    assert(s.desiredVelocity.y<0);
    t.x=s.x;t.y=s.y+420;
    setVisibility(w,'open');
    mission(w,'player',[s.id],{kind:'ram',target:t.id});
    planCaptain(w,s);
    assert(s.desiredVelocity.y>0);
    assert.equal(s.currentMission.kind,'ram');
});
done(measurements);
