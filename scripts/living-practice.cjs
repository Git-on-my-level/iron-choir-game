'use strict';
// A private offline helm drill. Build from the same code and fittings as PLAY.
const fs=require('node:fs'),path=require('node:path'),{Script}=require('node:vm');
const {sha256,sourceHash}=require('./fingerprint.cjs');
const root=path.resolve(__dirname,'..');
const build=require('../dist/build.json'),game=fs.readFileSync(path.join(root,'PLAY.html'),'utf8');
if(build.sourceHash!==sourceHash()||sha256(game)!==build.artifactHash)throw Error('Build the current game first.');
const {blueprint}=require('../dist/modules/core/content');
const {starters,upgrades}=require('../dist/modules/core/voyage-fits');
const ships=[
    upgrades.find(u=>u.id==='gnath').recruit,
    starters.find(s=>s.id==='anchor').fleet.find(b=>b.name==='Fathom'),
    blueprint('myriarch',{name:'Myriarch'}),
    blueprint('vesper',{name:'Vesper'})
];
// Start Thorn one leap from a bite. Keep the normal approach for the other hulls.
const enemy=blueprint('cormorant',{name:'Jackal',weapon:'beam',doctrine:'aggressive'});
const encode=value=>JSON.stringify(value).replaceAll('<','\\u003c');
// Shadow the storage binding before any game module reads a profile or log.
// The browser's actual window.localStorage stays untouched.
const storage=`
const localStorage=(()=>{
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};
})();`;
const practice=`
(()=>{
  const a=window.ironChoir.app, ships=${encode(ships)}, enemy=${encode(enemy)};
  const strip=document.getElementById('trial-strip'), reset=document.getElementById('restart');
  const normalReset=reset.onclick;
  let arena,chosen;
  function fly(ship){
    a.panels.close(false);
    a.loadScenario({mode:'custom',seed:42,visibility:'open',
      blue:[{blueprint:ship,count:1}],red:[{blueprint:enemy,count:1}]},false);
    arena=a.world;
    chosen=ship;
    if(ship.hull==='gnath'){
      arena.ships[1].x=arena.ships[0].x+560;
      // Refresh both sensor reports after placement. This is initial setup,
      // so suppress the sandbox notification about changing visibility.
      const notices=document.getElementById('toasts'),previous=notices.lastElementChild;
      a.setVision('open');
      if(notices.lastElementChild!==previous)notices.lastElementChild?.remove();
    }
    document.body.classList.add('testing-course','clean-view');
    a.select(['b1']);
    a.hero('inertial');
    strip.innerHTML='<strong>HELM PRACTICE</strong>';
    for(const b of ships){
      const button=document.createElement('button');
      button.dataset.hull=b.hull;
      button.textContent=b.name;
      button.title='Restart at the helm of '+b.name;
      button.setAttribute('aria-pressed',String(b===ship));
      button.onclick=()=>fly(b);
      strip.append(button);
    }
    const again=document.createElement('button');
    again.id='practice-reset';
    again.textContent='↻ Restart';
    again.onclick=()=>fly(ship);
    strip.append(again);
    strip.classList.remove('hidden');
    document.title='IRON CHOIR · Helm practice · '+ship.name;
    a.renderUI(true);
  }
  reset.onclick=e=>a.world===arena?fly(chosen):normalReset.call(reset,e);
  fly(ships[0]);
})();`;
const style=`<style>
.topbar:has(#practice-reset):has(#trial-strip:not(.hidden)) nav button:not(#btn-help){display:none}
#trial-strip:has(#practice-reset){gap:6px}
#trial-strip strong{color:var(--gold);font:11px var(--mono);letter-spacing:.12em;margin-right:12px}
#trial-strip #practice-reset{margin-left:7px;color:var(--gold)}
@media(max-width:1050px){#trial-strip strong{display:none}}
@media(max-width:650px){#trial-strip:has(#practice-reset){gap:2px}#trial-strip #practice-reset{margin-left:0}}
</style>`;
new Script(storage);
new Script(practice);
const start=game.indexOf('<script>'),end=game.lastIndexOf('</body>');
if(start<0||end<start)throw Error('Missing game entry point.');
const html=game.slice(0,start)+style+'<script>'+storage+'</script>'+game.slice(start,end)+'<script>'+practice+'</script>'+game.slice(end);
const target=path.join(root,'release','LIVING.html');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,html);
console.log('Living helm practice · seed 42 · '+sha256(html));
