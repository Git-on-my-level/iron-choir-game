'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('ship-combos');
const {advancedPairs,pairs,activePairs,newPair,pairUnlocks,nextPairMod}=require('../dist/modules/core/hull-mods');
const {starters,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {makeShip,damagePart,processBreaches,resolvePower,splitDisconnected}=require('../dist/modules/core/ships');
const {createWorld}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');
const {coolDefense}=require('../dist/modules/core/close-defense');
const {systems}=require('../dist/modules/web/voyage-diagrams');
const {trial,combination,performanceRows}=require('../dist/modules/web/fitting-preview');
const base=id=>starters.find(s=>s.id===id).fleet[0];
const build=b=>makeShip(b,'b1',0,0,0);
const metrics={
    firecontrol:['tracking','Fire control','fireControl'],
    heatsink:['cooling','Defense cooling','cooling'],
    thruster:['turn','Turn','turn'],
    repair:['stock','Repair stock','repairStock'],
    capacitor:['stored','Storage','stored']
};
const measured={};
for(const pair of advancedPairs)test(pair.label+' is one powered, destructible part in either order',()=>{
    const {a,b,part}=pair;
    const fit=(...mods)=>({...base(b==='deck'?'votive':'tern'),mods});
    const before=fit(a,a),after=fit(a,a,b),job=nextUpgrade(before,b);
    const [key,label,cap]=metrics[part];
    assert.deepEqual(activePairs(fit(a,b)),[]);
    assert.deepEqual(pairUnlocks(fit(b,a),a),[pair]);
    assert.deepEqual(pairUnlocks(before,b),[pair]);
    assert.equal(newPair(before,after),pair);
    assert.equal(nextPairMod(before,[b]),b);
    assert(combination(before,job).includes(pair.label));
    assert(trial(after,job).includes('data-pair="'+part+'"'));
    assert(!trial(before,job).includes('data-pair="'+part+'"'));
    assert(performanceRows(before,after,job).includes(label));
    const old=build(before),prior=old.parts.filter(p=>p.kind===part);
    for(const bp of [after,fit(b,a,a),fit(a,b,a),fit(a,b,b,a)]){
        assert.deepEqual(activePairs(bp),[pair]);
        assert.equal(build(bp).parts.filter(p=>p.kind===part).length,prior.length+1);
    }
    const w=createWorld({mode:'duel',seed:42}),s=build(after);
    w.ships=[s];w.terrain=[];
    const extra=s.parts.find(p=>p.kind===part&&!prior.some(q=>p.id===q.id));
    assert(extra.connected&&extra.mass>0);
    if(part==='capacitor')assert(extra.charge>0&&extra.dischargeRate>0);
    else assert(extra.demand>0&&extra.supplied>0);
    const start=systems(before)[key],end=systems(after)[key];
    assert(end>start);
    measured[part]={start,end,unit:key,demand:extra.demand,mass:extra.mass};
    assert.equal(s.cap.reserveCraft,old.cap.reserveCraft);
    assertWorld(w);
    if(part==='heatsink'){
        const post=s.parts.find(p=>p.kind==='pd');
        post.defenseHeat=1;coolDefense(post,1);
        assert(post.defenseHeat<1-.085);
    }
    const actual=s.cap[cap];
    damagePart(w,s,extra,extra.maxHp);
    if(part==='capacitor')assert(w.breachQueue.length>0);
    processBreaches(w);
    splitDisconnected(w,s);resolvePower(s,0);
    assert(s.cap[cap]<actual);
    assertWorld(w);
});
test('Host equipment gates the hardware and rank I still offers the original four combinations',()=>{
    assert.equal(pairs.length,4);
    const blocked={
        firecontrol:{utility:'firecontrol'},heatsink:{utility:'sentinel'},
        repair:{utility:'repair'},thruster:{hull:'wayfarer'},capacitor:{defense:'pd'}
    };
    for(const p of advancedPairs){
        const b={...base('tern'),...blocked[p.part],mods:[p.b,p.a]};
        assert.deepEqual(pairUnlocks(b,p.a),[]);
        assert.deepEqual(activePairs({...b,mods:[...b.mods,p.a]}),[]);
    }
    const b={...base('tern'),mods:['caliber','relay','screen','screen','field','field']};
    assert.equal(nextPairMod(b,['dynamo','relay','vector']),'vector');
    assert.deepEqual(pairUnlocks(b,'dynamo').map(p=>p.part),['heatsink','capacitor']);
    const text=combination(b,nextUpgrade(b,'dynamo'));
    assert(text.includes('Heat exchanger')&&text.includes('Reserve cell'));
    assert.equal(nextPairMod(b,['mender']),'mender');
});
done(measured);
