'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-yard');
const {startRun,freshProfile,command,readRun,parseProfile,secondChoices,secondPrice,hasSecondPick,
    fleetOffers,offers,workshop}=require('../dist/modules/core/voyage');
const {canFit,fit}=require('../dist/modules/core/voyage-fits');
const {storyAt}=require('../dist/modules/core/voyage-stories');
const {activePairs}=require('../dist/modules/core/hull-mods');
const {yard,plans,route}=require('../dist/modules/web/voyage-pages');

// Assisted results isolate the salvage journal from combat outcomes.
function wreck(id='tern',seed=42,choice='knots-return'){
    let p=startRun({...freshProfile(),patterns:['votive']},id,seed,true,2);
    const run=()=>readRun(p,p.last);
    const order=a=>p=command(p,p.last,a);
    const reload=()=>{const before=run();p=parseProfile(JSON.stringify(p));assert.deepEqual(run(),before);};
    function win(){
        order({type:'launch',fork:0,formation:'spear'});
        order({type:'result',cause:'clear',ticks:60,plates:run().fleet.map(()=>55)});
        if(run().phase==='story')order({type:'story',id:choice});
        if(run().phase==='signal')order({type:'signal',listen:true});
    }
    win();
    return {run,order,reload,win};
}
const ids=(r,i=0)=>secondChoices(r,i).map(u=>u.id);
const chart=r=>route(r,0,'spear');

test('Same free upgrade offers varied additive and horizontal paid choices, stable through previews and replay',()=>{
    const upgrades=new Set(),refits=new Set();
    // Same mail contract, fork and fitting for every run.
    const seeds=Array.from({length:500},(_,i)=>i).filter(i=>storyAt('pilot',i,1,0,2).id==='knots').slice(0,12);
    assert.equal(seeds.length,12);
    for(const seed of seeds){
        const {run,order,reload}=wreck('tern',seed);
        order({type:'draft',id:'mod-caliber-1'});
        const r=run(),cards=secondChoices(r,0);
        assert.equal(new Set(ids(r)).size,3);
        assert(cards.some(u=>u.id==='mod-vector-1'));
        assert(cards.some(u=>u.patch));
        for(const u of cards){
            assert(canFit(r.mode,r.fleet,u,r.picks)&&(!u.rare||r.known.includes(u.id)));
            assert.equal(secondPrice(r,u),u.mod?2:3);
            (u.mod?upgrades:refits).add(u.id);
        }
        reload();assert.deepEqual(ids(run()),ids(r));
        const choice=cards.find(u=>u.patch);
        order({type:'buy',id:choice.id});
        assert.deepEqual(run().fleet,fit(r.mode,r.fleet,choice));
        assert.equal(run().scrap,0);reload();
    }
    assert(upgrades.size>=4&&refits.size>=4);
});

test('A second mod completes a pair, leaves no third pick and expires on the next jump',()=>{
    const {run,order,reload,win}=wreck();
    order({type:'draft',id:'mod-caliber-1'});
    const r=run(),html=yard(r);
    assert.match(chart(r),/data-cost="2" data-deal="standard"/);
    assert.match(html,/Keeps all gear/);
    assert.doesNotMatch(html,/Upgrade used|Save 1|ic-deal/);
    const shown=[...html.matchAll(/data-action="buy:([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(shown.slice().sort(),ids(r).sort());
    shown.forEach((id,i)=>assert(plans(r,i+1,true).includes('data-action="buy:'+id+'"')));
    assert.deepEqual(run(),r);
    const offMenu=workshop({...r,phase:'draft'}).find(u=>!shown.includes(u.id));
    assert(offMenu);assert.throws(()=>order({type:'buy',id:offMenu.id}));
    order({type:'buy',id:'mod-vector-1'});
    assert.deepEqual(run().fleet[0].mods,['caliber','vector']);
    assert.equal(activePairs(run().fleet[0])[0].label,'Extra bow mount');
    assert.equal(run().scrap,1);assert(!hasSecondPick(run()));
    assert.match(chart(run()),/Second pick used · 2 scrap spent/);
    assert.doesNotMatch(chart(run()),/Saved 1|data-action="yard"/);
    reload();win();order({type:'draft',id:workshop(run())[0].id});
    assert.notDeepEqual(ids(run()),ids(r));
    assert(hasSecondPick(run()));
    order({type:'launch',fork:0,formation:'spear'});
    assert(!hasSecondPick(run()));
});

test('Promotions, repairs and direct escort purchases use real hulls, legal crew and current prices',()=>{
    const {run,order,reload}=wreck('watch');
    order({type:'draft',id:'mod-caliber-1',index:1});
    const r=run(),hire=secondChoices(r,0).find(u=>u.recruit);
    assert(hire&&secondPrice(r,hire)===1);
    assert.throws(()=>order({type:'buy',id:hire.id,index:1}));
    for(let i=1;i<r.fleet.length;i++){
        assert(!secondChoices(r,i).some(u=>u.recruit));
        const html=yard(r,'mixed',i);
        for(const u of secondChoices(r,i))assert(html.includes('data-action="buy:'+u.id+'"'));
    }
    order({type:'lead',index:1});
    const moved=run();
    assert.deepEqual(ids(moved,2),ids(r,2));
    assert(ids(moved).includes('mod-vector-1'));
    order({type:'repair',index:2});
    assert.deepEqual(ids(run()),ids(moved));
    assert.equal(run().scrap,1);
    assert.throws(()=>order({type:'buy',id:'mod-vector-1'}));
    const crew=secondChoices(run(),0).find(u=>u.recruit);
    order({type:'buy',id:crew.id});
    assert.equal(run().fleet.at(-1).name,crew.recruit.name);
    assert(!hasSecondPick(run()));reload();

    const more=wreck('watch'),recruit=offers(more.run()).find(u=>u.recruit);
    more.order({type:'draft',id:recruit.id});
    const before=more.run(),index=before.fleet.length-1,job=secondChoices(before,index).find(u=>u.mod);
    assert.equal(secondPrice(before,job),1);
    more.order({type:'buy',id:job.id,index});
    assert.deepEqual(more.run().fleet[0],before.fleet[0]);
    assert.deepEqual(more.run().fleet[index].mods,[job.mod]);
    assert.equal(more.run().scrap,before.scrap-1);
    assert.match(chart(more.run()),/Saved 1/);
    assert(!hasSecondPick(more.run()));more.reload();
});

test('A fleet package, cash and a completed paid pick each close every ship’s yard',()=>{
    for(const pick of ['package','scrap','paid']){
        const {run,order,reload}=wreck('watch',42,'knots-sort');
        order({type:'draft',id:pick==='package'?fleetOffers(run()).find(u=>u.fleetMod).id:pick==='paid'?'mod-caliber-1':'scrap'});
        if(pick==='paid')order({type:'buy',id:ids(run())[0]});
        assert(!hasSecondPick(run()));
        assert.throws(()=>order({type:'buy',id:'mod-vector-1',index:1}));
        reload();
    }
});
done();
