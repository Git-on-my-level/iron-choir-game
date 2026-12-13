'use strict';
// Launch from a built tree. 30 Hz. No Spring back or hand-edited damage.
const core=name=>require(process.cwd()+'/dist/modules/core/'+name);
const {createWorld,step}=core('simulation'),{blueprint}=core('content');
const {issue}=core('permissions'),{setVisibility}=core('observation');
const {assertWorld}=core('invariants');
function trial(range,closing,throttle) {
    const w=createWorld({mode:'custom',seed:42,visibility:'open',
        blue:[{blueprint:blueprint('gnath',{mods:['plating']}),count:1}],
        red:[{blueprint:blueprint('cormorant',{weapon:'beam',armorLayers:2}),count:1}]});
    const [s,t]=w.ships;
    w.terrain=[];s.x=s.y=s.angle=t.y=0;t.x=range;t.angle=Math.PI;
    s.vx=98;t.vx=-closing;setVisibility(w,'open');
    const press=ability=>issue(w,'player',{type:'ability',ships:[s.id],ability}).ok;
    if(!press('pounce'))throw Error('Pounce unavailable');
    let armed=0,firstImpact=0;
    while(w.tick<(armed?armed+120:48)&&!w.ended){
        for(const [actor,ship] of [['player',s],['opponent',t]])
            issue(w,actor,{type:'manual',ships:[ship.id],manual:{heading:ship.angle,turn:0,throttle:ship===s?throttle:0,strafe:0}});
        if(!armed&&s.springUntil&&w.tick>=s.springUntil-60+6&&press('barrage'))armed=w.tick;
        step(w);
        if(w.metrics.collisionDamage&&!firstImpact)firstImpact=w.tick;
    }
    assertWorld(w);
    return {throttle,range,closing,armed,tick:w.tick,firstImpact,impact:w.metrics.collisionDamage,
        bites:w.metrics.meleeHits||0,hull:w.metrics.meleeHullDamage||0};
}
const results=[];
for(const throttle of [0,1])for(const closing of [0,65,100,130])
    for(const range of [280,340,400,460,520,580])results.push(trial(range,closing,throttle));
console.log(JSON.stringify({source:require(process.cwd()+'/scripts/fingerprint.cjs').sourceHash(),results},null,2));
