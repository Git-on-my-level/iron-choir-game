#!/usr/bin/env node
'use strict';
/** Actual operation rollouts. No scripted casualties, damage, regen, or outcomes. */
const fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {cost}=require('../dist/modules/core/content');
const modes=process.argv.slice(2).length?process.argv.slice(2):['ebbandrend','glassandiron','firsthunger','sporegarden'];
const seconds=Number(process.env.IC_BENCH_SECONDS||90),seed=Number(process.env.IC_BENCH_SEED||42),wallLimit=Number(process.env.IC_BENCH_WALL_MS||180000),name=process.env.IC_REPORT_PREFIX||'v013-operations';
if(!Number.isInteger(seconds)||seconds<1||seconds>600||!Number.isFinite(wallLimit)||wallLimit<1000)throw Error('Invalid benchmark bounds');
const report={build:JSON.parse(fs.readFileSync('dist/build.json')),runtime:process.version,cpu:os.cpus()[0].model,seconds,seed,wallLimit,note:'Deterministic simulated-time integration; not FPS, win-rate or competitive-balance proof. Aborted rollouts are marked incomplete.',runs:[]};
for(const mode of modes){const w=createWorld({mode,seed}),start=performance.now(),frames=[],samples=[],roles={},changes=[],lastRoles=new Map(),bodies=new Map(),initial=w.ships.map(s=>({id:s.id,team:s.team,hull:s.hull,cost:cost(s.initial),hp:s.parts.reduce((n,p)=>n+p.maxHp,0),shields:s.shields.reduce((a,b)=>a+b),mass:s.cap.mass}));let truncated=false;
 function capture(){for(const s of w.ships){assert([s.x,s.y,s.vx,s.vy,s.cap.mass].every(Number.isFinite));for(const p of s.parts){assert(Number.isFinite(p.hp)&&p.hp<=p.maxHp+1e-5);assert(p.charge>=-1e-5&&p.charge<=p.maxCharge+1e-5);if(p.regenCapacity!==undefined)assert(p.regenCharge>=-1e-5&&p.regenCharge<=p.regenCapacity+1e-5);}
  const role=s.tactical?.role;if(lastRoles.get(s.id)!==role){changes.push({time:w.time,id:s.id,hull:s.hull,from:lastRoles.get(s.id),to:role});lastRoles.set(s.id,role);}roles[s.hull+':'+role]=(roles[s.hull+':'+role]||0)+1;
  bodies.set(s.id,JSON.parse(JSON.stringify({id:s.id,root:s.root,team:s.team,hull:s.hull,time:w.time,role,integrity:s.cap.integrity,combat:s.combat,regeneration:s.regeneration,growth:s.growth,biomass:s.cap.repairStock,x:s.x,y:s.y,trace:s.trace})));
 }}
 for(let t=0;t<=seconds;t++){capture();if(t%10===0||w.ended||t===seconds)samples.push({time:w.time,metrics:{...w.metrics},ships:[...bodies.values()].filter(s=>s.time===w.time)});if(w.ended||t===seconds)break;const a=performance.now();step(w,30);frames.push(performance.now()-a);if(performance.now()-start>wallLimit){truncated=true;capture();break;}}
 const row={mode,seed,time:w.time,ended:w.ended,winner:w.winner,completed:!truncated&&(w.ended||w.time>=seconds-1e-5),wallMs:performance.now()-start,initial,metrics:w.metrics,roles,changes,samples,bodies:[...bodies.values()]};report.runs.push(row);fs.writeFileSync('test-results/'+name+'.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({mode,time:w.time,completed:row.completed,wallMs:Math.round(row.wallMs),metrics:w.metrics,changes:changes.filter(x=>x.to==='recover'||x.from==='recover')}));}
if(report.runs.some(r=>!r.completed))process.exitCode=1;
