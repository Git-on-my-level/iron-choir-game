'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('drift');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {observe}=require('../dist/modules/core/observation');
const {issue,winningIntent}=require('../dist/modules/core/permissions');
const {orderPreviews}=require('../dist/modules/web/order-preview');
const {stormWarning}=require('../dist/modules/web/outskirts');
const {fractureRocks,strikeRock,prepareRock}=require('../dist/modules/core/asteroids');
const {assertWorld}=require('../dist/modules/core/invariants');
const {dist}=require('../dist/modules/core/math');
const {erodeOutskirts}=require('../dist/modules/core/drift');
const {bodyContact}=require('../dist/modules/core/geometry');
const metrics={};
for(const mode of ['breakwater','narrows','ebbandrend','carrier','convoy','metropolis']){
    test(mode+' charts the corrosive front beyond all initial rim rocks',()=>{
        const w=createWorld({mode,seed:42}), b=w.bounds;
        const rocks=w.terrain.filter(t=>t.rim);
        assert(rocks.length>0 && rocks.every(t=>dist(t,b.center)+t.radius<b.stormRadius));
        assert(w.ships.every(s=>dist(s,b.center)+s.radius<b.stormRadius));
        const view=observe(w,'player');
        assert.deepEqual(view.bounds,b);
        view.bounds.center.x=12345;
        assert.equal(b.center.x,0);
        if(mode==='breakwater'||mode==='narrows'){
            const hulls=new Set(w.ships.map(s=>s.hull));
            assert.equal(w.ships.length,mode==='narrows'?2:15);
            for(const h of mode==='narrows'?['sundog','cairn']:['sundog','cairn','chime','mooring','petrel','fulmar'])assert(hulls.has(h));
            for(const [i,s]of w.ships.entries())for(const other of w.ships.slice(i+1))assert(!bodyContact(s,other));
        }
        assertWorld(w);
    });
}
function fixture(depth) {
    const w=createWorld({mode:'duel',seed:42}),s=w.ships[0],b=w.bounds;
    w.ships=[s];w.terrain=[];
    Object.assign(s,{x:b.stormRadius+depth*b.band,y:0,angle:0,vx:0,vy:0});
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}}).ok);
    return {w,s,b};
}
test('Only exposed material erodes, with increasing wear and no edge impulse',()=>{
    const damage=[];
    for(const depth of [-1,.25,1.25]){
        const {w,s}=fixture(depth),x=s.x;
        step(w,14);
        assert(!w.metrics.stormDamage);
        step(w);
        assert(Math.abs(x-s.x)<1e-6 && Math.abs(s.vx)<1e-6);
        damage.push(w.metrics.stormDamage||0);
        assert.equal(!!stormWarning(w,new Set([s.id])),depth>0);
        assertWorld(w);
    }
    assert(!damage[0] && damage[1]>0 && damage[2]>2*damage[1]);
    metrics.firstPulse=damage;
    const {w,s}=fixture(0);
    w.tick=15;w.time=.5;erodeOutskirts(w);
    assert(s.parts.some(p=>p.x>0&&p.hp<p.maxHp));
    // The circular front curves inward at the sides of a hull straddling the line.
    for(const p of s.parts)assert.equal(p.hp<p.maxHp,Math.hypot(s.x+p.x,s.y+p.y)>w.bounds.stormRadius);
});
test('A returning hull stops losing material immediately inside the front',()=>{
    const {w,s}=fixture(1.3);
    step(w,60);const damage=w.metrics.stormDamage;
    assert(damage>0 && s.parts.length);
    s.x=0;issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}});
    step(w,60);assert.equal(w.metrics.stormDamage,damage);assertWorld(w);
});
test('Deep drift consumes detached wrecks and mineral shards through normal commits',()=>{
    const {w,s}=fixture(1.5);
    const rock={kind:'asteroid',id:'stray',radius:15,x:s.x,y:380,vx:0,vy:0,seed:1};
    prepareRock(rock);w.terrain.push(rock);
    const {cutShip}=require('../dist/modules/core/simulation');
    cutShip(w,s.id);
    assert(w.ships.length>1);
    step(w,30);
    assert(w.ships.some(b=>b.parts.length));
    step(w,600);assertWorld(w);
    assert(!w.ships.some(b=>b.parts.length));assert.equal(w.terrain.length,0);
    assert.equal(w.asteroidMassDust,rock.mass);
    metrics.erosion={seconds:w.time,damage:w.metrics.stormDamage,lost:w.metrics.partsLost};
});
test('Charted asteroid targeting previews without movement and releases on fracture',()=>{
    const w=createWorld({mode:'skirmish',seed:42}), s=w.ships[0];
    const rock=w.terrain.find(t=>t.kind==='asteroid'&&!t.rim);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}}).ok);
    const helm=winningIntent(w,s,'movement');
    const order={type:'target',ships:[s.id],target:rock.id};
    assert(!issue(w,'player',{...order,target:'fictional-rock'}).ok);
    assert(!issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'escort',target:rock.id}}).ok);
    assert(issue(w,'player',order).ok);
    const p=orderPreviews(w).find(o=>o.kind==='target');
    assert.equal(p.label,'BREAK ROCK');assert.deepEqual(p.point,{x:rock.x,y:rock.y});
    strikeRock(w,rock,rock.hp+1);fractureRocks(w);
    assert(!winningIntent(w,s,'targeting'));
    assert(!issue(w,'player',order).ok);
    assert.equal(winningIntent(w,s,'movement'),helm);
    assertWorld(w);
});
for (const hull of ['cormorant','chime']) {
    test(hull+' closes to short range and brings a surviving bank to bear without orders',()=>{
        const {blueprint}=require('../dist/modules/core/content');
        const blue=[{blueprint:blueprint(hull,{weapon:'staticfan'}),count:1}];
        const red=[{blueprint:blueprint('bastion',{defense:'shield'}),count:1}];
        const w=createWorld({mode:'custom',seed:42,visibility:'sensors',blue,red});
        const pilot=w.ships[0];
        while(!w.ended&&w.tick<450)step(w);
        assertWorld(w);
        assert.equal(w.commandLog.length,0);
        assert(pilot.combat?.primaryShots>0,pilot.trace);
    });
}
test('the captain can recover from loss of a forward firing arc',()=>{
    const {survivingBatteryHeading}=require('../dist/modules/core/ai-capabilities');
    const {blueprint}=require('../dist/modules/core/content');
    const ship=createWorld({mode:'custom',seed:42,blue:[{blueprint:blueprint('chime'),count:1}],
        red:[{blueprint:blueprint('bastion'),count:1}]}).ships[0];
    const front=ship.parts.find(p=>p.primary&&!p.mountHeading);
    assert(front);
    assert.equal(survivingBatteryHeading(ship,0),undefined);
    front.connected=false;
    assert.equal(Math.abs(survivingBatteryHeading(ship,0)),Math.PI/2);
});
test('two opposing firing stations do not carry the Narrows duel into the gas',()=>{
    const w=createWorld({mode:'narrows',seed:42}),duel=w.ships.slice();
    let furthest=0;
    while(w.tick<1800&&!w.ended){
        step(w,15);
        for(const s of duel)if(s.parts.length)furthest=Math.max(furthest,dist(s,w.bounds.center)+s.radius);
    }
    assertWorld(w);
    assert.equal(w.commandLog.length,0);
    assert(duel.every(s=>s.combat?.primaryShots>0));
    assert(furthest<w.bounds.stormRadius,`Hull reached ${furthest} m`);
    metrics.narrows={tick:w.tick,furthest,front:w.bounds.stormRadius,winner:w.winner};
});
test('an unreachable asteroid does not silence the primary battery during a move',()=>{
    const w=createWorld({mode:'duel',seed:42,visibility:'open'}), [s,enemy]=w.ships;
    const rock=w.terrain.find(t=>t.rim&&t.x< -1800);
    assert(rock);
    assert(issue(w,'player',{type:'target',ships:[s.id],target:rock.id,duration:18}).ok);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'move',point:{x:0,y:0}}}).ok);
    step(w,150);
    assert.equal(winningIntent(w,s,'targeting').target,rock.id);
    assert(s.combat.primaryShots>0 && enemy.damageTaken+s.combat.shieldDamage>0);
});
test('autonomous pursuit allows stopping room but a direct waypoint can cross the front',()=>{
    const {planCaptain}=require('../dist/modules/core/simulation');
    const {setVisibility}=require('../dist/modules/core/observation');
    const w=createWorld({mode:'duel',seed:42}),[s,r]=w.ships,b=w.bounds;
    Object.assign(s,{x:3600,y:0,vx:240,vy:0});
    Object.assign(r,{x:5400,y:0});
    setVisibility(w,'open');
    planCaptain(w,s);
    assert(Math.abs(dist(s.desired,b.center)+s.radius-(b.stormRadius-b.band*.6))<.01);
    s.vx=440;
    planCaptain(w,s);
    assert(s.desiredVelocity.x<0);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'move',point:{x:5500,y:0}}}).ok);
    planCaptain(w,s);
    assert.equal(s.desired.x,5500);
});
done(metrics);
