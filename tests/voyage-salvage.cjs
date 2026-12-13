'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-salvage');
const {cacheAt,updateRecovery}=require('../dist/modules/core/voyage-salvage');
const {buildEncounter,encounters}=require('../dist/modules/core/voyage-encounters');
const {applyCondition}=require('../dist/modules/core/voyage-conditions');
const {starters}=require('../dist/modules/core/voyage-fits');
const {issue}=require('../dist/modules/core/permissions');
const {step}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');
const {blueprint}=require('../dist/modules/core/content');
const {dist,pointSegment}=require('../dist/modules/core/math');

const measurements={};
function deploy(id,depth=0,fork=0,seed=42,formation='spear'){
    const {mode,fleet}=starters.find(s=>s.id===id);
    const site=encounters(mode,seed,depth,false,true,2)[fork];
    const {world:w,roots}=buildEncounter(mode,seed,depth,fork,fleet,formation,false,true,2);
    applyCondition(w,site,seed,depth,fork);
    const rng=w.rng, pod=cacheAt(w,roots,seed,depth,fork);
    assert.deepEqual(pod,cacheAt(w,roots,seed,depth,fork));
    assert.equal(w.rng,rng);
    return {w,roots,pod};
}

test('Charted pods clear the opening line, ships, rocks and storm. Guardians have none',()=>{
    const sides=new Set();
    for(const id of ['tern','vigil'])for(let depth=0;depth<9;depth++){
        for(const fork of depth%3===2?[0]:[0,1]){
            const {w,roots,pod}=deploy(id,depth,fork);
            if(depth%3===2){assert.equal(pod,undefined);continue;}
            assert(pod&&Math.abs(pod.y)>pod.radius+300);
            sides.add(Math.sign(pod.y));
            assert(w.ships.every(s=>dist(s,pod)>s.radius+pod.radius));
            assert(w.terrain.every(t=>t.kind!=='asteroid'||dist(t,pod)>t.radius+pod.radius));
            assert(dist(pod,w.bounds.center)+pod.radius<w.bounds.stormRadius);
            updateRecovery(w,roots,pod);
            assert.equal(pod.collectedBy,undefined);
        }
    }
    assert.equal(sides.size,2);
});

test('A crowded flank still offers a direct, rock-free approach from a deployment ship',()=>{
    for(const args of [['votive',6,0,652597897],['vigil',7,1,2802611126,'screen']]){
        const {w,roots,pod}=deploy(...args);
        assert(pod);
        assert(w.ships.some(s=>roots.includes(s.id)&&w.terrain.every(t=>
            t.kind!=='asteroid'||pointSegment(t,s,pod)>t.radius+s.radius)));
    }
});

for(const id of ['tern','watch'])test(id+' can divert one ship, collect during combat and keep fighting',()=>{
    const {w,roots,pod}=deploy(id);
    const ship=w.ships.filter(s=>roots.includes(s.id)).sort((a,b)=>dist(a,pod)-dist(b,pod))[0];
    if(id==='watch')assert.notEqual(ship.id,roots[0]);
    const mission={kind:'move',point:{x:pod.x,y:pod.y}};
    assert(issue(w,'player',{type:'mission',ships:[ship.id],mission}).ok);
    while(!w.ended&&w.tick<300&&pod.tick===undefined){
        step(w);
        const rng=w.rng;
        updateRecovery(w,roots,pod);
        assert.equal(w.rng,rng);
    }
    assert.equal(pod.collectedBy,ship.name);
    assert.equal(pod.tick,w.tick);
    assert(w.metrics.shots>0&&!w.ended);
    measurements[id]={name:pod.collectedBy,tick:pod.tick,shots:w.metrics.shots};
    const first={...pod};
    step(w,15);
    updateRecovery(w,roots,pod);
    assert.deepEqual(pod,first);
    assert.equal(w.tick,first.tick+15);
    assertWorld(w);
});

test('A courier, enemy, sortie, unpowered hull and inert wreck cannot collect',()=>{
    const {w,roots}=deploy('watch',1);
    const s=w.ships[0],courier=w.ships.find(a=>a.root===w.objective.targetRoot);
    assert.equal(courier.name,'Courier');
    function collect(at){
        const pod={x:at.x,y:at.y,radius:120};
        updateRecovery(w,roots,pod);
        return pod.collectedBy;
    }
    assert.equal(collect(courier),undefined);
    assert.equal(collect(w.ships.find(a=>a.team===1)),undefined);
    // Keep a valid fleet root to isolate each eligibility check.
    s.sortie={carrierRoot:s.root,bayId:1,serial:1,home:s.id};
    assert.equal(collect(s),undefined);
    delete s.sortie;
    const cap=s.cap;
    s.cap={...cap,generation:0,stored:0};
    assert.equal(collect(s),undefined);
    s.cap={...cap,acceleration:0,turn:0,firepower:0,serviceRate:0,launchReady:0,grappleForce:0};
    assert.equal(collect(s),undefined);
    s.cap=cap;
    assert.equal(collect(s),s.name);
    assertWorld(w);
});

test('A pickup circle in an open court waits for actual material',()=>{
    const {world:w,roots}=buildEncounter('pilot',42,0,0,[blueprint('chime')]);
    const s=w.ships[0],pod={x:s.x,y:s.y+50,radius:8};
    assert(dist(s,pod)<s.radius);
    updateRecovery(w,roots,pod);
    assert.equal(pod.collectedBy,undefined);
    pod.y=s.y;
    updateRecovery(w,roots,pod);
    assert.equal(pod.collectedBy,s.name);
});
done(measurements);
