'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-fleet');
const {command,readRun,startRun,freshProfile,parseProfile,patternName,offers,workshop,tuning,forShip,
    fleetChanges,fleetOffers,secondChoices,secondPrice,hasSecondPick}=require('../dist/modules/core/voyage');
const {fleetPackages,fit,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {makeShip}=require('../dist/modules/core/ships');

// Assisted results isolate yard rules and save replay from battle outcomes.
function yard(seed=42,starter='watch',fork=0){
    let profile=startRun(freshProfile(),starter,seed);
    const run=()=>readRun(profile,profile.last);
    const order=a=>profile=command(profile,profile.last,a);
    function win(plates=run().fleet.map((_,i)=>90-i*10)){
        order({type:'launch',fork,formation:'spear'});
        order({type:'result',cause:'clear',ticks:60,plates});
        if(run().phase==='signal')order({type:'signal',listen:true});
    }
    function reload(){
        const restored=parseProfile(JSON.stringify(profile));
        assert.deepEqual(readRun(restored,profile.last),run());
        return restored;
    }
    win();
    return {run,order,win,reload};
}

test('Fleet work installs one real rank per eligible hull and consumes the entire wreck',()=>{
    const {run,order,reload}=yard();
    const r=run(),[pack,crew,other]=fleetOffers(r);
    assert(pack.fleetMod&&crew.recruit&&other.fleetMod);
    assert.notEqual(pack.id,other.id);
    assert.equal(pack.mod,undefined);
    assert.equal(patternName(pack.id),pack.name);
    const changes=fleetChanges(r,pack);
    assert.equal(changes.length,3);
    assert.deepEqual(run(),r);
    assert.throws(()=>order({type:'draft',id:pack.id,index:1}));
    const missing=fleetPackages.find(x=>!fleetOffers(r).includes(x));
    assert.throws(()=>order({type:'draft',id:missing.id}));
    order({type:'draft',id:pack.id});
    const next=run();
    assert.equal(next.scrap,r.scrap);
    assert.deepEqual(next.armor,r.armor);
    assert.deepEqual(next.picks,[pack.id]);
    assert.equal(next.last.fitted.length,changes.length);
    for(const {index,before,ship} of changes){
        assert.deepEqual(ship,fit('admiral',[before],nextUpgrade(before,pack.fleetMod))[0]);
        assert.deepEqual(next.fleet[index],ship);
        assert.deepEqual(next.last.fitted[index],{before,ship,pick:pack});
        const built=makeShip(ship,'fixture',0,0,0);
        assert(built.parts.some(p=>p.primary&&p.connected));
        assert(!secondChoices(next,index).length);
    }
    assert(!hasSecondPick(next));
    assert.throws(()=>order({type:'buy',id:crew.id}));
    assert.throws(()=>order({type:'buy',id:'mod-relay-1',index:1}));
    order({type:'abandon'});
    const saved=reload();
    assert.deepEqual(saved.records[0].build,[pack.id]);
    saved.records[0].build=['fleet-unknown'];
    assert.throws(()=>parseProfile(JSON.stringify(saved)));
});

test('An escort can take its own refit and a different escort can use the original workshop',()=>{
    const {run,order,reload}=yard(0,'watch',1),r=run(),view=forShip(r,1);
    assert.deepEqual(view.armor,[80,90,70]);
    assert.deepEqual(view.fleet.map(b=>b.name),['Pip','Tern','Lark']);
    const fitPick=offers(view).find(u=>!offers(r).includes(u));
    assert(fitPick&&!fitPick.recruit);
    assert.throws(()=>order({type:'draft',id:fitPick.id}));
    for(const index of [-1,3,1.5,'1',null])assert.throws(()=>order({type:'draft',id:fitPick.id,index}));
    order({type:'draft',id:fitPick.id,index:1});
    assert.deepEqual(run().fleet[0],r.fleet[0]);
    assert.deepEqual(run().fleet[1],fit('admiral',view.fleet,fitPick)[0]);
    assert.deepEqual(run().armor,r.armor);
    assert.deepEqual(run().workshop,workshop(view).map(u=>u.mod));
    assert(!secondChoices(run(),1).some(x=>x.recruit));
    order({type:'lead',index:1});
    const before=run(),job=secondChoices(before,2).find(u=>u.mod);
    assert.equal(secondPrice(before,job),3);
    order({type:'buy',id:job.id,index:2});
    assert.deepEqual(run().fleet.slice(0,2),before.fleet.slice(0,2));
    assert.deepEqual(run().fleet[2].mods,[job.mod]);
    assert.equal(run().scrap,before.scrap-3);
    reload();
});

test('An extra recruit leaves only the original spare hand and can train for one scrap',()=>{
    const {run,win,order,reload}=yard(652597897);
    order({type:'draft',id:'scrap'});win();
    const r=run(),crew=fleetOffers(r).find(u=>u.recruit);
    assert(crew&&!offers(r).some(u=>u.recruit));
    assert.throws(()=>order({type:'draft',id:crew.id,index:0}));
    order({type:'draft',id:crew.id});
    const next=run(),index=next.fleet.length-1;
    assert.deepEqual(next.spares,offers(r).map(u=>u.id));
    assert.equal(next.fleet[index].name,crew.recruit.name);
    assert.equal(next.armor[index],100);
    const job=secondChoices(next,index).find(u=>u.mod);
    assert.equal(secondPrice(next,job),1);
    order({type:'buy',id:job.id,index});
    assert.equal(run().scrap,next.scrap-1);
    assert.deepEqual(run().fleet[index].mods,[job.mod]);
    assert.deepEqual(run().fleet[0],r.fleet[0]);
    assert(!hasSecondPick(run()));
    assert(!fleetOffers(run()).length);
    reload();
});

test('Fleet jobs skip capped ranks and incompatible gear. No packages for a lone ship or Pilot',()=>{
    const {run}=yard(),r=run();
    const pack=fleetPackages.find(u=>u.fleetMod==='field');
    const examples={...r,fleet:[{...r.fleet[0],mods:['field','field']},{...r.fleet[1],defense:'none'},r.fleet[2]]};
    assert(!fleetOffers(examples).includes(pack));
    assert.deepEqual(fleetChanges(examples,pack).map(change=>change.index),[2]);
    const lone={...r,fleet:r.fleet.slice(0,1),armor:r.armor.slice(0,1)};
    assert(fleetOffers(lone).length===2&&fleetOffers(lone).every(u=>u.recruit));
    const pilot=yard(42,'tern');
    assert.deepEqual(fleetOffers(pilot.run()),[]);
    assert.throws(()=>pilot.order({type:'draft',id:pack.id}));
    assert.throws(()=>forShip(pilot.run(),1));
});

test('An indexed radio upgrade keeps the crew discount without permitting a second recruit',()=>{
    const {run,order,reload}=yard();
    const r=run(),crew=offers(r).find(u=>u.recruit);
    order({type:'draft',id:tuning(forShip(r,1))[0].id,index:1});
    assert.deepEqual(run().fleet[1].mods,['relay']);
    assert.equal(secondPrice(run(),crew),1);
    assert.throws(()=>order({type:'buy',id:crew.id,index:1}));
    order({type:'buy',id:crew.id});
    assert.equal(run().scrap,r.scrap-1);
    assert.throws(()=>order({type:'buy',id:crew.id}));
    reload();
});
test('The second rank of a package is a second wreck, not another pick at the first',()=>{
    const {run,order,win,reload}=yard(0);
    order({type:'draft',id:'fleet-plating'});
    assert.throws(()=>order({type:'draft',id:'fleet-plating'}));
    win();
    order({type:'draft',id:'fleet-plating'});
    assert(run().fleet.every(b=>b.mods.join(',')==='plating,plating'));
    win();
    assert(!fleetOffers(run()).some(u=>u.id==='fleet-plating'));
    assert.throws(()=>order({type:'draft',id:'fleet-plating'}));
    order({type:'abandon'});
    assert.deepEqual(reload().records[0].build,['fleet-plating','fleet-plating']);
});
done();
