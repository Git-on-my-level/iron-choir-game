'use strict';
const fs=require('node:fs'),path=require('node:path'),ts=require('../vendor/typescript.cjs');
function compile(source){
 if(typeof source!=='string'||source.length>60000)throw Error('TypeScript source must be under 60 KB');
 const tree=ts.createSourceFile('captain.ts',source,ts.ScriptTarget.ES2020,true,ts.ScriptKind.TS);
 const errors=[];function visit(node){if(ts.isImportDeclaration(node)&&!node.importClause?.isTypeOnly)errors.push('Only import type declarations are permitted; there are no runtime dependencies.');if(ts.isExportDeclaration(node)&&node.moduleSpecifier&&!node.isTypeOnly)errors.push('Runtime re-exports are not permitted.');if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||ts.isIdentifier(node.expression)&&node.expression.text==='require'))errors.push('No dynamic imports or require calls.');ts.forEachChild(node,visit);}visit(tree);if(errors.length)throw Error(errors[0]);
 const result=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,strict:true,isolatedModules:true},reportDiagnostics:true});
 const diagnostics=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);if(diagnostics.length)throw Error(ts.flattenDiagnosticMessageText(diagnostics[0].messageText,'\n'));
 return {format:'iron-choir/captain-v1',name:'Custom captain',source,code:result.outputText};
}
module.exports={compile};
if(require.main===module){try{const file=process.argv[2];if(!file)throw Error('Usage: node scripts/compile-captain.cjs captains/kite.ts');const input=path.resolve(file);const output=input.replace(/\.ts$/,'')+'.captain.json';const result=compile(fs.readFileSync(input,'utf8'));result.name=path.basename(file,'.ts');fs.writeFileSync(output,JSON.stringify(result,null,2));console.log(output);}catch(e){console.error(e.message);process.exit(1);}}
