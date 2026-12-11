#!/usr/bin/env node
'use strict';
/** Optional, bounded measurements; never a hidden part of the fast gate.
 * IC_COMPARE_ROOT selects an earlier source tree with compiled dist/modules.
 * Run baseline and candidate SERIALly on the same otherwise idle machine.
 */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),subject=path.resolve(process.env.IC_COMPARE_ROOT||root);
const {createWorld,step}=require(path.join(subject,'dist/modules/core/simulation'));
const modes=(process.env.IC_BENCH_SCENES||'grand,carrier').split(','),seeds=(process.env.IC_BENCH_SEEDS||'42').split(',').map(Number);
const seconds=Number(process.env.IC_BENCH_SECONDS||24),wallLimit=Number(process.env.IC_WALL_LIMIT||45);
if(!Number.isFinite(seconds)||seconds<=0||seconds>600||!Number.isFinite(wallLimit)||wallLimit<=0||wallLimit>600||seeds.some(s=>!Number.isFinite(s)))throw Error('Invalid bounded benchmark parameters');
const stats=xs=>{const s=[...xs].sort((a,b)=>a-b),q=p=>s[Math.floor((s.length-1)*p)]||0;return {n:s.length,mean:xs.reduce((a,b)=>a+b,0)/Math.max(1,s.length),p50:q(.5),p95:q(.95),p99:q(.99),max:s.at(-1)||0};};
const report={schema:1,build:JSON.parse(fs.readFileSync(path.join(subject,'dist/build.json'),'utf8')),node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,scenes:[],note:'Shared headless Linux runner; serial CPU sampling, not named-device certification. Baseline and candidate simulate changed mechanics, so equal seed/window is not an identical instruction trace. No rendering in these measurements. Truncation is explicit.'};
const output=path.join(root,'test-results',process.env.IC_BENCH_OUTPUT||'foundation-benchmark.json');
for(const mode of modes)for(const seed of seeds){
 const w=createWorld({mode,seed}),start=performance.now(),ticks=[],blocks=[],initial={bodies:w.ships.length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0)};let last=0;
 for(let i=0;i<Math.ceil(seconds*30);i++){
  const t=performance.now();step(w,1);ticks.push(performance.now()-t);
  if(w.tick%120===0||i===Math.ceil(seconds*30)-1){
   for(const s of w.ships){if(![s.x,s.y,s.vx,s.vy,s.angle,s.omega,s.cap.mass,s.cap.generation,s.cap.firepower].every(Number.isFinite))throw Error(`Nonfinite ${mode}/${seed}/${s.id}`);
    if(s.cap.controlledFraction===0&&[s.cap.acceleration,s.cap.turn,s.cap.firepower,s.cap.sensors,s.cap.repairRate].some(n=>n!==0))throw Error(`Brainless activity ${mode}/${seed}/${s.id}`);
   }
   blocks.push({fromTick:last,tick:w.tick,stepMs:stats(ticks.slice(last)),bodies:w.ships.length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0),active:w.diagnostics?.activeBodies,passive:w.diagnostics?.passiveBodies});last=ticks.length;
   if(performance.now()-start>wallLimit*1000)break;
  }
 }
 const organic=w.ships.filter(s=>s.cap.brains!==undefined).map(s=>({id:s.id,root:s.root,hull:s.hull,brain:s.cap.brains,control:s.cap.controlledFraction,parts:s.parts.length,biomass:s.cap.repairStock,shots:s.combat?.shots||0,primaryShots:s.combat?.primaryShots||0,damage:s.damageDealt,trace:s.trace}));
 const row={mode,seed,requestedSeconds:seconds,completedSeconds:w.time,truncated:w.time+1e-6<seconds,wallSeconds:(performance.now()-start)/1000,initial,stepMs:stats(ticks),tailStepMs:stats(ticks.slice(Math.floor(ticks.length*.75))),blocks,metrics:w.metrics,ended:w.ended,winner:w.winner,organic};report.scenes.push(row);
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({mode,seed,seconds:w.time,wallSeconds:row.wallSeconds,p95:row.stepMs.p95,bodies:w.ships.length,brainDead:organic.filter(s=>!s.brain).length,truncated:row.truncated}));
}
console.log(output);
