'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('abilities');
const {createWorld,step,disableSubsystem,cutShip,moveProjectiles,fireWeapons}=require('../dist/modules/core/simulation');
const {fittedMount}=require('../dist/modules/core/hull-mods');
const {pilotSkills,pilotLoadout,specialCooldown}=require('../dist/modules/core/abilities');
const {mountStats,mountHasLine}=require('../dist/modules/core/fire-control');
const {blueprint}=require('../dist/modules/core/content');
const {issue,createActor,winningIntent}=require('../dist/modules/core/permissions');
const {resolvePower,damagePart}=require('../dist/modules/core/ships');
const {assertWorld}=require('../dist/modules/core/invariants');
const {updateCarriers}=require('../dist/modules/core/carriers');
const measures={};
const fleet=(h,patch)=>[{blueprint:blueprint(h,patch),count:1}];
const arena=(h='lancer',patch={})=>createWorld({mode:'custom',visibility:'open',seed:42,
    blue:fleet(h,patch),red:fleet('cormorant')});
const press=(w,ability,actor='player')=>issue(w,actor,{type:'ability',ability,ships:['b1']});
const skills=w=>pilotSkills(w,w.ships[0]);

test('Activation validates shape, ownership and priority without replacing standing orders',()=>{
    const w=arena(),s=w.ships[0];
    for(const channel of ['movement','targeting'])createActor(w,'player',{id:channel,name:channel,
        scope:['b1'],observe:'scope',channels:[channel],kind:'external',priority:10,enabled:true,canDelegate:false,expires:90});
    assert(!press(w,'turbo').ok);
    assert(!press(w,'salvo','movement').ok);
    assert(!press(w,'boost','targeting').ok);
    assert(!press(w,'scramble').ok);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}}).ok);
    assert(!press(w,'boost','movement').ok);
    assert.equal(s.abilityReady,undefined);
    assert(press(w,'boost').ok);
    assert(press(w,'salvo','targeting').ok);
    assert.equal(winningIntent(w,s,'movement').mission.kind,'hold');
    assert.equal(w.commandLog.length,3);
    assert(!press(w,'boost').ok);
    assert(!press(w,'salvo').ok);
    assert.equal(w.commandLog.length,3);
    assert.equal(skills(w)[0].remaining,8);
    assert.equal(skills(w)[1].remaining,10);
});

test('Drive burst follows the bow, loses thrust with its engines and recharges on simulation ticks',()=>{
    const w=arena(),s=w.ships[0];
    s.angle=Math.PI/2;
    assert(press(w,'boost').ok);
    step(w,5);
    assert(s.vy>20&&Math.abs(s.vx)<s.vy*.2);
    disableSubsystem(w,s.id,'engine');
    const vy=s.vy;
    step(w,5);
    assert(Math.abs(s.vy-vy)<.001);
    assert(skills(w)[0].blocked);
    const normal=arena(),burst=arena();
    assert(press(burst,'boost').ok);
    step(normal,30);step(burst,30);
    measures.normalSpeed=normal.ships[0].vx;
    measures.burstSpeed=burst.ships[0].vx;
    assert(measures.burstSpeed>3*measures.normalSpeed);
    assert(!skills(burst)[0].active);
    assert.equal(skills(burst)[0].remaining,7);
    assertWorld(burst);
});

test('No double taps before the exact recharge tick, then the original channel can fire again',()=>{
    const w=arena();
    w.ships[1].x=2600;
    for(const [index,actor] of ['player','opponent'].entries())
        assert(issue(w,actor,{type:'mission',ships:[w.ships[index].id],mission:{kind:'hold'}}).ok);
    assert(press(w,'salvo').ok);
    step(w,299);
    assert(skills(w)[1].remaining>0);
    assert(!press(w,'salvo').ok);
    step(w,1);
    assert.equal(skills(w)[1].remaining,0);
    assert(press(w,'salvo').ok);
    assertWorld(w);
});

