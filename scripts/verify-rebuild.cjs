#!/usr/bin/env node
'use strict';
/** Clean source-only reproduction, deleted-module cleanup, and negative build publication.
 * All destructive probes occur in an isolated temporary copy, never the working tree. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
const {sourceHash,sha256}=require('./fingerprint.cjs');
const build=JSON.parse(fs.readFileSync('dist/build.json'));
if(sourceHash()!==build.sourceHash||sha256(fs.readFileSync('PLAY.html'))!==build.artifactHash)throw Error('Stale build; run npm run build first');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'iron-choir-rebuild-')),started=performance.now(),checks=[];
function published(dir){const out={};function visit(rel){for(const e of fs.readdirSync(path.join(dir,rel),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const file=rel+'/'+e.name;if(e.isDirectory())visit(file);else out[file]=sha256(fs.readFileSync(path.join(dir,file)));}}visit('dist');out['PLAY.html']=sha256(fs.readFileSync(path.join(dir,'PLAY.html')));return out;}
function runBuild(expectSuccess){const r=spawnSync(process.execPath,['scripts/build.cjs'],{cwd:temp,encoding:'utf8',timeout:90000});if(r.error)throw r.error;if(expectSuccess)assert.equal(r.status,0,r.stdout+'\n'+r.stderr);else assert.notEqual(r.status,0,'Intentionally invalid build unexpectedly succeeded');return r;}
function check(name,fn){const t=performance.now();fn();checks.push({name,passed:true,ms:Math.round(performance.now()-t)});console.log('PASS '+name);}
const report={build,harnessHash:sha256(fs.readFileSync(__filename)),runtime:process.version,passed:false,checks,outputs:{}};
try {
 for(const name of ['src','public','server','vendor','scripts','package.json','tsconfig.json'])fs.cpSync(path.join(root,name),path.join(temp,name),{recursive:true});
 check('Source-only build reproduces every compiled output, SDK, catalog, metadata and standalone byte for byte',()=>{assert(!fs.existsSync(path.join(temp,'dist')));runBuild(true);report.outputs=published(temp);assert.deepEqual(report.outputs,published(root));});
 check('Deleted emitted modules cannot survive or leak into a rebuilt browser bundle',()=>{fs.writeFileSync(path.join(temp,'dist/modules/core/stale-poison.js'),'throw Error("STALE_MODULE_MUST_DISAPPEAR");');runBuild(true);assert(!fs.existsSync(path.join(temp,'dist/modules/core/stale-poison.js')));assert.deepEqual(published(temp),report.outputs);});
 const content=path.join(temp,'src/core/content.ts'),original=fs.readFileSync(content,'utf8');
 check('Invalid content fails publication and preserves all previously emitted artifacts',()=>{fs.writeFileSync(content,original+'\nWEAPONS.lance.range = -1;\n');const r=runBuild(false);assert((r.stderr+r.stdout).includes('weapons.lance.range'));assert.deepEqual(published(temp),report.outputs);fs.writeFileSync(content,original);});
 check('Type errors fail publication and preserve all previously emitted artifacts',()=>{fs.writeFileSync(content,original+'\nconst intentionalBuildFailure: number = "invalid";\n');const r=runBuild(false);assert((r.stderr+r.stdout).includes('TypeScript compilation failed'));assert.deepEqual(published(temp),report.outputs);fs.writeFileSync(content,original);});
 check('Source mutation during compilation/validation refuses publication',()=>{
  const injection=`\ndeclare const require: (name:string)=>any;\ndeclare const __dirname: string;\nrequire('node:fs').appendFileSync(require('node:path').resolve(__dirname,'../../../src/core/content.ts'),'\\n// simulated concurrent input change\\n');\n`;
  fs.writeFileSync(content,original+injection);const r=runBuild(false);assert((r.stderr+r.stdout).includes('Source changed during build'),r.stderr+r.stdout);assert.deepEqual(published(temp),report.outputs);fs.writeFileSync(content,original);
 });
 check('A new declarative operation compiles, validates and advances without editing the simulation or scenario union',()=>{
  const file=path.join(temp,'src/core/operation-packs.ts'),before=fs.readFileSync(file,'utf8');
  const entry=`handoff_probe:{map:'ebbReach',visibility:'open',meta:{number:'99',title:'EXTENSION PROBE',description:'Authoring smoke test.',detail:'Two hunters meet one corvette through unchanged core systems.',count:'TEST / THREE SHIPS',tactic:'Inspect actual supplied anatomy and ordinary contact movement.'},blue:[fit('gnath',2)],red:[fit('cormorant',1)]},`;
  fs.writeFileSync(file,before.replace('export const OPERATION_PACKS={','export const OPERATION_PACKS={\n'+entry));
  const expected=require('../dist/catalog.json').scenarios+1;
  const probe=path.join(temp,'src/core/extension-probe.ts');fs.writeFileSync(probe,"import {ScenarioConfig} from './types'; export const config:ScenarioConfig={mode:'handoff_probe',seed:0};\n");
  runBuild(true);
  const r=spawnSync(process.execPath,['-e',"const a=require('node:assert/strict'),{createWorld,step}=require('./dist/modules/core/simulation'),{assertWorld}=require('./dist/modules/core/invariants'),{config}=require('./dist/modules/core/extension-probe');const w=createWorld(config);a.equal(w.ships.length,3);step(w,30);assertWorld(w);a.equal(w.mode,'handoff_probe');a.equal(w.tick,30);a.equal(require('./dist/catalog.json').scenarios,"+expected+");"],{cwd:temp,encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);
  fs.writeFileSync(file,before);fs.rmSync(probe);runBuild(true);assert.deepEqual(published(temp),report.outputs);
 });
 check('Failed builds clean staging directories and a subsequent correct build reproduces exactly',()=>{assert(!fs.readdirSync(temp).some(n=>n.startsWith('.build-')));runBuild(true);assert.deepEqual(published(temp),report.outputs);});
 if(sourceHash()!==build.sourceHash)throw Error('Source changed during verification');report.passed=true;
}catch(error){report.error=String(error);console.error(error);process.exitCode=1;}finally{report.elapsedMs=Math.round(performance.now()-started);fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/release-rebuild.json',JSON.stringify(report,null,2)+'\n');fs.rmSync(temp,{recursive:true,force:true});}
