"use strict";
/** v0.14 seams: resources, lifecycle, untrusted commands, extension/data contracts. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {test,done}=require('./harness.cjs')('contracts');
const {createWorld,step,cutShip,disableSubsystem,exciseTissue}=require('../dist/modules/core/simulation');
const {makeShip,resolvePower,damagePart,splitDisconnected,repairSurvivors}=require('../dist/modules/core/ships');
const {blueprint,HULLS,WEAPONS}=require('../dist/modules/core/content');
const {validateOrder,validateActorGrant}=require('../dist/modules/core/commands');
const {issue,createActor,winningIntent}=require('../dist/modules/core/permissions');
const {dischargeAllowance,dischargePower,drawCapacitors}=require('../dist/modules/core/resources');
const {prepareRegeneration}=require('../dist/modules/core/metabolism');
const {maintenanceNeed,updateFleetSupport}=require('../dist/modules/core/fleet-support');
const {setVisibility,refreshSensors}=require('../dist/modules/core/observation');
const {fragmentBody}=require('../dist/modules/core/lifecycle');
const {auditWorld,assertWorld,diagnosticState,canonicalJSON}=require('../dist/modules/core/invariants');
const {reportFacts}=require('../dist/modules/core/reporting');
const {CONTENT_CATALOG,inspectCatalog,assertCatalog}=require('../dist/modules/core/catalog-validation');
const {operationPack}=require('../dist/modules/core/operation-packs');
const {validateScenario}=require('../dist/modules/core/validation');
const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e,`${a} != ${b}`);
const make=(h='gnath',id='b1',team=0,x=0,y=0)=>makeShip(blueprint(h),id,team,x,y,team?Math.PI:0);
const world=()=>createWorld({mode:'duel',seed:42});
const custom=(h='gnath')=>{const w=world(),s=make(h);w.ships=[s,make('atlas','r1',1,10000)];w.terrain=[];w.bounds=undefined;return{w,s};};
const grant=(id,ships)=>({id,name:id,scope:ships,observe:'scope',channels:['movement'],kind:'external',enabled:true,canDelegate:false,priority:20,expires:300});
const measure={};
const malformed=[
 ['release-string',{type:'release',channels:'movement'}],['release-object',{type:'release',channels:{some:1}}],
 ['release-null',{type:'release',channels:null}],['release-array-entry',{type:'release',channels:[{}]}],
 ['mission-null',{type:'mission',mission:null}],['mission-array',{type:'mission',mission:[]}],
 ['waypoint-null',{type:'mission',mission:{kind:'move',point:null}}],['waypoint-array',{type:'mission',mission:{kind:'move',point:[0,0]}}],
 ['nonfinite-waypoint',{type:'mission',mission:{kind:'move',point:{x:NaN,y:0}}}],
 ['target-object',{type:'target',target:{}}],['target-null',{type:'target',target:null}],
 ['mission-target-number',{type:'mission',mission:{kind:'escort',target:9}}],
 ['power-null',{type:'power',power:null}],['power-nan',{type:'power',power:{engines:NaN,weapons:1,shields:0}}],
 ['zero-power',{type:'power',power:{engines:0,weapons:0,shields:0}}],
 ['manual-infinite',{type:'manual',manual:{heading:Infinity,throttle:1,strafe:0}}],
 ['nonstring-note',{type:'target',note:{}}],['wrong-enum',{type:'flight',flightMode:'teleport'}],
 ['negative-duration',{type:'target',duration:-1}],['array-ships',{type:'target',ships:[['b1']]}]
];
for(const [name,input]of malformed)test(`Malformed ${name}: rejection, no throw or partial command mutation`,()=>{const w=world(),s=w.ships.find(s=>s.team===0),before={id:w.nextId,log:w.commandLog.length,intents:canonicalJSON(s.intents)};let receipt;assert.doesNotThrow(()=>receipt=issue(w,'player',{ships:[s.id],...input}));assert(!receipt.ok);assert.equal(w.nextId,before.id);assert.equal(w.commandLog.length,before.log);assert.equal(canonicalJSON(s.intents),before.intents);});
test('Canonical orders detach nested data, deduplicate subjects and discard cyclic unknown fields',()=>{const raw={type:'mission',ships:['b1','b1'],mission:{kind:'move',point:{x:5,y:9}},note:'test'};raw.unknown=raw;raw.mission.debug=raw;const v=validateOrder(raw);assert.deepEqual(v.ships,['b1']);assert(!('unknown'in v));assert(!('debug'in v.mission));v.mission.point.x=19;assert.equal(raw.mission.point.x,5);assert.doesNotThrow(()=>JSON.stringify(v));});
test('Accepted commands and command logs have no transport aliases',()=>{const w=world(),id=w.ships.find(s=>s.team===0).id,raw={type:'mission',ships:[id],mission:{kind:'move',point:{x:100,y:200}}};assert(issue(w,'player',raw).ok);raw.mission.point.x=999;raw.ships[0]='r1';assert.equal(w.commandLog.at(-1).order.mission.point.x,100);assert.equal(w.ships.find(s=>s.id===id).intents.at(-1).mission.point.x,100);});
test('Malformed grant flags cannot become live authority',()=>{const w=world(),n=w.actors.length;for(const v of [null,[],{...grant('bad',['b1']),enabled:'yes'},{...grant('bad',['b1']),channels:'movement'},{...grant('bad',['b1']),scope:null}])assert.throws(()=>createActor(w,'player',v));assert.equal(w.actors.length,n);});
test('Actor grants project fields instead of accepting forged team/parent or executable transport data',()=>{const w=world(),id=w.ships.find(s=>s.team===0).id,raw={...grant('limited',[id]),team:1,parent:'enemy',compiled:'code',memory:{evil:true}};const a=createActor(w,'player',raw);assert.equal(a.team,0);assert.equal(a.parent,'player');assert(!('compiled'in a));assert(!('memory'in a));raw.scope.push('r1');assert.deepEqual(a.scope,[id]);});
test('Canonical grants cannot amplify parent authority',()=>{const w=world(),id=w.ships.find(s=>s.team===0).id;createActor(w,'player',{...grant('parent',[id]),canDelegate:true});assert.throws(()=>createActor(w,'parent',{...grant('child',[id]),channels:['power']}));assert.throws(()=>createActor(w,'parent',{...grant('child',[id]),scope:'all'}));assert.throws(()=>createActor(w,'parent',{...grant('child',[id]),priority:21}));});
test('The empty-bank exploit cannot lend discharge throughput to a charged bank',()=>{const w=world(),s=make('cormorant');for(const p of s.parts)if(p.kind==='reactor')p.output=0;const caps=s.parts.filter(p=>p.kind==='capacitor');assert(caps.length>=2);caps.forEach(p=>{p.charge=0;p.dischargeRate=0;});caps[0].charge=180;caps[0].dischargeRate=1;caps[1].dischargeRate=100;const before=caps.reduce((n,p)=>n+p.charge,0);resolvePower(s,1);const spent=before-caps.reduce((n,p)=>n+p.charge,0);assert(spent>0&&spent<=1+1e-6);assert(s.cap.powerUse<=1+1e-6);measure.emptyBank={permittedMW:1,actualMW:s.cap.powerUse,spentMJ:spent};});
test('Each capacitor independently respects energy, discharge rate, zero rating, and dead state',()=>{const p={hp:1,charge:90,dischargeRate:2};near(dischargeAllowance(p,.25),.5);near(dischargeAllowance({...p,charge:.1},1),.1);near(dischargeAllowance({...p,dischargeRate:0},1),0);near(dischargeAllowance({...p,hp:0},1),0);for(const dt of [-1,0,NaN,Infinity])near(dischargeAllowance(p,dt),0);});
test('256 deterministic allocation fixtures preserve per-source throughput and total energy',()=>{let rng=7123;const rnd=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};for(let k=0;k<256;k++){const dt=.01+rnd()*2,parts=Array.from({length:1+Math.floor(rnd()*12)},()=>({hp:rnd()<.1?0:1,charge:rnd()*80,dischargeRate:rnd()<.2?0:rnd()*100})),before=parts.map(p=>p.charge),allow=parts.map(p=>dischargeAllowance(p,dt)),request=rnd()*1000,spent=drawCapacitors(parts,request,dt);near(spent,Math.min(request,allow.reduce((a,b)=>a+b,0)));near(spent,before.reduce((n,a,i)=>n+a-parts[i].charge,0));parts.forEach((p,i)=>assert(before[i]-p.charge<=allow[i]+1e-7&&p.charge>=-1e-7));}measure.resourceFixtures=256;});
test('Invalid resource withdrawals do not mutate inventory',()=>{const parts=[{hp:1,charge:10,dischargeRate:20}];for(const amount of [0,-1,NaN,Infinity])near(drawCapacitors(parts,amount,1),0);for(const dt of [0,-1,NaN,Infinity])near(drawCapacitors(parts,5,dt),0);near(parts[0].charge,10);});
test('Repeated regeneration spends cannot reuse the same phase budget',()=>{const {w,s}=custom('vesper');s.power.regeneration='burst';s.lastHullDamage=w.time;const glands=s.parts.filter(p=>p.kind==='repair'),before=glands.reduce((n,p)=>n+(p.regenCharge||0),0);const budget=prepareRegeneration(w,s,.5,10000,false);assert(budget.available>0);budget.spend(budget.available*.6);budget.spend(budget.available*.6);budget.spend(Infinity);budget.spend(NaN);budget.spend(999999);near(before-glands.reduce((n,p)=>n+(p.regenCharge||0),0),budget.available);near(w.metrics.regenWorkSpent,budget.available);});
test('Invalid direct regeneration/support time cannot mint work or mutate inventory',()=>{const {w,s}=custom('vesper'),before=canonicalJSON(s),metrics=canonicalJSON(w.metrics);for(const dt of [-1,0,NaN,Infinity]){const b=prepareRegeneration(w,s,dt,1000,false);near(b.available,0);b.spend(999);updateFleetSupport(w,dt);}assert.equal(canonicalJSON(s),before);assert.equal(canonicalJSON(w.metrics),metrics);});
test('Maintenance cache rechecks neural eligibility after a power-only control change',()=>{const {w,s}=custom(),p=s.parts.find(p=>p.kind==='armor');damagePart(w,s,p,1);assert(maintenanceNeed(s).work>0);const revision=s.revision;for(const p of s.parts){if(p.kind==='reactor')p.output=0;if(p.kind==='capacitor')p.charge=0;}resolvePower(s,0);assert.equal(s.revision,revision);assert.equal(s.cap.brains,0);near(maintenanceNeed(s).work,0);});
test('Fragment lifecycle has explicit ownership and detached mutable captain state',()=>{const p=make('myriarch'),parts=p.parts.slice(0,3);p.home={x:1,y:2};p.currentMission={kind:'move',point:{x:2,y:3}};p.captainMemory={cycle:1};p.growthBlocked=[{slot:1,until:5}];p.lastPushedBy={team:1,id:'r1',time:0};const c=fragmentBody(p,parts,{id:'f1',x:10,y:20,vx:1,vy:2,offsetX:0,offsetY:0,mass:100,time:0});assert.equal(c.parts,parts);assert.equal(c.morphology,p.morphology);for(const k of ['power','initial','home','desired','activeBy','currentMission','lastPushedBy'])assert.notEqual(c[k],p[k],k);assert.equal(c.captainMemory,null);assert.equal(c.growthBlocked,undefined);assert.deepEqual(c.intents,[]);c.power.engines=0;c.home.x=99;assert.notEqual(p.power.engines,0);assert.equal(p.home.x,1);});
test('Actual structural cuts do not alias power/orders or duplicate rooted physical IDs',()=>{const w=createWorld({mode:'duel',seed:42}),s=w.ships[0];issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}});cutShip(w,s.id);const pieces=w.ships.filter(p=>p.root===s.root);assert(pieces.length>1);const partIds=pieces.flatMap(s=>s.parts.map(p=>p.id));assert.equal(new Set(partIds).size,partIds.length);for(const c of pieces.filter(c=>c!==s)){assert.notEqual(c.power,s.power);assert.notEqual(c.initial,s.initial);assert.deepEqual(c.intents,[]);}assertWorld(w);});
test('All current hulls begin with valid committed physical state',()=>{const w=world();for(const h of Object.keys(HULLS)){w.ships=[make(h)];const a=auditWorld(w);assert(a.ok,h+': '+JSON.stringify(a.issues));}measure.hulls=Object.keys(HULLS).length;});
test('Live cuts, excision, and reconstruction remain valid across committed ticks',()=>{const w=createWorld({mode:'ebbandrend',seed:42}),s=w.ships.find(s=>s.hull==='gnath');assert(s);exciseTissue(w,s.id);assertWorld(w);for(let i=0;i<30;i++){step(w,3);assertWorld(w);}});
test('Catalog defaults validate every live reference and range',()=>{assert.deepEqual(inspectCatalog(),[]);const c=assertCatalog();assert(c.hulls>=32&&c.weapons>=15&&c.scenarios>=35);measure.catalog=c;});
const invalidCatalog=[
 ['unknown-map',c=>{Object.values(c.packs)[0].map='missing';},'map'],
 ['nonfinite-damage',c=>{c.weapons.lance.damage=NaN;},'damage'],
 ['zero-cooldown',c=>{c.weapons.lance.cooldown=0;},'cooldown'],
 ['guided-beam',c=>{c.weapons.lance.guided=true;},'guided'],
 ['invalid-fleet-count',c=>{Object.values(c.packs)[0].blue[0].count=-1;},'count'],
 ['unknown-default',c=>{Object.values(c.hulls)[0].defaults={weapon:'magic'};},'defaults.weapon'],
 ['invalid-behavior',c=>{Object.values(c.doctrines)[0].behavior='teleport';},'behavior'],
 ['reversed-recovery',c=>{const d=Object.values(c.doctrines).find(d=>d.recovery);d.recovery.enter=1;d.recovery.exit=0;},'recovery'],
 ['bad-terrain',c=>{Object.values(c.maps).find(m=>m.terrain.length).terrain[0].radius=-4;},'radius']
];
for(const [name,mutate,path]of invalidCatalog)test(`Content authoring rejects ${name} at an identifiable path`,()=>{const c=structuredClone(CONTENT_CATALOG);mutate(c);assert(inspectCatalog(c).some(e=>e.path.includes(path)));});
test('Operation lookup excludes object-prototype names',()=>{for(const key of ['__proto__','constructor','toString','missing'])assert.equal(operationPack(key),undefined);assert(operationPack('ebbandrend'));});
test('Audit is read-only and detects nonfinite physics with a bounded useful path',()=>{const w=world(),before=canonicalJSON(diagnosticState(w));assertWorld(w);assert.equal(canonicalJSON(diagnosticState(w)),before);w.ships[0].x=NaN;w.ships[0].vx=Infinity;const report=auditWorld(w,1);assert(!report.ok&&report.truncated);assert.equal(report.issues.length,1);assert(report.issues[0].path.endsWith('.x'));});
const badState=[
 ['duplicate ownership',w=>w.ships[0].parts.push(w.ships[0].parts[0]),'owners'],
 ['overfilled capacitor',w=>{const p=w.ships[0].parts.find(p=>p.maxCharge>0);p.charge=p.maxCharge+1;},'charge'],
 ['wrong tick time',w=>{w.time=100;},'time'],
 ['stale grid owner',w=>{w.ships[0].grid.set('ghost',{});},'grid'],
 ['friendly counter mismatch',w=>{w.metrics.friendlyCollisionDamage=3;},'friendlyCollisionDamage']
];
for(const [name,mutate,path]of badState)test(`Audit negative control detects ${name}`,()=>{const w=world();mutate(w);const a=auditWorld(w);assert(!a.ok);assert(JSON.stringify(a.issues).includes(path));});
test('Canonical witnesses sort objects/maps/sets and preserve ordinary __proto__ data',()=>{assert.equal(canonicalJSON({b:2,a:new Map([['z',3],['a',2]])}),canonicalJSON({a:new Map([['a',2],['z',3]]),b:2}));assert.equal(canonicalJSON(new Set([3,2,1])),canonicalJSON(new Set([1,3,2])));assert.equal(canonicalJSON(JSON.parse('{"__proto__":{"x":1}}')),'{"__proto__":{"x":1}}');const c={};c.self=c;assert.throws(()=>canonicalJSON(c));assert.throws(()=>canonicalJSON({n:NaN}));});
test('Seed + admitted commands + committed ticks yield identical witnesses across batching',()=>{const a=world(),b=world();for(const w of [a,b]){const id=w.ships.find(s=>s.team===0).id;issue(w,'player',{type:'mission',ships:[id],mission:{kind:'move',point:{x:400,y:200}}});}step(a,60);for(let i=0;i<20;i++)step(b,3);assert.equal(canonicalJSON(diagnosticState(a)),canonicalJSON(diagnosticState(b)));assertWorld(a);});
test('Invalid step counts fail before mutation; zero is an exact no-op',()=>{const w=world(),before=canonicalJSON(diagnosticState(w));for(const n of [-1,.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>step(w,n));step(w,0);assert.equal(canonicalJSON(diagnosticState(w)),before);});
test('Negative/nonfinite power dt fails before physical mutation',()=>{const s=make(),before=canonicalJSON(s);for(const dt of [-1,NaN,Infinity])assert.throws(()=>resolvePower(s,dt));assert.equal(canonicalJSON(s),before);});
test('Scenario creation validates transport at the public constructor, including null fleets',()=>{for(const v of [null,[],{mode:'duel',seed:NaN},{mode:'duel',seed:42,blue:null},{mode:'duel',seed:42,terrain:'yes'}])assert.throws(()=>createWorld(v));const w=createWorld({mode:'duel',seed:0});assert.equal(w.initialConfig.seed,0);});
test('Fog-limited diagnostic reports withhold global live counters and opposing orders',()=>{const w=world(),id=w.ships.find(s=>s.team===0).id;setVisibility(w,'sensors');assert(issue(w,'player',{type:'mission',ships:[id],mission:{kind:'hold'}}).ok);w.commandLog.push({tick:0,actor:'opponent',order:{type:'mission',ships:['r1'],mission:{kind:'move',point:{x:12,y:34}}}});const r=reportFacts(w,'player');assert.equal(r.metrics,null);assert(r.commands.every(e=>e.actor==='player'));assert.equal(r.commandHistory.completeReplay,false);r.commands[0].order.ships[0]='mutated';assert.notEqual(w.commandLog[0].order.ships[0],'mutated');});
test('Scoped diagnostics do not reveal parent or sibling mission payloads',()=>{const w=world(),id=w.ships.find(s=>s.team===0).id;createActor(w,'player',grant('scope',[id]));issue(w,'player',{type:'mission',ships:[id],mission:{kind:'move',point:{x:111,y:222}}});issue(w,'scope',{type:'mission',ships:[id],mission:{kind:'hold'}});const r=reportFacts(w,'scope');assert(r.commands.length===1&&r.commands[0].actor==='scope');assert(!JSON.stringify(r.commands).includes('111'));});
test('Zero report limit exports zero orders; full counters require open/ended/omniscient state',()=>{const w=world(),id=w.ships[0].id;issue(w,'player',{type:'mission',ships:[id],mission:{kind:'hold'}});setVisibility(w,'open');const r=reportFacts(w,'player',0);assert.deepEqual(r.commands,[]);assert.equal(r.commandHistory.exported,0);assert.deepEqual(r.metrics,w.metrics);r.metrics.shots=999;assert.notEqual(w.metrics.shots,999);});
test('Revoked actors cannot obtain scoped diagnostic reports',()=>{const w=world(),id=w.ships[0].id,a=createActor(w,'player',grant('expired',[id]));a.enabled=false;assert.throws(()=>reportFacts(w,a.id));});
done({...measure,build:JSON.parse(fs.readFileSync('dist/build.json')),scope:'Contract/regression fixtures, not competitive balance or exhaustive state-space proof.'});
