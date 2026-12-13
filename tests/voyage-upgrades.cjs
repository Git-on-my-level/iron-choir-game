'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-upgrades');
const {makeShip,damagePart,processBreaches}=require('../dist/modules/core/ships');
const {validateBlueprint}=require('../dist/modules/core/validation');
const {modKinds,rankOf,activePairs}=require('../dist/modules/core/hull-mods');
const {fit,previewFit,nextUpgrade,upgrades,starters}=require('../dist/modules/core/voyage-fits');
const {startRun,readRun,command,parseProfile,freshProfile,offers,spares,workshop,patterns,sail,receipt,endTick}=require('../dist/modules/core/voyage');
const {assertWorld}=require('../dist/modules/core/invariants');
const {draft,plans,yard,endPage,route,launchChanges}=require('../dist/modules/web/voyage-pages');
const {diagram,systems}=require('../dist/modules/web/voyage-diagrams');
const {pilotLoadout}=require('../dist/modules/core/abilities');
const card=id=>upgrades.find(x=>x.id===id);
const tern=starters[0].fleet[0];
const upgrade=(b,mod)=>fit('admiral',[b],nextUpgrade(b,mod))[0];
function trip(id='tern',seed=42){
    let p=startRun({...freshProfile(),patterns:Object.keys(patterns)},id,seed);
    const run=()=>readRun(p,p.last);
    const act=a=>p=command(p,p.last,a);
    const launch=()=>act({type:'launch',fork:[2,5,8].includes(run().depth)?0:1,formation:'spear'});
    function win(){
        launch();
        act({type:'result',cause:'clear',ticks:150,plates:run().fleet.map(()=>78)});
        if(run().phase==='signal')act({type:'signal',listen:true});
    }
    return {run,act,launch,win,profile:()=>p};
}
test('Tern keeps rails, shields and field repairs when gaining two ranks of caliber',()=>{
    const a=upgrade(tern,'caliber'),b=upgrade(a,'caliber');
    for(const x of [a,b])for(const k of ['defense','utility','weapon','engine','reactorType'])assert.equal(x[k],tern[k]);
    for(const k of ['damage','range','cycle','draw'])assert(systems(b)[k]>systems(a)[k]&&systems(a)[k]>systems(tern)[k],k);
    assert.equal(nextUpgrade(b,'caliber'),undefined);
    assert.equal(tern.mods,undefined);
    assert.deepEqual(a.mods,['caliber']);
    const raw={...b,mods:[...b.mods]},clone=validateBlueprint(raw);
    raw.mods[0]='mender';assert.deepEqual(clone,b);
    for(const mods of [['caliber','caliber','caliber'],['constructor'],['__proto__'],null,{},false,Array(20).fill('field')])
        assert.throws(()=>validateBlueprint({...tern,mods}));
});
test('A rank lives on real parts, and pairs add power-drawing hardware only once',()=>{
    const s=systems(tern);
    for(const [id,key] of [['plating','armor'],['field','shields'],['vector','speed'],['screen','intercepts'],['mender','stock'],['dynamo','power']]){
        const a=upgrade(tern,id),b=upgrade(a,id);
        assert(systems(b)[key]>systems(a)[key]&&systems(a)[key]>s[key],key);
        assert(systems(a).draw>s.draw||systems(a).mass>s.mass);
        assert.equal(systems(b).guns,s.guns);
    }
    for(const [a,b,part] of [['caliber','vector','railgun'],['plating','field','shield'],['mender','screen','flak']]){
        const host=upgrade(tern,a),pair=upgrade(host,b);
        assert.equal(activePairs(host).length,0);
        const base=makeShip(tern,'base',0,0,0).parts.filter(p=>p.kind===part);
        for(const x of [pair,upgrade(pair,a),upgrade(pair,b),upgrade(upgrade(tern,b),a)]){
            const modules=makeShip(x,'test',0,0,0).parts.filter(p=>p.kind===part);
            assert.equal(modules.length,base.length+1);
            assert(modules.every(p=>p.connected&&p.demand>0&&p.supplied>.1));
            assert.equal(activePairs(x).length,1);
        }
    }
});
test('A paired bow gun follows the next battery, bow shields sleep without emitters, and Tern keeps reverse',()=>{
    const twin=upgrade(upgrade(tern,'caliber'),'vector');
    const gate=upgrade(upgrade(tern,'field'),'plating');
    const base=systems(tern);
    assert.equal(systems(twin).guns,base.guns+1);
    assert.equal(systems(fit('pilot',[twin],card('choir'))[0]).shots,15);
    assert(systems(gate).regen>base.regen);
    const flak=fit('pilot',[gate],card('flak'))[0];
    assert.equal(systems(flak).shields,0);
    assert.deepEqual(activePairs(flak),[]);
    assert.equal(activePairs(fit('pilot',[flak],card('halo'))[0]).length,1);
    for(const id of ['citadel','double','keel','skiff'])assert.equal(pilotLoadout(fit('pilot',[tern],card(id))[0])[0].id,'reverse');
});
test('Flight control opens more berths on existing decks. Launch rails shorten the cycle without minting reserves',()=>{
    const v=starters.find(x=>x.id==='votive').fleet[0];
    const a=upgrade(v,'deck'),b=upgrade(upgrade(a,'deck'),'dynamo');
    const s=systems(b);
    assert.equal(s.active,6);assert.equal(s.reserve,12);assert.equal(s.launchCycle,8);
    assert.equal(systems(grade('dynamo','deck')).launchCycle,8);
    function grade(first,second){return upgrade(upgrade(v,first),second);}
    assert(systems(a).draw>systems(v).draw);assert.equal(systems(a).active,5);
    assert(!nextUpgrade(tern,'deck'));assert(!nextUpgrade(b,'deck'));
    const refit=previewFit('pilot',[b],card('repair'));
    assert(refit.removed.includes('Flight control and launch rails idle'));
    assert.equal(activePairs(refit.ship).length,0);
    const back=fit('pilot',[refit.ship],card('bombers'))[0];
    assert.equal(systems(back).active,5);assert.equal(systems(back).reserve,8);
    assert.equal(activePairs(back)[0].part,'catapult');
});
test('Each starter and recruit fits supported ranks without deleting equipment or mutating its base recipe',()=>{
    const all=starters.flatMap(s=>s.fleet).concat(upgrades.flatMap(u=>u.recruit??[]));
    for(const base of all){
        const json=JSON.stringify(base);
        let b=base;
        for(const m of modKinds){
            if(!nextUpgrade(b,m))continue;
            b=upgrade(upgrade(b,m),m);
            assert.equal(rankOf(b,m),2);
        }
        const ship=makeShip(b,'lead',0,0,0);
        // Compound hulls re-route their conductor tiles around newly installed modules.
        for(const p of makeShip(base,'old',0,0,0).parts.filter(p=>!['armor','structure','bus'].includes(p.kind))){
            const now=ship.parts.find(x=>x.id===p.id&&x.kind===p.kind);
            assert(now,b.name+' lost '+p.kind);
            assert(now.connected,b.name+' disconnected '+p.kind);
        }
        assert.equal(JSON.stringify(base),json);
        assert.equal(validateBlueprint(b).mods.length,b.mods.length);
        assert(ship.cap.acceleration>0);
        assert(!/NaN|Infinity/.test(diagram(b)));
    }
});
test('Replacing an item reports losses, idle coils and changed skills, while a shared fabricator stays',()=>{
    const view=(id,b=tern)=>previewFit('pilot',[b],card(id));
    assert.deepEqual(view('flak').removed,['Shields','Repair fabricators']);
    assert.deepEqual(view('flak').added,['Flak screen','Fire-control computers']);
    assert.deepEqual(view('ballast').removed,[]);
    assert(view('ballast').added.includes('Extra capacitor'));
    const deck=view('motes');
    assert(deck.removed.includes('Heavy salvo')&&deck.added.includes('Scramble'));
    assert.equal(pilotLoadout(deck.ship)[0].id,'reverse');
    const coated=upgrade(tern,'field'),flak=view('flak',coated);
    assert(flak.removed.includes('Field coils go idle'));
    assert.equal(systems(flak.ship).shields,0);
    assert(!nextUpgrade(flak.ship,'field'));
    const halo=view('halo',flak.ship);
    assert(halo.added.includes('Field coils active'));
    assert.equal(rankOf(halo.ship,'field'),1);
    assert(systems(halo.ship).shields>systems(view('halo').ship).shields);
    const fan=view('choir',upgrade(tern,'caliber'));
    assert(fan.added.includes('Rocket fan')&&systems(fan.ship).range>systems(view('choir').ship).range);
});
test('A single free upgrade, one paid refit and no third pick survive replay, wear and actual deployment',()=>{
    const {run,act,win,launch,profile}=trip();
    win();
    const hand=offers(run()),jobs=workshop(run());
    assert.equal(jobs[0].mod,'caliber');
    assert.throws(()=>act({type:'buy',id:jobs[0].id}));
    assert.throws(()=>act({type:'draft',id:'mod-caliber-2'}));
    const before=run();
    act({type:'draft',id:jobs[0].id});
    assert.equal(run().scrap,before.scrap);
    const report=route(run(),0,'spear');
    assert(report.includes('Heavy bore I installed')&&report.includes('Damage per hit 86 → 104'));
    assert.deepEqual(spares(run()),hand);
    assert.deepEqual(workshop(run()),[]);
    assert.throws(()=>act({type:'buy',id:jobs[1].id}));
    const pick=hand[0];act({type:'buy',id:pick.id});
    assert.equal(run().last.fitted.length,2);
    assert(!JSON.stringify(profile()).includes('fitted'));
    assert.equal(run().scrap,0);
    assert.deepEqual(run().armor,[78]);
    assert.deepEqual(run().fleet[0].mods,['caliber']);
    assert.throws(()=>act({type:'buy',id:hand[1].id}));
    assert.deepEqual(readRun(parseProfile(JSON.stringify(profile())),'pilot'),run());
    launch();
    const d=sail(run()),ship=d.world.ships[0];
    assertWorld(d.world);
    assert.equal(rankOf(ship.initial,'caliber'),1);
    for(const part of ship.parts.filter(p=>p.kind==='armor'))assert(Math.abs(part.hp/part.maxHp-.78)<1e-6);
});
test('A paid upgrade uses only the jobs left at this wreck, respects repair spending and expires on launch',()=>{
    for(const action of ['buy','repair','launch','skip']){
        const {run,act,win,launch}=trip('watch');
        win();
        const stock=workshop(run());
        act({type:'draft',id:action==='skip'?'scrap':offers(run()).find(e=>!e.recruit).id});
        if(action==='skip'){assert(!workshop(run()).length);continue;}
        assert(workshop(run()).length);
        const chosen=workshop(run())[0];
        assert(stock.some(x=>x.id===chosen.id));
        if(action==='repair')act({type:'repair',index:0});
        if(action==='launch')launch();
        if(action==='buy'){
            act({type:'buy',id:chosen.id});
            assert.equal(run().scrap,0);
            assert.equal(workshop(run()).length+spares(run()).length,0);
        } else assert.throws(()=>act({type:'buy',id:chosen.id}));
    }
});
test('Promoting a living hull hides incompatible stock and allows redrawing the remaining upgrades',()=>{
    const {hasSecondPick,redraw}=require('../dist/modules/core/voyage');
    const {run,win,act,profile}=trip('watch',0);
    win();act({type:'draft',id:'mod-caliber-1'});act({type:'buy',id:'gnath'});
    for(let i=0;i<2;i++){
        win();
        const crew=offers(run()).find(u=>u.recruit);
        if(crew)act({type:'draft',id:crew.id});else act({type:'draft',id:'scrap'});
    }
    win();act({type:'lead',index:3});
    const g=run();
    assert.equal(g.fleet[0].name,'Thorn');
    const full={...g,fleet:[...g.fleet,...starters[4].fleet].slice(0,6)};
    assert.equal(offers(full).length,0);
    assert.deepEqual(redraw(full),{allowed:true,cost:1,label:'Redraw upgrades'});
    assert(draft(full).includes('Redraw upgrades'));
    const depleted={...full,phase:'route',spares:['choir','glass'],workshop:[]};
    assert.equal(hasSecondPick(depleted),false);
    const stock=workshop(g).map(u=>u.id);
    act({type:'reroll'});assert.notDeepEqual(workshop(run()).map(u=>u.id),stock);
    assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
});
test('A recruit and an upgrade cost one scrap together in either order. Other refits stay full price',()=>{
    for(const crewFirst of [false,true]){
        const {run,win,act,profile}=trip('watch');
        win();
        const crew=offers(run()).find(x=>x.recruit),other=offers(run()).find(x=>!x.recruit);
        const job=workshop(run())[0];
        assert(draft(run()).includes('1 scrap total'));
        act({type:'draft',id:crewFirst?crew.id:job.id});
        act({type:'repair',index:0});
        assert.equal(run().scrap,1);
        assert.throws(()=>act({type:'buy',id:other.id}));
        assert(yard(run(),crewFirst?'upgrade':'refit').includes(' · 1 scrap'));
        act({type:'buy',id:crewFirst?job.id:crew.id});
        assert.equal(run().scrap,0);assert.equal(run().fleet.length,4);
        assert.equal(run().fleet[0].mods[0],job.mod);
        assert.throws(()=>act({type:'buy',id:other.id}));
        assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
    }
});
test('Admiral can grow two different flagships at the same rank, lose one, and reload the log',()=>{
    const {run,act,win,profile,launch}=trip('watch');
    win();act({type:'draft',id:'mod-caliber-1'});
    act({type:'lead',index:1});
    assert.equal(run().fleet[0].mods,undefined);
    win();
    if(!workshop(run()).some(u=>u.id==='mod-caliber-1'))act({type:'reroll'});
    const pick=workshop(run()).find(u=>u.mod==='caliber');
    assert(pick&&pick.id==='mod-caliber-1');
    act({type:'draft',id:pick.id});
    assert.deepEqual(run().fleet[0].mods,[pick.mod]);
    assert.deepEqual(run().fleet[1].mods,['caliber']);
    launch();act({type:'result',ticks:10,cause:'clear',plates:[0,90,95]});
    assert.equal(run().fleet[0].name,'Tern');
    assert.deepEqual(run().fleet[0].mods,['caliber']);
    act({type:'abandon'});
    assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
});
test('Three real options each wreck and affordable second picks are safe to preview in both seats',()=>{
    for(const id of ['tern','watch','rook','kite','flint','votive','hook','procession','shoal','vigil']){
        const {run,win,act,profile}=trip(id,1551680385);
        for(let i=0;i<8;i++){
            win();
            const r=run(),before=JSON.stringify(r),jobs=workshop(r);
            assert.equal(jobs.length,3,id+' / '+i);
            assert.equal(new Set(jobs.map(u=>u.id)).size,3);
            if(!i){
                for(const [lane,hand] of [['upgrade',jobs],['refit',offers(r)]]){
                    const html=draft(r,lane);
                    assert(!/undefined|NaN|Infinity/.test(html));
                    for(const [j,u] of hand.entries()){
                        const v=previewFit(r.mode,r.fleet,u,r.edition===2);
                        assert(html.includes(diagram(v.ship))&&html.includes('data-action="inspect:'+(j+1)+'"'));
                        assert.equal(html.split('data-action="take:'+u.id+'"').length,2);
                        const page=plans(r,j+1,false,lane);
                        assert(page.includes(diagram(v.ship,true)));
                        for(const name of v.removed)assert(page.includes(name)&&html.includes(name));
                    }
                }
            }
            assert.equal(before,JSON.stringify(r));
            act({type:'draft',id:jobs[0].id});
            if(!i)assert(!/undefined|NaN/.test(yard(run())));
        }
        assert.equal(run().fleet[0].mods.length,8);
        assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
    }
});
test('Reference 1.0 ticket with a pending Fire curtain refit keeps its exact stock and resources',()=>{
    const p=require('./v100-salvage.json');
    const r=readRun(parseProfile(JSON.stringify(p)),'pilot');
    assert.deepEqual(offers(r).map(u=>u.id),['choir','flak','citadel']);
    assert.equal(r.armor[0],78);assert.equal(r.scrap,5);
    assert(draft(r,'refit').includes('− Removes'));
    assert(plans(r,2,false).includes('Shields &middot; Repair fabricators'));
    assert.equal(workshop(r).length,3);
});
test('The carrier preview’s free and paid Repair bay orders replay without opening removed cards to new commands',()=>{
    // Both hands were [caliber, screen, mender] in the seven-job preview.
    for(const [mode,starter] of [['pilot','votive'],['admiral','vigil']])for(const paid of [false,true]){
        let p=startRun({...freshProfile(),patterns:[starter]},starter,42);
        p=command(p,mode,{type:'launch',fork:1,formation:'spear'});
        p=command(p,mode,{type:'result',cause:'clear',ticks:180,plates:mode==='pilot'?[80]:[80,80,80]});
        assert.deepEqual(workshop(readRun(p,mode)).map(x=>x.mod),['deck','caliber','screen']);
        if(paid)p=command(p,mode,{type:'draft',id:'rail'});
        const pick={type:paid?'buy':'draft',id:'mod-mender-1'};
        assert.throws(()=>command(p,mode,pick));
        p.runs[mode].orders.push(pick);
        const saved=JSON.stringify(p);
        const restored=parseProfile(saved),r=readRun(restored,mode);
        assert.equal(r.phase,'route');assert.deepEqual(r.fleet[0].mods,['mender']);
        assert.equal(r.scrap,paid?0:3);
        assert.equal(JSON.stringify(p),saved);
        assert.throws(()=>parseProfile(saved.replace('mod-mender-1','mod-mender-2')));
        const next=command(restored,mode,{type:'launch',fork:0,formation:'spear'});
        assert.deepEqual(sail(readRun(next,mode)).world.ships[0].initial.mods,['mender']);
    }
});

