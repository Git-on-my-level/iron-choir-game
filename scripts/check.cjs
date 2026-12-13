#!/usr/bin/env node
'use strict';
/** Bounded local gate. No installs, downloads, agents, cloud accounts, or silent browser skip. */
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
const output=path.join(root,'test-results');fs.mkdirSync(output,{recursive:true});
const start=performance.now(),runs=[];
const coreOnly=process.argv.includes('--core-only');
const suites=coreOnly?['core','polish','foundations','scale','capitals','alien','assault','endurance','tactics','living','unit-ai','expansion','balance','contracts','mcp']:['core','polish','foundations','scale','capitals','alien','assault','endurance','tactics','living','unit-ai','expansion','balance','contracts','mcp','rendering'];
const commandSuites=['first-command','expedition','arrival','action-review','order-preview','helm','blackwake','pursuit','decks','wing-relief','carrier-departure','wing-pressure','shield-balance','voyage-shields','voyage-perks','carrier-mix','voyage-wings','voyage-yard','part-map','voyage-deck','voyage-conditions','voyage-stories','voyage-hangar','voyage-atlas','voyage-arcs','voyage-guardians','voyage-contracts','ship-combos','voyage-salvage','voyage-recovery','pilot-drives','living-helm','bank-readout','pilot-feedback','voyage-remix','voyage-log','inspect-voyage','iris-pursuit','fracture','drift','drift-pack','shipyard','ram-command','abilities','pilot','passage','firmament','score','voyage-fits','voyage-diagrams','voyage-upgrades','voyage-signals','voyage-fleet','rock-routes','flight-recorder','voyage-hazards','voyage-encounters','voyage-store','voyage'];
suites.splice(suites.indexOf('mcp'),0,...commandSuites);
for(const name of suites)fs.rmSync(path.join(output,name+'.json'),{force:true});
fs.rmSync(path.join(output,'check.json'),{force:true});
function run(name,command,args,limit=90000){return new Promise((resolve,reject)=>{
 const t=performance.now();let log='',timedOut=false;
 console.log(`→ ${name}`);
 const child=spawn(command,args,{cwd:root,env:process.env,stdio:['ignore','pipe','pipe'],windowsHide:true});
 child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},limit);
 child.on('error',error=>{log+=String(error);});
 child.on('close',code=>{clearTimeout(timer);const ms=Math.round(performance.now()-t);const passed=code===0&&!timedOut;
  fs.writeFileSync(path.join(output,`${name}.log`),log);
  runs.push({name,passed,ms,code,timedOut});
  if(passed){console.log(`✓ ${name}: ${(ms/1000).toFixed(2)}s`);resolve();}
  else{console.error(log);console.error(`✗ ${name}${timedOut?' exceeded its bounded time limit':''}`);reject(Error(`${name} failed`));}
 });
});}
async function main(){
 try{
  await run('build',process.execPath,['scripts/build.cjs']);
  await run('sdk-types',process.execPath,['scripts/typecheck.cjs','--sdk-only']);
  // At most two CPU-bound test children at once, so this remains cheap on a laptop.
  await Promise.all([run('core',process.execPath,['tests/core.cjs']),run('polish',process.execPath,['tests/polish.cjs'])]);
  await Promise.all([run('foundations',process.execPath,['tests/foundations.cjs']),run('mcp',process.execPath,['tests/mcp.cjs'])]);
  for(const name of commandSuites)await run(name,process.execPath,['tests/'+name+'.cjs']);
  await run('scale',process.execPath,['tests/scale.cjs']);
  await run('capitals',process.execPath,['tests/capitals.cjs']);
  await run('alien',process.execPath,['tests/alien.cjs']);
  await run('assault',process.execPath,['tests/assault.cjs']);
  await run('endurance',process.execPath,['tests/endurance.cjs']);
  await run('tactics',process.execPath,['tests/tactics.cjs']);
  await run('living',process.execPath,['tests/living.cjs']);
  await run('unit-ai',process.execPath,['tests/unit-ai.cjs']);
  await run('expansion',process.execPath,['tests/expansion.cjs']);
  await run('balance',process.execPath,['tests/balance.cjs']);
  await run('contracts',process.execPath,['tests/contracts.cjs']);
  if(!coreOnly)await run('rendering',process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['tests/rendering.py'],180000);
  const reports=suites.map(name=>JSON.parse(fs.readFileSync(path.join(output,name+'.json'),'utf8')));
  if(reports.some(r=>r.passed!==r.total))throw Error('A suite reported failed checks despite a zero process exit');
  const build=JSON.parse(fs.readFileSync('dist/build.json','utf8'));
  if(!coreOnly&&reports.at(-1).artifactHash!==build.artifactHash)throw Error('Browser tested a different artifact');
  const {sourceHash,sha256}=require('./fingerprint.cjs');
  if(sourceHash()!==build.sourceHash||sha256(fs.readFileSync('PLAY.html'))!==build.artifactHash)throw Error('Source or artifact changed during verification');
  const durationMs=Math.round(performance.now()-start),passed=reports.reduce((n,r)=>n+r.passed,0),total=reports.reduce((n,r)=>n+r.total,0);
  const result={passed,total,durationMs,gate:!coreOnly&&process.env.IC_BROWSER_MODE!=='managed',mechanicsAndRenderingVerified:!coreOnly,browserMode:coreOnly?'not-run':reports.at(-1).mode,build,runtime:process.version,runs,
   note:coreOnly?'Core-only diagnostic. NOT an acceptable pre-push result.':process.env.IC_BROWSER_MODE==='managed'?'Explicit managed-environment exception: renderer/behavior checked, actual file/HTTP browser navigation not certified. Normal gate requires both transports.':'Full local gate including actual file and HTTP browser navigation.'};
  fs.writeFileSync(path.join(output,'check.json'),JSON.stringify(result,null,2)+'\n');
  console.log(`\n${passed}/${total} checks passed in ${(durationMs/1000).toFixed(2)}s. ${coreOnly?'CORE ONLY — not the pre-push gate.':`Browser mode: ${result.browserMode}.`}`);
  console.log('Evidence: test-results/check.json (build hash, artifact hash, timings, suite results).');
 }catch(e){fs.writeFileSync(path.join(output,'check.json'),JSON.stringify({passed:false,durationMs:Math.round(performance.now()-start),error:String(e),runs},null,2)+'\n');console.error(String(e));console.error('Browser setup (once): python3 -m pip install -r requirements-test.txt && python3 -m playwright install chromium');process.exitCode=1;}
}
main();
