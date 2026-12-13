'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage');
const {readRun,command,parseProfile,freshProfile,startRun,sail,receipt,endTick,offers,spares,spareCost,patterns,endingAvailable,commandSection}=require('../dist/modules/core/voyage');
const {starters,upgrades}=require('../dist/modules/core/voyage-fits');
const {encounters}=require('../dist/modules/core/voyage-encounters');
const {storyChoices}=require('../dist/modules/core/voyage-stories');
const {step,disableSubsystem,cutShip}=require('../dist/modules/core/simulation');
const {issue}=require('../dist/modules/core/permissions');
const {helm}=require('../dist/modules/web/pilot');
const {assertWorld}=require('../dist/modules/core/invariants');
const load=p=>parseProfile(JSON.stringify(p));
const run=p=>readRun(p,p.last);
const order=(p,a)=>load(command(p,p.last,a));
const launch=(p,fork=0)=>order(p,{type:'launch',fork,formation:'spear'});
const result=(p,plates=run(p).fleet.map(()=>84),cause='clear')=>order(p,{type:'result',ticks:240,plates,cause});
const start=(id='tern',seed=42)=>startRun(freshProfile(),id,seed);
const take=(p,id='scrap')=>order(p,{type:'draft',id});
const chartUnlocks={pilot:['arc','shrike','pall'],admiral:['latch','loom','anchor']};
const newBerths=Object.values(chartUnlocks).flat();
test('Every rare pattern and every locked starter has a route to discovery',()=>{
    assert.deepEqual(Object.keys(patterns).sort(),upgrades.filter(u=>u.rare).map(u=>u.id).concat(['flint','kite','procession','shoal','votive','vigil'],newBerths).sort());
    for(const id of newBerths)assert.throws(()=>start(id));
    assert.throws(()=>start('votive'));assert.throws(()=>start('vigil'));
    assert.throws(()=>start('kite'));
    assert.throws(()=>start('procession'));
    assert.throws(()=>start('tern',-1));
});
test('A result settles once and a new unlock cannot reroll a pending draft in the other mode',()=>{
    const original=result(launch(start()));
    const held=JSON.stringify(offers(run(original)));
    let p=startRun(original,'watch',50);
    p=result(launch(p,1));
    assert.deepEqual(p.patterns.sort(),['kite','procession','furnace',...(run(p).last.encounter.kind==='control'?['sabot']:[])].sort());
    assert.equal(held,JSON.stringify(offers(readRun(p,'pilot'))));
    assert.throws(()=>result(p));assert.throws(()=>startRun(p,'hook',12));
    assert.equal(original.cleared,1);assert.equal(p.cleared,2);
});
test('Draft commits only a member of the hand, charges for new cards and preserves wear',()=>{
    const p=result(launch(start()),[49]);
    const original=offers(run(p));assert.equal(original.length,3);
    const q=order(p,{type:'reroll'});
    assert.equal(run(q).scrap,run(p).scrap-1);
    assert(offers(run(q)).every(x=>!original.includes(x)));
    assert.throws(()=>take(q,original[0].id));
    const next=take(q,offers(run(q))[0].id);
    const trip=sail(run(launch(next)));
    const ship=trip.world.ships[0];assertWorld(trip.world);
    for(const a of ship.parts.filter(p=>p.kind==='armor'))assert(Math.abs(a.hp/a.maxHp-.49)<1e-6);
    assert.throws(()=>order(next,{type:'repair',index:0}));
    const fixed=order(p,{type:'repair',index:0});
    assert.equal(run(fixed).armor[0],100);assert.equal(run(fixed).scrap,0);
    assert.throws(()=>order(fixed,{type:'repair',index:0}));
});
test('Spare salvage is one paid fitting from this exact hand and expires at the next jump',()=>{
    const p=result(launch(start('watch'),1));
    const hand=offers(run(p)),pick=hand.find(u=>u.recruit);
    const q=take(p,pick.id);
    const spare=spares(run(q))[0],buy={type:'buy',id:spare.id};
    assert.equal(spareCost,run(q).scrap);
    assert.throws(()=>order(q,{type:'buy',id:pick.id}));
    assert.throws(()=>order(q,{type:'buy',id:'bogus'}));
    assert.throws(()=>order(order(q,{type:'repair',index:0}),buy));
    assert.throws(()=>order(take(p),buy));
    assert.throws(()=>order(launch(q),buy));
    const moved=order(q,{type:'lead',index:1});
    assert.deepEqual(run(moved).spares,run(q).spares);
    assert(spares(run(moved)).every(u=>hand.includes(u)&&u!==pick));
    const bought=order(q,buy);assert.equal(run(bought).scrap,0);
    assert.deepEqual(run(bought).picks,[pick.id,spare.id]);
    assert.equal(run(bought).fleet.length,4);assert.deepEqual(spares(run(bought)),[]);
    assert.throws(()=>order(bought,buy));
    assertWorld(sail(run(launch(bought))).world);
});
test('The flagship is a job. A lost escort stays lost and the chosen hull gets the fitting',()=>{
    let p=result(launch(start('watch')),[0,89,51]);
    assert.deepEqual(run(p).fleet.map(b=>b.name),['Pip','Lark']);
    for(let i=0;i<220;i++)p=order(p,{type:'lead',index:1});
    assert(p.runs.admiral.orders.length<10);
    p=order(p,{type:'lead',index:1});
    assert.deepEqual(run(p).armor,[51,89]);
    const pick=offers(run(p)).find(x=>x.patch);
    const next=run(take(p,pick.id));
    assert.equal(next.fleet[0].name,'Lark');
    for(const [key,v] of Object.entries(pick.patch))assert.equal(next.fleet[0][key],v);
    assert.deepEqual(next.lost,['Tern']);
});
test('An interrupted deployment repeats the same battle, never an already claimed reward',()=>{
    const p=launch(start('hook',1952),1);
    const a=sail(run(p)),b=sail(run(load(p)));
    assert.equal(a.world.seed,b.world.seed);assert.deepEqual(a.world.terrain,b.world.terrain);
    assert.throws(()=>receipt(a));
    step(a.world);endTick(a);assert(!a.world.ended);
    assert.throws(()=>launch(p));
    const finished=result(p,[0,0,0],'lost');
    assert.deepEqual(command(p,'admiral',{type:'result',ticks:240,plates:[0,0,0],cause:'lost'}),finished);
    assert.equal(finished.defeats,1);
    const retry=startRun(finished,'hook',178);assert.equal(run(retry).depth,0);assert.equal(run(retry).scrap,1);
    assert.deepEqual(run(retry).fleet,run(p).fleet);
    assert.throws(()=>order(finished,{type:'abandon'}));
});
test('A ship under power that loses its last battery gets a disarmament report in the archive',()=>{
    const p=launch(start()),d=sail(run(p)),w=d.world;
    disableSubsystem(w,d.roots[0],'weapons');
    assert(w.ships[0].cap.engines>0);
    w.tick=3001;w.time=w.tick/30; // The old hunt timeout cannot mask the actual loss.
    for(let i=0;i<180&&!w.ended;i++){
        // Stay on the helm. An autonomous captain can still try to ram.
        issue(w,'player',{ships:d.roots,type:'manual',manual:helm('inertial',new Set(),w.ships[0].angle)});
        step(w);endTick(d);
    }
    assert.equal(w.winner,1);
    const result=receipt(d);
    assert(result.plates[0]>0);
    assert.equal(result.cause,'disarmed');
    assert.equal(order(p,result).records[0].cause,'disarmed');
});
test('Late combat receipts, old clock losses and long archive totals survive a reload in both seats',()=>{
    for(const id of ['tern','watch']){
        const p=launch(start(id)),d=sail(run(p)),w=d.world;
        assert.equal(d.site.kind,'hunt');
        w.tick=36000-1;w.time=w.tick/30;
        for(const ship of w.ships.filter(s=>s.team===1))disableSubsystem(w,ship.id,'weapons');
        step(w);endTick(d);
        const battle=receipt(d);
        assert.equal(battle.cause,'clear');
        assert.equal(battle.ticks,36000);
        const q=order(p,battle);
        assert.equal(run(q).last.ticks,battle.ticks);
        assert.equal(order(q,{type:'abandon'}).records[0].ticks,battle.ticks);
        const old=order(p,{...battle,cause:'clock',ticks:3000});
        assert.equal(run(old).cause,'clock');
        assert.equal(old.records[0].cause,'clock');
        for(const ticks of [0,2.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
            assert.throws(()=>order(p,{...battle,ticks}));
        const over=order(p,{...battle,ticks:Number.MAX_SAFE_INTEGER});
        assert.throws(()=>result(launch(take(over))));
    }
});
test('The courier must arrive by the last tick. Losing the vault on that tick still reports cargo loss',()=>{
    const p=launch(take(result(launch(start()))));
    for(const expected of ['clear','clock','cargo']){
        const d=sail(run(p)),w=d.world,o=w.objective;
        assert.equal(d.site.deadline,100);
        const courier=w.ships.find(s=>s.root===o.targetRoot);
        if(expected==='clear')Object.assign(courier,o.point);
        if(expected==='cargo')disableSubsystem(w,courier.id,'cargo');
        w.tick=2999;w.time=w.tick/30;
        step(w);endTick(d);
        const battle=receipt(d);
        assert.equal(battle.cause,expected);
        assert.equal(run(order(p,battle)).cause,expected);
        assert.throws(()=>order(p,{...battle,ticks:3002}));
    }
});
test('A severed battery takes the helm only when its original hull can no longer act',()=>{
    const p=launch(start()),d=sail(run(p)),w=d.world,id=d.roots[0];
    assert(issue(w,'player',{type:'ability',ability:'salvo',ships:[id]}).ok);
    const main=commandSection(w,id),cooldown=main.abilityReady.salvo;
    cutShip(w,id);
    assert.equal(commandSection(w,id),main);
    disableSubsystem(w,id,'engine');
    step(w);
    const bow=endTick(d);
    assert(!w.ended);
    assert.equal(bow.root,id);assert.notEqual(bow.id,id);
    assert(bow.cap.armed>0);
    assert.equal(bow.abilityReady.salvo,cooldown);
    assert(issue(w,'player',{ships:[bow.id],type:'manual',manual:helm('inertial',new Set(),bow.angle)}).ok);
    const decoy={...bow,id:'sortie',sortie:{carrierRoot:id}};
    assert.equal(commandSection({...w,ships:[main,decoy]},id),undefined);
    assert.equal(commandSection({...w,ships:[main,{...bow,parts:[]}]},id),undefined);
    w.ended=true;w.winner=0;
    assert.equal(receipt(d).plates.length,1);
    assert.equal(receipt(d).cause,'clear');
});
test('The courier and its escort are different crews. Auxiliary survival cannot rescue a lost player',()=>{
    const p=launch(take(result(launch(start()))));
    const d=sail(run(p));assert.equal(d.site.kind,'convoy');
    const w=d.world;step(w);
    w.ships=w.ships.filter(s=>s.root!==d.roots[0]);
    endTick(d);assert.equal(w.winner,1);assert.equal(receipt(d).cause,'adrift');
    assert.equal(order(p,receipt(d)).records[0].cleared,1);
});
test('Both roles can unlock the full ledger. All three endings, event choices and losses round trip',()=>{
    let p=freshProfile();
    for(const [starter,id] of [['tern','open'],['watch','warn'],['kite','sever']]){
        p=startRun(p,starter,17);
        for(let i=0;i<9;i++){
            const fork=i===0?1:0;
            const deployed=launch(p,fork);
            if(i===8){
                const d=sail(run(deployed));
                assert.equal(!!d.site.transmitter,id==='open');
                assert.equal(!!d.world.objective?.beacon,id==='open');
                assert.equal(d.site.objective.includes('transmitter'),id==='open');
            }
            p=result(deployed);
            if(run(p).phase==='signal'){
                const old=run(p).scrap;
                p=order(p,{type:'signal',listen:id==='open'});
                if(id!=='open')assert.equal(run(p).scrap,old+2);
            }
            if(i<8){
                const choices=offers(run(p));assert(choices.length>1);
                p=take(p,choices[0].id);
            }
        }
        assert.equal(run(p).phase,'choice');
        assert.equal(endingAvailable(run(p),'open'),id==='open');
        if(id!=='open')assert.throws(()=>order(p,{type:'ending',id:'open'}));
        p=order(p,{type:'ending',id});assert.equal(run(p).phase,'won');
    }
    assert.equal(p.victories,3);assert.equal(p.cleared,27);assert.equal(p.records.length,3);
    // Legacy tickets still unlock exactly the original ledger.
    assert.deepEqual(p.patterns.sort(),Object.keys(patterns).filter(id=>!newBerths.includes(id)).sort());
    for(const id of ['votive','vigil']){
        const q=startRun(p,id,42);
        assert.equal(run(load(q)).fleet[0].utility,'carrier');
        const d=sail(run(launch(q)));
        assert.equal(d.world.ships[0].cap.reserveCraft,id==='votive'?12:16);
    }
});
test('Expanded charts unlock three new berths per seat at jumps 2, 4 and 7',()=>{
    for(const [mode,id] of [['pilot','tern'],['admiral','watch']]){
        let p=startRun(freshProfile(),id,42,true);
        for(let depth=1;depth<=7;depth++){
            p=result(launch(p));
            const learned=chartUnlocks[mode].filter((_,i)=>depth>=[2,4,7][i]);
            assert.deepEqual(p.patterns.filter(key=>newBerths.includes(key)),learned);
            if(run(p).phase==='signal')p=order(p,{type:'signal',listen:false});
            if(run(p).phase==='story')p=order(p,{type:'story',id:storyChoices(run(p)).find(c=>!c.disabled).id});
            p=take(p);
        }
        p=order(p,{type:'abandon'});
        for(const berth of chartUnlocks[mode]){
            const q=load(startRun(p,berth,17,true));
            assert.equal(run(q).mode,mode);
            assert.equal(run(q).starter.id,berth);
        }
    }
});
test('Untrusted backups cannot inject a recipe, position, impossible draft, malformed phase or unbounded journal',()=>{
    const baseline=launch(start());
    for(const bad of [
        p=>p.version++,p=>p.runs.pilot.starter='unknown',p=>p.runs.pilot.seed=null,p=>p.runs.pilot.known.push('furnace'),
        p=>p.runs.pilot.orders[0].fork=-1,p=>p.runs.pilot.orders[0].formation='__proto__',
        p=>p.runs.pilot.orders.push({type:'draft',id:'sabot'}),p=>p.patterns.push('anything'),
        p=>p.runs.pilot.orders=Array(500).fill({type:'lead',index:4}),p=>p.records.push({starter:'<button>'})
    ]){
        const p=structuredClone(baseline);bad(p);assert.throws(()=>load(p));
    }
    const untrusted=structuredClone(baseline);untrusted.runs.pilot.fleet=[{hull:'tyrant'}];
    assert.deepEqual(run(load(untrusted)).fleet,run(baseline).fleet);
    assert.throws(()=>parseProfile(' '.repeat(160001)));
    assert.throws(()=>parseProfile('{'));
});
test('Nine bounded deployments and no invisible last fork',()=>{
    for(const s of starters)for(let i=0;i<9;i++)assert.equal(encounters(s.mode,37,i).length,i%3===2?1:2);
    assert.throws(()=>encounters('pilot',37,9));
});
done();
