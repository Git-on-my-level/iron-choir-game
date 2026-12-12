'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-signals');
const {startRun,readRun,command,freshProfile,signals,patternName}=require('../dist/modules/core/voyage');
const {mystery,signalReceipt,endPage}=require('../dist/modules/web/voyage-pages');

// Assisted result orders exercise the player-facing choices, never combat balance.
function journey(mode,patterns=[]) {
    let p=startRun({...freshProfile(),patterns},mode==='pilot'?'tern':'watch',652597897);
    const run=()=>readRun(p,mode);
    function order(a){p=command(p,mode,a);}
    function clear(plates) {
        if(run().phase==='draft')order({type:'draft',id:'scrap'});
        order({type:'launch',fork:0,formation:'spear'});
        order({type:'result',ticks:60,cause:'clear',plates:plates??run().fleet.map(()=>100)});
    }
    return {run,order,clear};
}

test('Signal salvage shows capped repairs and remains accurate after a flagship change',()=>{
    const {run,order,clear}=journey('admiral');
    clear();clear([45,98,100]);
    assert.match(mystery(run()),/Tern 45% → 65% · Pip 98% → 100% · Lark 100% → 100%/);
    const scrap=run().scrap;
    order({type:'signal',listen:false});
    assert.equal(run().scrap,scrap+2);
    assert.deepEqual(run().armor,[65,100,100]);
    const receipt=signalReceipt(run());
    assert.match(receipt,/Tern \+20 · Pip \+2/);
    assert.match(receipt,/Harmony closed/);
    order({type:'lead',index:1});
    order({type:'repair',index:1});
    assert.equal(signalReceipt(run()),receipt);
    clear();clear();
    assert.match(mystery(run()),/Armor already full/);
    assert.match(mystery(run()),/out of reach/);
});

test('The three signals explain each blueprint and make harmony a final victory',()=>{
    const {run,order,clear}=journey('pilot',['choir']);
    for(let i=1;i<=9;i++) {
        clear();
        if(!signals[i]) { assert.equal(signalReceipt(run()),''); continue; }
        const before=run(),name=patternName(signals[i].pattern);
        assert(mystery(before).includes(name));
        assert.match(mystery(before),/reach the transmitter/);
        order({type:'signal',listen:true});
        assert.deepEqual(run().fleet,before.fleet);
        const receipt=signalReceipt(run());
        assert(receipt.includes(name));
        assert.match(receipt,i===2?/Already known/:/Unlocked/);
    }
    assert.match(mystery(run()),/Every answer counts as a victory/);
    order({type:'ending',id:'open'});
    const ending=endPage(run());
    for(const text of ['The tenth voice','3 / 3 signals kept','Pilot victory unlocked · Votive','652597897','First Voice'])
        assert(ending.includes(text),text);
    for(const s of Object.values(signals))assert(ending.includes(s.name));
});

test('A missed signal closes harmony, while either other answer still wins',()=>{
    for(const id of ['warn','sever']) {
        const {run,order,clear}=journey('admiral',['vigil']);
        for(let i=1;i<=9;i++) {
            clear();
            if(signals[i])order({type:'signal',listen:i!==4});
        }
        assert.match(mystery(run()),/data-action="ending:open"[^>]*disabled/);
        assert.match(mystery(run()),/2 \/ 3 signals kept/);
        order({type:'ending',id});
        assert.equal(run().phase,'won');
        assert.match(endPage(run()),/Already in hangar · Last Vigil/);
    }
});
done();
