'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-stories');
const {storyAt,storyChoices,hasStory}=require('../dist/modules/core/voyage-stories');
const {starters}=require('../dist/modules/core/voyage-fits');
const {freshProfile,startRun,readRun,command,parseProfile,redraw,workshop,secondChoices,secondPrice,signals}=require('../dist/modules/core/voyage');

const depths=[1,3,5,6,8];
function crew(starter,seed,depth=1,fork=0){
    const {mode,fleet}=starters.find(x=>x.id===starter);
    return {mode,fleet,seed,depth,path:Array(depth).fill(fork),scrap:2,armor:fleet.map(()=>80),known:[]};
}
const find=(r,id)=>storyChoices(r).find(x=>x.id===id);

test('Five distinct events stay off signal jumps, with both forks drawn from the local sector',()=>{
    assert.deepEqual(Array.from({length:10},(_,i)=>i).filter(hasStory),depths);
    assert(depths.every(depth=>!signals[depth]));
    assert.throws(()=>storyAt('pilot',0,2,0));
    for(const mode of ['pilot','admiral']){
        const sectors=[new Set(),new Set(),new Set()];
        for(let seed=0;seed<64;seed++){
            const ids=new Set();
            for(const depth of depths)for(const fork of depth%3===0?[0]:[0,1]){
                const card=storyAt(mode,seed,depth,fork);
                assert(card.name&&card.teaser&&card.story);
                assert(!ids.has(card.id),card.id);
                ids.add(card.id);
                sectors[Math.floor((depth-1)/3)].add(card.id);
            }
        }
        assert.deepEqual(sectors.map(pool=>pool.size),[8,8,8]);
        assert.equal(new Set(sectors.flatMap(pool=>[...pool])).size,24);
    }
    assert.deepEqual(depths.map(d=>storyAt('pilot',42,d,0).id),['knots','tide','paper','rain','nest']);
    assert.deepEqual(depths.map(d=>storyAt('admiral',42,d,0).id),['knots','ferry','twin','rain','pollen']);
});

test('New charts offer 36 distinct conversations per seat while preserving the tutorial routes',()=>{
    for(const starter of ['tern','watch']){
        const sectors=[new Set(),new Set(),new Set()],choices=new Set();
        for(let seed=0;seed<128;seed++){
            const offered=new Set();
            for(const depth of depths)for(const fork of depth%3===0?[0]:[0,1]){
                const r={...crew(starter,seed,depth,fork),edition:2,scrap:0};
                r.armor.fill(40);
                const card=storyAt(r.mode,seed,depth,fork,r.edition);
                assert.match(card.story,/“[^”]+”/);
                assert(!offered.has(card.id),card.name);
                offered.add(card.id);
                sectors[Math.floor((depth-1)/3)].add(card.id);
                const replies=storyChoices(r);
                assert(replies.some(c=>!c.disabled&&c.scrap>=0),card.name);
                for(const reply of replies){
                    assert(reply.id.startsWith(card.id+'-'));
                    assert(reply.label&&reply.impact&&reply.outcome);
                    choices.add(reply.id);
                }
            }
        }
        assert.deepEqual(sectors.map(s=>s.size),[12,12,12]);
        assert.equal(choices.size,108);
        const {mode}=crew(starter,42);
        for(const d of depths)assert.equal(storyAt(mode,42,d,0,2).id,storyAt(mode,42,d,0).id);
    }
    assert.equal(storyAt('pilot',2735886036,1,0,2).id,'knots');
    assert.equal(storyAt('admiral',652597897,1,1,2).id,'ferry');
});

test('Side jobs check the actual fighter and bomber mix, including a refitted carrier',()=>{
    const fighters={...crew('votive',0,1,1),edition:2};
    const rescue={...crew('votive',0,8,0),edition:2};
    const deck=(r,wingMix)=>({...r,fleet:[{...r.fleet[0],wingMix}]});
    assert.match(find(deck(fighters,4),'lifeboat-chase').disabled,/fighters/);
    assert(!find(deck(fighters,2),'lifeboat-chase').disabled);
    assert(!find(deck(fighters,0),'lifeboat-chase').disabled);
    assert.match(find(deck(rescue,0),'hatch-wing').disabled,/bombers/);
    assert(!find(deck(rescue,2),'hatch-wing').disabled);
    assert(!find(deck(rescue,4),'hatch-wing').disabled);
    const refit={...rescue,fleet:[{...rescue.fleet[0],utility:'repair',wingMix:2}]};
    assert.match(find(refit,'hatch-wing').disabled,/bombers/);
});

test('A broke crew at the armor floor and a fully repaired crew can always continue',()=>{
    const seen=new Set();
    for(const starter of ['tern','watch'])for(const depth of depths)for(let seed=0;seed<64;seed++){
        const r=crew(starter,seed,depth);
        for(const hp of [40,100]){
            r.scrap=0;
            r.armor.fill(hp);
            const before=structuredClone(r),choices=storyChoices(r);
            assert.deepEqual(r,before);
            assert.deepEqual(storyChoices(r),choices);
            assert.equal(new Set(choices.map(c=>c.id)).size,3);
            assert(choices.some(c=>!c.disabled&&c.scrap>=0&&c.armor.every(h=>h>=hp)));
            for(const c of choices){
                seen.add(c.id);
                assert(c.label&&c.impact&&c.outcome,c.id);
                assert.notEqual(c.armor,r.armor);
                assert.equal(c.armor.length,r.fleet.length);
                assert(c.armor.every(h=>h>=40&&h<=100));
                if(c.scrap<0)assert(c.disabled,c.id);
            }
        }
    }
    assert.equal(seen.size,72);
});

