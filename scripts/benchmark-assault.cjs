'use strict';
/** Optional behavioral rollouts. NOT a pre-push gate or a balance claim. */
const fs=require('node:fs'),os=require('node:os');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {dist}=require('../dist/modules/core/math');
const stats=values=>{const a=[...values].sort((x,y)=>x-y),q=p=>a[Math.floor((a.length-1)*p)]||0;return{count:a.length,mean:a.reduce((n,x)=>n+x,0)/Math.max(1,a.length),p50:q(.5),p95:q(.95),p99:q(.99),max:a.at(-1)||0,over33ms:a.filter(x=>x>1000/30).length};};
const report={build:JSON.parse(fs.readFileSync('dist/build.json')),environment:{runtime:process.version,cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length,platform:os.platform()},profiles:[],rollouts:[],note:'Fixed 30 Hz physics in a shared Linux runner. Per-step CPU is not rendered frame time. Rollouts stop at objective resolution or the stated wall budget. Outcomes are seeded examples, not cost-matched balance evidence. No snapshots are removed and no physics runs at lower detail.'};
const save=()=>fs.writeFileSync('test-results/assault-benchmark.json',JSON.stringify(report,null,2)+'\n');
for(const mode of (process.env.IC_PROFILE_SCENES||'reactorrun,carrier,halo,skirmish').split(',')){
 const w=createWorld({mode,seed:42}),times=[];step(w,60);const start=performance.now();
 for(let i=0;i<600&&performance.now()-start<25000;i++){const a=performance.now();step(w);times.push(performance.now()-a);}
 const r={mode,seed:42,requestedTicks:600,completed:times.length===600,simulatedWindow:[2,w.time],headlessStepMs:stats(times),bodies:w.ships.length,rocks:w.terrain.filter(t=>t.kind==='asteroid').length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0),metrics:{...w.metrics}};report.profiles.push(r);save();console.log('PROFILE',JSON.stringify(r));
}
for(const spec of (process.env.IC_ROLLOUTS||'reactorrun:42:120,reactorrun:71:120,carrier:42:180,halo:42:120').split(',')){
 const [mode,seedN,secondsN]=spec.split(':'),seed=+seedN,seconds=+secondsN,w=createWorld({mode,seed}),start=performance.now(),timeline=[],fired=new Set(),damaging=new Set(),launchTimes=new Map(),carrierSafety={};
 const original=w.ships.filter(s=>s.flight||s.parts.some(p=>p.deck)).map(s=>s.id);
 while(w.time<seconds&&!w.ended&&performance.now()-start<120000){
  step(w,30);
  for(const s of w.ships)if(s.sortie){if(!launchTimes.has(s.root))launchTimes.set(s.root,w.time);if(s.lastFired!==undefined)fired.add(s.root);if(s.damageDealt>0)damaging.add(s.root);}
  for(const id of original){const s=w.ships.find(a=>a.id===id);if(!s)continue;const r=carrierSafety[id]||(carrierSafety[id]={maxHomeDistance:0,minBoundaryClearance:Infinity,outsideSamples:0,samples:0});r.samples++;r.maxHomeDistance=Math.max(r.maxHomeDistance,dist(s,s.home||s));if(w.bounds){const clearance=w.bounds.radius-dist(s,w.bounds.center)-s.radius;r.minBoundaryClearance=Math.min(r.minBoundaryClearance,clearance);if(clearance<0)r.outsideSamples++;}}
  if(w.tick%900===0||w.ended)timeline.push({time:w.time,metrics:{...w.metrics},carriers:original.map(id=>{const s=w.ships.find(s=>s.id===id);return{id,position:s?{x:s.x,y:s.y}:undefined,integrity:s?.cap.integrity,flight:s?.flight?{...s.flight}:undefined,insideEnvelope:s&&w.bounds?dist(s,w.bounds.center)+s.radius<w.bounds.radius:undefined};})});
 }
 const r={mode,seed,requestedSeconds:seconds,seconds:w.time,wallSeconds:(performance.now()-start)/1000,completed:w.time>=seconds||w.ended,truncated:!w.ended&&w.time<seconds,winner:w.winner,objective:w.objective,metrics:w.metrics,launchedRoots:launchTimes.size,wingRootsFired:fired.size,wingRootsDealtDamage:damaging.size,lastLaunch:Math.max(0,...launchTimes.values()),carrierSafety,launchTimeline:[...launchTimes].map(([root,time])=>({root,time})),timeline};
 report.rollouts.push(r);save();console.log('ROLLOUT',JSON.stringify(r));
}
save();
