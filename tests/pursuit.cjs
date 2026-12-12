'use strict';
const assert = require('node:assert/strict');
const {test,done} = require('./harness.cjs')('pursuit');
const {createWorld,planCaptain,weaponRange} = require('../dist/modules/core/simulation');
const {makeShip} = require('../dist/modules/core/ships');
const {blueprint,DOCTRINES} = require('../dist/modules/core/content');
const {contactsForShip,setVisibility} = require('../dist/modules/core/observation');
const {issue} = require('../dist/modules/core/permissions');
const {avoidTraffic} = require('../dist/modules/core/navigation');
const {assessShip,usefulWeaponRange} = require('../dist/modules/core/ai-capabilities');
const {dist} = require('../dist/modules/core/math');
const {targetSurface} = require('../dist/modules/core/fire-control');

function pair(hull,patch={}) {
    const w = createWorld({mode:'duel',seed:42});
    const s = makeShip(blueprint(hull,patch),'b1',0,0,0);
    const enemy = makeShip(blueprint('atlas'),'r1',1,2400,0);
    w.ships=[s,enemy];
    w.bounds=undefined;
    w.terrain=[];
    setVisibility(w,'open');
    planCaptain(w,s);
    return {s,w,enemy};
}
function order(w,s,mission) {
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission}).ok);
    planCaptain(w,s);
    assert.equal(s.tactical.role,'ordered');
}

test('A line captain closes with fitted claws even when secondary spores reach farther',()=>{
    const {w,s}=pair('myriarch',{doctrine:'balanced'});
    assert(weaponRange(s)>usefulWeaponRange(s,true)*3);
    assert.equal(s.tactical.role,'melee');
    assert.equal(s.parts.find(p=>p.id===s.engagement.mount).kind,'claw');
    assert(s.desiredVelocity.x>0);
    order(w,s,{kind:'engage'});
    assert.match(s.trace,/mandible/i);
    order(w,s,{kind:'engage',range:1450});
    assert.doesNotMatch(s.trace,/mandible/i);
    assert(s.navigation.desiredRange>=1450);
    order(w,s,{kind:'hold'});
    assert.equal(dist(s,s.desired),0);
});

test('An ordinary short-range refit selects its real mount on a mechanical hull',()=>{
    const {s}=pair('cormorant',{weapon:'claw',doctrine:'balanced'});
    assert.equal(s.tactical.role,'melee');
    assert.equal(s.parts.find(p=>p.id===s.engagement.mount).kind,'claw');
    assert(s.desiredVelocity.x>0);
});

test('Control loss revokes contact tactics while temporary cooldown and low supply do not',()=>{
    const {w,s}=pair('myriarch',{doctrine:'balanced'});
    const claws=s.parts.filter(p=>p.kind==='claw');
    for (const p of claws) { p.supplied=0; p.cooldown=500; }
    planCaptain(w,s);
    assert.equal(s.tactical.role,'melee');
    for (const p of claws) p.controlled=false;
    planCaptain(w,s);
    assert(!assessShip(s).contactBattery);
    assert.equal(usefulWeaponRange(s,true),0);
    assert.equal(s.tactical.role,'engage');
    assert.doesNotMatch(s.trace,/mandible/i);
});

test('Short ranged primaries set standoff even with longer auxiliary fire',()=>{
    const {w,s}=pair('vesper',{weapon:'staticfan',doctrine:'balanced'});
    const c=contactsForShip(w,s)[0];
    const offset=dist(s,c)-dist(s,targetSurface(s,c))+s.radius*.45;
    const primary=usefulWeaponRange(s,true);
    assert(primary>0 && primary<weaponRange(s));
    assert(Math.abs(s.navigation.desiredRange-(offset+primary*DOCTRINES.balanced.range*.88))<1e-6);
    assert.equal(s.tactical.role,'engage');
});

test('A clear lane preserves pursuit while real plating, held escorts and momentum still brake',()=>{
    const {w,s}=pair('myriarch');
    const ally=makeShip(blueprint('gnath'),'b2',0,1050,650);
    w.ships.push(ally);
    const approach=()=>avoidTraffic(w,s,{x:60,y:0},[ally]).velocity.x;
    ally.currentMission={kind:'engage'};
    assert.equal(approach(),60);
    ally.currentMission={kind:'hold'};
    assert(approach()<60);
    ally.currentMission={kind:'engage'};
    ally.y=400;
    assert(approach()<60);
    ally.y=650;
    s.vx=130;
    assert(approach()<60);
});
test('A contact attacker follows drifting traffic, slows for a crossing and honors a held position',()=>{
    const {s,w}=pair('myriarch');
    const ally=makeShip(blueprint('gnath'),'b2',0,1020,0);
    ally.currentMission={kind:'engage'};
    ally.cap.acceleration=0;
    const approach=()=>avoidTraffic(w,s,{x:60,y:0},[ally]).velocity.x;
    ally.vx=16;
    const paced=approach();
    assert(paced>=ally.vx&&paced<=ally.vx+5,'An unpowered escort can drift away');
    ally.vx=-16;
    assert.equal(approach(),0);
    ally.vx=16;
    ally.currentMission={kind:'hold'};
    assert.equal(approach(),0);
    ally.currentMission={kind:'engage'};
    ally.cap.acceleration=85;
    assert.equal(approach(),0,'Leave an active escort room to yield');
});
test('An escort dodges an overtaking loose plate that cannot yield, then resumes its course',()=>{
    const {s,w}=pair('crescent');
    const fragment=makeShip(blueprint('needle'),'b2',0,-380,0);
    s.vx=150;
    fragment.cap.mass=4;fragment.cap.acceleration=0;fragment.vx=236;
    const steer=()=>avoidTraffic(w,s,{x:150,y:0},[fragment]).velocity;
    assert(Math.abs(steer().y)>1);
    fragment.cap.mass=.5;
    assert(Math.abs(steer().y)>1,'Fast chips still cause local damage');
    fragment.cap.mass=4;
    fragment.cap.acceleration=80;
    assert.deepEqual(steer(),{x:150,y:0});
    fragment.cap.acceleration=0;fragment.vx=100;
    assert.deepEqual(steer(),{x:150,y:0});
    fragment.vx=236;fragment.root=s.root;
    assert.deepEqual(steer(),{x:150,y:0});
});
test('Small reported debris cannot pin a contact attack, while a large wreck still blocks',()=>{
    const {w,s}=pair('myriarch');
    const report=contactsForShip(w,s)[0];
    const steer=radius=>{
        // A sparse report has no plate snapshot. Keep the observed near face fixed.
        w.contacts[s.team].set(report.id,{...report,assessment:'unarmed',snapshot:undefined,
            radius,x:900+radius,y:0,vx:0,vy:0});
        return avoidTraffic(w,s,{x:60,y:0},[]).velocity.x;
    };
    assert.equal(steer(10),60);
    assert(steer(300)<60);
});
done();
