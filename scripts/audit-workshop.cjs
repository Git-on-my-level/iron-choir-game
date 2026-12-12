'use strict';
// Construct real hardware for every starter, escort and recruit alone, after
// each single compatible refit, and with each available upgrade at both ranks.
// This deliberately excludes cross-products of arbitrary sandbox recipes.
const assert=require('node:assert/strict');
const {starters,upgrades,canFit,fit,nextUpgrade}=require('../dist/modules/core/voyage-fits');
const {modKinds,activePairs}=require('../dist/modules/core/hull-mods');
const {makeShip}=require('../dist/modules/core/ships');
const {pilotSkills}=require('../dist/modules/core/abilities');
const {systems}=require('../dist/modules/web/voyage-diagrams');
const build=require('../dist/build.json');
const report={build,rosters:0,refits:0,ranks:0,combinations:0,launches:0,violations:[]};
const test=(ok,label)=>{if(!ok)report.violations.push(label);};
const rank=(b,key)=>fit('admiral',[b],nextUpgrade(b,key))[0];
function checkFit(b){
    const prior=JSON.stringify(b),old=systems(b);
    const gains={relay:'special',caliber:'damage',plating:'armor',field:'shields',screen:'intercepts',deck:'active',mender:'stock',dynamo:'power',vector:'turn'};
    function hardware(x){
        const ship=makeShip(x,'b1',0,0,0);
        assert(ship.cap.generation>0&&ship.cap.mass>0);
        const w={tick:0,time:0,ships:[ship],intents:[],actors:[]};
        for(const skill of pilotSkills(w,ship))test(!skill.blocked,[x.name,x.weapon,x.utility,x.mods,skill.name,skill.blocked]);
        report.launches++;
    }
    hardware(b);
    for(const key of modKinds){
        if(!nextUpgrade(b,key))continue;
        const i=rank(b,key),ii=rank(i,key);
        const a=systems(i),z=systems(ii),k=gains[key];
        test(key==='relay'?old[k]>a[k]&&a[k]>z[k]&&old.draw<a.draw&&a.draw<z.draw:old[k]<a[k]&&a[k]<z[k],[b.name,b.weapon,b.utility,key,k,old[k],a[k],z[k]]);
        test(a.reserve===old.reserve&&z.reserve===old.reserve,[b.name,key,'reserve changed']);
        report.ranks+=2;
    }
    let stacked=b;
    for(const key of modKinds)if(nextUpgrade(stacked,key))stacked=rank(stacked,key);
    const pairs=activePairs(stacked),after=systems(stacked);
    test(after.guns===old.guns+Number(pairs.some(p=>p.part==='main')),[b.name,b.weapon,b.utility,'paired mount',after.guns,old.guns]);
    test(after.reserve===old.reserve,[b.name,'combined reserve changed']);
    hardware(stacked);report.combinations+=pairs.length;
    assert.equal(JSON.stringify(b),prior);
}
const small=process.argv.includes('--sample');
const rosters=starters.flatMap(s=>s.fleet.map(b=>[s.mode,b])).concat(upgrades.flatMap(u=>u.recruit?[['admiral',u.recruit]]:[]));
for(const [mode,b] of rosters){
    if(small&&!['Tern','Votive','Thorn'].includes(b.name))continue;
    checkFit(b);report.rosters++;
    for(const pick of upgrades){
        if(pick.recruit||!canFit(mode,[b],pick,[]))continue;
        if(small&&!['flak','bombers','broadside'].includes(pick.id))continue;
        checkFit(fit(mode,[b],pick)[0]);report.refits++;
    }
}
console.log(JSON.stringify(report,null,2));
assert(report.rosters>0&&report.ranks>0&&report.refits>0&&report.combinations>0&&report.launches>0);
if(report.violations.length)throw Error(JSON.stringify(report.violations.slice(0,10)));
