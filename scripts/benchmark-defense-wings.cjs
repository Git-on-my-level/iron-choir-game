'use strict';
/** Optional station-wing participation and exact objective-part evidence. No scripted orders. */
const fs=require('node:fs');
const {createWorld,step}=require('../dist/modules/core/simulation');
const build=JSON.parse(fs.readFileSync('dist/build.json'));
const w=createWorld({mode:'reactorrun',seed:42}),before=performance.now(),seen=new Map(),snapshots=[];
const payload=w.objective.payloadId;
const capture=()=>{
 for(const s of w.ships)if(s.sortie){const prior=seen.get(s.id)||{id:s.id,root:s.root,mother:s.sortie.carrierRoot,shots:0,primary:0,shield:0,hull:0};
  prior.shots=Math.max(prior.shots,s.combat?.shots||0);prior.primary=Math.max(prior.primary,s.combat?.primaryShots||0);
  prior.shield=Math.max(prior.shield,s.combat?.shieldDamage||0);prior.hull=Math.max(prior.hull,s.combat?.hullDamage||0);seen.set(s.id,prior);}
 const owner=w.ships.find(s=>s.parts.some(p=>p.id===payload));const part=owner?.parts.find(p=>p.id===payload);
 return {time:w.time,objectivePart:{id:payload,body:owner?.id,present:!!part,hp:part?.hp||0,maxHp:part?.maxHp||null},
  launched:w.metrics.craftLaunched||0,wingShots:[...seen.values()].reduce((n,s)=>n+s.shots,0),
  firedRoots:new Set([...seen.values()].filter(s=>s.shots>0).map(s=>s.root)).size};
};
let truncated=false;snapshots.push(capture());
for(let i=0;i<180*30&&!w.ended;i++){step(w);if(i%30===29){const snapshot=capture();if(i%300===299)snapshots.push(snapshot);}
 if(performance.now()-before>100000){truncated=true;break;}}
snapshots.push(capture());
const report={build,scenario:'reactorrun',seed:42,requestedSeconds:180,completedSeconds:w.time,
 ended:w.ended,winner:w.winner,wallMs:performance.now()-before,truncated,
 note:'Stock captains, real combat. Per-physical-body cumulative maxima retain fired contributions after deletion without counting a root twice as a distinct launched craft. Objective tracks the original payload ID, not a nearby surviving reactor.',
 snapshots,physicalBodies:[...seen.values()],metrics:w.metrics};
fs.writeFileSync('test-results/defense-wings.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({completed:report.completedSeconds,ended:report.ended,truncated,last:snapshots.at(-1),wallMs:report.wallMs}));