test('A powered relay shortens only the fitted special and adds a real communications load',()=>{
    const kits=[
        ['lancer',{weapon:'sabot',reactorType:'fusion'},'salvo',[10,8,6.5]],
        ['cormorant',{batteryLayout:'broadside'},'barrage',[13,10.4,8.5]],
        ['gnath',{},'barrage',[13,10.4,8.5]],
        ['cormorant',{utility:'carrier'},'scramble',[18,14.4,11.7]]
    ];
    for(const [hull,fit,id,seconds] of kits){
        let recoil;
        for(const rank of [0,1,2]){
            const w=arena(hull,{...fit,mods:Array(rank).fill('relay')}),s=w.ships[0];
            const comms=s.parts.find(p=>p.kind==='comms');
            assert.equal(comms.demand,5*(rank+1));
            assert.equal(comms.supplied,1);
            assert.equal(specialCooldown(s.initial),seconds[rank]);
            const [drive,skill]=skills(w);
            if(hull==='gnath')assert.equal(drive.id,'pounce');
            assert.equal(drive.cooldown,hull==='gnath'?5:8);
            assert.equal(skill.id,id);
            assert.equal(skill.cooldown,seconds[rank]);
            assert(press(w,id).ok);
            assert.equal(s.abilityReady[id],Math.round(seconds[rank]*30));
            assert(!press(w,id).ok);
            if(id==='salvo'){
                const mount=s.parts.find(p=>fittedMount(s.initial,p));
                if(!rank)recoil=mount.cooldown;
                assert.equal(mount.cooldown,recoil);
            }
            assertWorld(w);
        }
    }
    assert.throws(()=>arena('lancer',{mods:['relay','relay','relay']}),/Invalid hull upgrade/);
});

test('Relay recharge respects the exact tick, radio damage and split ownership',()=>{
    const w=arena('lancer',{mods:['relay','relay']}),s=w.ships[0];
    w.ships[1].x=2600;
    for(const [i,actor] of ['player','opponent'].entries())
        assert(issue(w,actor,{type:'mission',ships:[w.ships[i].id],mission:{kind:'hold'}}).ok);
    assert(press(w,'salvo').ok);
    disableSubsystem(w,s.id,'comms');
    assert.equal(skills(w)[1].cooldown,10);
    assert.equal(s.abilityReady.salvo,195);
    step(w,194);
    assert(!press(w,'salvo').ok);
    step(w);
    assert(press(w,'salvo').ok);
    assert.equal(s.abilityReady.salvo,495);
    assertWorld(w);
    const split=arena('cormorant',{batteryLayout:'broadside',mods:['relay']});
    cutShip(split,'b1');
    const halves=split.ships.filter(b=>b.team===0);
    assert.equal(halves.length,2);
    assert.equal(halves.filter(b=>b.cap.comms>100).length,1);
    for(const body of halves){
        assert(issue(split,'player',{type:'ability',ships:[body.id],ability:'barrage'}).ok);
        assert.equal(body.abilityReady.barrage,body.cap.comms>100?312:390);
    }
    assertWorld(split);
});

test('Radio blackout, lost neural control and a separate relay utility cannot grant fast recharge',()=>{
    const w=arena('gnath',{mods:['relay','relay']}),s=w.ships[0];
    s.cap.comms=0;
    assert.equal(skills(w)[1].cooldown,13);
    resolvePower(s,0);
    assert.equal(skills(w)[1].cooldown,8.5);
    disableSubsystem(w,s.id,'brain');
    assert.equal(skills(w)[1].cooldown,13);
    assert(!press(w,'barrage').ok);
    const lone=arena('cormorant',{utility:'relay',mods:['relay']});
    disableSubsystem(lone,'b1','comms');
    assert(lone.ships[0].cap.comms>100);
    assert.equal(skills(lone)[1].cooldown,10);
    assertWorld(lone);
});

test('Forward volley uses real supplied mounts, independent of contacts, and cannot cross a rock',()=>{
    const w=arena(),s=w.ships[0];
    w.contacts[0].clear();w.localContacts.clear();
    assert(press(w,'salvo').ok);
    const shells=w.projectiles;
    assert.equal(shells.length,4);
    assert(shells.every(p=>p.salvo&&p.vx>0&&p.vy===0&&!p.target));
    assert.equal(s.combat.primaryShots,4);
    const rock={kind:'asteroid',id:'cover',seed:7,x:0,y:s.y,radius:150,hp:10000,maxHp:10000};
    w.terrain=[rock];
    for(let i=0;i<30;i++)moveProjectiles(w);
    assert.equal(w.projectiles.length,0);
    assert(w.metrics.rockDamage>0);
    assert.equal(w.metrics.hits,0);
    const wide=arena('leviathan');
    assert(press(wide,'salvo').ok);
    assert.equal(wide.projectiles.length,10);
    const dry=arena(),ship=dry.ships[0];
    ship.power={engines:1,weapons:0,shields:0};resolvePower(ship,0);
    assert(!press(dry,'salvo').ok);
    assert.equal(dry.projectiles.length,0);
    const lost=arena();
    disableSubsystem(lost,'b1','weapons');
    assert(!press(lost,'salvo').ok);
    assertWorld(w);
});

