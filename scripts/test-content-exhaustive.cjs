'use strict';
/** Expensive release construction sweep, separate from the fast foundations report. */
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');process.chdir(root);
// The child harness uses this distinct name when IC_EXHAUSTIVE_CONTENT=1.
const file='test-results/content-exhaustive.json';
fs.rmSync(file,{force:true});
const r=spawnSync(process.execPath,['tests/foundations.cjs'],{cwd:root,env:{...process.env,IC_EXHAUSTIVE_CONTENT:'1'},stdio:'inherit',timeout:600000});
if(r.error){console.error(r.error);process.exitCode=1;}else process.exitCode=r.status??1;
if(!process.exitCode){
 try {const report=JSON.parse(fs.readFileSync(file,'utf8'));if(report.passed!==report.total||report.measurements?.contentMatrix?.mode!=='exhaustive-triples')throw Error('Missing or incomplete exhaustive report');}
 catch(e){console.error(e);process.exitCode=1;}
}
