'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function build(){
 const fingerprint=require('./fingerprint.cjs').sourceHash();
 const ts=require('../vendor/typescript.cjs');
 const config=ts.readConfigFile(path.join(root,'tsconfig.json'),ts.sys.readFile);if(config.error)throw Error(ts.flattenDiagnosticMessageText(config.error.messageText,'\n'));const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,root);if(parsed.errors.length)throw Error(parsed.errors.map(e=>ts.flattenDiagnosticMessageText(e.messageText,'\n')).join('\n'));
 const stage=fs.mkdtempSync(path.join(root,'.build-'));
 try {
 const program=ts.createProgram(parsed.fileNames,{...parsed.options,outDir:path.join(stage,'modules')});const errors=ts.getPreEmitDiagnostics(program);if(errors.length){console.error(ts.formatDiagnosticsWithColorAndContext(errors,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=> '\n'}));throw Error('TypeScript compilation failed');}const emitted=program.emit();if(emitted.emitSkipped)throw Error('TypeScript emit skipped');
 const catalog=require(path.join(stage,'modules/core/catalog-validation.js')).assertCatalog();
 fs.writeFileSync(path.join(stage,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
 const entries=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.js')){const id=path.relative(path.join(stage,'modules'),f).replaceAll('\\','/').replace(/\.js$/,'');entries.push(`${JSON.stringify(id)}:function(module,exports,require){\n${fs.readFileSync(f,'utf8')}\n}`);}}}
 walk(path.join(stage,'modules'));
 const js=`(()=>{const M={${entries.join(',\n')}};const C={};function load(id){if(C[id])return C[id].exports;if(!M[id])throw Error('Missing module '+id);const m=C[id]={exports:{}};M[id](m,m.exports,(p)=>{const base=id.split('/').slice(0,-1);for(const bit of p.split('/')){if(bit==='..')base.pop();else if(bit!=='.')base.push(bit);}return load(base.join('/').replace(/\\.js$/,''));});return m.exports;}load('web/main');})();`;
 const template=path.join(root,'public/template.html');if(fs.existsSync(template)){
  const artDir=path.join(root,'public/paintings');
  const art=':root{'+fs.readdirSync(artDir).sort().filter(f=>/^[a-z]+\.webp$/.test(f)).map(f=>
      '--art-'+path.basename(f,'.webp')+':url("data:image/webp;base64,'+fs.readFileSync(path.join(artDir,f),'base64')+'");').join('')+'}';
  const css=art+'\n'+['style','command-deck','trials','pilot','passage','voyage-hud','voyage','fitting-preview','part-map','voyage-jobs'].map(name=>fs.readFileSync(path.join(root,'src/web',name+'.css'),'utf8')).join('\n');const html=fs.readFileSync(template,'utf8').replaceAll('__SOURCE_HASH__',fingerprint).replaceAll('__VERSION__',JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version).replace('/*__STYLE__*/',()=>css).replace('/*__SCRIPT__*/',()=>js.replace(/<\/script/gi,'<\\/script'));
  fs.writeFileSync(path.join(stage,'index.html'),html);fs.writeFileSync(path.join(stage,'app.js'),js);
 }
 const publicNames=new Set(['PilotAbility','OperationBounds','CombatTelemetry','SiegeStatus','WingKind','FlightMode','FlightStatus','Team','Channel','HullId','HullMod','Vec','Blueprint','DoctrineId','Power','Capabilities','MissionKind','Mission','Contact','OrderRequest','Receipt','BattleEvent','OwnShipView','Observation','CaptainContext','CaptainDecision','Terrain','NavigationStatus','PartKind','WeaponKind','UtilityKind','Objective','ContactTile','ReactorType','ArmorLayout','ArmorMaterial','TileStyle','TargetPolicy','VisibilityMode','BatteryLayout','ChartedStructure','NavigationChart','TacticalRole','TacticalOption','TacticalPlan','GrowthStatus','RegenerationStatus','SupportStatus']);
 const typesFile=ts.createSourceFile('types.ts',fs.readFileSync(path.join(root,'src/core/types.ts'),'utf8'),ts.ScriptTarget.ES2020,true);
 const printer=ts.createPrinter({newLine:ts.NewLineKind.LineFeed});
 const publicTypes=typesFile.statements.filter(node=>node.name&&publicNames.has(node.name.text)).map(node=>printer.printNode(ts.EmitHint.Unspecified,node,typesFile)).join('\n\n');
 fs.writeFileSync(path.join(stage,'captain-sdk.d.ts'),'// IRON CHOIR public authoring contracts. Generated from src/core/types.ts.\n'+publicTypes+'\n');
 fs.writeFileSync(path.join(stage,'build.json'),JSON.stringify({version:JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version,sourceHash:fingerprint,artifactHash:require('./fingerprint.cjs').sha256(fs.readFileSync(path.join(stage,'index.html')))},null,2));
 if(fingerprint!==require('./fingerprint.cjs').sourceHash())throw Error('Source changed during build');
 const dist=path.join(root,'dist'),backup=path.join(stage,'previous-dist');
 if(fs.existsSync(dist))fs.renameSync(dist,backup);
 try {
  fs.mkdirSync(dist);
  for(const entry of fs.readdirSync(stage))if(entry!=='previous-dist')fs.renameSync(path.join(stage,entry),path.join(dist,entry));
  const playTemp=path.join(root,'.PLAY.html.tmp');fs.copyFileSync(path.join(dist,'index.html'),playTemp);fs.renameSync(playTemp,path.join(root,'PLAY.html'));
 } catch(error) {fs.rmSync(dist,{recursive:true,force:true});if(fs.existsSync(backup))fs.renameSync(backup,dist);throw error;}
 console.log(`Built ${parsed.fileNames.length} strict TypeScript modules. ${ts.version}; validated ${catalog.hulls} hulls / ${catalog.scenarios} operations.`);
 } finally {fs.rmSync(stage,{recursive:true,force:true});fs.rmSync(path.join(root,'.PLAY.html.tmp'),{force:true});}
}
build();
