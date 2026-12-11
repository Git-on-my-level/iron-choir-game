'use strict';
/** Optional deterministic integration battles. Every effect comes from ordinary simulation. */
const fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os');
const {createWorld,step}=require('../dist/modules/core/simulation');
const seconds=Number(process.env.IC_BENCH_SECONDS||60),wallLimitMs=Number(process.env.IC_BENCH_WALL_MS||180000);
if(!Number.isInteger(seconds)||seconds<1||seconds>600||!Number.isFinite(wallLimitMs)||wallLimitMs<1000)throw Error('Invalid benchmark bounds');
const jobs=process.argv.slice(2).length?process.argv.slice(2).map(mode=>({mode,seed:Number(process.env.IC_BENCH_SEED||42)})):['counterpoint','manyhands','oblique'].flatMap(mode=>[42,17].map(seed=>({mode,seed})));
const report={build:JSON.parse(fs.readFileSync('dist/build.json')),runtime:process.version,cpu:os.cpus()[0]?.model,seconds,wallLimitMs,note:'Headless mechanism/integration observations; not rendered FPS, balanced-cost matchups, or a win-rate estimate. Wall-time truncation is reported, never counted as completion.',runs:[]};
const special=new Set(['saros','moraine','hospice','bellwether','censer','veilfin']);
const copy=x=>JSON.parse(JSON.stringify(x));
for(const job of jobs){
 const w=createWorld(job),start=performance.now(),times=[],samples=[],bodies=new Map(),roles=new Map(),initial=copy(w.ships.map(s=>({id:s.id,hull:s.hull,team:s.team,parts:s.parts.length,stock:s.cap.serviceStock||0})));
 const capture=()=>{for(const s of w.ships){
  for(const k of ['x','y','vx','vy','angle'])assert(Number.isFinite(s[k]),s.id+' '+k);
  for(const p of s.parts){assert(Number.isFinite(p.hp));assert(p.charge>=0&&p.charge<=p.maxCharge+1e-5,s.id+' '+p.kind+' charge');}
  bodies.set(s.id,copy({id:s.id,root:s.root,hull:s.hull,team:s.team,t:w.time,parts:s.parts.length,integrity:s.cap.integrity,role:s.tactical?.role,reason:s.tactical?.reason,trace:s.trace,damageDealt:s.damageDealt,damageTaken:s.damageTaken,combat:s.combat,service:s.support,maneuver:s.maneuver,nav:s.navigation,stock:s.cap.serviceStock||0,x:s.x,y:s.y}));
  if(special.has(s.hull)){const key=s.hull+':'+(s.tactical?.role||'none');roles.set(key,(roles.get(key)||0)+1);}
 }};
 let truncated=false;
 for(let second=0;second<=seconds;second++){
  capture();if(second%10===0||w.ended||second===seconds)samples.push({time:w.time,metrics:copy(w.metrics),ships:[...bodies.values()].filter(s=>special.has(s.hull)&&s.t===w.time)});
  if(w.ended||second===seconds)break;
  for(let i=0;i<30;i++){const t=performance.now();step(w);times.push(performance.now()-t);}
  if(performance.now()-start>wallLimitMs){truncated=true;capture();break;}
 }
 assert(Math.abs((w.metrics.remoteRepaired||0)-(w.metrics.serviceSpent||0))<1e-5,'Maintenance conservation');
 const hulls={};for(const b of bodies.values()){if(!special.has(b.hull))continue;const r=hulls[b.hull]??(hulls[b.hull]={bodies:0,primaryShots:0,secondaryShots:0,hullDamage:0,shieldDamage:0,restored:0,maxCycles:0});r.bodies++;for(const k of ['primaryShots','secondaryShots','hullDamage','shieldDamage','restored'])r[k]+=b.combat?.[k]||0;r.maxCycles=Math.max(r.maxCycles,b.maneuver?.cycles||0);}
 const ordered=times.slice().sort((a,b)=>a-b),row={...job,initial,time:w.time,ended:w.ended,winner:w.winner,truncated,completed:!truncated&&(w.ended||w.time>=seconds-1e-5),wallMs:performance.now()-start,p95TickMs:ordered[Math.floor(ordered.length*.95)]||0,metrics:copy(w.metrics),roles:Object.fromEntries(roles),hulls,samples,finalBodies:[...bodies.values()]};
 report.runs.push(row);fs.writeFileSync('test-results/expansion-rollouts.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({mode:job.mode,seed:job.seed,time:row.time,completed:row.completed,wallMs:Math.round(row.wallMs),remoteRepaired:w.metrics.remoteRepaired||0,siegeCycles:w.metrics.siegeCycles||0,hulls}));
}
if(report.runs.some(r=>!r.completed))process.exitCode=1;
