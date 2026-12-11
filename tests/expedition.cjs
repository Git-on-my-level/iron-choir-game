'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('expedition');
const {newExpedition,restoreExpedition,fitted,deploy,advance,fleetCost}=require('../dist/modules/core/expedition');
const {findFlagship,missions}=require('../dist/modules/core/first-command');
const {damagePart}=require('../dist/modules/core/ships');
const {assertWorld}=require('../dist/modules/core/invariants');
const armor=s=>s.parts.filter(p=>p.kind==='armor').sort((a,b)=>a.id-b.id);
const fresh=newExpedition();
const win=w=>{w.ended=true;w.winner=0;};
test('A held or lost battle cannot consume a kit or unlock a mission',()=>{
 const w=deploy(fresh),s=findFlagship(w);
 assert.throws(()=>advance(fresh,w,s.root));
 w.ended=true;
 for(const winner of [1,null]){w.winner=winner;assert.throws(()=>advance(fresh,w,s.root));}
 assert.deepEqual(fresh,newExpedition());
});
test('Salvage carries actual wear, repair restores plates and is charged once on victory',()=>{
 const w=deploy(fresh),s=findFlagship(w),p=armor(s)[0];
 damagePart(w,s,p,p.maxHp*.8);win(w);
 const next=advance(fresh,w,s.root);
 assert.equal(next.plates[0],.4);
 assert.equal(next.kits,2);
 for(const fit of [0,1,2]){
  const dry=deploy({...next,fit});
  const lead=findFlagship(dry),plate=armor(lead)[0];
  assert(Math.abs(plate.hp/plate.maxHp-.4)<1e-8);
  assert.equal(lead.damageTaken,0);
  assertWorld(dry);
 }
 next.repair=true;
 const trial=deploy(next),lead=findFlagship(trial);
 assert(armor(lead).every(p=>p.hp===p.maxHp));
 assert.equal(next.kits,2);win(trial);
 const after=advance(next,trial,lead.root);
 assert.equal(after.kits,1);assert.equal(after.repair,false);assert.equal(next.kits,2);
 assert.deepEqual(restoreExpedition(JSON.stringify(after)),after);
});
test('Drydock accepts only bounded, coherent checkpoints and known choices',()=>{
 assert.deepEqual(restoreExpedition('{broken'),fresh);
 for(const patch of [{index:6},{index:2},{times:[10]},{escorts:[1,1]},{escorts:[-1]},{doctrine:'sentry'},{kits:-1},{repair:true},{plates:[.5]},{previous:{time:-1,outcome:'Draw'}}])
  assert.deepEqual(restoreExpedition(JSON.stringify({...fresh,fit:2,...patch})),fresh);
 const saved={...fresh,fit:1,doctrine:'artillery',previous:{time:20,outcome:'Defeat'}};
 assert.deepEqual(restoreExpedition(JSON.stringify(saved)),saved);
 assert.equal(fitted(saved).weapon,'beam');
});
test('All fixed missions can start with any refit and the finale charges for the flagship',()=>{
 for(const fit of [0,1,2])for(let index=0;index<missions.length;index++){
  const s={...fresh,index,fit};assertWorld(deploy(s));
 }
 const over={...fresh,index:4,escorts:[0,1,2,3,4]};
 assert(fleetCost(over)>missions[4].budget);
 assert.throws(()=>deploy(over),/budget/);
});
done();
