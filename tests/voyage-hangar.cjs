'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-hangar');
const {starters,upgrades}=require('../dist/modules/core/voyage-fits');
const {buildEncounter}=require('../dist/modules/core/voyage-encounters');
const {fittedMount}=require('../dist/modules/core/hull-mods');
const {inMountArc,mountStats}=require('../dist/modules/core/fire-control');
const {pilotSkills}=require('../dist/modules/core/abilities');
const {issue}=require('../dist/modules/core/permissions');
const {step}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');

function launch(id,depth=0){
    const {mode,fleet}=starters.find(s=>s.id===id);
    const {world,roots}=buildEncounter(mode,42,depth,0,fleet);
    return {world,crew:roots.map(root=>world.ships.find(s=>s.root===root))};
}
const bank=s=>s.parts.filter(p=>fittedMount(s.initial,p));

test('New crews leave the original berths in order and deploy under their own power against Old Iron',()=>{
    const original=['tern','rook','kite','flint','watch','hook','procession','shoal','votive','vigil'];
    assert.deepEqual(starters.slice(0,original.length).map(s=>s.id),original);
    const names=new Set(starters.slice(0,original.length).flatMap(s=>s.fleet.map(b=>b.name)));
    for(const u of upgrades)if(u.recruit)names.add(u.recruit.name);
    for(const id of ['arc','shrike','pall','latch','loom','anchor']){
        const {world,crew}=launch(id,2);
        assert.equal(crew.length,['arc','shrike','pall'].includes(id)?1:3);
        for(const s of crew){
            assert(!names.has(s.name),s.name);
            names.add(s.name);
            assert(s.cap.acceleration>0&&s.cap.turn>0&&s.cap.generation>0,s.name);
            assert(bank(s).length&&bank(s).every(p=>p.connected&&p.supplied>.03),s.name);
            assert(pilotSkills(world,s).every(skill=>!skill.blocked),s.name);
        }
        assertWorld(world);
    }
});

test('Arc fires the plasma bank without spending its flak and Shrike trades reach for a faster crossing',()=>{
    const arc=launch('arc'),shrike=launch('shrike');
    const [breaker]=arc.crew,[racer]=shrike.crew;
    assert(breaker.parts.some(p=>p.supportMount==='defense'&&p.kind==='flak'&&p.supplied>0));
    assert(!breaker.parts.some(p=>p.kind==='shield'));
    assert(racer.parts.some(p=>p.kind==='shield'&&p.supplied>0));
    assert(racer.cap.acceleration>breaker.cap.acceleration);
    assert(mountStats(bank(racer)[0]).range<mountStats(bank(breaker)[0]).range);
    for(const [{world,crew:[ship]},weapon,count] of [[arc,'plasma',6],[shrike,'shard',12]]){
        assert(issue(world,'player',{type:'ability',ships:[ship.id],ability:'salvo'}).ok);
        assert.deepEqual(world.projectiles.map(p=>p.kind),Array(count).fill(weapon));
        assertWorld(world);
    }
});

test('Pall and both Twin Loom decks launch their own craft and debit only their own reserves',()=>{
    for(const [id,decks,stock,weapon] of [['pall',1,8,'bomb'],['loom',2,12,'beam']]){
        const {world,crew}=launch(id);
        const carriers=crew.filter(s=>s.cap.hangars);
        assert.equal(carriers.length,decks);
        for(const home of carriers)assert.equal(home.cap.reserveCraft,stock);
        step(world,125);
        for(const home of carriers){
            const wing=world.ships.filter(s=>s.sortie?.carrierRoot===home.root);
            assert.deepEqual(wing.map(s=>s.initial.weapon),[weapon]);
            assert.equal(home.cap.reserveCraft,stock-1);
        }
        assertWorld(world);
    }
});

test('Latchkey separates disruption from penetration and Anchor Song must turn to bring a bank to bear',()=>{
    const {crew:[bolt,...cutters]}=launch('latch');
    assert(bank(bolt).every(p=>mountStats(p).penetration>0));
    for(const s of cutters)assert(bank(s).every(p=>mountStats(p).shieldDisruption>0));
    const {world,crew:[hem,fathom,reef]}=launch('anchor');
    assert(hem.cap.serviceStock>0&&Number.isFinite(hem.cap.serviceStock));
    const bears=angle=>bank(fathom).filter(p=>inMountArc(fathom,p,fathom.angle+angle)).length;
    assert.deepEqual([bears(-Math.PI/2),bears(0),bears(Math.PI/2)],[3,0,3]);
    assert(reef.parts.some(p=>p.kind==='pd'&&p.supplied>0));
    assert.deepEqual(pilotSkills(world,fathom).map(skill=>skill.id),['pivot','barrage']);
    assert(issue(world,'player',{type:'ability',ships:[fathom.id],ability:'pivot',boostSide:'port'}).ok);
    assert.equal(fathom.boostSide,'port');
    assert(issue(world,'player',{type:'ability',ships:[fathom.id],ability:'barrage'}).ok);
    assert(fathom.barrageUntil>world.tick);
    assertWorld(world);
});
done();
