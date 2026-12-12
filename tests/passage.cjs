'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('passage');
const {freshPassage, sail, dock, drafts, restorePassage} = require('../dist/modules/core/passage');
const {assertWorld} = require('../dist/modules/core/invariants');
const {step} = require('../dist/modules/core/simulation');

test('A real victory earns one pick and stores wear without mutating the retry point', () => {
    const start={...freshPassage(),choice:'railgun'};
    const {world,lead}=sail(start);
    assert.throws(()=>dock(start,world,lead.root),/incomplete/);
    while(!world.ended && world.time<75)step(world);
    assertWorld(world);
    assert.equal(world.winner,0);
    const next=dock(start,world,lead.root);
    assert(next.plates.some(x=>x<1));
    assert.deepEqual(start.plates,[]);
    assert.deepEqual(restorePassage(JSON.stringify(next)),next);
    assert.deepEqual(restorePassage(JSON.stringify({...next,choices:['deck']})),freshPassage());
    assert.deepEqual(restorePassage(JSON.stringify({...next,plates:[1]})),freshPassage());
    assert.deepEqual(restorePassage('{'),freshPassage());
    assert.throws(()=>sail({...next,choice:'torpedo'}),/Invalid/);
    const retry=sail({...next,choice:'pulse'});
    assert.equal(retry.world.objective.kind,'extract');
    assert.equal(retry.lead.damageTaken,0);
    assert(retry.lead.parts.some(p=>p.kind==='armor'&&p.hp<p.maxHp));
    assertWorld(retry.world);
});

test('All 18 drafts stack on real hulls and recover the matching socket layout', () => {
    // Assisted transitions test construction and persistence only.
    function checkpoint(state,choice) {
        const start={...state,choice};
        const {world,lead}=sail(start);
        world.ended=true;world.winner=0;world.time=1;
        const result=dock(start,world,lead.root);
        assert.deepEqual(restorePassage(JSON.stringify(result)),result);
        return result;
    }
    let count=0;
    for(const weapon of drafts[0])for(const refit of drafts[1]) {
        const state=checkpoint(checkpoint(freshPassage(),weapon),refit);
        for(const choice of drafts[2]) {
            const {world,lead}=sail({...state,choice});
            assertWorld(world);
            const parts=lead.parts;
            assert.equal(lead.initial.weapon,weapon);
            assert.equal(lead.initial.reactorType==='pulse',refit==='pulse');
            assert.equal(lead.initial.batteryLayout==='broadside',refit==='broadside');
            assert.equal(world.ships.some(s=>s.name==='Pip'),refit==='scout');
            assert.equal(world.ships.some(s=>s.name==='Sable'),choice==='torpedo');
            assert.equal(parts.some(p=>p.kind==='firecontrol'&&p.connected),choice==='control');
            assert.equal(parts.some(p=>p.kind==='hangar'&&p.deck.stock===12),choice==='deck');
            assert.equal(parts.filter(p=>p.primary).length,choice==='deck'?(refit==='broadside'?5:4):refit==='broadside'?6:4);
            const complete=checkpoint(state,choice);
            assert.throws(()=>sail({...complete,choice}),/Invalid/);
            count++;
        }
    }
    assert.equal(count,18);
});
done();
