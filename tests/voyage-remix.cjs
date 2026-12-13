'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-remix');
const v=require('../dist/modules/core/voyage');
const {idForSeed}=require('../dist/modules/core/voyage-arcs');
const {storyChoices}=require('../dist/modules/core/voyage-stories');
const {contractOffers}=require('../dist/modules/core/voyage-contracts');
const {starters}=require('../dist/modules/core/voyage-fits');
const reload=p=>v.parseProfile(JSON.stringify(p));
// Journal fixtures only. Physical pickups and boss clearances have separate suites.
function voyage(p,seed,starter,ending,departure){
    p=v.startRun(p,starter,seed,true,2,departure);
    const mode=p.last,run=()=>v.readRun(p,mode);
    const send=a=>{p=v.command(p,mode,a);};
    for(let depth=0;depth<9;depth++){
        send({type:'launch',fork:0,formation:'spear'});
        const result={type:'result',ticks:90,cause:'clear',plates:run().fleet.map(()=>85)};
        if(depth%3!==2&&run().remix)result.recovery=run().fleet[0].name;
        else assert.throws(()=>send({...result,recovery:run().fleet[0].name}));
        send(result);
        const r=run();
        if(r.phase==='story')send({type:'story',id:storyChoices(r).find(c=>!c.disabled).id});
        if(r.phase==='signal')send({type:'signal',listen:ending==='open'});
        if(depth<8)send({type:'draft',id:'scrap'});
    }
    send({type:'ending',id:ending});
    const restored=reload(p);
    assert.deepEqual(v.readRun(restored,mode),run());
    return restored;
}

