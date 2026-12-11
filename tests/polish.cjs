'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {createWorld,step,planCaptain}=require('../dist/modules/core/simulation');
const {makeShip,resolvePower,rebuildGrid}=require('../dist/modules/core/ships');
const {blueprint}=require('../dist/modules/core/content');
const {issue}=require('../dist/modules/core/permissions');
const {refreshSensors,contactsForShip,observe}=require('../dist/modules/core/observation');
const {polygonContact,worldHull}=require('../dist/modules/core/geometry');
const {resolveImpact,IMPACT}=require('../dist/modules/core/collisions');
const {avoidTraffic,stoppingDistance}=require('../dist/modules/core/navigation');
const {contactDisplay}=require('../dist/modules/web/contact-model');
const {dist}=require('../dist/modules/core/math');
const results=[],measurements={};
function test(name,fn){try{fn();results.push({name,passed:true});console.log('PASS',name);}catch(e){results.push({name,passed:false,error:String(e)});console.error('FAIL',name,e.message);}}
function near(x,y,t=1e-6){assert(Math.abs(x-y)<=t,`${x} not within ${t} of ${y}`);}
function quiet(w){for(const s of w.ships)for(const p of s.parts)p.cooldown=100000;}
function pair(hullA='cormorant',hullB=hullA,teamB=1){const w=createWorld({mode:'duel',seed:91});w.ships=[makeShip(blueprint(hullA),'b1',0,-85,0),makeShip(blueprint(hullB),'r1',teamB,85,0,Math.PI)];quiet(w);return w;}
function contact(w,speed,side=0,depth=1){const[a,b]=w.ships;a.vx=speed/2;b.vx=-speed/2;a.vy=side/2;b.vy=-side/2;const m={normal:{x:1,y:0},depth,point:{x:0,y:0}};resolveImpact(w,a,b,m);return w;}
function command(w,actor,ship,mission){assert(issue(w,actor,{type:'mission',ships:[ship.id],mission}).ok);}
const sample={id:'r1',name:'Remembered',team:1,x:100,y:200,vx:120,vy:-40,bearing:0,hull:'cormorant',confidence:.7,seen:0,radius:90,quality:.7};

test('Contact presentation has no old 350ms hard disappearance boundary',()=>{const a=contactDisplay(sample,.349),b=contactDisplay(sample,.351);assert(Math.abs(a.stale-b.stale)<.01);assert(a.expiry===1&&b.expiry===1);});
test('Last-known forecast is bounded, and explicitly separate from reported position',()=>{const d=contactDisplay(sample,8);near(d.forecast.x,460);near(sample.x,100);assert(d.label.includes('LAST SEEN'));});
test('Contact memory fades to zero before TTL deletion',()=>{assert(contactDisplay(sample,39.95).expiry<.002);assert.equal(contactDisplay(sample,40).expiry,0);});
test('Fresh lower-confidence observations beat stale high-confidence radio reports',()=>{const w=pair(),s=w.ships[0],f=makeShip(blueprint('needle'),'b2',0,-90,100);w.ships.push(f);w.time=2;w.localContacts.set(s.id,[{...sample,quality:.4,seen:2,x:250}]);w.localContacts.set(f.id,[{...sample,quality:.9,seen:1,x:100}]);assert.equal(contactsForShip(w,s)[0].x,250);});
test('Undetected hostile bodies do not influence local collision avoidance',()=>{const w=pair(),a=w.ships[0],b=w.ships[1];w.localContacts.clear();w.contacts=[new Map(),new Map()];b.x=a.x+120;const first=avoidTraffic(w,a,{x:100,y:0},[a,b]);b.x=10000;const second=avoidTraffic(w,a,{x:100,y:0},[a,b]);assert.deepEqual(first,second);});