test('Fleet equipment, lost escorts, a repair cap and exact armor costs change the available deals',()=>{
    const r=crew('watch',3);
    r.armor=[90,43,100];
    const rescue=find(r,'ferry-picket');
    assert(!rescue.disabled);
    assert.deepEqual(rescue.armor,[100,63,100]);
    assert.match(rescue.impact,/Pip armor 43% → 63%/);
    const lone={...r,fleet:r.fleet.slice(0,1),armor:[90]};
    assert.match(find(lone,'ferry-picket').disabled,/escort/);
    assert.match(find(crew('tern',5),'knots-fly').disabled,/flight deck/);
    assert(!find(crew('votive',5),'knots-fly').disabled);
    assert(!find(crew('watch',5),'chain-cut').disabled); // Pip's beam bank
    assert.match(find(crew('tern',29),'chain-cut').disabled,/beam/);
    const tow=crew('tern',29);
    tow.armor=[57];
    assert.match(find(tow,'chain-tow').disabled,/58%/);
    tow.armor=[58];
    const accepted=find(tow,'chain-tow');
    assert(!accepted.disabled);
    assert.deepEqual(accepted.armor,[40]);
    assert.equal(accepted.scrap,3);
    assert.match(accepted.impact,/58% → 40%/);
    assert.match(find({...crew('tern',17),scrap:0},'sun-study').disabled,/1 scrap/);
});

// Only the battle result is assisted. Replay, purchase rules and receipts
// use the normal commands and the real departure snapshot.
function journey(starter,seed,plates,edition){
    const mode=starters.find(s=>s.id===starter).mode;
    let p=startRun(freshProfile(),starter,seed,true,edition);
    const run=()=>readRun(parseProfile(JSON.stringify(p)),mode);
    const order=a=>{p=command(p,mode,a);};
    order({type:'launch',fork:0,formation:'spear'});
    order({type:'result',cause:'clear',ticks:60,plates});
    assert.equal(run().phase,'story');
    return {run,order};
}

test('A second-edition order replays only against its own story deck',()=>{
    const legacy=journey('tern',0,[72]),modern=journey('tern',0,[72],2);
    assert.equal(legacy.run().edition,undefined);
    assert.equal(modern.run().edition,2);
    assert.throws(()=>legacy.order({type:'story',id:'freelunch-codes'}));
    assert.throws(()=>modern.order({type:'story',id:'freight-trace'}));
    const quoted=find(modern.run(),'freelunch-codes');
    modern.order({type:'story',id:quoted.id});
    assert.deepEqual(modern.run().last.storyChoice,quoted);
    assert.equal(modern.run().phase,'draft');
    legacy.order({type:'story',id:'freight-trace'});
    assert.equal(legacy.run().last.storyChoice.id,'freight-trace');
});

test('Journal rejects unavailable and repeated choices, then replays the quoted armor and scrap',()=>{
    const {run,order}=journey('tern',29,[40]);
    const r=run(),quote=find(r,'chain-tow');
    assert.throws(()=>order({type:'story',id:'chain-cut'}));
    assert.throws(()=>order({type:'story',id:'knots-fly'}));
    assert.throws(()=>order({type:'draft',id:'scrap'}));
    order({type:'story',id:quote.id});
    assert.throws(()=>order({type:'story',id:quote.id}));
    assert.equal(run().scrap,r.scrap+quote.scrap);
    assert.deepEqual(run().armor,quote.armor);
    order({type:'repair',index:0});
    assert.deepEqual(run().armor,[100]);
    assert.deepEqual(run().last.storyChoice,quote);
});

test('Archive discovery survives replay and a known pattern offers a yard deal instead',()=>{
    const {run,order}=journey('tern',17,[100]);
    const before=run();
    assert(!before.known.includes('furnace'));
    order({type:'story',id:'sun-study'});
    const r=run();
    assert.equal(r.scrap,before.scrap-1);
    assert(r.known.includes('furnace')&&r.last.gains.includes('furnace'));
    const known=find({...before,known:r.known},'sun-study');
    assert(!known.learn&&known.redraw&&known.discount);
    assert.match(known.impact,/Already known/);
});

test('A yard favor pays for just the first redraw and discounts a real second fitting at this wreck',()=>{
    const {run,order}=journey('watch',0,[90,75,95]);
    order({type:'story',id:'knots-sort'});
    const scrap=run().scrap;
    assert.equal(redraw(run()).cost,0);
    order({type:'reroll'});
    assert.equal(run().scrap,scrap);
    assert.equal(redraw(run()).cost,1);
    order({type:'draft',id:workshop(run())[0].id});
    const spare=secondChoices(run(),0).find(u=>!u.recruit);
    assert(spare);
    assert.equal(secondPrice(run(),spare),1);
    order({type:'buy',id:spare.id});
    assert.equal(run().scrap,scrap-1);
    order({type:'launch',fork:0,formation:'spear'});
    order({type:'result',cause:'clear',ticks:60,plates:[100,100,100]});
    order({type:'signal',listen:true});
    assert.equal(redraw(run()).cost,1);
    assert.equal(secondPrice(run(),spare),3);
    assert.equal(run().last.storyChoice,undefined);
});
done();
