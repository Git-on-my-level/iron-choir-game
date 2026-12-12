'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('flight-recorder');
const {createWorld,traceShot,step,moveProjectiles,fireWeapons}=require('../dist/modules/core/simulation');
const {issue}=require('../dist/modules/core/permissions');
const {makeShip,damagePart,processBreaches}=require('../dist/modules/core/ships');
const {blueprint}=require('../dist/modules/core/content');
const {startRecorder,sealIncidents,finalIncidents,fittingHighlight,recordWork,recordPeak}=require('../dist/modules/core/flight-recorder');
const {fittingLine}=require('../dist/modules/web/aftermath');
const {rockBody}=require('../dist/modules/core/asteroids');
const {resolveImpact}=require('../dist/modules/core/collisions');
const {canonicalJSON,diagnosticState}=require('../dist/modules/core/invariants');
const {erodeOutskirts}=require('../dist/modules/core/drift');
const ship=(id='tern',team=0,x=0)=>makeShip(blueprint('needle'),id,team,x,0);
const part=(s,kind)=>s.parts.find(p=>p.kind===kind&&p.hp>0);
function fixture(armed=true){
 const w=createWorld({mode:'duel',seed:42}),s=ship(),enemy=ship('unobserved',1,500);
 w.ships=[s,enemy];w.terrain=[];w.contacts=[new Map(),new Map()];w.localContacts.clear();
 w.tick=30;w.time=1;
 if(armed)startRecorder(w,[s.root,enemy.root]);
 return {w,s,enemy,read:()=>finalIncidents(w,s.root)};
}
test('Generic damage is not inferred to be incoming fire, even when a source is known',()=>{
 const {w,s,enemy,read}=fixture(),r=part(s,'reactor'),hp=r.hp;
 damagePart(w,s,r,3,enemy);damagePart(w,s,r,10*hp,enemy);damagePart(w,s,r,100,enemy);
 damagePart(w,enemy,part(enemy,'capacitor'),2,s);
 assert.deepEqual(read(),[{kind:'other',tick:30,damage:hp,lost:['reactor']}]);
 assert.deepEqual(finalIncidents(w,enemy.root),[]);
 assert(!JSON.stringify(read()).includes(enemy.id));
});
test('An ordinary weapon trace records material loss only, even if its shooter has gone',()=>{
 const {w,s,read}=fixture();
 const shot=()=>traceShot(w,{kind:'beam',damage:6,source:'gone',team:1,vx:0,vy:0,penetration:0},{x:-150,y:0},{x:150,y:0});
 s.shields.fill(80);assert(shot());assert.deepEqual(read(),[]);
 s.shields.fill(0);const before=s.damageTaken;assert(shot());
 assert.equal(read()[0].kind,'fire');assert.equal(read()[0].damage,s.damageTaken-before);
});
for(const kind of ['reactor','capacitor']){
 test('Own '+kind+' breach follows the damaged root, independently of the attacker',()=>{
  const {w,s,enemy,read}=fixture(),p=part(s,kind);
  damagePart(w,s,p,p.hp,enemy,'fire');
  const before=s.damageTaken;processBreaches(w,1);
  assert.deepEqual(read().map(r=>r.kind),['fire','own-'+kind]);
  assert.deepEqual(read()[0].lost,[kind]);assert(read()[1].damage>0);
  assert(Math.abs(read()[1].damage-(s.damageTaken-before))<1e-7);
 });
 test('A nearby '+kind+' stays external after the original owner vanishes, even when Tern fired',()=>{
  const {w,s,enemy,read}=fixture(),p=part(enemy,kind);
  enemy.x=-p.x;
  damagePart(w,enemy,p,p.hp,s,'fire');w.ships=[s];processBreaches(w,1);
  assert.equal(read()[0].kind,'nearby-'+kind);assert(read()[0].damage>0);
  assert(!JSON.stringify(read()).includes(enemy.id));
 });
}
test('An untagged explosion stays unattributed',()=>{
 const {w,s,read}=fixture();
 w.breachQueue=[{owner:s.id,source:s.id,x:0,y:0,energy:20,radius:50}];
 processBreaches(w);assert.equal(read()[0].kind,'breach');
});
test('Real mineral impacts and neutral hull impacts are distinguished by physical proxy identity',()=>{
 for(const rock of [false,true]){
  const {w,s,read}=fixture();
  const other=rock?rockBody(w,{kind:'asteroid',id:'ore',x:100,y:0,radius:60,seed:3,vx:0,vy:0,omega:0}):ship('ore',1,100);
  other.neutral=true;s.vx=90;
  resolveImpact(w,s,other,{normal:{x:1,y:0},point:{x:40,y:0},depth:1},()=>undefined);
  assert.equal(read()[0].kind,rock?'rock':'impact');assert.equal(read()[0].damage,s.damageTaken);
 }
});
test('Storm wear groups actual plate damage without inventing a shot',()=>{
 const {w,s,read}=fixture();w.bounds={center:{x:0,y:0},radius:100,band:300,stormRadius:700};
 s.x=900;erodeOutskirts(w);assert.equal(read().length,1);assert.equal(read()[0].kind,'storm');
 assert.equal(read()[0].damage,s.damageTaken);
});
test('Split sections share a recorder, while a launched craft and a later wreck hit cannot replace the chain',()=>{
 const {w,s,read}=fixture(),section=ship('section'),wing=ship('wing');
 section.root=s.root;wing.root=s.root;wing.sortie={};w.ships.push(section,wing);
 damagePart(w,wing,part(wing,'engine'),3);
 const r=part(section,'reactor');damagePart(w,section,r,r.hp,undefined,'impact');
 w.ships=[s];processBreaches(w,1);
 assert.deepEqual(read().map(r=>r.kind),['impact','own-reactor']);
 sealIncidents(w,s.root);const before=read();w.tick+=500;
 damagePart(w,s,part(s,'engine'),3);sealIncidents(w,s.root);assert.deepEqual(read(),before);
 before[0].lost.length=0;assert.deepEqual(read()[0].lost,['reactor']);
});
test('A long burst preserves the crossing impact and ends at the last shot in each half second',()=>{
 const {w,s,read}=fixture(),p=part(s,'reactor');
 damagePart(w,s,p,1,undefined,'impact');
 for(let i=0;i<18;i++){w.tick++;damagePart(w,s,p,1,undefined,'fire');}
 assert.deepEqual(read().map(r=>[r.kind,r.tick,r.damage]),[['impact',30,1],['fire',46,16],['fire',48,2]]);
});
test('Only six recent groups survive, ordered even within a single tick',()=>{
 const {w,s,read}=fixture(),p=part(s,'reactor');
 for(let i=0;i<12;i++){w.tick+=16;damagePart(w,s,p,1);}
 damagePart(w,s,p,1,undefined,'fire');damagePart(w,s,p,1,undefined,'impact');damagePart(w,s,p,1,undefined,'fire');
 assert.equal(read().length,6);assert.deepEqual(read().slice(-3).map(r=>r.kind),['fire','impact','fire']);
 assert.deepEqual(read().map(r=>r.tick),[190,206,222,222,222,222]);
 w.tick+=361;assert.deepEqual(read(),[]);
});
test('The most recent upgrade with measured work gets one result, including a shield hit and repairs',()=>{
 const {w,s,enemy}=fixture(false);
 w.visibility='open';s.initial.mods=['plating','field','mender'];
 startRecorder(w,[s.root]);assert(!fittingHighlight(w));
 const plate=part(s,'armor');
 damagePart(w,s,plate,7,enemy,'impact');
 assert(fittingLine(w).includes('Armor took 7 damage'));
 s.shields.fill(80);
 const p={kind:'beam',damage:15,source:enemy.id,team:1,vx:0,vy:0,penetration:0};
 assert(traceShot(w,p,{x:-150,y:0},{x:150,y:0}));
 assert.equal(fittingHighlight(w).id,'field');
 assert.equal(Math.round(fittingHighlight(w).amount),Math.round(320-s.shields.reduce((n,v)=>n+v,0)));
 recordWork(w,enemy,'mender',2);assert.equal(fittingHighlight(w).id,'field');
 recordWork(w,s,'mender',17);assert(fittingLine(w).includes('Repaired 17 HP'));
 w.visibility='sensors';assert.equal(fittingLine(w),'');
});
test('Damage from matching automatic posts is never credited to a Heavy bore battery',()=>{
 for(const options of [{weapon:'flak',defense:'flak'},{weapon:'beam',utility:'carrier'}]){
  const blue=blueprint('cormorant',{...options,mods:['caliber']});
  const w=createWorld({mode:'custom',seed:42,visibility:'open',
   blue:[{blueprint:blue,count:1}],red:[{blueprint:blueprint('cormorant'),count:1}]});
  const [s,e]=w.ships;
  w.terrain=[];s.angle=0;e.x=s.x+135;e.y=s.y+140;e.shields.fill(0);
  startRecorder(w,[s.root]);
  for(const p of s.parts)p.cooldown=p.supportMount?0:24;
  step(w,14);
  assert(e.damageTaken>0&&s.combat.primaryShots>0);
  assert.equal(fittingHighlight(w),undefined);
  for(const p of s.parts)p.cooldown=p.supportMount?24:0;
  step(w,15);
  const hit=fittingHighlight(w);
  assert(hit.id==='caliber'&&hit.amount>0&&hit.amount<e.damageTaken);
 }
});
test('Completed pairs report their own hardware, fire arc or deck launches',()=>{
 function fight(mods){
  const fit=blueprint('cormorant',{weapon:'railgun',defense:'shield',reactorType:'fusion',mods,
   ...(mods.includes('deck')?{utility:'carrier'}:{})});
  const w=createWorld({mode:'custom',seed:42,visibility:'open',
   blue:[{blueprint:fit,count:1}],red:[{blueprint:blueprint('cormorant'),count:1}]});
  const [s,e]=w.ships;
  w.terrain=[];s.angle=0;e.x=s.x+420;e.y=s.y;e.shields.fill(0);
  startRecorder(w,[s.root]);assert(!fittingLine(w));
  const trigger=ability=>assert(issue(w,'player',{type:'ability',ability,ships:[s.id]}).ok);
  return {w,s,e,trigger};
 }
 {
  const {w,e,trigger}=fight(['caliber','vector']);
  trigger('salvo');
  assert.equal(w.projectiles.filter(p=>p.bank==='extra').length,1);
  for(let i=0;i<20&&w.projectiles.length;i++)moveProjectiles(w);
  const extra=fittingHighlight(w);
  assert.equal(extra.pair.part,'main');
  assert(extra.amount>0&&extra.amount<e.damageTaken);
  assert.match(fittingLine(w),/Extra bow mount.*hull damage/);
 }
 {
  const {w,s,e}=fight(['field','plating']);
  const head=s.shields[0];
  traceShot(w,{kind:'beam',team:1,source:e.id,damage:125,vx:0,vy:0,penetration:0},
    {x:s.x+230,y:s.y},{x:s.x-150,y:s.y});
  assert.equal(fittingHighlight(w).amount,head-s.shields[0]);
  assert.match(fittingLine(w),/Bow shield.*Forward arc absorbed 125 MJ/);
 }
 {
  const {w,s,e}=fight(['mender','screen']);
  for(const p of s.parts)p.cooldown=p.pairedMount?0:24;
  for(let i=0;i<15;i++)w.projectiles.push({id:++w.nextId,source:e.id,kind:'missile',team:1,x:s.x+117,y:s.y+51,life:2});
  fireWeapons(w,s);
  assert(w.metrics.intercepted>0&&fittingHighlight(w).amount===w.metrics.intercepted);
  assert.match(fittingLine(w),/Flak turret.*Stopped/);
 }
 {
  const {w,s,trigger}=fight(['deck','dynamo']);
  for(const p of s.parts)if(p.deck)p.deck.progress=p.deck.cycle;
  trigger('scramble');step(w);
  assert(w.metrics.craftLaunched>0&&fittingHighlight(w).amount===w.metrics.craftLaunched);
  assert.match(fittingLine(w),/Launch rails.*Launched/);
 }
});
test('Pilot and wing totals stay separate and peaks report a maximum rather than a sum',()=>{
 const {w,s}=fixture(false);
 w.visibility='open';s.initial.mods=['caliber','caliber','deck','vector','dynamo'];
 startRecorder(w,[s.root]);recordWork(w,s,'caliber',50);recordWork(w,s,'caliber',4);
 assert(fittingLine(w).includes('Heavy bore II')&&fittingLine(w).includes('54 hull damage'));
 const fighter={...s,root:'sortie',sortie:{carrierRoot:s.root}};
 recordWork(w,fighter,'caliber',12);recordWork(w,fighter,'screen',9);
 assert(fittingLine(w).includes('Wing dealt 12 hull damage'));
 s.vx=42;s.vy=0;s.cap.powerUse=0;recordPeak(w,s);s.vx=11;recordPeak(w,s);
 assert(fittingLine(w).includes('42 m/s'));
 s.cap.powerUse=188;recordPeak(w,s);s.cap.powerUse=120;recordPeak(w,s);
 assert(fittingLine(w).includes('188 MW'));
});
test('Arming and reading the recorder leave queued blast and committed replay state unchanged',()=>{
 const run=armed=>{
  const {w,s,enemy,read}=fixture(armed),p=part(s,'reactor');
  damagePart(w,s,p,p.hp,enemy);const pending=canonicalJSON(diagnosticState(w));
  step(w);sealIncidents(w,s.root);assert.equal(read().length>0,armed);
  return [pending,canonicalJSON(diagnosticState(w))];
 };
 assert.deepEqual(run(true),run(false));
});
done();