test('Hull envelopes reject broad-phase circle overlaps with no physical hull intersection',()=>{const w=pair(),[a,b]=w.ships;a.x=b.x=0;a.y=0;b.y=125;assert(dist(a,b)<a.radius+b.radius);assert.equal(polygonContact(worldHull(a),worldHull(b)),undefined);});
test('Bow contact is detected at visible hull edges, not at half-size collision circles',()=>{const w=pair(),[a,b]=w.ships;a.x=-80;b.x=80;const m=polygonContact(worldHull(a),worldHull(b));assert(m);assert(m.depth>0);assert(dist(a,b)>(a.radius+b.radius)*.46);});
test('Head-on impulse conserves linear momentum and loses rather than creates kinetic energy',()=>{const w=pair(),[a,b]=w.ships;a.vx=100;b.vx=-70;const px=a.cap.mass*a.vx+b.cap.mass*b.vx;const before=.5*a.cap.mass*a.vx**2+.5*b.cap.mass*b.vx**2;resolveImpact(w,a,b,{normal:{x:1,y:0},depth:1,point:{x:0,y:0}});near(a.cap.mass*a.vx+b.cap.mass*b.vx,px,1e-7);assert(.5*a.cap.mass*a.vx**2+.5*b.cap.mass*b.vx**2<before);assert(a.damageTaken>0&&b.damageTaken>0);});
test('Slow contacts shove without structural damage',()=>{const w=contact(pair(),8);assert.equal(w.metrics.collisionDamage,0);assert.equal(w.ships[0].damageTaken,0);assert.equal(w.ships[1].damageTaken,0);});
test('Separating overlap correction does not invent a damaging impact',()=>{const w=pair(),[a,b]=w.ships;a.vx=-20;b.vx=20;resolveImpact(w,a,b,{normal:{x:1,y:0},depth:8,point:{x:0,y:0}});assert.equal(a.damageTaken+b.damageTaken,0);near(a.vx,-20);near(b.vx,20);});
test('Collision damage depends on normal closure, not absolute ship speed',()=>{const w=pair(),[a,b]=w.ships;a.vx=b.vx=200;resolveImpact(w,a,b,{normal:{x:1,y:0},depth:2,point:{x:0,y:0}});assert.equal(w.metrics.collisionDamage,0);});
test('Glancing contacts are much less destructive than full-speed head-on contacts',()=>{const head=contact(pair(),180),glance=contact(pair(),25,180);assert(glance.metrics.collisionDamage<head.metrics.collisionDamage*.1);});
test('Friendly collisions use the same damage law as hostile collisions',()=>{const enemy=contact(pair(),150),friend=contact(pair('cormorant','cormorant',0),150);near(friend.metrics.collisionDamage,enemy.metrics.collisionDamage);});
test('Light hulls cannot use capital mass as a ramming damage multiplier',()=>{const w=pair('needle','leviathan'),[a,b]=w.ships;a.x=-Math.max(...a.collisionHull.map(p=>p.x))+.5;b.x=Math.max(...b.collisionHull.map(p=>p.x))-.5;contact(w,200);const available=.5*(a.cap.mass*b.cap.mass/(a.cap.mass+b.cap.mass))*(200**2-IMPACT.harmlessSpeed**2)/1000;assert(b.damageTaken<=available*IMPACT.damagePerMJ*.5+1);const smallFraction=a.damageTaken/a.originalMass,largeFraction=b.damageTaken/b.originalMass;assert(smallFraction>largeFraction*4);measurements.lightRam={smallDamage:a.damageTaken,capitalDamage:b.damageTaken,smallMass:a.cap.mass,capitalMass:b.cap.mass};});
test('Impact damage is applied to the contact patch rather than the weakest remote module',()=>{const w=contact(pair(),55),a=w.ships[0];const harmed=a.parts.filter(p=>p.hp<p.maxHp);assert(harmed.length>0);assert(harmed.every(p=>p.x>40));});
test('Shields do not provide immunity to slow heavy hull contact',()=>{const w=pair(),before=w.ships[0].shields.slice();contact(w,55);assert(w.ships[0].damageTaken>0);assert.deepEqual(w.ships[0].shields,before);});
test('Off-centre impact produces angular response',()=>{const w=pair(),[a,b]=w.ships;a.vx=100;b.vx=-100;resolveImpact(w,a,b,{normal:{x:1,y:0},depth:1,point:{x:0,y:30}});assert(Math.abs(a.omega)>.001&&Math.abs(b.omega)>.001);});
test('A collision with terrain damages the near contact patch and exchanges momentum',()=>{const w=pair(),a=w.ships[0];a.vx=70;resolveImpact(w,a,undefined,{normal:{x:1,y:0},depth:1,point:{x:0,y:0}});assert(a.damageTaken>0&&a.vx<0);});
test('Fixed substeps resolve a high-speed approach without ships passing through',()=>{const w=pair(),[a,b]=w.ships;a.x=-160;b.x=160;a.vx=225;b.vx=-225;for(const s of w.ships)for(const p of s.parts)if(p.kind==='engine'||p.kind==='thruster')p.output=0;step(w,20);assert(w.metrics.collisions>0);assert(a.x<b.x);});
test('Impact range is repeatable, weapons stay safed, and both ships suffer damage',()=>{const run=()=>{const w=createWorld({mode:'collision',seed:42});step(w,150);return w;};const a=run(),b=run();assert.equal(a.metrics.shots,0);assert(a.metrics.collisionDamage>1000);assert(a.ships.every(s=>s.damageTaken>0&&Math.abs(s.omega)>.01));assert.deepEqual(a.metrics,b.metrics);measurements.impactRange=a.metrics;});