test('Recessed fork guns retain a working pair after both tips are lost, with real cover inside the gap',()=>{
    for(const hull of ['sundog','talon','saros']){
        const stock=arena(hull,{batteryLayout:'axial'}).ships[0];
        assert(stock.parts.filter(p=>p.primary).every(p=>p.x>0),'Original axial fitting changed');
        const carrier=arena(hull,{batteryLayout:'recessed',utility:'carrier'}).ships[0];
        const guns=carrier.parts.filter(p=>p.primary&&p.kind===carrier.initial.weapon);
        assert.equal(guns.length,2);
        assert(guns.every(p=>p.x<0&&mountHasLine(carrier,p,{x:carrier.x+5000,y:carrier.y+p.y})));
        const w=arena(hull,{batteryLayout:'recessed',reactorType:'fusion'}),s=w.ships[0];
        const bank=s.parts.filter(p=>p.primary);
        const inner=bank.filter(p=>p.x<0),outer=bank.filter(p=>p.x>0);
        assert.equal(inner.length,2);
        assert.equal(outer.length,2);
        assert(bank.every(p=>mountHasLine(s,p,{x:s.x+5000,y:s.y+p.y})));
        assert(inner.some(p=>!mountHasLine(s,p,{x:s.x+5000,y:s.y+p.y+2000})));
        for(const p of outer)damagePart(w,s,p,p.maxHp*2);
        step(w);
        assert(inner.every(p=>p.hp>0&&p.connected&&p.supplied>0));
        const before=w.projectiles.filter(p=>p.salvo).length;
        assert(press(w,'salvo').ok);
        const emitted=w.projectiles.filter(p=>p.salvo).slice(before);
        // Only the center and one side lane clear each inner guided rack.
        assert.equal(emitted.length,mountStats(inner[0]).guided?4:2);
        assert.equal(emitted.filter(p=>Math.abs(Math.atan2(p.vy,p.vx)-s.angle)<1e-6).length,2);
        assertWorld(w);
    }
});

test('Light ships dodge in their own frame, counter-burn, and spend the same drive charge',()=>{
    const {burstSide}=require('../dist/modules/web/pilot');
    assert.equal(burstSide(new Set(['q','e'])),undefined);
    assert.equal(burstSide(new Set(['w'])),undefined);
    for(const [key,side,sign] of [['q','port',1],['e','starboard',-1]]){
        const w=arena(),s=w.ships[0],x=s.x,y=s.y;
        s.angle=Math.PI/2;s.vy=31;
        const launch={type:'ability',ability:'boost',ships:[s.id],boostSide:burstSide(new Set([key]))};
        assert.equal(launch.boostSide,side);
        assert(!issue(w,'player',{...launch,boostSide:'diagonal'}).ok);
        assert(!issue(w,'player',{...launch,ability:'salvo'}).ok);
        assert(issue(w,'player',launch).ok);assert(!press(w,'boost').ok);
        assert.equal(w.commandLog.at(-1).order.boostSide,side);
        for(let i=0;i<24;i++){
            assert(issue(w,'player',{type:'manual',ships:[s.id],manual:{heading:s.angle,turn:0,strafe:0,throttle:0}}).ok);
            step(w);
            if(i===11)assert(sign*s.vx>200);
        }
        assert(sign*(s.x-x)>100);assert(Math.abs(s.vx)<.05);
        assert(Math.abs((s.y-y)-31*.8)<.05);
        assert(!skills(w)[0].active&&skills(w)[0].remaining>7);
    }
});
test('Fire curtain keeps its four interceptors off the rail trigger and outside Heavy bore',()=>{
    const w=arena('cormorant',{weapon:'railgun',reactorType:'fusion',defense:'flak',mods:['caliber']});
    const posts=w.ships[0].parts.filter(p=>p.kind==='flak');
    assert.equal(posts.length,4);
    assert(posts.every(p=>p.weaponScale===1));
    const before=posts.map(p=>p.cooldown);
    assert(press(w,'salvo').ok);
    assert.deepEqual(w.projectiles.map(p=>p.kind),Array(4).fill('railgun'));
    assert.deepEqual(posts.map(p=>p.cooldown),before);
});

