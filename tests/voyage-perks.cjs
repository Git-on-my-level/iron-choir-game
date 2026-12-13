'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-perks');
const {startRun,freshProfile,command,readRun,parseProfile,fleetOffers,offers,secondPrice,secondChoices}=require('../dist/modules/core/voyage');
const {draft,route,yard,plans}=require('../dist/modules/web/voyage-pages');

// Assisted outcomes reproduce the saved choice screens, not battle results.
function wreck(id='votive',seed=2735886036,choice='knots-sort',edition){
    let profile=startRun({...freshProfile(),patterns:['votive']},id,seed,true,edition);
    const run=()=>readRun(profile,profile.last);
    const order=a=>profile=command(profile,profile.last,a);
    const reload=()=>{profile=parseProfile(JSON.stringify(profile));};
    order({type:'launch',fork:0,formation:'spear'});
    order({type:'result',ticks:100,cause:'clear',plates:run().fleet.map(()=>65)});
    order({type:'story',id:choice});
    return {run,order,reload};
}
const chart=r=>route(r,0,'spear');
const yardButton=html=>html.match(/<button [^>]*data-action="yard"[^>]*>[\s\S]*?<\/button>/)?.[0];
const buyButton=html=>html.match(/<button [^>]*data-action="buy:[^"]+"[^>]*>/)?.[0];

test('Votive jump 2 shows the earned second pick before launch, then confirms actual spending',()=>{
    const {run,order,reload}=wreck();
    order({type:'draft',id:'mod-deck-1'});
    const r=run(),html=chart(r),cta=yardButton(html);
    assert.equal(r.scrap,2);
    assert(html.indexOf('Flight control I installed')<html.indexOf(cta));
    assert(html.indexOf(cta)<html.indexOf('class="ic-map"'));
    assert(html.indexOf(cta)<html.indexOf('data-action="launch"'));
    assert.equal(html.match(/data-action="yard"/g).length,1);
    assert.match(cta,/data-cost="1" data-deal="story"/);
    assert.match(cta,/Preview second pick · 1 scrap/);
    assert.match(cta,/Save 2 scrap · You have 2 · Expires on jump/);
    assert.doesNotMatch(cta,/disabled/);
    const preview=yard(r,'mixed'),first=buyButton(preview);
    assert.match(preview,/Any second pick · 1 scrap/);
    assert.doesNotMatch(preview,/Pair a recruit|Recruit \+ one ship/);
    assert.match(first,/data-cost="1"/);
    assert.match(plans(r,1,true,'mixed'),/data-action="buy:[^"]+"[^>]*>Buy [^<]+ · 1 scrap/);
    reload();
    assert.deepEqual(run(),r);
    assert.equal(yardButton(chart(run())),cta);
    const id=first.match(/buy:([^"]+)/)[1];
    order({type:'buy',id});
    assert.equal(run().scrap,1);
    assert(!yardButton(chart(run())));
    assert.match(chart(run()),/Second pick used · 1 scrap spent · Saved 2/);
});

test('A new Votive can add launch rails at the discounted price and sees the actual saving',()=>{
    const {run,order,reload}=wreck('votive',2735886036,'knots-sort',2);
    order({type:'draft',id:'mod-deck-1'});
    const r=run(),preview=yard(r),cta=yardButton(chart(r));
    assert.match(cta,/Save up to 2 scrap/);
    assert.match(preview,/Launch rails/);
    assert.match(preview,/Any second pick · 1 scrap/);
    assert.doesNotMatch(preview,/Upgrade used/);
    assert.match(buyButton(preview),/buy:mod-dynamo-1.*data-cost="1"/);
    assert.match(plans(r,1,true),/buy:mod-dynamo-1/);
    assert.equal(run().scrap,2);
    order({type:'buy',id:'mod-dynamo-1'});
    reload();
    assert.deepEqual(run().fleet[0].mods,['deck','dynamo']);
    assert.match(chart(run()),/Launch rails online/);
    assert.match(chart(run()),/Second pick used · 1 scrap spent · Saved 1/);
    assert.equal(run().scrap,1);
});

test('Free redraw is visibly consumed once. Taking cash or a fleet package closes the yard',()=>{
    const {run,order}=wreck();
    assert.match(draft(run()),/data-action="reroll"[^>]*data-free="true"/);
    order({type:'reroll'});
    const again=draft(run());
    assert.match(again,/Free redraw used/);
    assert.doesNotMatch(again,/First redraw free|data-free="true"/);
    assert.equal(run().scrap,2);
    order({type:'reroll'});
    assert.match(draft(run()),/data-action="reroll"[^>]*disabled[^>]*>[\s\S]*Redraws used/);
    order({type:'draft',id:'scrap'});
    assert.match(chart(run()),/Yard closed · No second pick/);
    assert(!yardButton(chart(run())));
    const admiral=wreck('watch',42);
    const upgrade=fleetOffers(admiral.run()).find(u=>u.fleetMod);
    assert.match(draft(admiral.run()),/Fleet upgrades use both picks/);
    admiral.order({type:'draft',id:upgrade.id});
    assert.match(chart(admiral.run()),/Fleet upgrade used both picks/);
    assert(!yardButton(chart(admiral.run())));
});

test('Crew deals put an eligible one-scrap card first without changing the original tabs',()=>{
    for(const hireFirst of [false,true]){
        const {run,order}=wreck('watch',42,'knots-return');
        const recruit=offers(run()).find(u=>u.recruit);
        order({type:'draft',id:hireFirst?recruit.id:'mod-caliber-1'});
        order({type:'repair',index:1});
        const r=run(),cta=yardButton(chart(r)),stock=secondChoices(r,0);
        assert.equal(r.scrap,1);
        assert.match(cta,/data-deal="crew"/);
        assert.match(cta,/from 1 scrap/);
        const highlights=yard(r,'mixed'),first=buyButton(highlights);
        assert.match(first,/data-cost="1"/);
        assert.doesNotMatch(first,/disabled/);
        const id=first.match(/buy:([^"]+)/)[1],card=stock.find(u=>u.id===id);
        assert.equal(secondPrice(r,card),1);
        assert(hireFirst?card.mod:card.recruit);
        assert(plans(r,1,true,'mixed').includes('data-action="buy:'+id+'"'));
        assert.deepEqual([...yard(r,'refit').matchAll(/data-action="buy:([^"]+)"/g)].map(m=>m[1]),stock.filter(u=>!u.mod).map(u=>u.id));
    }
});

test('A repair updates the shortfall immediately and an ordinary jump expires the offer',()=>{
    const {run,order}=wreck('watch',42,'knots-return');
    order({type:'draft',id:'plasma'});
    assert.match(yardButton(chart(run())),/Preview second pick · 3 scrap/);
    order({type:'repair',index:1});
    const cta=yardButton(chart(run()));
    assert.match(cta,/data-deal="standard" disabled/);
    assert.match(cta,/You have 1 · Need 2 more/);
    order({type:'launch',fork:0,formation:'spear'});
    assert.deepEqual(secondChoices(run(),0),[]);
});

test('Ship plans identify uncovered shield arcs for a recruited Needle',()=>{
    const {run,order}=wreck('watch',42);
    order({type:'draft',id:'wisp'});
    const r=run();
    assert.match(plans(r,r.fleet.length-1,false),/Bow \+ stern only/);
    assert.match(plans(r,0,false),/All arcs/);
});
done();
