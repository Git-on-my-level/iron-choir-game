'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('fracture');
const {createWorld,step,traceShot,fireWeapons}=require('../dist/modules/core/simulation');
const {prepareRock,firstRockHit,liveRock,fractureRocks,strikeRock,ROCK_LIMIT}=require('../dist/modules/core/asteroids');
const {makeShip}=require('../dist/modules/core/ships');
const {blueprint,WEAPONS}=require('../dist/modules/core/content');
const {collideHulls}=require('../dist/modules/core/collisions');
const {setVisibility,contactsForShip,refreshSensors}=require('../dist/modules/core/observation');
const {issue}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
const near=(a,b)=>assert(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),a+' != '+b);
function rock(options={}){
 const t={id:'ore',kind:'asteroid',x:0,y:0,radius:70,seed:12,vx:0,vy:0,omega:0,...options};
 prepareRock(t);return t;
}
function fixture(terrain,ships=[],visibility='open'){
 const w=createWorld({mode:'duel',seed:42});
 w.ships=ships;w.terrain=terrain;w.bounds=undefined;setVisibility(w,visibility);return w;
}
function lane(weapon='beam',visibility='open'){
 const melee=weapon==='claw',d=melee?165:200;
 const s=makeShip(blueprint(melee?'gnath':'needle',{weapon}),'b1',0,-d,0);
 const enemy=makeShip(blueprint('needle'),'r1',1,d,0);
 const t=rock({radius:melee?65:70}),w=fixture([t],[s,enemy],visibility);
 for(const part of s.parts)part.cooldown=0;
 s.aim=enemy.id;return {w,s,t,enemy};
}

