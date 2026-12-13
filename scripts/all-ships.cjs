'use strict';
// Private playtest edition. Leave PLAY.html intact and give the normal save
// and flight recorder separate storage even on browsers sharing a file origin.
const fs=require('node:fs'),path=require('node:path');
const {sha256,sourceHash}=require('./fingerprint.cjs');
const root=path.resolve(__dirname,'..');
const build=require('../dist/build.json'),game=fs.readFileSync(path.join(root,'PLAY.html'),'utf8');
if(build.sourceHash!==sourceHash()||sha256(game)!==build.artifactHash)throw Error('Build the current game first.');
const {freshProfile,parseProfile,patterns}=require('../dist/modules/core/voyage');
const {starters}=require('../dist/modules/core/voyage-fits');
if(starters.length!==16||!starters.some(s=>s.mode==='pilot'&&s.id==='arc'))throw Error('Unexpected starter roster.');
const p=freshProfile();
p.patterns=starters.map(s=>s.id).filter(id=>Object.hasOwn(patterns,id));
const scenario=JSON.stringify(parseProfile(JSON.stringify(p))).replaceAll('<','\\u003c');
const edition=`<style>
#ic .ic-page-label::after,#ic .ic-release>span::after{content:" · All ships";color:var(--sun);letter-spacing:.05em}
</style>
<script>
(()=>{
  const v=window.ironChoir.app.voyage;
  const port={
    getItem:key=>localStorage.getItem('all-ships.'+key),
    setItem:(key,value)=>localStorage.setItem('all-ships.'+key,value)
  };
  v.store=new v.store.constructor(v.store.parse,()=>(${scenario}),port);
  v.log=new v.log.constructor(port);
  if(v.store.snapshot!==null){v.home();return;}
  // Remember the edition's first visit without starting a voyage. Use the
  // real berth selection so the ship and its highlighted button agree.
  v.store.save(v.store.data);
  const sound=v.prefs.sound;
  v.prefs.sound=false;
  v.choose('modes');
  v.choose('hangar:pilot');
  v.routeSeed=1;
  v.choose('berth:arc');
  v.prefs.sound=sound;
  v.draw();
})();
</script>`;
new (require('node:vm').Script)(edition.split('<script>')[1].split('</script>')[0]);
const index=game.lastIndexOf('</body>');
if(index<0)throw Error('Missing playtest entry point.');
const target=path.join(root,'release','ALL-SHIPS.html');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,game.slice(0,index)+edition+game.slice(index));
console.log('All ships · Arc · seed 1 · '+sha256(fs.readFileSync(target)));
