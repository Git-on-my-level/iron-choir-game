'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-deck');
const {startRun,freshProfile,readRun,command,parseProfile,sail,offers,secondChoices}=require('../dist/modules/core/voyage');
const {storyChoices,storyOpportunity}=require('../dist/modules/core/voyage-stories');
const {plans,route,draft}=require('../dist/modules/web/voyage-pages');
const {assertWorld}=require('../dist/modules/core/invariants');

function firstWin(id='votive',seed=2735886036){
    let profile=startRun({...freshProfile(),patterns:[id]},id,seed,true,2);
    const read=()=>readRun(parseProfile(JSON.stringify(profile)),profile.last);
    const order=a=>profile=command(profile,profile.last,a);
    const start=read();
    order({type:'launch',fork:0,formation:'spear'});
    order({type:'result',ticks:60,plates:start.fleet.map(()=>80),cause:'clear'});
    const opportunity=storyOpportunity(start,0);
    if(opportunity)assert(storyChoices(read()).some(c=>c.label===opportunity.label&&(!opportunity.ship||!c.disabled)));
    order({type:'story',id:storyChoices(read()).find(c=>!c.disabled).id});
    return {read,order,start};
}

test('A new carrier crew can fit both types on the first wreck and edit the actual magazine',()=>{
    for(const name of ['votive','pall','vigil','loom']){
        const {read,order}=firstWin(name);
        const card=offers(read()).find(u=>u.patch?.utility==='carrier');
        assert(card);
        const h=draft(read(),'mixed');
        assert(h.includes('data-pick="'+card.id+'"'));
        assert(h.includes('data-craft="bomber"')&&h.includes('data-craft="fighter"'));
        order({type:'draft',id:card.id});
        const first=read(),initial=first.fleet[0];
        const price=first.scrap,hand=secondChoices(first,0).map(c=>c.id);
        assert.equal(initial.wingMix,2);
        assert(route(first,0,'spear').includes('data-action="deck:0"'));
        for(const ratio of [0,4,2,1]){
            order({type:'wing',index:0,ratio});
            assert.equal(read().scrap,price);
            assert.deepEqual(secondChoices(read(),0).map(c=>c.id),hand);
            assert.match(plans(read(),0,false),new RegExp('data-action="mix:'+ratio+'"[^>]+aria-pressed="true"'));
        }
        order({type:'launch',fork:0,formation:'spear'});
        const {world}=sail(read());
        assertWorld(world);
        const decks=world.ships[0].parts.flatMap(p=>p.deck??[]);
        assert(decks.length);
        for(const d of decks)assert.deepEqual([d.stock,d.bombers],[11,2]);
        assert.throws(()=>order({type:'wing',index:0,ratio:4}));
    }
});
test('Unknown chart versions and unavailable or malformed wing changes cannot enter a run',()=>{
    assert.throws(()=>startRun(freshProfile(),'tern',1,false,2));
    assert.throws(()=>startRun(freshProfile(),'tern',1,true,3));
    const {read,order}=firstWin('loom');
    order({type:'draft',id:'bombers'});
    for(const [index,ratio] of [[0,5],[0,-1],[0,1.5],[0,'2'],[1,1],[3,3]])
        assert.throws(()=>order({type:'wing',index,ratio}));
    order({type:'wing',index:0,ratio:3});
    order({type:'lead',index:1});
    assert.equal(read().fleet[1].wingMix,3);
    assert.equal(read().fleet[0].wingMix,undefined);
});
test('Both route briefings show real equipment checks before the fight without awarding anything',()=>{
    const {start}=firstWin();
    const html=route(start,0,'spear');
    assert(html.includes('class="ic-opportunity" data-equipped="true"'));
    assert(html.includes('Keep Votive alive'));
    assert.equal(start.depth,0);
    assert.equal(start.scrap,1);
    assert(!start.last);
});
done();