test('Fresh shared reports allow ordinary powered beams to clear a firing lane',()=>{
 const {w,s,t,enemy}=lane('beam','sensors');
 w.ships.push(makeShip(blueprint('needle'),'spotter',0,0,250));refreshSensors(w);
 assert(!w.localContacts.get(s.id).length);assert(contactsForShip(w,s).some(c=>c.id===enemy.id));
 for(let i=0;i<360&&t.hp>0;i++){
  w.tick=i;w.time=i/30;
  if(i%6===0)refreshSensors(w);
  fireWeapons(w,s);
  if(t.hp>0)near(enemy.damageTaken,0); // Later mounts may shoot through a newly opened gap.
 }
 assert.equal(t.hp,0);assert(w.metrics.shots>=3);near(w.metrics.rockDamage,t.maxHp);
 assert(w.effects.some(e=>e.kind==='beam'&&e.to.x<0));
 fractureRocks(w);assert.equal(w.terrain.length,2);assertWorld(w);
});
test('Without a report, cover alone never creates a hostile target',()=>{
 const {w,s,t}=lane('beam','sensors');assert.equal(contactsForShip(w,s).length,0);
 fireWeapons(w,s);near(t.hp,t.maxHp);assert.equal(w.metrics.shots,0);
});
test('A rock focus works through the targeting channel with no hostile report, and respects supply and range',()=>{
 const {w,s,t}=lane('beam','sensors');
 assert(issue(w,'player',{type:'target',ships:[s.id],target:t.id}).ok);
 const guns=s.parts.filter(p=>p.kind==='beam'),power=guns.map(p=>p.supplied);
 for(const p of guns)p.supplied=0;
 fireWeapons(w,s);near(t.hp,t.maxHp);
 guns.forEach((p,i)=>p.supplied=power[i]);t.x=3000;fireWeapons(w,s);near(t.hp,t.maxHp);
 t.x=-400;fireWeapons(w,s);near(t.hp,t.maxHp);
 t.x=0;fireWeapons(w,s);assert(t.hp<t.maxHp);assert.equal(contactsForShip(w,s).length,0);
});
test('Mandibles spend their split sweep on real cover even when the enemy is beyond contact reach',()=>{
 const {w,s,t,enemy}=lane('claw');fireWeapons(w,s);
 assert(w.effects.some(e=>e.kind==='bite'));assert.equal(t.hp,0);
 assert(w.metrics.rockDamage<=WEAPONS.claw.damage*w.metrics.shots);near(enemy.damageTaken,0);
});
test('The earliest surviving polygon stops a fast ray on both sides of the map',()=>{
 for(const rim of [false,true]){
  const back=rock({id:'far',x:300,rim:!rim}),front=rock({id:'near',radius:30,rim});
  const w=fixture([back,front]),a={x:-5000,y:0},b={x:5000,y:0};
  assert.equal(firstRockHit(w,a,b).rock,front);
  const p={kind:'railgun',team:0,source:'b1',vx:800,vy:0,damage:WEAPONS.railgun.damage};
  assert(traceShot(w,p,a,b));assert(p.x<0&&p.x>=-front.radius);
  near(front.hp,0);near(back.hp,back.maxHp);
  assert(!liveRock(w,front.id));assert.equal(firstRockHit(w,a,b).rock,back);
 }
});
test('A ship below its rated speed can break a central or outer boulder in ordinary motion',()=>{
 for(const rim of [false,true]){
  const t=rock({rim}),ship=makeShip(blueprint('needle'),'b1',0,-115,0),w=fixture([t],[ship]);
  ship.vx=165;assert(ship.vx<ship.cap.maxSpeed);step(w);
  assert.equal(w.metrics.shots,0);assert(ship.damageTaken>0);near(w.metrics.rockDamage,t.maxHp);
  assert.equal(w.terrain.length,2);assert(w.terrain.every(q=>q.rim===rim&&q.fracture===1));assertWorld(w);
 }
});
test('A crushing rock collision spends each surface once and accounts for both losses',()=>{
 const a=rock({id:'a',x:-100,vx:80}),b=rock({id:'b',x:0,vx:-80}),c=rock({id:'c',x:100});
 const w=fixture([a,b,c]);collideHulls(w);
 near(a.hp,0);near(b.hp,0);near(w.metrics.rockDamage,a.maxHp+b.maxHp);
 near(c.hp,c.maxHp);near(c.vx,0);near(a.mass*a.vx+b.mass*b.vx,0);
 fractureRocks(w);assert.equal(w.metrics.rocksFractured,2);assertWorld(w);
});
test('Spinning shards start apart, with reproducible mass, centre of mass, linear and angular momentum',()=>{
 const run=()=>{
  const t=rock({x:200,y:456,vx:11,vy:-23,omega:.2,rim:true}),w=fixture([t]);
  strikeRock(w,t,t.hp);fractureRocks(w);const [a,b]=w.terrain;
  assert(a.rim&&b.rim);assert(Math.hypot(a.x-b.x,a.y-b.y)>a.radius+b.radius);
  near(a.mass+b.mass,t.mass);
  for(const key of ['x','y','vx','vy'])near(a.mass*a[key]+b.mass*b[key],t.mass*t[key]);
  const angular=p=>p.mass*(.4*p.radius**2*p.omega+(p.x-t.x)*(p.vy-t.vy)-(p.y-t.y)*(p.vx-t.vx));
  near(angular(a)+angular(b),angular(t));assertWorld(w);return w.terrain;
 };
 assert.deepEqual(run(),run());
});
test('A fast moving chip collides inside a tick even with no moving ships',()=>{
 const a=rock({id:'chip',radius:8,x:-29,vx:3600}),b=rock({id:'other',radius:8});
 const w=fixture([a,b]);step(w);
 assert.equal(w.metrics.rocksFractured,2);near(w.asteroidMassDust,a.mass+b.mass);
 assert(w.effects.some(e=>e.kind==='debris'));assertWorld(w);
});
test('Nebulae do not consume the finite mineral budget and overflow becomes dust',()=>{
 const t=rock(),w=fixture([t,...Array.from({length:ROCK_LIMIT-2},(_,i)=>rock({id:'piece-'+i})),
  {kind:'nebula',id:'veil',radius:450,x:500,y:300,seed:2}]);
 strikeRock(w,t,t.hp);fractureRocks(w);
 assert.equal(w.terrain.filter(t=>t.kind==='asteroid').length,ROCK_LIMIT);
 const child=w.terrain.at(-1);strikeRock(w,child,child.hp);fractureRocks(w);
 near(w.asteroidMassDust,child.mass);assert(w.terrain.some(t=>t.kind==='nebula'));
});
done();
