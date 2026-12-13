'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('shield-balance');
const {createWorld,traceShot}=require('../dist/modules/core/simulation');
const {makeShip,resolvePower,rebuildGrid}=require('../dist/modules/core/ships');
const {starters}=require('../dist/modules/core/voyage-fits');
const {WEAPONS}=require('../dist/modules/core/content');
const {SHIELD_DOWN_MJ,SHIELD_LOW_FRACTION}=require('../dist/modules/core/shields');
const {assertWorld}=require('../dist/modules/core/invariants');
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
const sum=a=>a.reduce((n,v)=>n+v,0);
const measurements={};

function fixture(){
    const w=createWorld({mode:'duel',seed:42});
    const s=makeShip(starters.find(a=>a.id==='tern').fleet[0],'b1',0,0,0);
    w.ships=[s];w.terrain=[];w.bounds=undefined;
    const radius=s.cap.shieldRadius;
    // Straight at the bow. Stop short to inspect residual energy separately.
    function shoot(kind,damage,from=radius+20,to=0){
        const p={id:999,kind,source:'r1',team:1,x:from,y:0,px:from,py:0,vx:-800,vy:0,
            damage,penetration:0,life:2,trail:[]};
        traceShot(w,p,{x:from,y:0},{x:to,y:0});
        return p;
    }
    return {w,s,shoot,radius};
}

test('A crossing beam shares only the low portion and spends exactly the incoming energy',()=>{
    const {s,w,shoot}=fixture();
    const low=s.cap.shieldMax[0]*SHIELD_LOW_FRACTION;
    s.shields[0]=low+30;
    const before=s.shields.slice(),stored=s.cap.stored;
    shoot('beam',20);
    near(s.shields[0],low+10);
    near(s.shields[1],before[1]);near(s.shields[3],before[3]);
    shoot('beam',34);
    const each=24*.075;
    near(s.shields[0],low-24+each*2);
    near(s.shields[1],before[1]-each);near(s.shields[3],before[3]-each);
    near(s.shields[2],before[2]);
    near(sum(before)-sum(s.shields),54);
    near(s.damageTaken,54);near(s.cap.stored,stored);
    assertWorld(w);
});

test('An overloaded arc passes the remaining projectile onward and cannot revive on a second hit',()=>{
    const {s,w,shoot,radius}=fixture();
    s.shields[0]=50;
    const before=sum(s.shields);
    const p=shoot('railgun',86,radius+20,radius-1);
    near(p.damage,28.5);near(before-sum(s.shields),57.5);
    near(s.shields[0],0);assert.equal(s.lastHullDamage,undefined);
    const depleted=s.shields.slice();
    assert(traceShot(w,p,{x:p.x,y:0},{x:0,y:0}));
    assert.equal(s.lastHullDamage,w.time);
    shoot('beam',10);
    assert.deepEqual(s.shields,depleted);
    assertWorld(w);
});

test('No donation through a down arc, from inside the bubble, or from a suppressed emitter',()=>{
    for(const mode of ['down','inside','suppressed']){
        const {s,shoot,radius}=fixture();
        s.shields[0]=mode==='down'?SHIELD_DOWN_MJ:90;
        if(mode==='suppressed')s.shieldDisruption=[1,0,0,0];
        const before=s.shields.slice();
        shoot('beam',20,mode==='inside'?radius-1:radius+20);
        assert.deepEqual(s.shields.slice(1),before.slice(1));
        near(s.shields[0],before[0]-(mode==='suppressed'?20:0));
        assert.equal(s.lastHullDamage===undefined,mode==='suppressed');
    }
});

test('Neighbors keep their own reserve and cannot draw from the aft face to cover a shortfall',()=>{
    const {s,w,shoot}=fixture();
    s.shields[0]=100;
    s.shields[1]=s.cap.shieldMax[1]*.6+.5;
    s.shields[3]=s.cap.shieldMax[3]*.25;
    const before=s.shields.slice();
    shoot('plasma',20);
    near(s.shields[0],56.5);near(s.shields[1],s.cap.shieldMax[1]*.6);
    near(s.shields[2],before[2]);near(s.shields[3],before[3]);
    near(sum(before)-sum(s.shields),44);
    assertWorld(w);
});

test('A stale capacity estimate cannot make a disconnected or unsupplied emitter share',()=>{
    for(const side of [0,1]){
        const {s,shoot}=fixture();
        const emitter=s.parts.find(p=>p.kind==='shield'&&p.sector===side);
        // Controlled transient between a power loss and the next capability refresh.
        if(side===0)emitter.connected=false;
        else emitter.supplied=0;
        s.shields[0]=90;
        s.shieldDisruption=[0,0,0,1];
        const before=s.shields.slice();
        shoot('beam',20);
        near(s.shields[0],70);
        assert.deepEqual(s.shields.slice(1),before.slice(1));
    }
});

test('A separately powered emitter cannot pay another island’s bill',()=>{
    const {s,w,shoot}=fixture();
    // Lab wiring only. Isolate starboard on a second live reactor.
    const starboard=s.parts.find(p=>p.kind==='shield'&&p.sector===1);
    const reactor=s.parts.find(p=>p.kind==='reactor');
    for(const p of s.parts)p.links=p.links.filter(id=>id!==reactor.id&&id!==starboard.id);
    starboard.links=[reactor.id];reactor.links=[starboard.id];
    rebuildGrid(s);resolvePower(s,0);
    assert.equal(s.cap.networks,2);
    assert(starboard.supplied>.01&&s.cap.shieldMax.every(n=>n>0));
    s.shields[0]=100;
    const before=s.shields.slice();
    shoot('beam',20);
    near(s.shields[1],before[1]);near(s.shields[3],before[3]-1.5);
    near(sum(before)-sum(s.shields),20);
    assertWorld(w);
});

test('Focused beam and rail hits still break a recharging arc. Siphon still suppresses it',()=>{
    for(const kind of ['beam','railgun','siphon']){
        const {w,s,shoot}=fixture(),weapon=WEAPONS[kind];
        const cycle=Math.ceil(weapon.cooldown*30);
        let donated=0,shots=0;
        while(w.tick<900&&s.lastHullDamage===undefined){
            if(w.tick%cycle===0){
                const side=s.shields[1]+s.shields[3];
                shoot(kind,weapon.damage);shots++;
                donated+=side-s.shields[1]-s.shields[3];
                if(s.lastHullDamage!==undefined)break;
            }
            resolvePower(s,1/30);
            w.time=++w.tick/30;
        }
        assert.equal(s.lastHullDamage,w.time);
        assert(s.shields[2]===s.cap.shieldMax[2]);
        if(kind==='siphon')near(donated,0);
        else assert(donated>0);
        measurements[kind]={shots,seconds:w.time,donated};
    }
});
done(measurements);
