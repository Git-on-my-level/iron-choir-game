'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('rock-routes');
const {blueprint,isWeapon}=require('../dist/modules/core/content');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {issue,winningIntent}=require('../dist/modules/core/permissions');
const {refreshSensors}=require('../dist/modules/core/observation');
const {strikeRock,fractureRocks,firstRockHit}=require('../dist/modules/core/asteroids');
const {assertWorld}=require('../dist/modules/core/invariants');
const {dist}=require('../dist/modules/core/math');

// Navigation isolation, seed 42. Safing both batteries keeps the obstacle intact
// until the captain has to find a lane. Motion, contact and steering run normally.
const goal={x:700,y:0};
const pair=[[-540,-130,110],[-540,130,110]];
const pocket=[[-650,-130,95],[-650,130,95],[-360,0,140]];
function fixture(rocks,kind='move'){
    const fleet=patch=>[{blueprint:blueprint('cormorant',patch),count:1}];
    const w=createWorld({mode:'custom',seed:42,visibility:'open',
        blue:fleet({engine:1.5,reactorType:'fusion'}),red:fleet({})});
    const [s,enemy]=w.ships;
    s.x=-700;s.y=0;enemy.x=1100;enemy.y=0;
    for(const ship of w.ships)for(const p of ship.parts)if(isWeapon(p.kind))p.cooldown=86400;
    w.terrain=rocks.map(([x,y,radius,vx=0,vy=0],i)=>
        ({kind:'asteroid',id:'rock'+i,x,y,radius,vx,vy,omega:0,seed:14+i}));
    refreshSensors(w);
    assert(issue(w,'opponent',{type:'mission',ships:[enemy.id],mission:{kind:'hold'}}).ok);
    const mission=kind==='move'?{kind,point:goal}:{kind,target:enemy.id,range:280};
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission}).ok);
    return {w,s,enemy,mission};
}

const measurements={};
for(const [label,rocks] of Object.entries({single:[[0,0,160]],pair,pocket,
    drifting:[[0,0,125,-4,3],[230,-160,120,4,-2],[230,160,120,-4,3]]})){
    for(const kind of ['move','engage'])test(label+' / '+kind+' clears the chart without hitting or destroying rocks',()=>{
        const {w,s,enemy,mission}=fixture(rocks,kind);
        step(w,1);
        assert(s.navigation.rockRoute);
        if(kind==='move')assert.deepEqual(s.desired,goal,'A bend must not replace the reported destination');
        if(label==='pair'||label==='pocket'){
            assert(s.desiredVelocity.x<0,'Must back out before going around');
            assert.equal(s.desiredAngle,0);
        }
        step(w,899);
        const separation=dist(s,enemy),error=dist(s,goal);
        measurements[label+'-'+kind]={tick:w.tick,separation,error,collisions:w.metrics.collisions};
        assert.equal(w.metrics.collisions,0);
        assert.equal(w.metrics.shots,0);
        assert.equal(w.terrain.length,rocks.length);
        assert.deepEqual(winningIntent(w,s,'movement').mission,mission);
        assert(!s.navigation.rockRoute);
        if(kind==='move')assert(error<20);
        else{
            assert(Math.abs(separation-s.navigation.desiredRange)<30);
            assert(!firstRockHit(w,s,enemy));
            for(const p of s.parts)if(isWeapon(p.kind))p.cooldown=0;
            step(w,45);
            assert(s.combat.primaryShots>0&&enemy.damageTaken>0);
        }
        assertWorld(w);
    });
}

test('Fracture removes an obsolete leg on the next captain update',()=>{
    const {w,s}=fixture([[0,0,18]]);
    step(w,1);
    assert(s.navigation.rockRoute);
    const rock=w.terrain[0];
    strikeRock(w,rock,rock.hp+1);fractureRocks(w);
    assert.equal(w.terrain.length,0);
    step(w,6);
    assert(!s.navigation.rockRoute);
    assert.deepEqual(s.desired,goal);
    assertWorld(w);
});

test('Manual thrust overrides the escape leg. The same Move order resumes when the lease expires',()=>{
    const {w,s,mission}=fixture(pair);
    step(w,1);
    assert(s.vx<0);
    const before=s.vx;
    assert(issue(w,'player',{type:'manual',ships:[s.id],manual:{turn:0,heading:0,throttle:1,strafe:0}}).ok);
    step(w,6);
    assert(s.vx>before);
    assert.equal(s.navigation.phase,'Manual helm');
    step(w,6);
    assert(s.navigation.rockRoute);
    assert.deepEqual(winningIntent(w,s,'movement').mission,mission);
    assertWorld(w);
});

done(measurements);
