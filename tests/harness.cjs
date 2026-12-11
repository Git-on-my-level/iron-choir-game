"use strict";
const fs=require('node:fs');module.exports=name=>{const tests=[],start=performance.now();return{
test:(name,fn)=>{const t=performance.now();try{fn();tests.push({name,passed:true,ms:performance.now()-t});console.log('PASS',name);}catch(e){tests.push({name,passed:false,error:String(e),ms:performance.now()-t});console.error('FAIL',name,e.stack);}},
done:(measurements={})=>{const result={runtime:process.version,passed:tests.filter(t=>t.passed).length,total:tests.length,elapsedMs:performance.now()-start,tests,measurements};fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/'+name+'.json',JSON.stringify(result,null,2));console.log(`${result.passed}/${result.total} ${name} checks passed`);if(result.passed!==result.total)process.exitCode=1;}}};
