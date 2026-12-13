'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('living-helm');
const {createWorld,step,disableSubsystem}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');
const {issue,createActor}=require('../dist/modules/core/permissions');
const {blueprint}=require('../dist/modules/core/content');
const {pilotSkills}=require('../dist/modules/core/abilities');
const {setVisibility}=require('../dist/modules/core/observation');
const {feedingForce,pounceForce,POUNCE_TICKS,pounceGuide,SPRING_TICKS}=require('../dist/modules/core/living-helm');
const {jawReadout}=require('../dist/modules/web/bank-readout');
const measures={seed:42};

function helm(hull='gnath',range=3100,mods=[]){
    const w=createWorld({mode:'custom',seed:42,visibility:'open',
        blue:[{blueprint:blueprint(hull,{mods}),count:1}],
        red:[{blueprint:blueprint('cormorant',{weapon:'beam',armorLayers:2}),count:1}]});
    const [s,t]=w.ships;
    w.terrain=[];s.x=s.y=t.y=s.angle=0;t.x=range;t.angle=Math.PI;
    setVisibility(w,'open');
    const press=(boostSide,ability='pounce')=>issue(w,'player',{type:'ability',ships:[s.id],ability,boostSide});
    function fly(n,keys={}){
        for(let i=0;i<n;i++){
            for(const [actor,ship,patch] of [['player',s,keys],['opponent',t,{}]]){
                assert(issue(w,actor,{type:'manual',ships:[ship.id],
                    manual:{heading:ship.angle,turn:0,throttle:0,strafe:0,...patch}}).ok);
            }
            step(w);
        }
        assertWorld(w);
    }
    return {w,s,t,press,fly};
}

test('A short stroke closes a plated hunter from cruise to actual bite range without a collision',()=>{
    const {w,s,press,fly}=helm('gnath',340,['plating']);
    s.vx=98;
    assert(press().ok);
    assert(!press().ok);
    fly(25);
    const speed=Math.hypot(s.vx,s.vy);
    fly(23);
    measures.approach={speedAt25:speed,travel:s.x,exitSpeed:s.vx,hits:w.metrics.meleeHits,impact:w.metrics.collisionDamage};
    assert(speed<=246);
    assert(s.x>85&&s.x<190);
    assert(Math.abs(s.vx)<1);
    assert(w.metrics.meleeHits>0);
    assert.equal(w.metrics.collisionDamage,0);
    assert.equal(pilotSkills(w,s)[0].active,false);
});

test('Every living drive can slip in either direction and bleed off the sideways speed',()=>{
    for(const name of ['gnath','vesper','bastionleaf','myriarch']){
        const {s,w,press,fly}=helm(name,3800);
        assert.equal(pilotSkills(w,s)[0].id,'pounce');
        assert(!press(undefined,'breach').ok);
        assert(press(name==='vesper'?'port':'starboard').ok);
        fly(POUNCE_TICKS);
        assert.equal(s.x,0);
        assert(s.y*(name==='vesper'?-1:1)>10);
        assert(Math.abs(s.vy)<.01);
        assert(!press().ok);
    }
});