test('Identical weapons on defense posts and auxiliary decks keep their own triggers and caliber',()=>{
    const w=arena('cormorant',{weapon:'flak',defense:'flak',mods:['caliber']}),s=w.ships[0];
    const posts=s.parts.filter(p=>p.supportMount==='defense');
    const guns=s.parts.filter(p=>fittedMount(s.initial,p));
    assert.equal(posts.length,4);assert.equal(guns.length,4);
    assert(posts.every(p=>p.kind==='flak'&&p.weaponScale===1));
    assert(guns.every(p=>p.kind==='flak'&&p.weaponScale===1.16));
    posts.forEach(p=>p.cooldown=0);
    assert(press(w,'salvo').ok);
    assert.equal(w.projectiles.length,guns.length);
    assert(posts.every(p=>p.cooldown===0));
    for(let i=0;i<15;i++)w.projectiles.push({id:++w.nextId,source:'r1',kind:'missile',team:1,x:s.x-37,y:s.y-83,life:2});
    fireWeapons(w,s);
    assert(w.metrics.intercepted>0&&posts.some(p=>p.cooldown>0));
    const deck=arena('cormorant',{weapon:'beam',utility:'carrier',mods:['caliber']}).ships[0];
    assert.deepEqual(deck.parts.filter(p=>p.supportMount==='deck').map(p=>p.weaponScale),[1.25,1.25]);
    assert.deepEqual(deck.parts.filter(p=>fittedMount(deck.initial,p)).map(p=>p.weaponScale),[1.16,1.16]);
});

test('A barrage has a four-second window on powered main mounts and belongs to targeting',()=>{
    for(const [h,p,name,n] of [['gnath',{},'Feeding frenzy',4],
        ['cormorant',{weapon:'railgun',batteryLayout:'broadside',defense:'flak'},'Rolling barrage',6]]){
        const w=arena(h,p),s=w.ships[0],skill=skills(w)[1];
        assert.equal(skill.id,'barrage');assert.equal(skill.name,name);assert.equal(skill.mounts,n);
        for(const channel of ['movement','targeting'])createActor(w,'player',{id:channel,name:channel,
            scope:['b1'],observe:'scope',channels:[channel],kind:'external',priority:10,enabled:true,canDelegate:false,expires:90});
        assert(!press(w,'salvo').ok);assert(!press(w,'barrage','movement').ok);
        assert(!issue(w,'player',{type:'ability',ability:'barrage',ships:['b1'],boostSide:'port'}).ok);
        const guns=s.parts.filter(p=>fittedMount(s.initial,p)),posts=s.parts.filter(p=>p.supportMount);
        const prior=guns.map(p=>p.supplied);
        guns.forEach(p=>p.supplied=0);
        assert.equal(skills(w)[1].blocked,'No powered mounts');
        assert(!press(w,'barrage').ok);
        guns.slice(1).forEach((p,i)=>p.supplied=prior[i+1]);
        for(const p of [...guns,...posts])p.cooldown=20;
        assert(press(w,'barrage','targeting').ok);
        assert(!press(w,'barrage','targeting').ok);
        assert(skills(w)[1].active);
        for(let i=1;i<=120;i++){w.tick=i;w.time=i/30;fireWeapons(w,s);}
        assert.equal(w.projectiles.length,0);
        assert(guns.slice(1).every(p=>Math.abs(p.cooldown-8)<1e-6));
        assert([guns[0],...posts].every(p=>Math.abs(p.cooldown-16)<1e-6));
        assert(!skills(w)[1].active);assert.equal(skills(w)[1].remaining,9);
        w.tick++;fireWeapons(w,s);
        assert(Math.abs(guns[1].cooldown-(8-1/30))<1e-6);
        w.tick=390;assert.equal(skills(w)[1].remaining,0);
    }
});

