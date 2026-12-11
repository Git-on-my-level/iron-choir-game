#!/usr/bin/env node
'use strict';
/** Reproducible committed-boundary audit. Optional explicit damage is fault injection,
 * never an ordinary battle outcome. No hidden-state interface is exposed to captains. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..');process.chdir(root);
const {sourceHash,sha256}=require('./fingerprint.cjs');
const {createWorld,step,cutShip,exciseTissue,disableSubsystem}=require('../dist/modules/core/simulation');
const {assertWorld,auditWorld,diagnosticState,canonicalJSON}=require('../dist/modules/core/invariants');
const {SCENARIOS}=require('../dist/modules/core/scenarios');
function args(){const out={seconds:30,seeds:[42],scenarios:['ebbandrend','counterpoint','carrier','glassandiron'],mutate:false,repeat:false,wallMs:180000,name:'soak'};
 for(const arg of process.argv.slice(2)){if(arg==='--mutate')out.mutate=true;else if(arg==='--repeat')out.repeat=true;else {const m=arg.match(/^--(seconds|seeds|scenarios|wall-ms|name)=(.+)$/);if(!m)throw Error('Unknown argument: '+arg);const [,key,v]=m;if(key==='seconds')out.seconds=Number(v);if(key==='wall-ms')out.wallMs=Number(v);if(key==='seeds')out.seeds=v.split(',').map(Number);if(key==='scenarios')out.scenarios=v.split(',');if(key==='name')out.name=v;}}
 if(!Number.isInteger(out.seconds)||out.seconds<1||out.seconds>600||!Number.isFinite(out.wallMs)||out.wallMs<1000||out.wallMs>1800000||!/^[-\w]{1,60}$/.test(out.name))throw Error('Invalid run bounds/name');
 if(!out.seeds.length||out.seeds.length>12||out.seeds.some(x=>!Number.isInteger(x)||x<0||x>4294967295))throw Error('Invalid seeds');
 if(!out.scenarios.length||out.scenarios.length>40||out.scenarios.some(x=>x==='custom'||!Object.hasOwn(SCENARIOS,x)))throw Error('Invalid authored scenarios');return out;
}
const options=args(),build=JSON.parse(fs.readFileSync('dist/build.json'));
if(sourceHash()!==build.sourceHash||sha256(fs.readFileSync('PLAY.html'))!==build.artifactHash)throw Error('Stale build: run npm run build');
const report={format:'iron-choir-soak/1',build,harnessHash:sha256(fs.readFileSync(__filename)),runtime:process.version,cpu:os.cpus()[0]?.model,options,runs:[],passed:false,note:'Fixed-step integration, not FPS, balance proof, portable replay, or a save format. Fault injection is explicitly recorded. A run completes at its requested duration or a real declared battle end. Repetition checks this runtime and build only.'};
fs.mkdirSync('test-results',{recursive:true});const output=path.join('test-results',options.name+'.json');
function run(mode,seed,batch){const w=createWorld({mode,seed}),start=performance.now(),samples=[],interventions=[];let completed=false,error,checks=0;
 function capture(){const audit=assertWorld(w);checks++;if(w.tick%300===0||w.ended||w.tick===options.seconds*30)samples.push({tick:w.tick,time:w.time,bodies:audit.bodies,parts:audit.parts,projectiles:audit.projectiles,stateHash:sha256(canonicalJSON(diagnosticState(w))),metrics:{...w.metrics}});}
 function intervention(){if(!options.mutate)return;const tick=w.tick;
  if(tick===150){const s=w.ships.find(s=>s.morphology&&s.cap.brains);if(s){exciseTissue(w,s.id);interventions.push({tick,kind:'exciseTissue',ship:s.id,root:s.root});}}
  if(tick===300){const s=w.ships.find(s=>s.team===0&&!s.neutral&&s.cap.weapons>0);if(s){disableSubsystem(w,s.id,'weapons');interventions.push({tick,kind:'disableSubsystem',subsystem:'weapons',ship:s.id,root:s.root});}}
  if(tick===450){const s=w.ships.find(s=>s.team===1&&!s.neutral&&s.parts.length>20);if(s){cutShip(w,s.id);interventions.push({tick,kind:'cutShip',ship:s.id,root:s.root});}}
 }
 try{capture();for(let t=0;t<options.seconds;t++){intervention();for(let i=0;i<30;i+=batch)step(w,Math.min(batch,30-i));capture();if(w.ended||w.tick>=options.seconds*30){completed=true;break;}if(performance.now()-start>options.wallMs){error='Wall-time bound reached';break;}}}
 catch(e){error=String(e);}
 const row={mode,seed,batch,completed:completed&&!error,ended:w.ended,winner:w.winner,tick:w.tick,time:w.time,wallMs:Math.round(performance.now()-start),checks,interventions,samples,metrics:{...w.metrics}};
 if(error){row.error=error;row.audit=auditWorld(w);row.lastCommands=w.commandLog.slice(-100);try{fs.writeFileSync(path.join('test-results',`${options.name}-failure-${mode}-${seed}.state.json`),canonicalJSON(diagnosticState(w)));}catch(e){row.stateCaptureError=String(e);}}
 return row;
}
try {for(const mode of options.scenarios)for(const seed of options.seeds){const a=run(mode,seed,30);report.runs.push(a);if(options.repeat&&a.completed){const b=run(mode,seed,3);report.runs.push(b);a.repeatMatches=JSON.stringify(a.samples.map(s=>s.stateHash))===JSON.stringify(b.samples.map(s=>s.stateHash))&&JSON.stringify(a.interventions)===JSON.stringify(b.interventions);if(!a.repeatMatches){a.completed=false;a.error='Canonical checkpoints differ across deterministic batches';}}
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({mode,seed,completed:a.completed,time:a.time,wallMs:a.wallMs,checks:a.checks,interventions:a.interventions.length,repeatMatches:a.repeatMatches,error:a.error}));}
 report.passed=report.runs.length>0&&report.runs.every(r=>r.completed);if(sourceHash()!==build.sourceHash)throw Error('Source changed during soak');
}catch(error){report.error=String(error);report.passed=false;}finally{fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');if(!report.passed)process.exitCode=1;}
