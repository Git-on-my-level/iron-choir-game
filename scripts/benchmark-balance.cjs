#!/usr/bin/env node
'use strict';
/** Repeatable mechanics samples, not a claim of competitive balance. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),engine=process.env.IC_ENGINE||root;
const {createWorld,step}=require(path.join(engine,'dist/modules/core/simulation'));
const {makeShip,resolvePower,rebuildGrid}=require(path.join(engine,'dist/modules/core/ships'));
const {blueprint,cost}=require(path.join(engine,'dist/modules/core/content'));
const {refreshSensors}=require(path.join(engine,'dist/modules/core/observation'));
const {issue}=require(path.join(engine,'dist/modules/core/permissions'));
const seconds=Number(process.env.IC_BENCH_SECONDS||60),prefix=process.env.IC_REPORT_PREFIX||'balance',jobs=process.argv.slice(2);
const profiles={gnath:['gnath','bastion',260],myriarch:['myriarch','dominion',900],talon:['talon','bastion',900],lyra:['lyra','atlas',1800],seraph:['seraph','dominion',4500]};
const report={engine,build:JSON.parse(fs.readFileSync(path.join(engine,'dist/build.json'))),seconds,node:process.version,fixture:'Open-space duels; bounds and chart removed; fitted costs reported, NOT equal-budget matches.',runs:[]};
for(const [name,[aHull,bHull,gap]] of Object.entries(profiles)){
 if(jobs.length&&!jobs.includes(name))continue;
 const melee=['gnath','myriarch'].includes(name);
 for(const seed of [42,73]){
  const w=createWorld({mode:'duel',seed,visibility:'open'});w.terrain=[];w.bounds=undefined;w.chart=undefined;w.width=45000;w.height=32000;w.ended=false;
  const a=makeShip(blueprint(aHull,melee?{}:{weapon:'railgun',utility:'resonator',reactorType:'fusion'}),'b1',0,0,0,0);
  const b=makeShip(blueprint(bHull,{weapon:'railgun',reactorType:'fusion',...(melee?{}:{utility:'resonator'})}),'r1',1,0,0,Math.PI);
  a.x=-(a.radius+b.radius+gap)/2;b.x=-a.x;a.home={x:a.x,y:0};b.home={x:b.x,y:0};w.ships=[a,b];refreshSensors(w);
  if(melee)issue(w,'opponent',{type:'mission',ships:[b.id],mission:{kind:'hold',facing:Math.PI}});
  const init={a:{hull:a.hull,cost:cost(a.initial),mass:a.cap.mass,hp:a.parts.reduce((n,p)=>n+p.maxHp,0),shields:a.shields.reduce((x,y)=>x+y)},b:{hull:b.hull,cost:cost(b.initial),mass:b.cap.mass,hp:b.parts.reduce((n,p)=>n+p.maxHp,0),shields:b.shields.reduce((x,y)=>x+y)}};
  const start=performance.now(),samples=[],bodies=new Map();let truncated=false;
  const capture=()=>{for(const s of w.ships)bodies.set(s.id,{root:s.root,id:s.id,hull:s.hull,time:w.time,damage:s.damageDealt,taken:s.damageTaken,combat:{...s.combat},x:s.x,y:s.y,role:s.tactical?.role,trace:s.trace,shields:s.shields.reduce((a,b)=>a+b),regen:s.regeneration});};
  for(let sec=0;sec<=seconds;sec++){
   capture();if(sec%5===0)samples.push({time:w.time,ships:[...bodies.values()].filter(b=>b.time===w.time),metrics:{...w.metrics}});
   if(w.ended||sec===seconds)break;
   step(w,30);if(performance.now()-start>120000){truncated=true;break;}
  }
  capture();const row={name,seed,initial:init,time:w.time,ended:w.ended,winner:w.winner,truncated,wallMs:performance.now()-start,metrics:{...w.metrics},bodies:[...bodies.values()],samples};report.runs.push(row);
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});fs.writeFileSync(path.join(root,'test-results',`${prefix}-rollouts.json`),JSON.stringify(report,null,2));
  console.log(JSON.stringify({name,seed,time:w.time,wall:Math.round(row.wallMs),ended:w.ended,aShots:a.combat?.primaryShots,aDamage:a.damageDealt,aTaken:a.damageTaken,parts:w.ships.length,metrics:w.metrics}));
 }
}