test('Turning a bank or mandibles onto a live target makes the burst count',()=>{
    for(const melee of [false,true]){
        function fight(burst){
            const w=melee?arena('gnath'):arena('cormorant',{weapon:'beam',batteryLayout:'broadside'});
            const [s,e]=w.ships;
            s.angle=0;e.x=s.x+(melee?150:0);e.y=s.y+(melee?0:300);w.terrain=[];
            if(burst)assert(press(w,'barrage').ok);
            step(w,30);
            return {hits:melee?w.metrics.meleeHits:s.combat.primaryShots,damage:e.damageTaken};
        }
        const normal=fight(false),burst=fight(true);
        assert(normal.hits>0&&burst.hits>normal.hits&&burst.damage>normal.damage);
        measures[melee?'mandibles':'broadside']={normal,burst};
    }
});

test('The pilot hears back about this volley only after every round lands or expires',()=>{
    const {startRecorder,volleyResult}=require('../dist/modules/core/flight-recorder');
    const {volleyLine}=require('../dist/modules/web/pilot');
    const w=arena('cormorant'),s=w.ships[0],e=w.ships[1];
    startRecorder(w,[s.root]);
    e.x=s.x+420;e.y=s.y;e.shields.fill(42);w.terrain=[];
    const before=e.damageTaken;
    assert(press(w,'salvo').ok);
    assert.equal(volleyResult(w,s.root),undefined);
    for(let i=0;i<60&&w.projectiles.length;i++)moveProjectiles(w);
    const hit=volleyResult(w,s.root);
    assert.equal(hit.shots,4);assert.equal(hit.shield,42);assert(hit.hull>0);
    assert(Math.abs(hit.shield+hit.hull-(e.damageTaken-before))<1e-6);
    assert(volleyLine(hit).includes('Heavy salvo · 42 shield · '));
    damagePart(w,e,e.parts.find(p=>p.hp>0),1000,s,'fire');
    assert.deepEqual(volleyResult(w,s.root),hit);
    w.visibility='sensors';assert.equal(volleyResult(w,s.root),undefined);
    assert.equal(volleyLine({...hit,cover:1,shield:0,hull:0}),'Heavy salvo · Hit cover');
});
test('Returning to open view never reveals a salvo from a previous visibility interval',()=>{
    const {startRecorder,volleyResult}=require('../dist/modules/core/flight-recorder');
    const {setVisibility}=require('../dist/modules/core/observation');
    for(const restoreBeforeImpact of [true,false]){
        const w=arena('cormorant'),s=w.ships[0],e=w.ships[1];
        startRecorder(w,[s.root]);
        e.x=s.x+420;e.y=s.y;e.shields.fill(42);w.terrain=[];
        assert(press(w,'salvo').ok);
        setVisibility(w,'sensors');
        if(restoreBeforeImpact)setVisibility(w,'open');
        for(let i=0;i<60&&w.projectiles.length;i++)moveProjectiles(w);
        assert(e.damageTaken>0);
        setVisibility(w,'open');
        assert.equal(volleyResult(w,s.root),undefined);
    }
});
test('Rocket fan divides its finite charge across interceptable rounds and preserves ordinary reload progress',()=>{
    const w=arena('sundog',{weapon:'choir',reactorType:'fusion'}),s=w.ships[0];
    const racks=s.parts.filter(p=>p.kind==='choir');
    const busy=racks[0];
    busy.cooldown=5;
    assert(press(w,'salvo').ok);
    assert.equal(w.projectiles.length,racks.length*3);
    assert(w.projectiles.every(p=>p.kind==='choir'&&p.salvo&&p.target==='r1'&&p.guidanceTurn>0));
    assert(w.projectiles.some(p=>p.vy<0)&&w.projectiles.some(p=>p.vy>0));
    assert.equal(busy.cooldown,5);
    const rack=racks[1],stats=mountStats(rack);
    assert(rack.cooldown>0 && rack.cooldown<stats.cooldown);
    assert.equal(stats.pattern.count,3);
    const total=w.projectiles.slice(0,3).reduce((sum,p)=>sum+p.damage,0);
    assert(total>stats.damage*3 && total<stats.damage*3*stats.pattern.count);
    const blind=arena('sundog',{weapon:'choir',reactorType:'fusion'});
    blind.contacts[0].clear();blind.localContacts.clear();
    assert(press(blind,'salvo').ok);
    assert(blind.projectiles.length&&blind.projectiles.every(p=>!p.target));
    assert.equal(skills(w)[1].remaining,10);
    assertWorld(w);
});

