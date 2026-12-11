// Legacy short baseline study (seed 2026). Current scale/ram evidence: benchmark-scale.cjs.
'use strict';
const {performance}=require('node:perf_hooks'),os=require('node:os'),fs=require('node:fs');
const {createWorld,step}=require('../dist/modules/core/simulation');
const trials=[];
for(const mode of ['duel','skirmish','grand']){
 const w=createWorld({mode,seed:2026});const initialShips=w.ships.length,initialSections=w.ships.reduce((n,s)=>n+s.parts.length,0);
 step(w,60);const timings=[];const start=performance.now();
 for(let i=0;i<900;i++){const t=performance.now();step(w);timings.push(performance.now()-t);}
 const elapsed=performance.now()-start,sorted=timings.slice().sort((a,b)=>a-b);
 trials.push({mode,initialShips,initialSections,measuredTicks:900,simulatedSeconds:30,wallMs:+elapsed.toFixed(2),meanTickMs:+(elapsed/900).toFixed(3),p95TickMs:+sorted[Math.floor(sorted.length*.95)].toFixed(3),maxTickMs:+sorted[sorted.length-1].toFixed(3),speedVsRealtime:+(30000/elapsed).toFixed(2),finalBodies:w.ships.length,metrics:w.metrics});
 console.log(trials[trials.length-1]);
}
fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/benchmark.json',JSON.stringify({runtime:process.version,platform:process.platform,architecture:process.arch,cpu:os.cpus()[0]?.model,logicalCPUs:os.cpus().length,method:'Headless simulation only. 60 warmup ticks followed by 900 timed ticks. Fixed seed 2026. Rendering, custom workers, network agents, and provider latency are excluded. Shared container CPU is not a device guarantee.',trials},null,2));
