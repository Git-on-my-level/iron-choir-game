'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('carrier-departure');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {starters,upgrades,fit}=require('../dist/modules/core/voyage-fits');
const {stageFirstFlight}=require('../dist/modules/core/carriers');
const {issue}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
const measurements={};

function fixture(id,speed) {
    const start=name=>starters.find(f=>f.id===name).fleet;
    const bp=id==='tern'?fit('pilot',start(id),upgrades.find(u=>u.id==='motes'))[0]:start(id)[0];
    const w=createWorld({mode:'custom',visibility:'open',seed:42,
        blue:[{blueprint:bp,count:1}],red:[{blueprint:start('tern')[0],count:1}]});
    const [home,enemy]=w.ships;
    home.x=home.y=home.angle=home.omega=home.vy=0;
    home.vx=speed*home.cap.maxSpeed;
    enemy.x=6500;enemy.y=0;
    w.terrain=[];w.bounds=undefined;
    stageFirstFlight(w,0);
    function command(request){
        const result=issue(w,'player',{ships:[home.id],...request});
        assert(result.ok,JSON.stringify(result));
    }
    const press=ability=>command({type:'ability',ability});
    function fly(throttle){
        command({type:'manual',manual:{heading:0,turn:0,throttle,strafe:0}});
        step(w);
    }
    return {w,home,press,fly};
}

for(const id of ['votive','tern'])for(const reverse of [null,0,3,30]){
    const label=reverse===null?'automatic launch while backing':'Scramble and Crash reverse at tick '+reverse;
    test(id+' · '+label,()=>{
        const {w,home,press,fly}=fixture(id,reverse===null?-.75:.7);
        const stock=home.cap.reserveCraft;
        if(reverse!==null)press('scramble');
        for(let i=0;i<150;i++){
            if(i===reverse)press('reverse');
            fly(-1);
            if(i===0)assert.equal(w.metrics.craftLaunched,1);
        }
        measurements[id+' '+label]={launched:w.metrics.craftLaunched,damage:home.damageTaken,
            friendlyDamage:w.metrics.friendlyFleetCollisionDamage||0,velocity:home.vx};
        assert.equal(w.metrics.collisions,0);
        assert.equal(home.damageTaken,0);
        assert(home.vx<0);
        assert.equal(w.ships.filter(s=>s.sortie).length,w.metrics.craftLaunched);
        assert.equal(home.cap.reserveCraft,stock-w.metrics.craftLaunched);
        if(reverse!==null)assert(w.metrics.craftLaunched>=2);
        assertWorld(w);
    });
}

test('Rocks just beyond both exposed ports hold stock until one side opens',()=>{
    const {w,home,press,fly}=fixture('tern',0);
    const bay=home.parts.find(p=>p.deck),stock=bay.deck.stock;
    w.terrain=[-1,1].map(side=>({id:'rock'+side,kind:'asteroid',seed:42,radius:28,
        x:bay.x-60,y:side*215,vx:0,vy:0}));
    press('scramble');
    fly(0);
    assert.equal(bay.deck.stock,stock);
    assert.match(home.flight.reason,/obstructed/);
    w.terrain.shift();
    for(let i=0;i<15;i++)fly(0);
    assert.equal(bay.deck.stock,stock-1);
    assert(w.ships.find(s=>s.sortie).vy<0);
    assertWorld(w);
});
done(measurements);
