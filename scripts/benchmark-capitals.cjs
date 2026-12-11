'use strict';
/** Optional v0.5 performance and matched-tactic experiment. NEVER part of pre-push. */
const fs=require('node:fs'),os=require('node:os');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {cost}=require('../dist/modules/core/content');
const pct=(a,p)=>{const s=a.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor((s.length-1)*p))]||0;};
const stats=a=>({samples:a.length,mean:a.reduce((n,v)=>n+v,0)/Math.max(1,a.length),p50:pct(a,.5),p95:pct(a,.95),p99:pct(a,.99),max:Math.max(...a),over33ms:a.filter(v=>v>1000/30).length});
const report={build:JSON.parse(fs.readFileSync('dist/build.json')),environment:{runtime:process.version,platform:os.platform(),cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length},scenes:[],ramming:[],notes:['Warm headless simulation, not rendered FPS or a supported-device promise.','Scenario sample bounded to 450 measured ticks after 150 warmup ticks, or 25 wall seconds; actual window is recorded.','Three matched seeds at 120 simulated seconds compare committed ramming with stand-off torpedoes on identical blueprints/reference budgets. No economic campaign or competitive equilibrium is established.']};
for(const mode of ['duel','skirmish','scale','broadside','strike','metropolis','trench','grand']){
 const w=createWorld({mode,seed:42}),initial={bodies:w.ships.length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0)};step(w,150);
 const start=w.time,wall=performance.now(),times=[];
 for(let i=0;i<450;i++){const t=performance.now();step(w);times.push(performance.now()-t);if(performance.now()-wall>25000)break;}
 const row={mode,seed:42,initial,simulationWindow:[start,w.time],timingMs:stats(times),boundedEarly:times.length<450,end:{bodies:w.ships.length,parts:w.ships.reduce((n,s)=>n+s.parts.length,0),projectiles:w.projectiles.length},metrics:w.metrics};
 report.scenes.push(row);console.log(mode,JSON.stringify(row.timingMs));
}
for(const seed of [7,42,101])for(const mode of ['ramming','bombing']){
 const w=createWorld({mode,seed}),station=w.ships.find(s=>s.team===1),attackers=w.ships.filter(s=>s.team===0),budget=attackers.reduce((n,s)=>n+cost(s.initial),0),hp=station.parts.reduce((n,p)=>n+p.hp,0),guns=station.cap.armed;let maxSpeed=0,firstImpact=null,firstEnd=null;
 for(let i=0;i<3600;i++){step(w);maxSpeed=Math.max(maxSpeed,...w.ships.filter(s=>s.team===0).map(s=>Math.hypot(s.vx,s.vy)));if(firstImpact===null&&w.metrics.collisionDamage>0)firstImpact=w.time;if(firstEnd===null&&w.ended)firstEnd=w.time;}
 const remaining=w.ships.filter(s=>s.root===station.root),left=remaining.flatMap(s=>s.parts).reduce((n,p)=>n+p.hp,0);
 const row={mode,seed,seconds:w.time,referenceCost:budget,initialStationHp:hp,remainingStationHp:left,structuralFractionLost:(hp-left)/hp,initialGuns:guns,remainingGuns:remaining.reduce((n,s)=>n+s.cap.armed,0),attackersWithWeaponsOrThrust:attackers.filter(a=>w.ships.some(s=>s.root===a.root&&(s.cap.armed>0||s.cap.acceleration>.1))).length,maxAttackerSpeed:maxSpeed,firstImpact,firstEnd,winner:w.winner,metrics:w.metrics};report.ramming.push(row);console.log(mode,seed,JSON.stringify(row));
}
fs.writeFileSync('test-results/capital-benchmark.json',JSON.stringify(report,null,2)+'\n');