test('Pulse fan fires finite, straight energy pulses from actual emitters',()=>{
    const w=arena('lancer',{weapon:'beam',reactorType:'fusion'}),s=w.ships[0];
    assert.equal(skills(w)[1].name,'Pulse fan');
    assert(press(w,'salvo').ok);
    assert.equal(w.projectiles.length,12);
    assert(w.projectiles.every(p=>p.kind==='beam'&&p.salvo&&!p.target&&p.vx>0));
    assert.deepEqual(w.projectiles.slice(0,3).map(p=>Math.sign(p.vy)),[-1,0,1]);
    assert.equal(s.combat.primaryShots,12);
    assert(!press(w,'salvo').ok);
    assertWorld(w);
});

test('Charged beams release in one tick from the bow, stop at cover and do no damage on pause',()=>{
    for(const cover of [false,true]){
        const w=arena('talon',{weapon:'lance',batteryLayout:'recessed',reactorType:'fusion'});
        const [s,t]=w.ships;
        t.x=s.x+700;t.y=s.y;
        if(cover)w.terrain=[{kind:'asteroid',id:'reef',seed:71,x:s.x+340,y:s.y,radius:152,hp:1e5,maxHp:1e5}];
        assert.equal(skills(w)[1].name,'Snap lance');
        assert(press(w,'salvo').ok);
        assert.equal(t.damageTaken,0);
        assert.equal(w.projectiles.length,4);
        assert(w.projectiles.every(p=>p.kind==='lance'&&p.salvo&&!p.target));
        moveProjectiles(w);
        assert.equal(w.projectiles.length,0);
        assert.equal(w.effects.filter(e=>e.kind==='beam'&&e.weapon==='lance').length,4);
        assert.equal(t.damageTaken>0,!cover);
        if(cover)assert(w.metrics.rockDamage>0);
        assertWorld(w);
    }
});

test('Changing batteries changes the damage profile and spread of the manual shot',()=>{
    for(const [weapon,name,spread] of [['plasma','Shield breaker',false],['bell','Blast salvo',false],
        ['flechette','Scatter burst',true],['sabot','Heavy salvo',false]]){
        const w=arena('lancer',{weapon,reactorType:'fusion'});
        assert.equal(skills(w)[1].name,name);
        assert(press(w,'salvo').ok);
        const shots=w.projectiles;
        assert.equal(shots.length,spread?12:4);
        assert(shots.every(p=>p.kind===weapon&&p.salvo));
        assert.equal(shots.some(p=>p.vy!==0),spread);
        assertWorld(w);
    }
});

test('Reverse uses the movement channel and surviving propulsion, never a velocity reset',()=>{
    const w=arena('cormorant',{armorLayout:'prow',reactorType:'fusion'}),s=w.ships[0];
    for(const channel of ['movement','targeting'])createActor(w,'player',{id:channel,name:channel,
        scope:[s.id],observe:'scope',channels:[channel],kind:'external',priority:10,enabled:true,canDelegate:false,expires:90});
    assert(!press(w,'boost').ok);
    assert(!press(w,'reverse','targeting').ok);
    s.vx=220;
    assert(press(w,'reverse','movement').ok);
    assert.equal(s.vx,220);
    assert(!press(w,'reverse').ok);
    step(w,1);
    assert(s.vx>0&&s.vx<220);
    disableSubsystem(w,s.id,'engine');
    const drift=s.vx;
    step(w,3);
    assert.equal(s.vx,drift);
    assert(skills(w)[0].blocked);
    assertWorld(w);
});