test('Record rotation preserves old radio calls, all nine outcomes and both seats without duplicate honors',()=>{
    let p=voyage(v.freshProfile(),42,'tern','open',{});
    // A previous edition had no honors object.
    delete p.honors;
    p=reload(p);
    assert.deepEqual(v.honors(p).legacy,['open']);
    for(const seed of [1,2,3])for(const ending of ['sever','warn','open']){
        const admiral=ending==='sever';
        p=voyage(p,seed,admiral?'watch':'tern',ending,admiral?{remix:true,veteran:true}:{remix:true});
        assert.equal(p.records[0].recovered,6);
    }
    for(let i=0;i<4;i++)p=voyage(p,42,'tern','open',{remix:true});
    assert.equal(p.records.length,12);
    assert(p.records.every(e=>e.remix));
    assert.deepEqual(p.honors.legacy,['open']);
    assert.deepEqual(p.honors.wins,['tern','watch']);
    assert.deepEqual(p.honors.veterans,['watch']);
    assert.equal(p.honors.broadcasts.length,9);
    assert.equal(new Set(p.honors.broadcasts.map(b=>idForSeed(b.seed)+b.ending)).size,9);
    assert.equal(p.honors.broadcasts[0].seed,42);
    for(const patch of [{legacy:['fake']},{veterans:['arc']},{jobs:['smuggler']},{broadcasts:p.honors.broadcasts.map(()=>p.honors.broadcasts[0])}]){
        assert.throws(()=>reload({...p,honors:{...p.honors,...patch}}));
    }
});
test('A Veteran or client cannot be bolted onto an earlier edition. A cache cannot pay for a failed fight',()=>{
    const p=v.freshProfile();
    for(const opts of [{veteran:true},{contract:'yard'},{remix:true,veteran:'yes'},{remix:true,contract:'bad'}])
        assert.throws(()=>v.startRun(p,'tern',42,true,2,opts));
    assert.throws(()=>v.startRun(p,'tern',42,true,undefined,{remix:true}));
    const signed=v.startRun(p,'tern',42,true,2,{remix:true,contract:'salvage'});
    const sailing=v.command(signed,'pilot',{type:'launch',fork:0,formation:'spear'});
    const loss={type:'result',cause:'adrift',ticks:90,plates:[0]};
    assert.throws(()=>v.command(sailing,'pilot',{...loss,recovery:'Tern'}));
    const lost=reload(v.command(sailing,'pilot',loss));
    assert.equal(lost.records[0].recovered,0);
    assert.deepEqual(v.honors(lost).jobs,[]);
});
test('Signed opening draws vary by route, stay deterministic and leave room beyond the promised reward',()=>{
    const hands=new Set();
    for(let seed=1;seed<=12;seed++){
        const starter=starters.find(s=>s.id==='tern');
        const c=contractOffers(starter,seed).find(c=>c.target>1);
        let p=v.startRun(v.freshProfile(),'tern',seed,true,2,{remix:true,contract:c.id});
        const run=()=>v.readRun(p,'pilot'),send=a=>{p=v.command(p,'pilot',a);};
        send({type:'launch',fork:0,formation:'spear'});
        send({type:'result',cause:'clear',ticks:90,plates:[87]});
        if(run().phase==='story')send({type:'story',id:storyChoices(run()).find(c=>!c.disabled).id});
        const hand=v.workshop(run()).map(u=>u.mod);
        assert.equal(hand.length,3);
        assert(!hand.includes(c.reward));
        assert.deepEqual(v.workshop(v.readRun(reload(p),'pilot')).map(u=>u.mod),hand);
        hands.add(hand.join(','));
    }
    assert(hands.size>=5);
});
const {routeChoices,freshRoute,itinerary}=require('../dist/modules/core/voyage-routes');
const {encounters}=require('../dist/modules/core/voyage-encounters');
test('The story selector keeps an exact seed and previews three distinct, playable itineraries',()=>{
    for(const n of [0,1,2,3,42,2802611126,0xffffffff]){
        const options=routeChoices(n);
        assert.equal(options[0].seed,n);
        assert.deepEqual(options,routeChoices(n));
        assert.equal(new Set(options.map(o=>o.arc)).size,3);
        for(const q of options){
            for(const mode of ['pilot','admiral']){
                const titles=[2,5,8].map(depth=>encounters(mode,q.seed,depth,false,true,2,true)[0].title);
                assert.deepEqual(q.guardians,titles);
            }
        }
        for(const other of options.slice(1))assert.notDeepEqual(other.guardians,options[0].guardians);
    }
});
test('New route favors a missing story and fresh guardians without changing the previous route',()=>{
    const known=[{seed:1},{seed:3}];
    const first=itinerary(1);
    for(let n=0;n<64;n++){
        const chosen=itinerary(freshRoute(n,1,known));
        assert.equal(chosen.arc,'payroll');
        assert(chosen.guardians.every((name,i)=>name!==first.guardians[i]));
    }
    assert.deepEqual(itinerary(1),first);
});
test('Only a disabled hunter stays behind. A new sector starts a fresh pursuit and history keeps its original opponents',()=>{
    const launch={type:'launch',fork:0,formation:'spear'},clear={type:'result',cause:'clear',plates:[90],ticks:60};
    for(const stop of [0,1,2,undefined]){
        let p=v.startRun(v.freshProfile(),'tern',42,true,2,{remix:true,veteran:true});
        const run=()=>v.readRun(p,'pilot'),send=a=>{p=v.command(p,'pilot',a);};
        for(let depth=0;depth<3;depth++){
            const active=stop===undefined||depth<=stop;
            assert.equal(v.chartSites(run())[0].hunter,active?'Repo':undefined);
            send(launch);
            const deployed=v.sail(run());
            assert.equal(deployed.site.hunter,active?'Repo':undefined);
            assert.equal(deployed.world.ships.some(s=>s.name==='Repo'),active);
            if(!active)assert.throws(()=>send({...clear,hunterDown:true}));
            assert.throws(()=>send({...clear,hunterDown:'Repo'}));
            assert.throws(()=>send({...clear,cause:'adrift',plates:[0],hunterDown:true}));
            send(depth===stop?{...clear,hunterDown:true}:clear);
            if(run().phase==='story')send({type:'story',id:storyChoices(run()).find(c=>!c.disabled).id});
            if(run().phase==='signal')send({type:'signal',listen:true});
            send({type:'draft',id:'scrap'});
            p=reload(p);
            assert.equal(v.chartSites(run(),depth)[0].hunter,active?'Repo':undefined);
        }
        assert.equal(v.chartSites(run())[0].hunter,'Cutglass');
    }
    const regular=v.command(v.startRun(v.freshProfile(),'tern',42,true,2,{remix:true}),'pilot',launch);
    assert.throws(()=>v.command(regular,'pilot',{...clear,hunterDown:true}));
});
done();
