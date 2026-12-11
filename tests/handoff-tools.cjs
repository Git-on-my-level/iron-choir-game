'use strict';
/** Optional packaging/hook fixtures. Requires Git; outside the runtime/core gate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {test,done}=require('./harness.cjs')('handoff-tools');const root=path.resolve(__dirname,'..'),dirs=[];
const git=spawnSync('git',['--version'],{encoding:'utf8'});if(git.status!==0)throw Error('Git is required for hook-installation fixtures');
function fixture(init=true){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iron-choir-hooks-'));dirs.push(dir);fs.mkdirSync(path.join(dir,'scripts'));fs.mkdirSync(path.join(dir,'.githooks'));for(const f of ['scripts/install-hooks.cjs','.githooks/pre-push'])fs.copyFileSync(path.join(root,f),path.join(dir,f));if(init)assert.equal(spawnSync('git',['init','-q'],{cwd:dir}).status,0);return dir;}
function install(dir){return spawnSync(process.execPath,['scripts/install-hooks.cjs'],{cwd:dir,encoding:'utf8'});}
try {
 test('Archive-lost execute permissions are restored before installing the local gate',()=>{const dir=fixture();fs.chmodSync(path.join(dir,'.githooks/pre-push'),0o600);const r=install(dir);assert.equal(r.status,0,r.stderr);assert.equal(spawnSync('git',['config','--local','--get','core.hooksPath'],{cwd:dir,encoding:'utf8'}).stdout.trim(),'.githooks');if(process.platform!=='win32')assert(fs.statSync(path.join(dir,'.githooks/pre-push')).mode&0o100);});
 test('Git actually invokes the executable hook and rejects managed-mode acceptance',()=>{const dir=fixture();assert.equal(install(dir).status,0);const r=spawnSync('git',['hook','run','pre-push'],{cwd:dir,encoding:'utf8',env:{...process.env,IC_BROWSER_MODE:'managed'}});assert.notEqual(r.status,0);assert((r.stderr+r.stdout).includes('Pre-push requires real browser'));});
 test('An existing different local hook path is not replaced',()=>{const dir=fixture();assert.equal(spawnSync('git',['config','--local','core.hooksPath','custom-hooks'],{cwd:dir}).status,0);assert.notEqual(install(dir).status,0);assert.equal(spawnSync('git',['config','--local','--get','core.hooksPath'],{cwd:dir,encoding:'utf8'}).stdout.trim(),'custom-hooks');});
 test('Outside Git the installer fails explicitly without creating repository configuration',()=>{const dir=fixture(false),r=install(dir);assert.notEqual(r.status,0);assert(r.stderr.includes('No configuration changed'));assert(!fs.existsSync(path.join(dir,'.git')));});
}finally{for(const dir of dirs)fs.rmSync(dir,{recursive:true,force:true});}
done({git:git.stdout.trim(),platform:process.platform,build:JSON.parse(fs.readFileSync(path.join(root,'dist/build.json')))});