test('The pilot can bend a leap, cut it, then coast. No helm means no turn assist',()=>{
    const {s,press,fly}=helm();
    assert(press().ok);
    fly(20,{turn:1});
    assert(s.angle>.3&&s.vy>0);
    fly(1,{brake:true});
    assert.equal(s.driveBurn,undefined);
    const {vx,vy}=s;
    fly(15);
    assert.deepEqual([s.vx,s.vy],[vx,vy]);
    assert(!press().ok);
});
test('Manual turns use live torque. Strafe and braking gain control while sustained cruise drops',()=>{
    const {s,fly}=helm();
    fly(30,{turn:1});
    const degrees=s.angle*180/Math.PI;
    assert(degrees>22);
    fly(30,{strafe:1});
    const slip=Math.hypot(s.vx,s.vy);
    assert(slip>90);
    fly(18,{brake:true});
    assert(Math.hypot(s.vx,s.vy)<1);
    s.vx=Math.cos(s.angle)*s.cap.maxSpeed*.78;s.vy=Math.sin(s.angle)*s.cap.maxSpeed*.78;
    fly(12,{throttle:1});
    const cruise=Math.hypot(s.vx,s.vy);
    assert(cruise<s.cap.maxSpeed*.79);
    measures.steer={degrees,slip,cruise};
});
test('Rocks and friends clip the approach, stale and unseen hostiles cannot',()=>{
    const {w,s,t}=helm('gnath',185);
    const request=()=>pounceForce(w,s,1/60,POUNCE_TICKS).x;
    const seen=request();
    for(const c of w.contacts[s.team].values())c.seen=-3;
    const lost=request();
    assert(lost>seen);
    w.contacts[s.team].clear();
    assert.equal(request(),lost);
    t.team=0;
    assert(request()<lost);
    t.team=1;
    w.terrain=[{kind:'asteroid',x:165,y:0,radius:60,hp:400}];
    assert.equal(request(),0);
});
test('Damage interrupts muscle thrust and a severed brain cannot spend a fresh charge',()=>{
    const {w,s,press,fly}=helm();
    assert(press().ok);
    fly(3);
    disableSubsystem(w,s.id,'engine');
    step(w);
    assert(!s.driveBurn);
    const dead=helm();
    disableSubsystem(dead.w,dead.s.id,'brain');
    assert(!dead.press().ok);
    assert(!dead.s.abilityReady?.pounce);
});
test('A closing ship still leaves the hunter room to bite during the braking phase',()=>{
    const {s,t,press,fly,w}=helm('gnath',340,['plating']);
    s.vx=98;t.vx=-65;
    assert(press().ok);
    fly(POUNCE_TICKS);
    measures.closing={speed:s.vx,gap:t.x-s.x,hits:w.metrics.meleeHits,damage:w.metrics.collisionDamage};
    assert(w.metrics.meleeHits>0);
    assert.equal(w.metrics.collisionDamage,0);
});
test('Jaw cues measure live claw reach and require a fresh observed face',()=>{
    const {w,s,t}=helm('gnath',340);
    const report=()=>w.contacts[s.team].get(t.id);
    const cue=()=>jawReadout(w,s,report());
    assert.match(cue(),/^Close /);
    t.x=197;setVisibility(w,'open');
    assert.equal(cue(),'Bite range');
    s.angle=Math.PI;
    assert.equal(cue(),'Turn toward prey');
    report().seen=-1;
    assert.equal(cue(),undefined);
});

test('A direct strike earns one optional retreat without clearing the original cooldown',()=>{
    const {w,s,press,fly}=helm('gnath',455,['plating']);
    assert(press().ok);
    const ready=s.abilityReady.pounce;
    fly(30);
    assert(w.metrics.meleeShieldDamage>0);
    assert.equal(pilotSkills(w,s)[0].name,'Spring back');
    const x=s.x;
    assert(press().ok);
    assert(!press().ok);
    fly(POUNCE_TICKS);
    assert(s.x<x-150);
    assert.equal(w.metrics.collisionDamage,0);
    assert.equal(s.abilityReady.pounce,ready);
    assert(!press().ok);
});

test('Pouncing in open space beats cruising, even from a running start',()=>{
    const {s,press,fly,w}=helm();
    s.vx=s.cap.maxSpeed*.78;
    const cruise=s.vx;
    assert(press().ok);
    fly(6);
    assert(s.vx>cruise);
    fly(POUNCE_TICKS-6);
    assert(s.x>410&&Math.abs(s.vx)<1);
    assert(!press().ok);
    assert.equal(w.metrics.meleeHits??0,0);
});

test('A missed retreat window expires and late bites cannot extend it',()=>{
    const {w,s,press,fly}=helm('gnath',340,['plating']);
    assert(press().ok);
    fly(26);
    const earned=s.springUntil;
    assert(earned>w.tick&&earned<=w.tick+SPRING_TICKS);
    fly(earned-w.tick);
    assert(!s.springUntil);
    assert.equal(pilotSkills(w,s)[0].name,'Pounce');
    assert(!press().ok);
});

