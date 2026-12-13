// Run from a built tree with node, or with the no-emit fixture loader.
const root=process.cwd();
const core=n=>require(root+'/dist/modules/core/'+n);
const {createWorld,step}=core('simulation'),{blueprint}=core('content'),{issue}=core('permissions'),{setVisibility}=core('observation'),{pilotSkills}=core('abilities');
const run=(range,speed,turn=false)=>{
 const w=createWorld({mode:'custom',seed:42,visibility:'open',
 blue:[{blueprint:blueprint('gnath',{mods:turn?[]:['plating']}),count:1}],
 red:[{blueprint:blueprint('cormorant',{weapon:'beam',armorLayers:2}),count:1}]});
 const [s,t]=w.ships;w.terrain=[];s.x=s.y=s.angle=t.y=0;t.x=range;t.angle=Math.PI;
 s.vx=turn?0:98;t.vx=speed;setVisibility(w,'open');
 const ability=pilotSkills(w,s)[0].id;
 if(!turn&&!issue(w,'player',{type:'ability',ships:[s.id],ability}).ok)throw Error('Rejected');
 let peak=0;
 for(let i=0;i<(turn?30:48)&&!w.ended;i++){
  for(const [actor,ship] of [['player',s],['opponent',t]])issue(w,actor,{type:'manual',ships:[ship.id],manual:{heading:ship.angle,turn:+(ship===s&&turn),throttle:0,strafe:0}});
  step(w);peak=Math.max(peak,Math.hypot(s.vx,s.vy));
 }
 return {range,speed,ability,ticks:w.tick,peak,turnDegrees:s.angle*180/Math.PI,damage:w.metrics.collisionDamage,bites:w.metrics.meleeHits||0};
};
const trials=[0,-65].flatMap(v=>[280,340,400,460].map(x=>run(x,v)));
console.log(JSON.stringify({source:require(root+'/scripts/fingerprint.cjs').sourceHash(),turn:run(3100,0,true),trials},null,2));
