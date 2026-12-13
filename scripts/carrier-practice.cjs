'use strict';
// A private one-file scenario for testing the choice that follows Votive's
// opening. The game under test is unchanged. The separate practice copy uses
// an in-memory profile and flight recorder even on shared file:// origins.
const fs=require('node:fs'),path=require('node:path');
const {sha256,sourceHash}=require('./fingerprint.cjs');
const root=path.resolve(__dirname,'..');
const build=require('../dist/build.json'),game=fs.readFileSync(path.join(root,'PLAY.html'),'utf8');
if(build.sourceHash!==sourceHash()||sha256(game)!==build.artifactHash)throw Error('Build the current game first.');
const {startRun,command,parseProfile,freshProfile}=require('../dist/modules/core/voyage');
let p=startRun({...freshProfile(),patterns:['votive']},'votive',2735886036,true,2);
for(const a of [{type:'launch',fork:0,formation:'spear'},{type:'result',ticks:750,plates:[89],cause:'clear'}])
    p=command(p,'pilot',a);
const scenario=JSON.stringify(parseProfile(JSON.stringify(p))).replaceAll('<','\\u003c');
const practice=`<style>#ic .ic-page-label{font-size:clamp(11px,1vw,14px);letter-spacing:.05em}
#ic .ic-page-label::after{content:"   ·   Practice · Reload to reset";color:var(--sun)}</style>
<script>
(()=>{
  const v=window.ironChoir.app.voyage, saves=new Map();
  const port={getItem:k=>saves.get(k)??null,setItem:(k,val)=>saves.set(k,val)};
  v.store=new v.store.constructor(v.store.parse,()=>(${scenario}),port);
  v.log=new v.log.constructor(port);
  v.chart('pilot');
})();
</script>`;
// Validate the generated JavaScript as well as this generator.
new (require('node:vm').Script)(practice.split('<script>')[1].split('</script>')[0]);
const index=game.lastIndexOf('</body>');
if(index<0)throw Error('Missing practice entry point.');
const target=path.join(root,'release','VOTIVE.html');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,game.slice(0,index)+practice+game.slice(index));
console.log('Votive practice · staged first win · '+sha256(fs.readFileSync(target)));