test('The end screen compares the actual last fitting to the original hull, even after losing it',()=>{
    const {run,win,act,launch}=trip();
    for(const m of ['caliber','vector']){
        win();
        if(m==='vector'){
            const cards=draft(run());
            assert(cards.includes('Pair ready')&&cards.includes('data-pair="main"'));
        }
        act({type:'draft',id:workshop(run()).find(x=>x.mod===m).id});
    }
    assert.match(plans(run(),0,false),/Since launch[\s\S]*Main mounts/);
    launch();
    assert.deepEqual(launchChanges(run()),[{items:'Vector jets I',pair:'Extra bow mount'}]);
    act({type:'result',cause:'adrift',plates:[0],ticks:100,
        log:{index:0,rows:[{tick:91,kind:'impact',damage:140,lost:['battery']}]}});
    const r=run(),html=endPage(r);
    assert.equal(r.fleet.length,0);
    assert(html.includes('Extra bow mount')&&html.includes('Salvage history · 2 picks'));
    assert.match(html,/Main mounts<\/span><span>4 <i>→<\/i><\/span><b>5<\/b>/);
    assert(html.includes('Last damage')&&html.includes('Lost battery')&&html.includes('Fly again'));
    assert.equal(endPage(r),html);
});
test('A surviving disarmed hull gets its own final damage record even with armor remaining',()=>{
    const {run,act,profile,launch}=trip();
    launch();const d=sail(run()),w=d.world,ship=w.ships[0];
    w.tick=75;w.time=w.tick/30;
    for(const p of ship.parts.filter(p=>p.primary))damagePart(w,ship,p,1e6,undefined,'fire');
    require('../dist/modules/core/ships').resolvePower(ship,0);
    w.winner=1;w.ended=true;
    const result=receipt(d);
    assert.equal(result.cause,'disarmed');assert(result.plates[0]);
    assert.deepEqual(result.log.rows[0].lost,['battery']);
    assert.throws(()=>act({...result,cause:'clock'}));
    act(result);
    assert(endPage(run()).includes('Lost battery'));
    assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
});
test('A synthetic impact and a simulated reactor blast appear separately in the validated loss receipt',()=>{
    const {run,act,profile,launch}=trip();
    launch();const d=sail(run()),w=d.world,ship=w.ships[0];
    w.tick=33;w.time=w.tick/30;
    damagePart(w,ship,ship.parts.find(p=>p.kind==='armor'),10,undefined,'impact');
    for(const part of ship.parts.filter(p=>p.kind==='reactor'))damagePart(w,ship,part,1e6);
    processBreaches(w);
    for(const p of ship.parts.filter(p=>p.hp>0))damagePart(w,ship,p,1e6);
    ship.parts=[];endTick(d);
    const result=receipt(d);
    assert(result.log.rows.some(h=>h.kind==='impact')&&result.log.rows.some(h=>h.kind==='own-reactor'));
    for(const row of [{kind:'invented'},{lost:['scanner']},{tick:34},{damage:-1}]){
        const forged=structuredClone(result);Object.assign(forged.log.rows[0],row);assert.throws(()=>act(forged));
    }
    act(result);
    const page=endPage(run());
    assert(page.includes('Hull collision')&&page.includes('Own reactor breached')&&page.includes('brake and back away'));
    assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
});
test('Tern 652597897 can retain all eight reported picks while seeing real alternatives every time',()=>{
    // The screenshot identifies the build, kept signals and seed, not the forks or battle inputs.
    let p=startRun(freshProfile(),'tern',652597897);
    const run=()=>readRun(p,'pilot');
    const act=a=>p=command(p,'pilot',a);
    const seen=new Set();
    for(const mod of ['field','plating','field','plating','screen','dynamo','mender','dynamo']){
        act({type:'launch',fork:0,formation:'spear'});
        act({type:'result',cause:'clear',ticks:150,plates:[78]});
        if(run().phase==='signal')act({type:'signal',listen:true});
        const r=run(),page=draft(r),old=JSON.stringify(p);
        const swap=offers(r).find(u=>page.includes('data-pick="'+u.id+'"'));
        assert(swap&&(swap.patch.weapon||swap.patch.utility==='carrier'));
        if(swap.patch.weapon)seen.add(swap.patch.weapon);
        assert(page.includes('Current ship ratings')&&page.includes('78% of')&&page.includes('Heavy salvo'));
        assert(page.includes('mod-relay-1')&&page.includes('Skill 2 cooldown'));
        assert(plans(r,2,false,'mixed').includes('data-action="take:'+swap.id+'"'));
        assert.equal(JSON.stringify(p),old);
        if(!r.picks.length)assert(page.includes('Rocket fan')&&page.includes('Rail battery'));
        act({type:'draft',id:workshop(r).find(u=>u.mod===mod).id});
    }
    assert(seen.size>=5);
    const s=systems(run().fleet[0]);
    assert.equal(Math.round(s.shields),3390);
    assert.equal(s.intercepts,3);
    assert.deepEqual(parseProfile(JSON.stringify(p)),p);
});
test('Tuning uses the upgrade pick, works after a refit and cannot be purchased twice at one wreck',()=>{
    const {run,act,win,profile}=trip();
    win();
    const weapon=offers(run()).find(u=>u.patch?.weapon);
    act({type:'draft',id:weapon.id});
    assert(yard(run(),'mixed').includes('buy:mod-relay-1'));
    act({type:'buy',id:'mod-relay-1'});
    assert.equal(systems(run().fleet[0]).special,8);
    assert.throws(()=>act({type:'buy',id:'mod-relay-2'}));
    win();
    assert.match(draft(run()),/Quick cycle II/);
    act({type:'draft',id:'mod-relay-2'});
    assert.equal(systems(run().fleet[0]).special,6.5);
    assert.equal(workshop(run()).length,0);
    win();
    assert(!draft(run()).includes('mod-relay'));
    assert.deepEqual(parseProfile(JSON.stringify(profile())),profile());
});
test('Fleet cards name actual beneficiaries, compare the right hulls and keep the admiral aboard',()=>{
    const {run,act,win}=trip('watch');
    win();
    const r=run(),html=draft(r),panel=plans(r,1,false,'fleet');
    assert(html.includes('Strengthen your fleet')&&html.includes('Recruit ship'));
    const {fleetOffers,fleetChanges}=require('../dist/modules/core/voyage');
    const pkg=fleetOffers(r)[0],changes=fleetChanges(r,pkg);
    assert(html.includes('take:'+pkg.id)&&panel.includes('take:'+pkg.id));
    assert(changes.length>=2);
    for(const row of changes)assert(html.includes(row.ship.name)&&panel.includes(row.ship.name));
    const direct=draft(r,'mixed',1);
    assert(direct.includes('Pip')&&direct.includes('mod-relay-1'));
    assert.equal(r.fleet[0].name,'Tern');
    act({type:'draft',id:pkg.id});
    const dock=route(run(),0,'spear');
    assert(dock.includes(changes.length+' ships upgraded')&&!dock.includes('data-action="yard"'));
    assert.equal(launchChanges(run()).filter(Boolean).length,changes.length);
});
done();
