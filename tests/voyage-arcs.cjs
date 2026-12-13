'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-arcs');
const {arcId,arcIds,arcName,arcTitle,idForSeed,archiveArc,signalFor,endingFor,finalePrompt}=require('../dist/modules/core/voyage-arcs');
const {signals,endings,endingAvailable,command,startRun,freshProfile,readRun,parseProfile}=require('../dist/modules/core/voyage');
const {storyChoices}=require('../dist/modules/core/voyage-stories');

const jumps=[2,4,7],seeds=[1,2,3];
const history=mask=>[1,2,4].map(bit=>!!(mask&bit));

test('Legacy tickets keep the original radio calls and all three endings',()=>{
    const r={seed:3,signals:[true,true,true]};
    assert.equal(arcId(r),'original');
    assert.equal(arcName(r),'The Returning Call');
    assert.match(finalePrompt(r),/Inez/);
    for(let depth=1;depth<=9;depth++)assert.deepEqual(signalFor(r,depth),signals[depth]);
    assert.deepEqual(jumps.map(d=>signalFor(r,d).name),['A little black box','The drowned observatory','The hollow diver']);
    for(const id of Object.keys(endings))assert.deepEqual(endingFor(r,id),endings[id]);
});

test('A remix seed chooses the same cast in either seat and keeps ordinary signal rewards',()=>{
    assert.deepEqual(seeds.map(idForSeed),['bus','payroll','hold']);
    assert.deepEqual(arcIds.map(arcTitle),['Bus 13','The Payroll Job','Please Hold']);
    const calls=new Set(),prompts=new Set(),finales=new Set();
    for(const seed of seeds){
        for(const mode of ['pilot','admiral']){
            const r={mode,seed,signals:[true,true,true],remix:true};
            assert.equal(arcId(r),idForSeed(seed));
            assert.equal(arcName(r),arcTitle(arcId(r)));
            prompts.add(finalePrompt(r));
            assert(!finalePrompt(r).includes('Inez'));
            for(let d=1;d<=9;d++){
                const call=signalFor(r,d);
                if(!jumps.includes(d)){assert.equal(call,undefined);continue;}
                assert.equal(call.pattern,signals[d].pattern);
                assert.deepEqual(Object.keys(call).sort(),Object.keys(signals[d]).sort());
                assert.match(call.take,/^Keep /);
                assert.match(call.leave,/^Sell /);
                calls.add(call.name);
            }
            for(const ending of Object.keys(endings)){
                const finale=endingFor(r,ending);
                assert.equal(finale.choice,endings[ending].choice);
                assert.deepEqual(archiveArc(arcId(r),r.signals,ending),finale);
                finales.add(finale.name);
            }
        }
    }
    assert.equal(calls.size,9);
    assert.equal(prompts.size,3);
    assert.equal(finales.size,9);
});

test('Each call remembers past choices only, and both ordinary endings remember the last sale',()=>{
    for(const seed of seeds){
        const scenes=jumps.map(()=>new Set());
        for(let mask=0;mask<8;mask++){
            const r={seed,remix:true,signals:Object.freeze(history(mask))};
            for(const [i,d] of jumps.entries()){
                const atChoice=signalFor({...r,signals:r.signals.slice(0,i)},d);
                assert.deepEqual(signalFor(r,d),atChoice);
                scenes[i].add(atChoice.story);
            }
            assert.equal(endingAvailable(r,'open'),mask===7);
            for(const id of ['warn','sever']){
                assert(endingAvailable(r,id));
                assert.notEqual(endingFor(r,id).story,endingFor({...r,signals:history(mask^4)},id).story);
            }
        }
        assert.deepEqual(scenes.map(s=>s.size),[1,2,4]);
    }
});

// Only battle outcomes are assisted. Signals, costs, rewards, the ending gate
// and saved orders pass through the ordinary replay reader.
test('Real journals preserve the cast, purchases and the chosen ending through export and reload',()=>{
    for(const [seed,starter,mask,ending] of [[1,'tern',7,'open'],[2,'watch',5,'sever'],[3,'tern',2,'warn']]){
        const mode=starter==='tern'?'pilot':'admiral',answers=history(mask);
        let p=startRun(freshProfile(),starter,seed,true,2,{remix:true});
        const run=()=>readRun(p,mode);
        const order=a=>{p=command(p,mode,a);};
        for(let d=1;d<=9;d++){
            assert.equal(arcId(run()),idForSeed(seed));
            order({type:'launch',fork:0,formation:'spear'});
            order({type:'result',ticks:60,cause:'clear',plates:run().fleet.map((_,i)=>i?95:50)});
            const before=run();
            if(before.phase==='story'){
                order({type:'story',id:storyChoices(before).find(c=>!c.disabled).id});
            }else if(jumps.includes(d)){
                assert.equal(before.phase,'signal');
                const call=signalFor(before,d),listen=answers[jumps.indexOf(d)];
                p=parseProfile(JSON.stringify(p));
                assert.deepEqual(signalFor(run(),d),call);
                order({type:'signal',listen});
                const after=run();
                assert.equal(after.scrap,before.scrap+(listen?0:2));
                assert.deepEqual(after.armor,before.armor.map(hp=>listen?hp:Math.min(100,hp+20)));
                if(listen)assert(after.known.includes(call.pattern));
            }
            if(d<9)order({type:'draft',id:'scrap'});
        }
        assert.deepEqual(run().signals,answers);
        if(mask!==7)assert.throws(()=>order({type:'ending',id:'open'}));
        order({type:'ending',id:ending});
        p=parseProfile(JSON.stringify(p));
        assert.equal(run().phase,'won');
        assert.equal(run().ending,ending);
        const [saved]=p.honors.broadcasts;
        assert.deepEqual(saved,{seed,signals:answers,ending});
        assert.deepEqual(p.records[0].signals,answers);
        assert.deepEqual(endingFor(run(),ending),archiveArc(idForSeed(saved.seed),saved.signals,saved.ending));
        if(ending==='open'){
            const forged=structuredClone(p);
            forged.honors.broadcasts[0].signals[1]=false;
            assert.throws(()=>parseProfile(JSON.stringify(forged)));
        }
    }
});
done();
