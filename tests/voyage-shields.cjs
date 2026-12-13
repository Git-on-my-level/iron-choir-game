'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-shields');
const {fittedFaces,shieldFaceState,shieldReadout}=require('../dist/modules/web/voyage-shields');
const {starters}=require('../dist/modules/core/voyage-fits');
const {makeShip,resolvePower}=require('../dist/modules/core/ships');
const build=(id,slot=0)=>makeShip(starters.find(s=>s.id===id).fleet[slot],'b1',0,0,0);

test('Warn before a face fails even while total charge exceeds 80%',()=>{
    const s=build('tern'),mask=fittedFaces(s);
    assert.equal(mask,15);
    assert.equal(shieldReadout(s,mask).weak,undefined);
    s.shields[1]=s.cap.shieldMax[1]*.4;
    assert(s.shields.reduce((a,b)=>a+b)>.8*s.cap.shieldMax.reduce((a,b)=>a+b));
    const {weak}=shieldReadout(s,mask);
    assert.equal(weak.name,'Starboard');
    assert.equal(weak.state,'low');
    assert.equal(weak.label,'40%');
    assert.equal(shieldFaceState(40.01,100),'ready');
    assert.equal(shieldFaceState(.1,100),'down');
    assert.equal(shieldFaceState(.11,100),'low');
});

test('Down takes priority over low and normal recharge retires the warning',()=>{
    const s=build('tern'),mask=fittedFaces(s);
    s.shields[0]*=.3;s.shields[3]*=.1;
    assert.equal(shieldReadout(s,mask).weak.name,'Port');
    s.shields[2]=0;
    const {weak}=shieldReadout(s,mask);
    assert.equal(weak.name,'Stern');
    assert.equal(weak.state,'down');
    resolvePower(s,1/30);
    assert.equal(shieldReadout(s,mask).weak.state,'low');
    for(let i=0;i<300;i++)resolvePower(s,1/30);
    assert.equal(shieldReadout(s,mask).weak,undefined);
});

test('A dead emitter differs from an unfitted flank or a shieldless flight deck',()=>{
    const s=build('shoal',2),mask=fittedFaces(s);
    assert.equal(mask,5);
    const read=()=>shieldReadout(s,mask);
    assert.equal(read().weak,undefined);
    assert.deepEqual(read().faces.map(f=>f.state),['ready','none','ready','none']);
    s.cap.shieldMax[0]=s.shields[0]=0;
    assert.equal(read().weak.state,'offline');
    s.shields[2]*=.2;
    assert.equal(read().weak.name,'Stern');
    const carrier=build('votive');
    assert.equal(fittedFaces(carrier),0);
    assert.equal(shieldReadout(carrier,0).weak,undefined);
});

done();
