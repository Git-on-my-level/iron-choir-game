'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-conditions');
const {conditionAt,applyCondition}=require('../dist/modules/core/voyage-conditions');
const {buildEncounter,encounters}=require('../dist/modules/core/voyage-encounters');
const {freshProfile,startRun,readRun,command,sail,parseProfile}=require('../dist/modules/core/voyage');
const {starters}=require('../dist/modules/core/voyage-fits');
const {firstRockHit,strikeRock}=require('../dist/modules/core/asteroids');
const {refreshSensors}=require('../dist/modules/core/observation');
const {dist}=require('../dist/modules/core/math');
const {step}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');

function deploy(seed,depth,fork,starter='tern'){
    const {mode,fleet}=starters.find(s=>s.id===starter);
    const e=encounters(mode,seed,depth,false,true)[fork];
    const {world:w}=buildEncounter(mode,seed,depth,fork,fleet,'screen',false,true);
    const {rng}=w,objective=structuredClone(w.objective);
    const payload=w.ships.find(s=>s.root===objective?.targetRoot);
    const state=s=>s&&[s.x,s.y,s.vx,s.vy,...s.shields];
    const before=state(payload);
    applyCondition(w,e,seed,depth,fork);
    refreshSensors(w);
    assert.deepEqual(state(payload),before);
    assert.deepEqual(w.objective,objective);
    assert.equal(w.rng,rng);
    assert.equal(w.visibility,'open');
    assertWorld(w);
    return w;
}

test('Each sector swaps its own pair between lanes, leaving guardians unchanged',()=>{
    const names=new Set();
    for(let depth=0;depth<9;depth++){
        if(depth%3===2){
            assert.equal(conditionAt(42,depth,0),undefined);
            continue;
        }
        const lanes=[new Set(),new Set()];
        for(let seed=0;seed<32;seed++){
            const pair=lanes.map((lane,fork)=>{
                const c=conditionAt(seed,depth,fork);
                assert(c.name&&c.description);
                lane.add(c.id); names.add(c.id);
                return c.id;
            });
            assert.notEqual(pair[0],pair[1]);
        }
        assert.deepEqual(lanes[0],lanes[1]);
        assert.equal(lanes[0].size,2);
    }
    assert.equal(names.size,6);
});

test('Seed 42 replay keeps the old field and the new chart opens only the northern flank',()=>{
    function launch(expanded){
        const p=startRun(freshProfile(),'tern',42,expanded);
        const journal=command(p,'pilot',{type:'launch',fork:0,formation:'spear'});
        return sail(readRun(parseProfile(JSON.stringify(journal)),'pilot')).world;
    }
    const original=buildEncounter('pilot',42,0,0,starters[0].fleet).world;
    const old=launch(false),current=launch(true);
    assert.deepEqual(old.terrain,original.terrain);
    assert(current.terrain.length<old.terrain.length);
    assert.deepEqual(current.terrain,old.terrain.filter(t=>t.rim||t.y>=-250));
    assert.deepEqual(current.terrain,launch(true).terrain);
    assert.equal(firstRockHit(current,current.ships[0],current.ships[1]),undefined);
});

test('Reefs are solid, breakable and clear of ships, relays and the full courier lane',()=>{
    const seen=new Set();
    for(let seed=0;seed<32;seed++)for(const d of [0,1]){
        const fork=conditionAt(seed,d,0).id==='reef'?0:1;
        const e=encounters('admiral',seed,d,false,true)[fork];
        if(seen.has(e.kind))continue;
        seen.add(e.kind);
        const w=deploy(seed,d,fork,'vigil');
        const reefs=w.terrain.filter(t=>t.id.startsWith('reef-'));
        assert.equal(reefs.length,2);
        for(const r of reefs){
            assert(w.ships.every(s=>dist(s,r)>=s.radius+r.radius+70));
            assert(w.terrain.every(t=>t===r||dist(t,r)>=t.radius+r.radius+18));
            if(e.kind==='control')assert(dist(r,w.objective.point)>w.objective.radius+r.radius);
            if(e.kind==='convoy')assert(Math.abs(r.y)-r.radius>=425);
            assert.equal(firstRockHit(w,{x:-110,y:r.y},{x:110,y:r.y})?.rock,r);
        }
        if(e.kind==='hunt'){
            strikeRock(w,reefs[0],reefs[0].hp*2);
            step(w,1);
            assert(!w.terrain.includes(reefs[0]));
            assertWorld(w);
        }
    }
    assert.equal(seen.size,5);
});

test('Glass Sea drains only the forecast arcs, updates enemy reports and permits ordinary recharge',()=>{
    for(const fork of [0,1]){
        const w=deploy(42,4,fork);
        const arcs=conditionAt(42,4,fork).id==='ends'?[0,2]:[1,3];
        for(const s of w.ships){
            if(s.root===w.objective?.targetRoot)continue;
            const track=w.contacts[1-s.team].get(s.id);
            s.shields.forEach((mj,i)=>{
                const fraction=arcs.includes(i)?.25:1;
                assert.equal(mj,s.cap.shieldMax[i]*fraction);
                if(mj)assert.equal(track.snapshot.shields[i],fraction);
            });
        }
        const hero=w.ships[0],before=hero.shields.slice();
        step(w,1);
        for(const i of arcs)assert(hero.shields[i]>before[i]);
        assertWorld(w);
    }
});

test('The Throat changes actual motion and reported velocity in both directions',()=>{
    const signs=new Set();
    for(const [seed,d,f] of [[2,6,0],[2,7,1],[42,6,0],[42,6,1]]){
        const w=deploy(seed,d,f);
        const sign=conditionAt(seed,d,f).id==='inrush'?1:-1;
        signs.add(sign);
        const lines=w.ships.filter(s=>s.root!==w.objective?.targetRoot);
        const start=lines.map(s=>s.x);
        for(const s of lines){
            assert.equal(s.vx,(s.team?-35:35)*sign);
            assert.equal(w.contacts[1-s.team].get(s.id).vx,Math.round(s.vx/3)*3);
        }
        step(w,1);
        lines.forEach((s,i)=>assert((s.x-start[i])*(s.team?-1:1)*sign>0));
        assertWorld(w);
    }
    assert.equal(signs.size,2);
});

done();
