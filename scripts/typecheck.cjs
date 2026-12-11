'use strict';
const fs=require('node:fs'),path=require('node:path'),ts=require('../vendor/typescript.cjs');
const root=path.resolve(__dirname,'..'),config=ts.readConfigFile(path.join(root,'tsconfig.json'),ts.sys.readFile);
const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
const examples=fs.readdirSync(path.join(root,'captains')).filter(f=>f.endsWith('.ts')).map(f=>path.join(root,'captains',f));
const program=ts.createProgram([...parsed.fileNames,...examples,path.join(root,'tests/contracts.types.ts'),path.join(root,'dist/captain-sdk.d.ts')],{...parsed.options,rootDir:root,noEmit:true,skipLibCheck:false});
const errors=ts.getPreEmitDiagnostics(program);
if(errors.length){console.error(ts.formatDiagnosticsWithColorAndContext(errors,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=> '\n'}));process.exit(1);}
console.log(`Strict type check passed: ${parsed.fileNames.length} source modules + ${examples.length} example captains + extension contract checks (TypeScript ${ts.version}).`);
