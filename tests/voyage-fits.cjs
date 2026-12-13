'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-fits');
const {starters,upgrades,canFit,fit,fitHint}=require('../dist/modules/core/voyage-fits');
const {blueprint,carrierBayCount,deckLoadout,WINGS}=require('../dist/modules/core/content');
const {validateBlueprint}=require('../dist/modules/core/validation');
const {makeShip}=require('../dist/modules/core/ships');
const {createWorld}=require('../dist/modules/core/simulation');
const {pilotSkills,pilotLoadout}=require('../dist/modules/core/abilities');
const {issue}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
test('Recessed layouts require a fork and remain available to either crew',()=>{
    assert.throws(()=>validateBlueprint(blueprint('cormorant',{batteryLayout:'recessed'})),/forked hull/);
    for(const h of ['talon','sundog','saros']){
        const bp=validateBlueprint(blueprint(h,{batteryLayout:'recessed'}));
        for(const team of [0,1]){
            const bank=makeShip(bp,'test',team,0,0).parts.filter(p=>p.primary);
            assert.equal(bank.filter(p=>p.x<0).length,2);
        }
    }
});
const card=id=>upgrades.find(u=>u.id===id);
const build=bp=>makeShip(bp,'preview',0,0,0);
const entry=blueprint=>({blueprint,count:1});
const arena=fleet=>createWorld({mode:'custom',seed:83,blue:fleet.map(entry),red:[entry(blueprint('lancer'))]});
const checks={pairings:0};

function readySkills(w,ship,label=ship.name){
    let skills=pilotSkills(w,ship);
    if(skills[0].id==='brake'){
        assert.equal(skills[0].blocked,'Already stopped',label);
        assert(!skills[1].blocked,label);
        ship.vx=10;
        skills=pilotSkills(w,ship);
    }
    assert(skills.every(skill=>!skill.blocked),label);
    return skills;
}

test('Starters deploy complete crews and powered pilot actions on ordinary ships',()=>{
    assert.equal(new Set(starters.map(s=>s.id)).size,starters.length);
    for(const mode of ['pilot','admiral']){
        const list=starters.filter(s=>s.mode===mode);
        assert(list.length>=5);
        assert.equal(list[0].fleet[0].hull,'cormorant');
        for(const {fleet} of list){
            assert.equal(fleet.length,mode==='pilot'?1:3);
            assert.equal(new Set(fleet.map(b=>b.name)).size,fleet.length);
            const w=arena(fleet);
            for(const ship of w.ships.filter(s=>s.team===0)){
                assert(ship.cap.turn>0 && ship.cap.acceleration>0 && ship.cap.firepower>0,ship.name);
            }
            if(mode==='pilot'){
                const ship=w.ships[0];
                const second=fleet[0].utility==='carrier'?'scramble':'salvo';
                const planned=pilotLoadout(fleet[0]);
                assert.deepEqual(planned,readySkills(w,ship).map(({id,name,detail})=>({id,name,detail})));
                assert.equal(planned[1].id,second);
                for(const {id:ability} of planned)assert(issue(w,'player',{type:'ability',ability,ships:[ship.id]}).ok);
                if(second==='salvo')assert(w.projectiles.some(p=>p.salvo));
                else {
                    assert(ship.scrambleUntil>0);
                    assert.equal(ship.cap.reserveCraft,carrierBayCount(fleet[0])*WINGS[fleet[0].wing].stock);
                }
            }
            assertWorld(w);
        }
    }
});

test('A ring can reinforce its rim but cannot waste a reward on an empty inner citadel',()=>{
    const {fleet,mode}=starters.find(s=>s.id==='votive');
    assert(!canFit(mode,fleet,card('citadel'),[]));
    assert.throws(()=>fit(mode,fleet,card('citadel')));
    const carrier=build(fleet[0]);
    assert.equal(carrier.cap.reserveCraft,12);
    assert.equal(carrier.parts.filter(p=>p.kind==='sabot'&&p.connected).length,2);
    assert(build(fit(mode,fleet,card('double'))[0]).cap.mass>carrier.cap.mass);
});

