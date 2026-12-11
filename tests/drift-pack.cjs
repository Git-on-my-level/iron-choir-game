'use strict';
/** Target-range fixtures. No battle outcomes or balance claims follow from these. */
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('drift-pack');
const {blueprint,cost,DRIFT_HULLS,DRIFT_FITTINGS,DRIFT_WEAPONS,MODULE_PACKAGES,WEAPONS}=require('../dist/modules/core/content');
const {inspectCatalog,CONTENT_CATALOG}=require('../dist/modules/core/catalog-validation');
const {validateBlueprint}=require('../dist/modules/core/validation');
const {makeShip,resolvePower,damagePart}=require('../dist/modules/core/ships');
const {createWorld,fireWeapons,moveProjectiles,step}=require('../dist/modules/core/simulation');
const {setVisibility,refreshSensors}=require('../dist/modules/core/observation');
const {endIndexPhase}=require('../dist/modules/core/spatial');
const {assertWorld}=require('../dist/modules/core/invariants');
const {splitImpact}=require('../dist/modules/core/weapon-primitives');
const make=(hull,patch={})=>makeShip(blueprint(hull,patch),'b1',0,0,0);
const measurements={};
function range(hull,{distance,angle,defense}={}){
    const w=createWorld({mode:'duel',seed:42}),s=make(hull);
    s.angle=angle??(s.initial.batteryLayout==='broadside'?Math.PI/2:0);
    const suppress=s.initial.weapon==='staticfan';
    const a=makeShip(blueprint('bastion',{defense:defense??(suppress?'shield':'none')}),'r1',1,distance??(suppress?340:600),0,Math.PI);
    w.ships=[s,a];w.terrain=[];w.chart=undefined;w.bounds=undefined;
    endIndexPhase(w);setVisibility(w,'open');s.aim=a.id;
    // Hold both bodies still. Start with ready primaries and silence the secondary bank.
    for(const p of s.parts)p.cooldown=p.primary?0:999;
    function tick(fire=true){
        w.time=++w.tick/30;
        resolvePower(s,1/30);
        if(w.tick%6===0)refreshSensors(w);
        if(fire)fireWeapons(w,s);
    }
    return {w,s,a,tick};
}
test('Six editable designs round-trip and retain powered, finite hardware',()=>{
    assert(DRIFT_FITTINGS.length>=6);
    assert.deepEqual(DRIFT_FITTINGS.map(f=>f.blueprint.hull),Object.keys(DRIFT_HULLS));
    for(const f of DRIFT_FITTINGS){
        assert.deepEqual(validateBlueprint(JSON.parse(JSON.stringify(f.blueprint))),f.blueprint);
        const {w,s}=range(f.blueprint.hull);
        assertWorld(w);
        assert(s.cap.acceleration>0&&s.cap.turn>0&&Number.isFinite(cost(s.initial)));
        const mounts=s.parts.filter(p=>p.primary);
        assert(mounts.length&&mounts.every(p=>p.connected&&p.supplied>0&&p.kind===s.initial.weapon));
        for(const kind of MODULE_PACKAGES[s.initial.utility].modules)assert(s.parts.some(p=>p.kind===kind&&p.connected));
    }
});
for(const id of Object.keys(DRIFT_HULLS))test(id+' lands a primary volley through observed fire control',()=>{
    const {w,s,a,tick}=range(id),kind=s.initial.weapon,weapon=WEAPONS[kind];
    for(let i=0;i<90&&!w.projectiles.length;i++)tick();
    const shots=w.projectiles.length,budget=w.projectiles.reduce((n,p)=>n+p.damage,0);
    assert(shots>0&&shots===s.combat.primaryShots);
    assert.equal(shots%(weapon.pattern?.count||1),0);
    assert(w.projectiles.every(p=>p.kind===kind&&p.target===a.id));
    assert.equal(new Set(w.projectiles.map(p=>p.id)).size,shots);
    assert.equal(new Set(w.projectiles.map(p=>p.trail)).size,shots);
    assert(w.time>=(weapon.windup||0));
    const firstTick=w.tick;
    for(let i=0;i<150&&w.projectiles.length;i++){moveProjectiles(w);tick(false);}
    assert(s.damageDealt>0&&a.damageTaken>0);
    if(kind==='staticfan'){
        assert.equal(a.shieldDisruption.filter(v=>v>0).length,1);
        assert.equal(s.combat.hullDamage,0);
    }else assert(a.damageTaken<=budget+1e-6,'one finite salvo against unshielded steel');
    measurements[id]={kind,firstTick,shots,damage:a.damageTaken};
});
test('Range, arc and zero weapon allocation independently prevent release',()=>{
    for(const id of ['petrel','cairn','fulmar'])for(const option of [{distance:5000},{angle:Math.PI},{powerOff:true}]){
        const {w,s,tick}=range(id,option);
        if(option.powerOff)s.power={engines:1,weapons:0,shields:0};
        for(let i=0;i<35;i++)tick();
        assert.equal(w.projectiles.length,0,id+JSON.stringify(option));
    }
});
test('Interrupting a Bell firing solution restarts the full charge',()=>{
    const {w,s,tick}=range('cairn');
    for(let i=0;i<20;i++)tick();
    assert(s.parts.some(p=>p.fireWarmup?.progress>0));
    s.angle=Math.PI;tick();s.angle=0;
    for(let i=0;i<23;i++)tick();
    assert.equal(w.projectiles.length,0);
    tick();assert(w.projectiles.length>0);
});
test('Choir rockets converge on a fresh track and can be intercepted individually',()=>{
    const {w,a,tick}=range('petrel',{defense:'pd'});
    tick();
    const p=w.projectiles[0],before=p.vy;
    moveProjectiles(w);assert.notEqual(p.vy,before);
    for(const q of a.parts)q.cooldown=q.kind==='pd'?0:999;
    for(let i=0;i<90&&w.projectiles.length;i++){tick(false);fireWeapons(w,a);moveProjectiles(w);}
    assert(w.metrics.intercepted>0);
});
test('Shared splash cannot multiply with density or spend on dead and distant parts',()=>{
    const hit={x:0,y:0,hp:100},far={x:100,y:0,hp:100},dead={x:1,y:0,hp:0};
    for(const kind of ['bell','choir'])for(const count of [0,1,30]){
        const parts=Array.from({length:count},(_,i)=>({x:1+i/10,y:1,hp:50}));
        const burst=splitImpact(kind,[hit,far,dead,...parts],hit,37,1);
        assert.deepEqual(burst.neighbors.map(([p])=>p),parts);
        assert(burst.direct+burst.neighbors.reduce((total,[,n])=>total+n,0)<=37+1e-6);
    }
    assert.equal(splitImpact('missile',[hit],hit,37,1),undefined);
});
test('Package members occupy separate sockets and fail independently',()=>{
    for(const [utility,pack] of Object.entries(MODULE_PACKAGES)){
        const {w,s}=range({lookout:'petrel',sentinel:'chime',ballast:'cairn'}[utility]);
        const plain=make(s.hull,{utility:'standard'});
        assert(cost(s.initial)>cost(plain.initial)&&s.cap.mass>plain.cap.mass);
        for(const kind of pack.modules){
            const count=ship=>ship.parts.filter(p=>p.kind===kind).length;
            assert.equal(count(s),count(plain)+1);
        }
        if(utility==='lookout')assert(s.cap.sensors>plain.cap.sensors&&s.cap.comms>plain.cap.comms);
        if(utility==='sentinel')assert(s.cap.fireControl>1&&s.cap.cooling>1);
        if(utility==='ballast')assert(s.cap.stored>plain.cap.stored&&s.cap.repairStock>0);
        const removed=s.parts.find(p=>p.kind===(utility==='ballast'?'repair':pack.modules[0]));
        damagePart(w,s,removed,removed.hp);resolvePower(s,0);
        if(utility==='lookout')assert(s.cap.scanBoost===0&&s.cap.relay>0);
        if(utility==='sentinel')assert(s.cap.fireControl===1&&s.cap.cooling>1);
        if(utility==='ballast')assert(s.cap.repairStock===0&&s.cap.stored>plain.cap.stored);
    }
});
test('Catalog rejects invalid socket pairs and unbounded or incompatible splash',()=>{
    assert.deepEqual(inspectCatalog(),[]);
    assert(Object.keys(DRIFT_WEAPONS).length>=3);
    for(const modules of [undefined,['relay'],['scanner','scanner'],['scanner','hangar'],['ghost','relay']]){
        const utilities={...CONTENT_CATALOG.utilities,lookout:{...MODULE_PACKAGES.lookout,modules}};
        assert(inspectCatalog({...CONTENT_CATALOG,utilities}).some(e=>e.path.startsWith('utilities.lookout.modules')));
    }
    for(const patch of [{splashShare:1.01},{splash:0},{penetration:1},{delivery:'beam'}]){
        const weapons={...WEAPONS,bell:{...WEAPONS.bell,...patch}};
        assert(inspectCatalog({...CONTENT_CATALOG,weapons}).some(e=>e.path==='weapons.bell.splashShare'));
    }
});
test('Mixed defaults complete an autonomous sensor-limited opening with audited bodies',()=>{
    const row=hull=>({blueprint:blueprint(hull),count:1});
    const w=createWorld({mode:'custom',seed:42,terrain:false,visibility:'sensors',
        blue:['petrel','cairn','chime'].map(row),red:['sundog','mooring','fulmar'].map(row)});
    assertWorld(w);
    step(w,120);
    assertWorld(w);
    assert.equal(w.tick,120);
    assert(w.metrics.shots>0);
    measurements.opening={seed:w.seed,tick:w.tick,shots:w.metrics.shots};
});
done(measurements);
