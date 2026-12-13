'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('carrier-mix');
const {createWorld,step,cutShip,disableSubsystem}=require('../dist/modules/core/simulation');
const {stageFirstFlight,updateCarriers,deckReserve,nextWing}=require('../dist/modules/core/carriers');
const {cost,deckLoadout,deckSpecification,blueprint,wingBlueprint}=require('../dist/modules/core/content');
const {makeShip,resolvePower}=require('../dist/modules/core/ships');
const {validateBlueprint}=require('../dist/modules/core/validation');
const {starters}=require('../dist/modules/core/voyage-fits');
const {issue}=require('../dist/modules/core/permissions');
const {setVisibility}=require('../dist/modules/core/observation');
const {assertWorld}=require('../dist/modules/core/invariants');
const votive=starters.find(s=>s.id==='votive').fleet[0];
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
function fixture(wingMix,patch={}){
    const bp=validateBlueprint({...votive,wingMix,...patch});
    const w=createWorld({mode:'custom',visibility:'open',seed:42,
        blue:[{blueprint:bp,count:1}],red:[{blueprint:blueprint('cormorant'),count:1}]});
    const [s,enemy]=w.ships;
    s.x=s.y=s.angle=0;
    enemy.x=6500;enemy.y=0;
    w.terrain=[];w.bounds=undefined;
    const bays=s.parts.filter(p=>p.deck);
    // Isolate one ordinary ready launch attempt per bay without simulating
    // every second between launches. The real-tick test below uses no skips.
    function cycle(){
        w.tick=w.tick+15-w.tick%15+1;w.time=w.tick/30;
        setVisibility(w,'open');
        resolvePower(s,0);
        for(const p of bays)p.deck.progress=p.deck.cycle;
        updateCarriers(w,1/30);
    }
    return {w,s,bays,cycle};
}
const orders=['FFFFFFFFFFFF','FBFBFFFFFFF','FBFBFBFBFF','FBFBFBBBB','BBBBBBBB'];
for(const [mix,order] of orders.entries())test('Single-deck Votive expends '+order+' once with the correct mass and timers',()=>{
    const {w,s,bays,cycle}=fixture(mix);
    assert.equal(bays.length,1);
    const {deck}=bays[0],loaded=s.cap.mass;
    const active=mix===4?3:4;
    const interceptors=12-mix*3,bombers=mix*2;
    assert.deepEqual(deckLoadout(s.initial),{interceptors,bombers,active});
    assert.equal(deck.activeLimit,active);
    assert.equal(cost(s.initial),cost(votive)+mix*(2*cost(wingBlueprint('bomber'))-3*cost(wingBlueprint('interceptor'))));
    let spent=0;
    for(const [i,letter] of [...order].entries()){
        const pending=order.slice(i);
        assert.deepEqual(deckReserve(deck),{interceptors:pending.split('F').length-1,bombers:pending.split('B').length-1});
        assert.equal(nextWing(deck),letter==='B'?'bomber':'interceptor');
        near(deck.cycle,letter==='B'?17:12);
        const mass=deck.craftMass;
        cycle();
        const craft=w.ships.find(c=>c.sortie);
        assert.equal(craft.initial.weapon,letter==='B'?'bomb':'beam');
        assert.equal(craft.sortie.serial,i+1);
        near(craft.cap.mass,mass);spent+=craft.cap.mass;
        near(loaded,s.cap.mass+spent);
        assert.equal(s.cap.reserveCraft,order.length-i-1);
        assertWorld(w);
        // Remove this sortie from the trial. No stock is returned.
        w.ships=w.ships.filter(c=>c!==craft);
    }
    cycle();
    assert.equal(w.metrics.craftLaunched,order.length);
    assert.deepEqual(deckReserve(deck),{interceptors:0,bombers:0});
    near(bays[0].mass,deck.dryMass);
});

test('An actual Scramble releases both hulls from one deck and honors its shared cap',()=>{
    const {w,s,bays,cycle}=fixture(2);
    stageFirstFlight(w,0);
    assert(issue(w,'player',{type:'ability',ability:'scramble',ships:[s.id]}).ok);
    step(w,150);
    const wing=w.ships.filter(c=>c.sortie);
    assert.deepEqual(wing.map(c=>c.initial.weapon),['beam','bomb','beam','bomb']);
    assert.deepEqual(deckReserve(bays[0].deck),{interceptors:4,bombers:2});
    assert.equal(w.metrics.collisions,0);
    assertWorld(w);
    cycle();
    assert.equal(w.metrics.craftLaunched,4);
    assert.match(s.flight.reason,/cap/);
});