test('Each pilot kit follows its fitting through a deck conversion and an actual reverse burn',()=>{
    const {starters,upgrades,fit}=require('../dist/modules/core/voyage-fits');
    const expected={
        tern:['Crash reverse','Heavy salvo'],rook:['Drive burst','Pulse fan'],
        kite:['Drift slide','Rocket fan'],flint:['Full stop','Snap lance'],votive:['Crash reverse','Scramble'],
        arc:['Breach drive','Shield breaker'],shrike:['Snap turn','Scatter burst'],pall:['Crash reverse','Scramble']
    };
    for(const {id,fleet} of starters.filter(s=>s.mode==='pilot')){
        const plan=pilotLoadout(fleet[0]);
        assert.deepEqual(plan.map(k=>k.name),expected[id]);
        assert.deepEqual(pilotLoadout({...fleet[0],name:'Unmarked'}),plan);
        const bp=fleet[0].utility==='carrier'?fleet[0]:fit('pilot',fleet,upgrades.find(u=>u.id==='motes'))[0];
        const w=arena(bp.hull,bp),s=w.ships[0];
        assert.deepEqual(skills(w).map(k=>k.id),['reverse','scramble']);
        s.vx=s.cap.maxSpeed*.7;
        const before=s.vx;
        assert(press(w,'reverse').ok);
        assert(press(w,'scramble').ok);
        for(let i=0;i<45;i++){
            assert(issue(w,'player',{type:'manual',ships:[s.id],manual:{heading:0,turn:0,throttle:0,strafe:0}}).ok);
            step(w,1);
        }
        measures[id]={before,after:s.vx,launched:w.metrics.craftLaunched};
        assert(s.vx<0&&Math.abs(s.angle)<.01,id);
        assert(w.metrics.craftLaunched>0,id);
        assert.equal(skills(w)[0].remaining,6.5);
        assertWorld(w);
    }
});

test('Separated hulls inherit independent cooldowns and no additional active bursts',()=>{
    for(const special of ['salvo','barrage']){
        const w=arena('leviathan',special==='barrage'?{batteryLayout:'broadside'}:{}),s=w.ships[0];
        assert(press(w,special==='barrage'?'pivot':'reverse').ok);
        assert(press(w,special).ok);
        cutShip(w,s.id);
        const fragment=w.ships.find(x=>x.root===s.root&&x!==s);
        assert(fragment);
        assert.deepEqual(fragment.abilityReady,s.abilityReady);
        assert.notEqual(fragment.abilityReady,s.abilityReady);
        assert.equal(fragment.boostUntil,undefined);
        assert.equal(fragment.reverseUntil,undefined);
        assert.equal(fragment.driveBurn,undefined);
        assert.equal(fragment.boostSide,undefined);
        assert.equal(fragment.barrageUntil,undefined);
        assertWorld(w);
    }
});

test('Scramble launches finite stock through normal decks and respects hold, blocked lanes and lost decks',()=>{
    const w=arena('bastion',{utility:'carrier'}),s=w.ships[0];
    assert.equal(skills(w)[1].id,'scramble');
    assert(!press(w,'salvo').ok);
    assert(issue(w,'player',{type:'flight',ships:[s.id],flightMode:'hold'}).ok);
    assert(!press(w,'scramble').ok);
    assert(issue(w,'player',{type:'flight',ships:[s.id],flightMode:'auto'}).ok);
    w.contacts[0].clear();w.localContacts.clear();
    const bay=s.parts.find(p=>p.deck),stock=bay.deck.stock,initialMass=s.originalMass;
    w.terrain=[{kind:'asteroid',id:'block',x:s.x,y:s.y,radius:s.radius*5,seed:7}];
    assert(press(w,'scramble').ok);
    assert(!press(w,'scramble').ok);
    // Isolate the existing resource phase so the obstruction fixture cannot collide.
    function advanceDecks(n){for(let i=0;i<n;i++){w.time=++w.tick/30;updateCarriers(w,1/30);}}
    advanceDecks(90);
    assert.equal(bay.deck.stock,stock);
    assert.equal(w.metrics.craftLaunched||0,0);
    w.terrain=[];
    advanceDecks(20);
    assert.equal(w.metrics.craftLaunched,1);
    assert.equal(bay.deck.stock,stock-1);
    assert.equal(w.ships.filter(c=>c.sortie).length,1);
    assert(Math.abs(initialMass-s.originalMass-bay.deck.craftMass)<.001);
    assertWorld(w);
    const lost=arena('bastion',{utility:'carrier'});
    disableSubsystem(lost,'b1','hangar');
    assert(!press(lost,'scramble').ok);
});

done(measures);
