'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('pilot-feedback');
const {starters}=require('../dist/modules/core/voyage-fits');
const {buildEncounter}=require('../dist/modules/core/voyage-encounters');
const {pilotSkills,BREACH_BRAKE_TICKS}=require('../dist/modules/core/abilities');
const {step}=require('../dist/modules/core/simulation');
const {Pilot,pilotSkillLine}=require('../dist/modules/web/pilot');
const {evasiveCue}=require('../dist/modules/web/voyage-hazards');

function launch(id){
    const {mode,fleet}=starters.find(s=>s.id===id);
    const {world,roots}=buildEncounter(mode,42,0,0,fleet);
    const s=world.ships.find(s=>s.root===roots[0]);
    const keys=new Set(),sounds=[],messages=[];
    const pilot=new Pilot({world,keys,view:{hero:s.id,reducedMotion:true},score:{cue:name=>sounds.push(name)}});
    pilot.feedback=(text,failed)=>messages.push({text,failed});
    pilot.update=()=>{};
    const drive=()=>pilotSkills(world,s)[0];
    const line=()=>pilotSkillLine(drive(),s,world.tick);
    const fly=n=>{for(let i=0;i<n;i++){pilot.tick();step(world);}};
    return {world,s,keys,pilot,drive,line,fly,sounds,messages};
}

test('Breach switches from rush to counter-thrust, then shows recharge after Shift',()=>{
    const {world,s,pilot,drive,line,fly,keys,sounds}=launch('arc');
    assert.equal(line(),'Ready');
    pilot.activate('1');
    assert.equal(line(),'Rush · 1.4s');
    assert.deepEqual(sounds,['breach']);
    fly(s.driveBurn.until-world.tick-BREACH_BRAKE_TICKS);
    assert.equal(line(),'Brake · 0.8s');
    fly(1);
    assert(s.controlForce.x<0);
    assert.equal(evasiveCue(s,s.angle,drive(),false),'Braking');
    keys.add('shift');fly(1);
    assert(!drive().active&&drive().remaining>0);
    assert.match(line(),/^\d+\.\d s$/);
    pilot.activate('1');
    assert.deepEqual(sounds,['breach']);
});

test('The directional legend, committed side, audio and active label agree for slide and turn',()=>{
    for(const [id,skill] of [['kite','slide'],['shrike','pivot']]){
        for(const key of ['q','e',undefined]){
            const {s,keys,pilot,line,sounds,messages}=launch(id);
            assert.equal(line(),'Ready · Q/E + 1');
            if(key)keys.add(key);
            pilot.activate('1');
            const side=key==='q'?'port':'starboard';
            assert.equal(s.boostSide,side);
            assert(line().toLowerCase().startsWith(side+' · '));
            assert.deepEqual(sounds,[skill]);
            assert(!messages[0].failed&&messages[0].text.endsWith(side));
        }
    }
});

test('Assisted steering keeps the new bearing after Snap turn releases',()=>{
    const {s,pilot,fly,drive}=launch('shrike');
    const before=s.angle;
    pilot.style='assisted';
    pilot.activate('1');
    fly(s.driveBurn.until);
    assert(!drive().active&&Math.cos(s.angle-before)<-.95);
    const after=s.angle;
    fly(24);
    assert(Math.cos(s.angle-after)>.995);
});

test('Full stop stays quiet at rest, cues once in motion and shows the live burn',()=>{
    const {s,pilot,line,sounds,messages,drive}=launch('flint');
    s.vx=s.vy=0;
    pilot.activate('1');
    assert.equal(line(),'Already stopped');
    assert(messages[0].failed&&!drive().remaining&&!sounds.length);
    s.vx=45;
    assert.equal(line(),'Ready');
    pilot.activate('1');
    assert.equal(line(),'Brake · 1.5s');
    assert.deepEqual(sounds,['brake']);
});

test('Collision advice names only a fitted, available escape maneuver',()=>{
    const ship={vx:90,vy:0,angle:0,cap:{acceleration:20}};
    const cue=(id,patch={})=>evasiveCue(ship,0,{id,remaining:0,...patch},false);
    assert.match(cue('slide'),/Slide/);
    assert.match(cue('brake'),/Full stop/);
    for(const id of ['slide','pivot','brake','breach']){
        assert.doesNotMatch(cue(id),/reverse/i);
        assert.match(cue(id,{remaining:5}),/Shift/);
        assert.match(cue(id,{blocked:'Drive lost'}),/Shift/);
        assert.match(cue(id,{active:true}),id==='brake'?/Braking/:/Cut burn/);
    }
});
done();