test('Arrival reaches a fixed waypoint and settles instead of circling',()=>{const w=pair(),a=w.ships[0];w.ships=[a];a.x=0;a.vx=120;command(w,'player',a,{kind:'move',point:{x:1000,y:250}});step(w,1500);assert(dist(a,{x:1000,y:250})<3);assert(Math.hypot(a.vx,a.vy)<1);});
test('Matched range controllers extinguish an inherited orbit',()=>{const w=pair(),[a,b]=w.ships;a.x=-300;b.x=300;a.vy=90;b.vy=-90;command(w,'player',a,{kind:'engage',range:600});command(w,'opponent',b,{kind:'engage',range:600});step(w,1800);assert(Math.hypot(a.vx-b.vx,a.vy-b.vy)<5);assert(Math.abs(dist(a,b)-(a.navigation.desiredRange||600))<55);measurements.rangeLock={seconds:w.time,separation:dist(a,b),relativeSpeed:Math.hypot(a.vx-b.vx,a.vy-b.vy)};});
test('Explicit orbit remains available as a bounded maneuver',()=>{const w=pair(),[a,b]=w.ships;a.x=-420;b.x=0;command(w,'player',a,{kind:'orbit',target:b.id,range:420,side:1});command(w,'opponent',b,{kind:'hold'});step(w,1200);const ds=[],speeds=[];for(let i=0;i<450;i++){step(w);ds.push(dist(a,b));speeds.push(Math.hypot(a.vx-b.vx,a.vy-b.vy));}const mean=ds.reduce((a,b)=>a+b)/ds.length;assert(Math.abs(mean-(a.navigation.desiredRange||420))<90,`mean orbital radius ${mean}`);assert(speeds.reduce((a,b)=>a+b)/speeds.length>15);measurements.orbit={meanRadius:mean,minRadius:Math.min(...ds),maxRadius:Math.max(...ds)};});
function escapeOrbit(waypoint){
  const w=pair(),[a,b]=w.ships;
  a.x=-420;b.x=0;
  command(w,'player',a,{kind:'orbit',target:b.id,range:420,side:1});
  command(w,'opponent',b,{kind:'hold'});
  step(w,600);
  const end=waypoint(a,b);
  command(w,'player',a,{kind:'retreat',point:end});
  step(w,1500);
  assert(dist(a,end)<15);
  assert(a.cap.armed>0);
  return {separation:dist(a,b),planned:dist(end,b),error:dist(a,end)};
}
test('Fixed escape waypoint overrides orbit without disabling automatic weapons',()=>{
  // The orbital phase after 600 ticks depends on the guidance law. Retreat radially outward.
  measurements.escape=escapeOrbit((a,b)=>{
    const scale=1200/dist(a,b);
    return {x:a.x+scale*(a.x-b.x),y:a.y+scale*(a.y-b.y)};
  });
  assert(measurements.escape.separation>800);
});
test('A westward retreat reaches its fixed point even after orbit carries the ship east',()=>{
  measurements.west=escapeOrbit(a=>({x:a.x-1200,y:a.y}));
  near(measurements.west.separation,measurements.west.planned,15);
});
test('More available engine acceleration shortens reported stopping distance',()=>{const w=pair(),a=w.ships[0];a.vx=100;a.power={engines:.1,weapons:.8,shields:.1};resolvePower(a,1/30);const low=stoppingDistance(a);a.power={engines:.8,weapons:.1,shields:.1};resolvePower(a,1/30);assert(stoppingDistance(a)<low);});
test('Two-way friendly traffic avoids a damaging head-on crossing',()=>{const w=pair('cormorant','cormorant',0),[a,b]=w.ships;a.x=-350;b.x=350;command(w,'player',a,{kind:'move',point:{x:550,y:0}});command(w,'player',b,{kind:'move',point:{x:-550,y:0}});step(w,1800);assert(w.metrics.collisionDamage<1,`damage ${w.metrics.collisionDamage}`);assert(dist(a,{x:550,y:0})<30&&dist(b,{x:-550,y:0})<30);});
test('Lost-braking telemetry remains explicit and JSON-safe for agents',()=>{const w=createWorld({mode:'collision',seed:42});step(w,1);const view=observe(w,'player');assert.equal(view.ships[0].navigation.brakingDistance,null);assert.equal(JSON.parse(JSON.stringify(view)).ships[0].navigation.brakingDistance,null);const finite=(x)=>{if(typeof x==='number')assert(Number.isFinite(x));else if(x&&typeof x==='object')for(const value of Object.values(x))finite(value);};finite(view);});
test('Every initial grand-fleet hull has physical clearance from its neighbors',()=>{const w=createWorld({mode:'grand',seed:17});let overlaps=0;for(let i=0;i<w.ships.length;i++)for(let j=i+1;j<w.ships.length;j++){const a=w.ships[i],b=w.ships[j];if(dist(a,b)<a.radius+b.radius&&polygonContact(worldHull(a),worldHull(b)))overlaps++;}assert.equal(overlaps,0);});
test('Normal duel can resolve without unlimited pursuit loops (three fixed seeds)',()=>{const runs=[];for(const seed of [1,2,3]){const w=createWorld({mode:'duel',seed});for(let i=0;i<5400&&!w.ended;i++)step(w);assert(w.ended,`seed ${seed} unresolved`);runs.push({seed,seconds:w.time,winner:w.winner,shots:w.metrics.shots});}measurements.duels=runs;});

fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/polish.json',JSON.stringify({runtime:process.version,passed:results.filter(x=>x.passed).length,total:results.length,tests:results,measurements},null,2));
console.log(`\n${results.filter(x=>x.passed).length}/${results.length} polish checks passed`);if(results.some(x=>!x.passed))process.exitCode=1;
