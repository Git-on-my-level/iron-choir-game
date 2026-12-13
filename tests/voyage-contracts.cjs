'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-contracts');
const {starters,upgrades,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {activePairs,rankOf}=require('../dist/modules/core/hull-mods');
const {contracts,eligibleContracts,contractOffers,contractFleet,advanceContract}=require('../dist/modules/core/voyage-contracts');
const starter=id=>starters.find(s=>s.id===id);
const job=id=>contracts.find(c=>c.id===id);

test('Every departure has three distinct, replayable jobs with compatible physical pairs',()=>{
    assert.equal(new Set(contracts.map(c=>c.id)).size,contracts.length);
    assert(contracts.length>=8);
    for(const s of starters){
        const untouched=JSON.stringify(s),eligible=eligibleContracts(s),seen=new Set();
        for(const c of eligible){
            assert(c.name&&c.client&&c.quote&&c.goal);
            assert(c.target>=1&&Number.isInteger(c.target));
            if(s.mode==='pilot')assert(!['formation','crew'].includes(c.id));
            const initial=contractFleet(s.fleet,c.start),paid=contractFleet(initial,c.reward);
            assert(paid.some(b=>activePairs(b).some(p=>[p.a,p.b].includes(c.start)&&[p.a,p.b].includes(c.reward))));
            s.fleet.forEach((b,i)=>{
                assert.equal(rankOf(initial[i],c.start),nextUpgrade(b,c.start)?1:0);
                assert.equal(rankOf(initial[i],c.reward),0);
                assert.equal(rankOf(paid[i],c.reward),nextUpgrade(b,c.reward)?1:0);
            });
        }
        for(let seed=0;seed<80;seed++){
            const hand=contractOffers(s,seed);
            assert.equal(hand.length,3);
            assert.deepEqual(hand,contractOffers(s,seed));
            assert.equal(new Set(hand.map(c=>c.start)).size,3);
            assert.equal(hand.filter(c=>c.start==='deck'||c.reward==='deck').length,
                s.fleet.some(b=>b.utility==='carrier')?1:0);
            hand.forEach(c=>{assert(eligible.includes(c));seen.add(c.id);});
        }
        assert.deepEqual(seen,new Set(eligible.map(c=>c.id)));
        assert.equal(JSON.stringify(s),untouched);
    }
    assert.deepEqual(contractOffers(starter('tern'),42).map(c=>c.id),['reserve','yard','salvage']);
});

test('Reward ranks include recruits, preserve existing parts and skip capped or incompatible ships',()=>{
    const recruit=id=>upgrades.find(u=>u.id===id).recruit;
    const crew=[...starter('vigil').fleet,recruit('opal'),recruit('gnath')];
    const once=contractFleet(crew,'screen'),twice=contractFleet(once,'screen');
    assert.deepEqual(once.map(b=>rankOf(b,'screen')),[1,1,1,1,0]);
    assert.deepEqual(twice.map(b=>rankOf(b,'screen')),[2,2,2,2,0]);
    assert.deepEqual(contractFleet(twice,'screen'),twice);
    assert.deepEqual(contractFleet(once,'deck').map(b=>rankOf(b,'deck')),[1,0,0,0,0]);
    assert(crew.every(b=>rankOf(b,'screen')===0));
});

// Each fixture is the launch state and raw result, before repairs and filtering casualties.
function advance(id,opts={}){
    const fleet=opts.fleet??starter('watch').fleet;
    const path=opts.path??[0];
    const run={fleet,path,depth:path.length-1,armor:opts.armor??fleet.map(()=>100),
        phase:'deployed',contract:id,progress:opts.n??0,formation:opts.formation??'spear',scrap:opts.scrap??1};
    const a={type:'result',cause:opts.cause??'clear',plates:opts.plates??fleet.map(()=>100),ticks:120,recovery:opts.recovery};
    return advanceContract(job(id),run,a);
}

test('Only won fights count. Caches, routes and a full purse use the actual launch and result',()=>{
    for(const c of contracts){
        assert.equal(advance(c.id,{cause:'clock',scrap:9,recovery:'Tern',path:[1]}),0);
        assert.equal(advance(c.id,{n:c.target,recovery:'Tern',path:[1]}),c.target);
        assert.equal(advanceContract(c,{progress:0},{type:'repair',index:0}),0);
    }
    assert.equal(advance('salvage'),0);
    assert.equal(advance('salvage',{recovery:'Pip',n:1}),2);
    assert.equal(advance('courier',{recovery:'Tern'}),0);
    assert.equal(advance('courier',{path:[1],recovery:'Tern'}),1);
    assert.equal(advance('hazard',{path:[0]}),0);
    assert.equal(advance('hazard',{path:[1,1],n:1}),2);
    assert.equal(advance('survey',{path:[1,1,0],n:1}),1); // Guardian is never the repair route.
    assert.equal(advance('survey',{path:[1,1,0,1],n:1}),1);
    assert.equal(advance('survey',{path:[1,1,0,0],n:1}),2);
    assert.equal(advance('reserve',{scrap:3}),0);
    assert.equal(advance('reserve',{scrap:4}),1);
});

test('Armor checks compare every ship before dock repairs. A lost ship fails both checks',()=>{
    assert.equal(advance('clean',{armor:[88,70,100],plates:[88,72,100]}),1);
    assert.equal(advance('clean',{armor:[88,70,100],plates:[88,69,100]}),0);
    assert.equal(advance('shelter',{plates:[100,79,100]}),0);
    assert.equal(advance('shelter',{plates:[100,80,100]}),1);
    assert.equal(advance('shelter',{path:[1]}),0);
    assert.equal(advance('shelter',{path:[1,1,0]}),0);
    for(const id of ['clean','shelter'])assert.equal(advance(id,{plates:[100,100,0]}),0);
});

test('Admiral formations must be flown in order. Ship counts and decks use the survivors',()=>{
    assert.equal(advance('formation',{formation:'screen'}),0);
    assert.equal(advance('formation',{formation:'line'}),1);
    assert.equal(advance('formation',{formation:'line',n:1}),1);
    assert.equal(advance('formation',{formation:'screen',n:1}),2);
    const fleet=[...starter('watch').fleet,...starter('votive').fleet];
    assert.equal(advance('crew',{fleet}),1);
    assert.equal(advance('crew',{fleet,plates:[90,75,0,88]}),0);
    assert.equal(advance('carrier',{fleet,plates:[80,80,0,88]}),1);
    assert.equal(advance('carrier',{fleet,plates:[80,80,80,0]}),0);
    assert.equal(advance('airmail',{fleet}),0);
    assert.equal(advance('airmail',{fleet,recovery:'Pip'}),1);
    assert.equal(advance('airmail',{fleet,recovery:'Pip',plates:[80,80,80,0]}),0);
});

test('A purchase counts only in an open yard. A free fitting or a second buy at that wreck cannot advance it',()=>{
    const c=job('yard'),buy={type:'buy',id:'mod-vector-1'};
    const first={pick:{mod:'caliber'}},r={phase:'route',progress:0,last:{fitted:[first]}};
    assert.equal(advanceContract(c,r,{type:'draft',id:buy.id}),0);
    assert.equal(advanceContract(c,r,buy),1);
    assert.equal(advanceContract(c,{...r,progress:1,last:{fitted:[first,{pick:{mod:'vector'}}]}},buy),1);
    assert.equal(advanceContract(c,{...r,last:{fitted:[{pick:{fleetMod:'vector'}}]}},buy),0);
    assert.equal(advanceContract(c,{...r,progress:1},buy),2);
});

const {startRun,freshProfile,readRun,command,parseProfile,workshop,secondChoices,secondPrice}=require('../dist/modules/core/voyage');

test('Two paid orders at different wrecks pay once. Invalid buys, a third pick and reload cannot pay twice',()=>{
    let p=startRun(freshProfile(),'tern',42,true,2,{remix:true,contract:'yard'});
    const run=()=>readRun(p,'pilot');
    const order=a=>p=command(p,'pilot',a);
    assert.deepEqual(run().fleet[0].mods,['mender']);
    for(let i=0;i<2;i++){
        order({type:'launch',fork:0,formation:'spear'});
        order({type:'result',cause:'clear',ticks:120,plates:[88],recovery:'Tern'});
        if(i)order({type:'signal',listen:true});
        else order({type:'story',id:'knots-return'});
        const free=workshop(run()).find(u=>u.mod!=='screen');
        order({type:'draft',id:free.id});
        const r=run(),paid=secondChoices(r,0).find(u=>u.mod);
        assert.equal(r.progress,i);
        assert.throws(()=>order({type:'buy',id:'missing'}));
        assert.deepEqual(run(),r);
        order({type:'buy',id:paid.id});
        const after=run();
        assert.equal(after.progress,i+1);
        assert.equal(after.scrap,r.scrap-secondPrice(r,paid)+(i?2:0));
        assert.throws(()=>order({type:'buy',id:paid.id}));
        p=parseProfile(JSON.stringify(p));
        assert.deepEqual(run(),after);
    }
    assert.deepEqual(p.honors.jobs,['yard']);
    assert.equal(run().last.paidJob.mod,'screen');
    const scrap=run().scrap;
    order({type:'launch',fork:0,formation:'spear'});
    assert.equal(run().scrap,scrap);
    assert.equal(run().progress,2);
});

test('A successful recovery pays only survivors. Earned jobs replay outside the rolled hand on compatible ships',()=>{
    const opt={remix:true,contract:'courier'};
    const fresh=freshProfile();
    assert.throws(()=>startRun(fresh,'tern',42,true,2,opt));
    let p=startRun(fresh,'watch',42,true,2,opt);
    const order=a=>p=command(p,'admiral',a);
    order({type:'launch',fork:1,formation:'spear'});
    const result={type:'result',cause:'clear',ticks:60,plates:[77,0,89]};
    assert.throws(()=>order({...result,recovery:'Unknown'}));
    order({...result,recovery:'Pip'});
    p=parseProfile(JSON.stringify(p));
    const r=readRun(p,'admiral');
    assert.deepEqual(r.last.paidJob,{ships:['Tern','Lark'],mod:'vector'});
    assert.equal(r.scrap,1+r.last.bounty+2);
    assert.equal(r.recovered,1);
    assert(r.fleet.every(b=>activePairs(b).some(p=>p.part==='main')));
    const replay=startRun(p,'tern',42,true,2,opt);
    assert.deepEqual(readRun(parseProfile(JSON.stringify(replay)),'pilot').fleet[0].mods,['caliber']);
    assert.throws(()=>startRun(fresh,'tern',42,true,2,{remix:true,contract:'formation'}));
});
done();
