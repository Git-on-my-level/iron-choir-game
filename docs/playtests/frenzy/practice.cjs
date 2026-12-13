'use strict';
// Same player and autonomous Jackal as the offline helm drill.
const core=name=>require(process.cwd()+'/dist/modules/core/'+name);
const {createWorld,step}=core('simulation'),{blueprint}=core('content');
const {issue}=core('permissions'),{setVisibility}=core('observation');
const thorn=core('voyage-fits').upgrades.find(s=>s.id==='gnath').recruit;
function exercise(throttle,delay){
    const w=createWorld({mode:'custom',seed:42,visibility:'open',blue:[{blueprint:thorn,count:1}],
        red:[{blueprint:blueprint('cormorant',{name:'Jackal',weapon:'beam',doctrine:'aggressive'}),count:1}]});
    const [s,t]=w.ships;
    t.x=s.x+560;
    setVisibility(w,'open');
    const press=ability=>issue(w,'player',{type:'ability',ability,ships:[s.id]}).ok;
    if(!press('pounce'))throw Error('Pounce unavailable');
    let started=0;
    while(!w.ended&&w.tick<(started?started+120:60)){
        issue(w,'player',{type:'manual',ships:[s.id],manual:{heading:s.angle,turn:0,throttle,strafe:0}});
        if(!started&&s.springUntil&&w.tick>=s.springUntil-60+delay&&press('barrage'))started=w.tick;
        step(w);
    }
    return {throttle,delay,started,end:w.tick,bites:w.metrics.meleeHits,impact:w.metrics.collisionDamage,
        thornImpact:!!s.lastImpact,parts:s.parts.length};
}
const results=[0,1].flatMap(throttle=>[0,3,6,9,12,15,18,21,24].map(delay=>exercise(throttle,delay)));
console.log(JSON.stringify({source:require(process.cwd()+'/scripts/fingerprint.cjs').sourceHash(),results},null,2));
