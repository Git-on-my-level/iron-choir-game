'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('wing-pressure');
const {buildEncounter,encounters,guardianIntegrity,finishEncounter}=require('../dist/modules/core/voyage-encounters');
const {starters}=require('../dist/modules/core/voyage-fits');
const {step,planCaptain}=require('../dist/modules/core/simulation');
const {issue}=require('../dist/modules/core/permissions');
const {wingMission,wingPressure}=require('../dist/modules/core/carriers');
const {usefulWeaponRange}=require('../dist/modules/core/ai-capabilities');
const {assertWorld}=require('../dist/modules/core/invariants');
const {dist}=require('../dist/modules/core/math');
const measurements={};

function fixture(){
    const fleet=starters.find(s=>s.id==='votive').fleet;
    const encounter=encounters('pilot',43,3)[1];
    assert.equal(encounter.id,'iris');
    const {world:w}=buildEncounter('pilot',43,3,1,fleet);
    const [home,iris,foil]=w.ships;
    function order(s,request){
        const result=issue(w,'player',{ships:[s.id],...request});
        assert(result.ok,JSON.stringify(result));
    }
    return {w,home,iris,foil,order,encounter};
}

test('Priority fire opens the near shield for the siege guns without impact or Scramble',()=>{
    const {w,home,iris,order,encounter}=fixture();
    order(home,{type:'target',target:iris.id});
    while(!w.ended&&w.tick<900){
        order(home,{type:'manual',manual:{turn:0,heading:0,strafe:0,throttle:0}});
        step(w);
        finishEncounter(w,encounter);
    }
    const wing=w.ships.filter(c=>c.sortie);
    measurements.opening={routeSeed:43,battleSeed:w.seed,tick:w.tick,integrity:guardianIntegrity(w),
        collisions:w.metrics.collisions,shields:iris.shields,carrierHullDamage:home.combat.hullDamage,
        fighterShieldDamage:wing.reduce((n,c)=>n+c.combat.shieldDamage,0)};
    assert.equal(w.metrics.collisions,0);
    // A later launch can be rallying out of range at the sample. Require
    // priority on every craft and actual shield hits from the whole attack.
    const attack=wing.filter(c=>c.wingAssigned===home.wingPlan.cycle);
    assert.equal(home.wingPlan.phase,'attack');
    assert(wing.every(c=>c.aim===iris.id));
    assert(attack.length>=2&&attack.every(c=>c.combat.shieldDamage>0));
    assert(wing.every(c=>attack.includes(c)||c.currentMission.kind==='move'));
    assert(home.combat.hullDamage>0&&guardianIntegrity(w)<.98);
    assertWorld(w);
});

test('A closer escort cannot peel off a committed pair. A new priority or direct order can',()=>{
    const {w,home,iris,foil,order}=fixture();
    order(home,{type:'ability',ability:'scramble'});
    step(w,90);
    const pair=w.ships.filter(c=>c.sortie&&c.wingAssigned===home.wingPlan.cycle).slice(0,2);
    assert.equal(pair.length,2);
    assert(dist(home,foil)<dist(home,iris));
    home.wingPlan.target=iris.id;
    assert(pair.every(c=>wingMission(w,c,home).target===iris.id));
    order(home,{type:'target',target:foil.id});
    assert(pair.every(c=>wingMission(w,c,home).target===foil.id));
    const [craft]=pair;
    order(craft,{type:'target',target:iris.id});
    order(craft,{type:'mission',mission:{kind:'hold'}});
    planCaptain(w,craft);
    assert.equal(craft.aim,iris.id);
    assert.equal(craft.currentMission.kind,'hold');
    assertWorld(w);
});

test('A mustering fighter can train on the pilot priority without starting a solo attack',()=>{
    const {w,home,iris,order}=fixture();
    order(home,{type:'target',target:iris.id});
    order(home,{type:'ability',ability:'scramble'});
    step(w,20);
    const craft=w.ships.find(c=>c.sortie);
    assert(craft&&home.wingPlan.phase==='muster');
    planCaptain(w,craft);
    assert.equal(craft.currentMission.kind,'move');
    assert.equal(craft.aim,iris.id);
    assertWorld(w);
});

test('Separated firing stations use a fresh shield report and ignore later unseen movement',()=>{
    const {w,home,iris,order}=fixture();
    order(home,{type:'ability',ability:'scramble'});
    step(w,90);
    const pair=w.ships.filter(c=>c.sortie).slice(0,2);
    const report=w.contacts[0].get(iris.id);
    // The carrier is just inside the edge of the reported bow field.
    const contact={...report,bearing:Math.atan2(home.y-report.y,home.x-report.x)-.7};
    // Controlled geometry only. Place both fighters on the carrier side of the report.
    pair.forEach((s,i)=>{s.x=contact.x-450;s.y=contact.y+(i?100:-100);});
    const station=(s,c)=>wingPressure(w,s,home,c,usefulWeaponRange(s,true));
    const [a,b]=pair.map(s=>station(s,contact));
    assert(a&&b&&dist(a.point,b.point)>pair[0].radius+pair[1].radius);
    for(const {point} of [a,b]){
        const bearing=Math.atan2(point.y-contact.y,point.x-contact.x);
        assert(Math.cos(bearing-contact.bearing)>Math.SQRT1_2,'both stations must face the same field');
    }
    iris.x+=10000;
    assert.deepEqual(station(pair[0],contact),a);
    assert(!station(pair[0],{...contact,seen:w.time-2}));
    assert(!station(pair[0],{...contact,snapshot:undefined}));
    assert(!station(pair[0],{...contact,snapshot:{...contact.snapshot,shields:[0,0,0,0]}}));
});
done(measurements);
