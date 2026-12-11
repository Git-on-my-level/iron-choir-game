#!/usr/bin/env node
'use strict';
/** Optional live dogfood, outside pre-push. Run from the source root after a build.
 * Usage: node scripts/benchmark-unit-ai.cjs [scenario] [seed]
 * IC_BENCH_SECONDS (default 60) and IC_WALL_LIMIT (seconds, default 180).
 * Timings describe this process/machine only; concurrent jobs invalidate speed comparisons.
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),{createWorld,step}=require('../dist/modules/core/simulation');
const build=JSON.parse(fs.readFileSync(path.join(root,'dist/build.json'),'utf8'));
const seconds=Number(process.env.IC_BENCH_SECONDS||60),wallLimit=Number(process.env.IC_WALL_LIMIT||180);
if(!Number.isFinite(seconds)||seconds<=0||seconds>600||!Number.isFinite(wallLimit)||wallLimit<=0)throw Error('Invalid positive duration (simulation maximum: 600 seconds).');
const selected=process.argv[2],seed=Number(process.argv[3]||42);
if(!Number.isSafeInteger(seed))throw Error('Seed must be an integer.');
const cases=selected?[[selected,seed]]:[['firsthunger',42],['firsthunger',17],['firsthunger',93],['secondnature',42],['carrier',42]];
const output=path.resolve(process.env.IC_BENCH_OUTPUT||path.join(root,'test-results/unit-ai-rollouts.json'));
const report={build,runtime:process.version,requestedSeconds:seconds,wallLimitSeconds:wallLimit,concurrentWorkloads:process.env.IC_BENCH_CONCURRENT==='1',scope:'Five selected real battles; no forced winner, scripted hit or claim of exhaustive balance. Timelines contain detached snapshots.',runs:[]};
function invariants(w){
 for(const s of w.ships){for(const k of ['x','y','vx','vy','angle','omega'])assert(Number.isFinite(s[k]),`${s.id}.${k} must remain finite`);
  for(const p of s.parts){assert(Number.isFinite(p.hp)&&Number.isFinite(p.mass)&&Number.isFinite(p.charge),`${s.id}/${p.id} must remain finite`);assert(p.mass>=0&&p.charge>=-1e-6);}
  if(s.morphology&&s.cap.brains===0){assert.equal(s.cap.acceleration,0,`${s.id} brainless thrust`);assert.equal(s.cap.firepower,0,`${s.id} brainless offense`);assert.equal(s.cap.repairRate,0,`${s.id} brainless repair`);}
 }
}
function save(){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
for(const [mode,seed] of cases){
 const w=createWorld({mode,seed}),roots=new Set(w.ships.filter(s=>s.hull==='myriarch'||s.cap.hangars>0).map(s=>s.root)),timelines=[],start=performance.now(),goal=Math.ceil(seconds*30);
 let truncated=false;
 while(w.tick<goal&&!w.ended){if(performance.now()-start>wallLimit*1000){truncated=true;break;}step(w,Math.min(180,goal-w.tick));invariants(w);
  timelines.push({time:w.time,ships:w.ships.filter(s=>roots.has(s.root)&&(s.id===s.root||(s.cap.brains||0)>0)).map(s=>({id:s.id,root:s.root,hull:s.hull,pos:[Math.round(s.x),Math.round(s.y)],role:s.tactical?.role,trace:s.trace,primary:s.combat?.primaryShots||0,damageAllWeapons:s.damageDealt,hp:s.cap.integrity,brains:s.cap.brains,stock:s.cap.reserveCraft,biomass:s.cap.repairStock,growth:s.growth?{...s.growth}:undefined}))});
 }
 const result={mode,seed,seconds:w.time,wallMs:performance.now()-start,truncated,ended:w.ended,winner:w.winner,bodies:w.ships.length,invariantsPassed:true,metrics:{...w.metrics},timelines};report.runs.push(result);save();
 console.log(JSON.stringify({mode,seed,seconds:w.time,truncated,wallMs:Math.round(result.wallMs),final:timelines.at(-1)?.ships}));
}
const {sourceHash,sha256}=require('./fingerprint.cjs');assert.equal(sourceHash(),build.sourceHash,'Runtime source changed during rollout');assert.equal(sha256(fs.readFileSync(path.join(root,'PLAY.html'))),build.artifactHash,'Artifact changed during rollout');
if(report.runs.some(r=>r.truncated)){process.exitCode=1;console.error('At least one rollout hit its explicit wall limit.');}
console.log('Evidence: '+output);
