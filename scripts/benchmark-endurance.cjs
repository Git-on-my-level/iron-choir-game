'use strict';
/** Optional source-linked, bounded real battle rollouts. Never a cheap pre-push test.
 * Samples individual fixed physics steps (not multi-step batch averages). Long battle
 * timing includes genuine destruction, contact updates, reserve use, and incoming waves.
 */
const fs=require('node:fs'),os=require('node:os');
const {createWorld,step}=require('../dist/modules/core/simulation');
const stats=xs=>{const a=[...xs].sort((a,b)=>a-b),q=p=>a[Math.floor((a.length-1)*p)]||0;return{count:a.length,mean:xs.reduce((n,x)=>n+x,0)/Math.max(1,xs.length),p50:q(.5),p95:q(.95),p99:q(.99),max:a.at(-1)||0,overBudget:a.filter(x=>x>1000/30).length};};
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const wallLimit=+(process.env.IC_WALL_LIMIT||330);
if(!Number.isFinite(wallLimit)||wallLimit<=0)throw Error('IC_WALL_LIMIT must be positive seconds');
const report={build:JSON.parse(fs.readFileSync('dist/build.json')),environment:{node:process.version,cpu:os.cpus()[0]?.model,logicalCPUs:os.cpus().length,platform:os.platform(),arch:os.arch()},fixedHz:30,wallLimitPerRolloutSeconds:wallLimit,rollouts:[],note:'Shared-runner headless simulation, not FPS or cost-matched balance. Every fixed tick has the same rules. No rendering, hidden fidelity changes, free reinforcements for defenders, or scripted station destruction. Per-ship records use one-second samples and can miss ephemeral fragments. Friendly collision totals include a faction-owned wreck intentionally driven into another vessel of its old faction; attributed debris damage is reported separately.'};
const output=process.env.IC_BENCH_OUTPUT||'test-results/endurance-benchmark.json';
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
for(const spec of (process.env.IC_ROLLOUTS||'shapes:42:60,halo:42:120,carrier:42:180,salvage:42:180,reactorrun:42:180,endless:42:480').split(',')){
 const [mode,sn,tn]=spec.split(':'),seed=+sn,requestedSeconds=+tn;
 if(!Number.isFinite(seed)||!Number.isFinite(requestedSeconds)||requestedSeconds<=0)throw Error('Bad IC_ROLLOUTS');
 const w=createWorld({mode,seed}),row={mode,seed,requestedSeconds,initialShips:w.ships.map(s=>({id:s.id,name:s.name,team:s.team,hull:s.hull,mass:s.cap.mass,parts:s.parts.length,stock:s.cap.reserveCraft||0})),timeline:[],shipSamples:{}},times=[],tail=[],wingSeen=new Map(),wingFired=new Set(),orig=new Set(w.ships.map(s=>s.id));
 let nextSample=1,nextRecord=15,peakBodies=w.ships.length,peakParts=0,peakShots=0;
 const start=performance.now();report.rollouts.push(row);save();
 while(w.time+1e-6<requestedSeconds&&!w.ended&&performance.now()-start<wallLimit*1000){
  const t=performance.now();step(w);const ms=performance.now()-t;times.push(ms);tail.push(ms);if(tail.length>900)tail.shift();
  if(w.time+1e-6>=nextSample){
   nextSample=Math.floor(w.time+1e-6)+1;
   peakBodies=Math.max(peakBodies,w.ships.length);peakParts=Math.max(peakParts,w.ships.reduce((n,s)=>n+s.parts.length,0));peakShots=Math.max(peakShots,w.projectiles.length);
   for(const s of w.ships){
    if(s.sortie){if(!wingSeen.has(s.root))wingSeen.set(s.root,w.time);if(s.lastFired!==undefined)wingFired.add(s.root);}
    if(orig.has(s.id)||s.hull==='mule')row.shipSamples[s.id]={id:s.id,name:s.name,team:s.team,hull:s.hull,lastSample:w.time,position:{x:s.x,y:s.y},speed:Math.hypot(s.vx,s.vy),integrity:s.cap.integrity,armed:s.cap.armed,thrust:s.cap.thrust,combat:copy(s.combat),damageDealt:s.damageDealt,flight:copy(s.flight),push:copy(s.pushPlan)};
   }
  }
  if(w.time+1e-6>=nextRecord||w.ended){nextRecord+=15;row.timeline.push({time:w.time,metrics:copy(w.metrics),siege:copy(w.siege),objective:copy(w.objective),bodies:w.ships.length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0),projectiles:w.projectiles.length,headlessLastWindowMs:stats(tail)});row.progressSeconds=w.time;save();}
 }
 Object.assign(row,{seconds:w.time,wallSeconds:(performance.now()-start)/1000,completed:w.ended||w.time+1e-6>=requestedSeconds,truncated:!w.ended&&w.time+1e-6<requestedSeconds,ended:w.ended,winner:w.winner,objective:copy(w.objective),siege:copy(w.siege),headlessStepMs:stats(times),headlessFinal30SecondsMs:stats(tail),peakBodies,peakParts,peakProjectiles:peakShots,finalBodies:w.ships.length,finalRocks:w.terrain.filter(t=>t.kind==='asteroid').length,metrics:copy(w.metrics),sampledLaunchedRoots:wingSeen.size,sampledWingRootsFired:wingFired.size,lastSampledLaunch:Math.max(0,...wingSeen.values())});
 save();console.log(mode,JSON.stringify({seconds:row.seconds,wall:row.wallSeconds,truncated:row.truncated,p95:row.headlessStepMs.p95,late95:row.headlessFinal30SecondsMs.p95,metrics:row.metrics,siege:row.siege}));
}