test('Power loss preserves a queued bomber and the work already done',()=>{
    const {w,s,bays,cycle}=fixture(2);
    cycle();
    const deck=bays[0].deck;
    updateCarriers(w,1/30);
    const progress=deck.progress;
    assert(progress>0);
    for(const p of s.parts){
        if(p.kind==='reactor')p.output=0;
        if(p.kind==='capacitor')p.charge=0;
    }
    s.revision++;
    resolvePower(s,0);
    updateCarriers(w,1/30);
    assert.match(s.flight.reason,/power unavailable/);
    assert.equal(deck.progress,progress);
    assert.equal(nextWing(deck),'bomber');
    assert.deepEqual(deckReserve(deck),{interceptors:5,bombers:4});
    assertWorld(w);
});

test('Three surviving bombers hold a fourth while expended fighters stay expended',()=>{
    const {w,bays,cycle}=fixture(3),deck=bays[0].deck;
    for(let i=0;i<6;i++){
        cycle();
        w.ships=w.ships.filter(c=>!c.sortie||c.initial.weapon==='bomb');
        for(const c of w.ships.filter(c=>c.sortie))c.x=-5000-c.sortie.serial*300;
    }
    assert.equal(deck.serial,6);
    cycle();assert.equal(deck.serial,6);
    w.ships.splice(w.ships.findIndex(c=>c.sortie),1);
    cycle();assert.equal(deck.serial,7);
    assert.deepEqual(deckReserve(deck),{interceptors:0,bombers:2});
    assertWorld(w);
});

test('An obstructed bomber keeps its place and paired launch rails apply to both cycles',()=>{
    const {w,s,bays,cycle}=fixture(2,{mods:['deck','dynamo']});
    const deck=bays[0].deck;
    assert.equal(deckLoadout(s.initial).active,5);
    assert.equal(deck.activeLimit,5);
    near(deck.cycle,8);
    cycle();
    near(deck.cycle,17*2/3);
    w.terrain=[{id:'block',kind:'asteroid',x:s.x,y:s.y,radius:500,seed:42}];
    cycle();
    assert.equal(deck.serial,1);assert.equal(nextWing(deck),'bomber');
    assert.deepEqual(deckReserve(deck),{interceptors:5,bombers:4});
    w.terrain=[];
    cycle();
    assert.equal(deck.serial,2);
    near(deck.cycle,8);
    disableSubsystem(w,s.id,'hangar');
    assert.equal(w.metrics.reserveLost,8);
    assert.deepEqual(deckReserve(deck),{interceptors:0,bombers:0});
    assertWorld(w);
});

test('Protected split decks retain one owner and their individual next launch',()=>{
    const {w,s,bays,cycle}=fixture(2,{hull:'eidolon'});
    assert.equal(bays.length,3);
    cycle();
    assert.equal(w.metrics.craftLaunched,3);
    assert(w.ships.filter(c=>c.sortie).every(c=>c.departure));
    cutShip(w,s.id);
    const pieces=w.ships.filter(c=>c.root===s.root);
    assert(pieces.length>1);
    const surviving=pieces.flatMap(c=>c.parts.filter(p=>p.deck));
    assert(surviving.length>0);
    assert.equal(new Set(surviving.map(p=>p.id)).size,surviving.length);
    for(const {deck} of surviving){
        assert.equal(nextWing(deck),'bomber');
        assert.deepEqual(deckReserve(deck),{interceptors:5,bombers:4});
    }
    assert.equal(surviving.length*9+(w.metrics.reserveLost||0),27);
    assertWorld(w);
});

test('Legacy pure recipes, dormant unlock, strict ratios and deep magazines',()=>{
    for(const [wing,wingMix] of [['interceptor',0],['bomber',4]]){
        const old=validateBlueprint({...votive,wing}),explicit=validateBlueprint({...old,wingMix});
        assert(!Object.hasOwn(old,'wingMix'));
        assert.equal(explicit.wingMix,wingMix);
        assert.deepEqual(makeShip(old,'a',0,0,0).parts.find(p=>p.deck).deck,makeShip(explicit,'b',0,0,0).parts.find(p=>p.deck).deck);
        assert.equal(cost(old),cost(explicit));
    }
    for(const wingMix of [-1,5,.5,'2',null,true])assert.throws(()=>validateBlueprint({...votive,wingMix}));
    const dormant=validateBlueprint({...votive,utility:'repair',wingMix:2});
    assert.equal(dormant.wingMix,2);
    assert.deepEqual(deckLoadout(dormant),{interceptors:0,bombers:0,active:0});
    const deep=blueprint('umbra',{utility:'carrier',wingMix:2});
    assert.deepEqual(deckLoadout(deep),{interceptors:18,bombers:12,active:3});
    assert.equal(deckSpecification(deep).cycle,18);
});
done();