test('The guide follows the requested side and estimates the real open-water stop',()=>{
    for(const side of [undefined,'port','starboard']){
        const {w,s,press,fly}=helm();
        const g=pounceGuide(w,s,side,false);
        assert(press(side).ok);
        fly(POUNCE_TICKS);
        assert(Math.hypot(s.x-g.travel*Math.cos(g.axis),s.y-g.travel*Math.sin(g.axis))<10);
        assert(!s.springUntil);
    }
});

test('A rear obstacle shortens the escape and a lost drive removes the offer',()=>{
    const {w,s,press,fly}=helm('gnath',340,['plating']);
    assert(press().ok);
    fly(26);
    assert(s.springUntil);
    w.terrain=[{kind:'asteroid',x:s.x-175,y:s.y,radius:48,hp:400}];
    assert(pounceGuide(w,s,undefined,true).travel<10);
    disableSubsystem(w,s.id,'engine');
    step(w);
    assert(!s.springUntil&&!press().ok);
});
test('Feeding frenzy absorbs closing speed during a forward leap and sustained throttle',()=>{
    for(const throttle of [0,1]){
        const {w,s,t,press,fly}=helm('gnath',340,['plating']);
        s.vx=98;t.vx=-130;
        assert(press().ok);
        fly(22,{throttle});
        assert(s.springUntil);
        assert(press(undefined,'barrage').ok);
        const damage=w.metrics.meleeHullDamage||0;
        fly(120,{throttle});
        assert.equal(w.metrics.collisionDamage,0);
        assert(w.metrics.meleeHullDamage>damage);
        assert(s.vx<0);
    }
});

test('Frenzy needs a fresh report, never chases a retreat or backs into charted rock',()=>{
    const {w,s,t}=helm('gnath',189);
    const force=(x=0)=>feedingForce(w,s,1/60,x);
    assert(force()<0,'ease apart when a turn leaves too little room');
    t.vx=-90;
    setVisibility(w,'open');
    assert(force()<0);
    assert.equal(force(-1500),-1500);
    w.terrain=[{kind:'asteroid',x:-158,y:0,radius:48,hp:300}];
    assert.equal(Math.abs(force()),0);
    w.terrain=[];
    w.contacts[s.team].get(t.id).seen=-1;
    assert.equal(force(70),70);
    w.contacts[s.team].clear();
    assert.equal(force(70),70);
    t.vx=130;
    setVisibility(w,'open');
    assert.equal(force(),0);
});

test('Frenzy leaves steering, Spring back and the original four-second timer under pilot control',()=>{
    const {s,t,w,press,fly}=helm('gnath',340,['plating']);
    s.vx=98;t.vx=-65;
    assert(press().ok);
    fly(22);
    assert(press(undefined,'barrage').ok);
    const end=w.tick+120;
    assert.equal(s.barrageUntil,end);
    assert(press().ok);
    fly(10);
    assert(s.vx<-200);
    fly(30);
    fly(12,{turn:1,strafe:1});
    assert(s.angle>.05&&s.vy>0);
    fly(end-w.tick);
    assert(!pilotSkills(w,s)[1].active);
});

test('A targeting-only controller can start a frenzy but cannot change pilot movement',()=>{
    const {w,s,t,fly}=helm('gnath',205);
    t.vx=-60;
    setVisibility(w,'open');
    createActor(w,'player',{id:'gunner',name:'Gunner',scope:[s.id],observe:'scope',
        channels:['targeting'],kind:'external',priority:10,enabled:true,canDelegate:false,expires:90});
    assert(issue(w,'gunner',{type:'ability',ships:[s.id],ability:'barrage'}).ok);
    fly(2);
    assert(pilotSkills(w,s)[1].active);
    assert.equal(s.vx,0);
});
done(measures);