test('Every offered refit changes physical hardware without mutating or renaming its roster',()=>{
    assert.equal(new Set(upgrades.map(u=>u.id)).size,upgrades.length);
    assert(upgrades.filter(u=>u.rare).length>=6);
    const seen=new Set();
    for(const {mode,fleet,id} of starters){
        const original=JSON.stringify(fleet);
        const before=build(fleet[0]);
        for(const pick of upgrades){
            if(!canFit(mode,fleet,pick,[]))continue;
            const label=id+' / '+pick.id;
            seen.add(pick.id);
            assert(!canFit(mode,fleet,pick,[pick.id]),label);
            assert(fitHint(mode,fleet,pick).length>0,label);
            const next=fit(mode,fleet,pick);
            assert.equal(JSON.stringify(fleet),original,label);
            assert.deepEqual(next.slice(0,fleet.length).map(b=>b.name),fleet.map(b=>b.name),label);
            assert.deepEqual(next.slice(1,fleet.length),fleet.slice(1),label);
            assert(!canFit(mode,next,pick,[]),label);
            const changed=pick.recruit?next.at(-1):next[0];
            assert.deepEqual(validateBlueprint(changed),changed,label);
            const ship=build(changed);
            assert(ship.cap.acceleration>0 && ship.cap.turn>0,label);
            const connected=new Set([ship.parts[0].id]);
            for(const part of connected)for(const neighbor of ship.structuralGraph.get(part)??[])connected.add(neighbor);
            assert.equal(connected.size,ship.parts.length,label+' launches as one body');
            assert(ship.parts.some(p=>p.kind===changed.weapon && p.primary && p.connected && p.supplied>0),label);
            if(!pick.recruit)assert.notDeepEqual(ship.parts,before.parts,label);
            const skills=readySkills({ships:[ship],tick:0,time:0,actors:[],intents:[]},ship,label);
            if(mode==='pilot')assert.equal(skills[1].id,changed.utility==='carrier'?'scramble':'salvo',label);
            checks.pairings++;
        }
    }
    assert.deepEqual(upgrades.filter(p=>!seen.has(p.id)).map(p=>p.id),['chase']);
});

test('Physical decks change mass, active skill and inventory, then unload cleanly',()=>{
    for(const {fleet,mode} of starters)for(const id of ['motes','bombers']){
        const next=canFit(mode,fleet,card(id),[])?fit(mode,fleet,card(id)):fleet;
        const w=arena(next), lead=w.ships[0];
        if(fleet[0].utility!=='carrier')assert(lead.cap.mass>build(fleet[0]).cap.mass);
        const {interceptors,bombers}=deckLoadout(next[0]);
        assert.equal(lead.cap.reserveCraft,carrierBayCount(next[0])*(interceptors+bombers));
        assert(issue(w,'player',{type:'ability',ability:'scramble',ships:[lead.id]}).ok);
        assertWorld(w);
        const restored=fit(mode,next,card('glass'));
        assert.equal(build(restored[0]).cap.hangars,0);
        assert.equal(restored[0].doctrine,'balanced');
        assert.equal(pilotSkills({ships:[],tick:0},build(restored[0]))[1].id,'salvo');
    }
});

test('Lost recruits stay lost, survivors keep their order, and a full fleet refuses new berths',()=>{
    let fleet=starters.find(s=>s.mode==='admiral').fleet;
    const history=[];
    for(const id of ['opal','yew','gnath']){
        fleet=fit('admiral',fleet,card(id));
        history.push(id);
    }
    assert.equal(fleet.length,6);
    assert(!canFit('admiral',fleet,card('gull'),history));
    assert.throws(()=>fit('admiral',fleet,card('gull')),/Incompatible/);
    fleet=fleet.filter(bp=>bp.name!=='Opal');
    assert(!canFit('admiral',fleet,card('opal'),history));
    const next=fit('admiral',fleet,card('gull'));
    assert.deepEqual(next.slice(0,5),fleet);
    assert(build(next[5]).cap.serviceStock>0);
    assert(build(next[4]).cap.brains>0);
    assertWorld(arena(next));
});

test('Eight common picks can stack without exhausting the draft or disabling the helm',()=>{
    for(const {mode,fleet:initial} of starters){
        let fleet=initial;
        const history=[];
        for(const id of ['skiff','flywheel','glass','fan','halo','citadel','ablative','motes']){
            const available=upgrades.filter(p=>!p.rare && canFit(mode,fleet,p,history));
            assert(available.length>=3);
            const pick=available.find(p=>p.id===id)??available[0];
            fleet=fit(mode,fleet,pick);
            history.push(pick.id);
        }
        const w=arena(fleet);
        for(const ship of w.ships.filter(s=>s.team===0))readySkills(w,ship);
        assertWorld(w);
    }
});

test('An admiral can bring the guns back from a broadside',()=>{
    const fleet=starters.find(s=>s.mode==='admiral').fleet;
    const broad=fit('admiral',fleet,card('broadside'));
    assert.equal(build(broad[0]).parts.filter(p=>p.primary).length,6);
    assert.equal(broad[0].doctrine,'broadside');
    const bow=fit('admiral',broad,card('chase'));
    assert.equal(build(bow[0]).parts.filter(p=>p.primary).length,4);
    assert(!canFit('pilot',[fleet[0]],card('broadside'),[]));
});
done(checks);
