'use strict';
// Run from a built source tree. Each approach is independent, with a fresh world.
const core=name=>require(process.cwd()+'/dist/modules/core/'+name);
const {createWorld,step}=core('simulation'),{blueprint}=core('content');
const {issue}=core('permissions'),{setVisibility}=core('observation');
const {SPRING_TICKS}=core('living-helm');
function approach(range,closing,delay) {
    const w=createWorld({mode:'custom',seed:42,visibility:'open',
        blue:[{blueprint:blueprint('gnath',{mods:['plating']}),count:1}],
        red:[{blueprint:blueprint('cormorant',{weapon:'beam',armorLayers:2}),count:1}]});
    const [s,t]=w.ships;
    w.terrain=[];s.x=s.y=s.angle=t.y=0;t.x=range;t.angle=Math.PI;
    s.vx=98;t.vx=-closing;setVisibility(w,'open');
    const press=()=>issue(w,'player',{type:'ability',ships:[s.id],ability:'pounce'}).ok;
    if(!press())throw Error('Pounce unavailable');
    let escaped=false;
    for(let i=0;i<48&&!w.ended;i++){
        for(const [actor,ship] of [['player',s],['opponent',t]])
            issue(w,actor,{type:'manual',ships:[ship.id],manual:{heading:ship.angle,turn:0,throttle:0,strafe:0}});
        if(delay!==null&&s.springUntil&&i===s.springUntil-SPRING_TICKS+delay)escaped=press();
        step(w);
    }
    return {escaped,impact:w.metrics.collisionDamage>0,bite:w.metrics.meleeHits>0,completed:w.tick===48};
}
const results=[];
for(const delay of SPRING_TICKS?[null,12,21]:[null]){
    for(const closing of [0,35,65,100,130]){
        const trials=Array.from({length:15},(_,i)=>approach(260+i*25,closing,delay));
        const count=key=>trials.filter(row=>row[key]).length;
        results.push({delay,closing,completed:count('completed'),escapes:count('escaped'),
            contacts:count('bite'),collisions:count('impact')});
    }
}
console.log(JSON.stringify({source:require(process.cwd()+'/scripts/fingerprint.cjs').sourceHash(),results},null,2));
