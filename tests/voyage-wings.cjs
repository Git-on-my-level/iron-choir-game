'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-wings');
const {starters,upgrades,canFit,fit,previewFit,fitDetail,hasBothWings,wingChoices,wingRatio,setWingRatio,
    wingManifest,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {makeShip}=require('../dist/modules/core/ships');
const {deckReserve}=require('../dist/modules/core/carriers');
const {validateBlueprint}=require('../dist/modules/core/validation');
const {fittedMount}=require('../dist/modules/core/hull-mods');

const crew=id=>starters.find(s=>s.id===id).fleet;
const card=id=>upgrades.find(u=>u.id===id);
const build=b=>makeShip(b,'ship',0,0,0);
const ratios=[[12,0],[9,2],[6,4],[3,6],[0,8]];

test('The first wing keeps its full complement and cannot order an unearned mix',()=>{
    for(const [id,ratio,manifest] of [['motes',0,'12 fighters'],['bombers',4,'8 bombers']]){
        const [ship]=fit('pilot',crew('tern'),card(id));
        assert.equal(wingRatio(ship),ratio);
        assert.equal(wingManifest(ship),manifest);
        assert(!hasBothWings(ship));
        assert.deepEqual(wingChoices(ship),[]);
        assert.throws(()=>setWingRatio(ship,2),/Unavailable/);
        assert(!canFit('pilot',[ship],card(id),[]));
    }
});

test('Learning the other design splits capacity on every deck and permits both pure endpoints',()=>{
    for(const [id,other,decks] of [['votive','bombers',1],['pall','motes',1],['vigil','motes',2]]){
        const fleet=crew(id),before=JSON.stringify(fleet),mode=fleet.length===1?'pilot':'admiral';
        const [mixed,...escort]=fit(mode,fleet,card(other));
        assert.deepEqual(escort,fleet.slice(1));
        assert.equal(JSON.stringify(fleet),before);
        assert.equal(wingRatio(mixed),2);
        assert.equal(wingManifest(mixed),6*decks+' fighters + '+4*decks+' bombers');
        assert.deepEqual(wingChoices(mixed),ratios.map(([interceptors,bombers],ratio)=>({ratio,interceptors,bombers})));
        let ship=mixed;
        for(const ratio of [0,1,2,3,4,0]){
            ship=setWingRatio(ship,ratio);
            assert.deepEqual(validateBlueprint(JSON.parse(JSON.stringify(ship))),ship);
            assert.equal(wingRatio(ship),ratio);
            assert.equal(ship.wing,ratio===4?'bomber':'interceptor');
            assert.equal(wingChoices(ship).length,5);
            for(const pick of ['motes','bombers'])assert(!canFit(mode,[ship],card(pick),[]));
            const [interceptors,bombers]=ratios[ratio];
            const built=build(ship);
            assert.equal(built.cap.reserveCraft,decks*(interceptors+bombers));
            assert.deepEqual(built.parts.filter(p=>p.deck).map(p=>deckReserve(p.deck)),Array(decks).fill({interceptors,bombers}));
        }
        for(const bad of [-1,1.5,5,'2',null,NaN])assert.throws(()=>setWingRatio(mixed,bad),/Unavailable/);
        assert.equal(wingRatio(mixed),2);
    }
});

test('A wing choice follows its own hull through upgrades, utility swaps and restoration',()=>{
    const fleet=fit('admiral',crew('loom'),card('bombers'));
    const ship=setWingRatio(fleet[0],3);
    assert(!hasBothWings(fleet[1]));
    const [ranked]=fit('admiral',[ship],nextUpgrade(ship,'deck'));
    assert.equal(wingManifest(ranked),'3 fighters + 6 bombers');
    const off=previewFit('admiral',[ranked],card('repair'));
    assert(off.removed.includes('3 fighters')&&off.removed.includes('6 bombers')&&off.removed.includes('Flight control idle'));
    assert(!hasBothWings(off.ship));
    assert.deepEqual(wingChoices(off.ship),[]);
    assert.equal(wingManifest(off.ship),'');
    assert.equal(build(off.ship).cap.reserveCraft,0);
    assert.throws(()=>setWingRatio(off.ship,4),/Unavailable/);
    const on=previewFit('admiral',[off.ship],card('motes'));
    assert.equal(wingRatio(on.ship),3);
    assert(on.added.includes('Flight control active'));
    assert.equal(wingChoices(on.ship).length,5);
    assert.equal(wingManifest(on.ship),wingManifest(ranked));
});

test('The preview distinguishes a capacity trade from an old journal’s complete replacement',()=>{
    for(const [id,other,lost,gained] of [['votive','bombers','6 fighters','4 bombers'],['vigil','motes','8 bombers','12 fighters']]){
        const fleet=crew(id),mode=fleet.length===1?'pilot':'admiral',pick=card(other);
        const now=previewFit(mode,fleet,pick);
        assert.deepEqual(now.removed,[lost]);
        assert.deepEqual(now.added,[gained,'Adjustable wing mix']);
        assert(fitDetail(fleet[0],now.ship,pick).includes(wingManifest(now.ship)));
        const old=previewFit(mode,fleet,pick,false);
        assert.deepEqual(old.ship,fit(mode,fleet,pick,false)[0]);
        assert.deepEqual(old.ship,validateBlueprint({...fleet[0],...pick.patch}));
        assert(!Object.hasOwn(old.ship,'wingMix'));
        assert.deepEqual(old.removed,[wingManifest(fleet[0])]);
        assert.deepEqual(old.added,[wingManifest(old.ship)]);
    }
});

test('The same assisted Votive purchase replays as a replacement in old tickets and a mix in edition two',()=>{
    const {freshProfile,startRun,command,readRun,parseProfile}=require('../dist/modules/core/voyage');
    const orders=[{type:'launch',fork:0,formation:'spear'},{type:'result',cause:'clear',plates:[100],ticks:100},
        {type:'story',id:'knots-sort'},{type:'draft',id:'bombers'}];
    for(const edition of [undefined,2]){
        let p=startRun({...freshProfile(),patterns:['votive','bombers']},'votive',47,true,edition);
        const act=a=>p=command(p,'pilot',a);
        const load=()=>readRun(parseProfile(JSON.stringify(p)),'pilot');
        orders.forEach(act);
        const original=load(),wing=ratio=>act({type:'wing',index:0,ratio});
        if(!edition){
            assert.equal(wingManifest(original.fleet[0]),'8 bombers');
            assert.throws(()=>wing(2));
            continue;
        }
        assert.equal(wingRatio(original.fleet[0]),2);
        for(const ratio of [1,4,0,3,2]){
            wing(ratio);
            const restored=load();
            assert.equal(wingRatio(restored.fleet[0]),ratio);
            assert.equal(restored.scrap,original.scrap);
            assert.deepEqual(restored.picks,original.picks);
            assert.deepEqual(restored.armor,original.armor);
            assert.equal(p.runs.pilot.orders.length,orders.length+Number(ratio!==2));
        }
    }
});

test('A deck conversion lists the displaced utility, actual lost mounts, deck beams and skills',()=>{
    for(const id of ['tern','kite','arc']){
        const [b]=crew(id),pick=card('motes');
        const {ship,removed,added}=previewFit('pilot',[b],pick);
        const guns=bp=>build(bp).parts.filter(p=>fittedMount(bp,p)).length;
        assert(removed.includes((guns(b)-guns(ship))+' main guns'));
        assert(removed.includes(id==='arc'?'Fire-control computers':'Repair fabricators'));
        for(const item of ['2 deck beams','1 flight deck','12 fighters','Scramble'])assert(added.includes(item),item);
        assert(fitDetail(b,ship,pick).includes('12 fighters'));
    }
    const [base]=crew('arc'),[paired]=fit('pilot',[base],card('repair'));
    const single=previewFit('pilot',[paired],card('ballast'));
    assert.deepEqual(single.removed,['1 repair fabricator']);
    assert.deepEqual(single.added,['Extra capacitor']);
});
done();
