'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-guardians');
const {encounters,buildEncounter,guardianIntegrity,finishEncounter,patrolDisabled,hunterDisabled}=require('../dist/modules/core/voyage-encounters');
const {starters}=require('../dist/modules/core/voyage-fits');
const {voyageResult}=require('../dist/modules/web/aftermath');
const {issue,winningIntent}=require('../dist/modules/core/permissions');
const {combatPower,step,disableSubsystem}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');
const {dist}=require('../dist/modules/core/math');

const modes=['pilot','admiral'];
const gates=[2,5,8];
const roster=(mode)=>starters.find(s=>s.mode===mode).fleet;
const chart=(mode,seed,d,harmony=false,veteran=false)=>encounters(mode,seed,d,harmony,true,2,true,veteran);
function battle(mode,seed,d,harmony=false,veteran=false,i=0,fleet=roster(mode)){
    const e=chart(mode,seed,d,harmony,veteran)[i];
    const {world:w}=buildEncounter(mode,seed,d,i,fleet,'spear',harmony,true,2,true,veteran);
    return {e,w,red:w.ships.filter(s=>s.team===1)};
}
function clearance(w,id){
    for(const [i,s] of w.ships.entries()){
        for(const t of w.ships.slice(i+1))assert(dist(s,t)>s.radius+t.radius,id+' '+s.name+' / '+t.name);
        for(const rock of w.terrain)assert(dist(s,rock)>s.radius+rock.radius,id);
    }
    if(w.objective?.kind==='rendezvous')
        for(const rock of w.terrain)assert(dist(w.objective.point,rock)>w.objective.radius+rock.radius,id);
    assert.equal(w.metrics.rejected,0);
    assertWorld(w);
}

test('Three guardians per sector share one fork across seats. Old journals retain the published trio',()=>{
    const classic=['iron','facet','voice'];
    for(const [i,d] of gates.entries()){
        const seen=new Set();
        for(let seed=0;seed<100;seed++){
            const row=chart('pilot',seed,d);
            assert.equal(row.length,1);
            const [e]=row;
            seen.add(e.id);
            assert.equal(e.kind,'guardian');
            assert.equal(e.deadline,undefined);
            assert.equal(e.id,chart('admiral',seed,d)[0].id);
            assert.equal(e.hunter,undefined);
            const pursuit=chart('pilot',seed,d,false,true);
            assert.equal(pursuit.length,1);
            assert.equal(pursuit[0].id,e.id);
            assert(pursuit[0].hunter);
            assert.deepEqual(pursuit[0].enemies,[...e.enemies,pursuit[0].hunter]);
            assert.equal(encounters('pilot',seed,d,false,true,2)[0].id,classic[i]);
        }
        assert.equal(seen.size,3);
        assert.equal(chart('pilot',42,d)[0].id,classic[i]);
    }
    assert.deepEqual(gates.map(d=>chart('pilot',1,d)[0].id),['sidewinder','tailor','sounder']);
    assert.deepEqual(gates.map(d=>chart('pilot',2,d)[0].id),['foreman','turnstile','homebound']);
});

test('An active sector hunter follows both seats through all nine guardians without occupying a hull, rock or exit',()=>{
    for(const mode of modes)for(const seed of [1,2,42])for(const d of gates){
        const regular=chart(mode,seed,d,true)[0];
        const {w,e,red}=battle(mode,seed,d,true,true);
        const hunter=red.at(-1);
        assert.equal(e.hunter,chart(mode,seed,d-1,false,true)[0].hunter);
        assert.equal(hunter.name,e.hunter);
        assert(e.hint.includes(e.hunter));
        assert.deepEqual(red.map(s=>s.name),[...regular.enemies,e.hunter]);
        for(const field of ['target','quota','withdrawal','transmitter','deadline'])
            assert.equal(e[field],regular[field],e.id+' '+field);
        assert(Math.abs(guardianIntegrity(w)-1)<1e-8);
        assert.equal(winningIntent(w,hunter,'movement').mission.target,'b1');
        assert(combatPower(hunter)>0);
        assert.equal(hunterDisabled(w,e),false);
        if(w.objective?.kind==='rendezvous')
            assert(dist(hunter,w.objective.point)>hunter.radius+w.objective.radius,e.id);
        clearance(w,e.id);
    }
});

test('Assisted hunter loss checks every section of the original hull and ignores sorties',()=>{
    for(const d of gates){
        const ordinary=battle('pilot',42,d);
        assert.equal(hunterDisabled(ordinary.w,ordinary.e),false);
        const {w,e,red}=battle('pilot',42,d,false,true);
        const hunter=red.at(-1);
        disableSubsystem(w,hunter.id,'weapons');
        assert.equal(hunterDisabled(w,e),true);
        // A synthetic sister from a separate construction keeps this test
        // independent of which side of a physical split retained the root ID.
        const sister={...battle('pilot',42,d,false,true).red.at(-1),id:'armed-section'};
        assert.equal(sister.root,hunter.root);
        assert(combatPower(sister)>0);
        const withSection=section=>({...w,ships:w.ships.concat(section)});
        assert.equal(hunterDisabled(withSection(sister),e),false);
        assert.equal(hunterDisabled(withSection({...sister,sortie:{}}),e),true);
        assert.equal(hunterDisabled(withSection({...sister,root:'other'}),e),true);
        assertWorld(w);
    }
});

test('Assisted Foreman rout ignores an active hunter and gives no escort credit for disabling it',()=>{
    for(const mode of modes)for(const removeHunter of [false,true]){
        const {w,e,red}=battle(mode,2,2,false,true);
        const [boss,...escorts]=red;
        const hunter=escorts.pop();
        assert.equal(e.id,'foreman');
        assert.equal(e.quota,escorts.length);
        assert.equal(hunter.name,e.hunter);
        if(removeHunter)disableSubsystem(w,hunter.id,'weapons');
        assert.equal(hunterDisabled(w,e),removeHunter);
        assert.equal(patrolDisabled(w,e),0);
        w.tick=180;w.time=6;
        for(const [i,s] of escorts.entries()){
            disableSubsystem(w,s.id,'weapons');
            assert.equal(patrolDisabled(w,e),i+1);
            finishEncounter(w,e);
            assert.equal(w.ended,i+1===escorts.length);
        }
        assert.equal(w.winner,0);
        assert(combatPower(boss)>0);
        assert.equal(combatPower(hunter)>0,!removeHunter);
        assert.match(voyageResult(w,e),/Escorts routed/);
        assertWorld(w);
    }
});

test('Every starter clears the six new opening formations. The chart reports actual opponents and weak points',()=>{
    for(const {mode,fleet} of starters)for(const seed of [1,2])for(const d of gates){
        const {e,w,red}=battle(mode,seed,d,true,false,0,fleet);
        clearance(w,e.id);
        const boss=red[0];
        assert.deepEqual(red.map(s=>s.name),e.enemies);
        assert.equal(e.target,boss.name);
        assert(e.objective.includes(e.withdrawal+'%'));
        assert(Math.abs(guardianIntegrity(w)-1)<1e-8);
        const mission=winningIntent(w,boss,'movement')?.mission.kind;
        if(e.id==='sidewinder'){
            assert.equal(mission,'broadside');
            const arcs=boss.parts.filter(p=>p.primary).map(p=>p.mountHeading);
            assert(arcs.includes(Math.PI/2)&&arcs.includes(-Math.PI/2));
        }
        if(e.id==='tailor'){
            assert.equal(mission,'orbit');
            assert(red[1].parts.some(p=>p.kind==='nanoforge'&&p.connected));
        }
        if(e.id==='turnstile')assert.equal(w.objective.required,1);
        if(e.id==='sounder')assert(boss.cap.brains>0&&!boss.cap.regrowthMass);
        if(e.id==='homebound'){
            const decks=boss.parts.filter(p=>p.deck);
            assert.equal(decks.length,2);
            assert.equal(boss.cap.reserveCraft,20);
            assert.equal(mission,'hold');
        }
        if(d===8)assert.equal(w.objective.required,mode==='admiral'?2:1);
    }
});

test('Signals only reveal an exit. They never change the last fleet, cover or combat deadline',()=>{
    for(const mode of modes)for(const seed of [1,2]){
        const dark=battle(mode,seed,8),lit=battle(mode,seed,8,true);
        assert.equal(dark.w.objective,undefined);
        assert.equal(lit.w.objective.deadline,undefined);
        assert.deepEqual(dark.w.terrain,lit.w.terrain);
        assert.deepEqual(dark.red.map(s=>[s.name,s.x,s.y]),lit.red.map(s=>[s.name,s.x,s.y]));
        for(const {e,w} of [dark,lit]){
            w.tick=5400;w.time=180;
            finishEncounter(w,e);
            assert(!w.ended);
        }
    }
});

test('Unassisted Tern can turn Sidewinder’s flank and force a withdrawal under captain orders',()=>{
    const {w,e}=battle('pilot',1,2);
    while(!w.ended&&w.tick<900){step(w);finishEncounter(w,e);}
    assert.equal(w.winner,0);
    assert(guardianIntegrity(w)<=e.withdrawal/100);
    assert(w.metrics.shots>0);
    assertWorld(w);
});

test('One ordinary Move can bypass Turnstile, Sounder and Homebound while the marks remain active',()=>{
    for(const [seed,d] of [[2,5],[1,8],[2,8]]){
        const {w,e,red}=battle('pilot',seed,d,true);
        assert(issue(w,'player',{type:'mission',ships:['b1'],mission:{kind:'move',point:{...w.objective.point}}}).ok);
        while(!w.ended&&w.tick<900){step(w);finishEncounter(w,e);}
        assert.equal(w.winner,0,e.id);
        assert.equal(w.objective.arrived,1);
        assert(combatPower(red[0])>0);
        assert.match(voyageResult(w,e),/Transmitter linked/);
        assertWorld(w);
    }
});

test('Fitted Tern can beat either new finale directly, without a signal or a forced result',()=>{
    // Fresh single-battle fixtures. The plans are supplied, the outcomes are played.
    for(const [seed,patch,focus] of [
        [1,{weapon:'lance',utility:'carrier',wing:'bomber',mods:['caliber','caliber','field','field','deck','deck']},'brain'],
        [2,{weapon:'sabot',utility:'resonator',mods:['caliber','caliber','field','field','dynamo','dynamo']},'center']
    ]){
        const fleet=roster('pilot').map(b=>({...b,...patch}));
        const {w,e}=battle('pilot',seed,8,false,false,0,fleet);
        assert.equal(w.objective,undefined);
        assert(issue(w,'player',{type:'mission',ships:['b1'],mission:{kind:'engage',target:'r1'}}).ok);
        assert(issue(w,'player',{type:'target',ships:['b1'],target:'r1',focus}).ok);
        while(!w.ended&&w.tick<2400){
            if(seed===2&&[45,420,825].includes(w.tick))
                assert(issue(w,'player',{type:'ability',ships:['b1'],ability:'salvo'}).ok);
            step(w);finishEncounter(w,e);
        }
        assert.equal(w.winner,0,e.id);
        assert(guardianIntegrity(w)<=e.withdrawal/100);
        assertWorld(w);
    }
});

test('Assisted rout fixture counts the Foreman’s escorts once, leaves the carrier and flights alive',()=>{
    for(const mode of modes){
        const {w,e,red}=battle(mode,2,2);
        assert.equal(e.quota,red.length-1);
        // A disarmed captain already committed to ramming can still fight.
        // Keep escorts on station to isolate the weapon loss in this fixture.
        assert(issue(w,'opponent',{type:'mission',ships:red.slice(1).map(s=>s.id),mission:{kind:'hold'}}).ok);
        step(w,150);
        assert(w.ships.some(s=>s.sortie));
        for(const [i,s] of red.slice(1).entries()){
            disableSubsystem(w,s.id,'weapons');
            assert.equal(patrolDisabled(w,e),i+1);
            finishEncounter(w,e);
            assert.equal(w.ended,i+1===e.quota);
        }
        assert.equal(w.winner,0);
        assert(combatPower(red[0])>0);
        assert.match(voyageResult(w,e),/Escorts routed/);
        assertWorld(w);
    }
});

test('Veteran hunts add one optional pursuer on a flank and preserve every required mark and patrol quota',()=>{
    for(const mode of modes)for(const d of [0,1,3,4,6,7])for(const i of [0,1]){
        const regular=chart(mode,42,d)[i];
        const {w,e,red}=battle(mode,42,d,false,true,i);
        assert.equal(e.id,regular.id);
        assert.deepEqual(e.enemies,[...regular.enemies,e.hunter]);
        assert(e.hint.includes(e.hunter));
        assert.equal(e.target,regular.target);
        assert.equal(e.quota,regular.quota);
        assert.equal(e.deadline,regular.deadline);
        const last=red.at(-1);
        assert.equal(last.name,e.hunter);
        assert(Math.abs(last.y)>1000);
        assert.equal(winningIntent(w,last,'movement').mission.target,'b1');
        clearance(w,e.id);
        if(e.kind==='convoy')assert(w.terrain.filter(t=>!t.rim).every(t=>Math.abs(t.y)-t.radius>=425));
    }
});

test('Assisted Veteran fixture proves that the hunter neither satisfies nor blocks a patrol win',()=>{
    for(const mode of modes){
        for(const removeHunter of [true,false]){
            const {e,w,red}=battle(mode,42,0,false,true);
            const hunter=red.pop();
            w.tick=180;w.time=6;
            if(removeHunter)disableSubsystem(w,hunter.id,'weapons');
            assert.equal(patrolDisabled(w,e),0);
            const count=e.quota??red.length;
            for(const [i,s] of red.slice(0,count).entries()){
                disableSubsystem(w,s.id,'weapons');
                finishEncounter(w,e);
                assert.equal(w.ended,i+1===count);
            }
            assert.equal(w.winner,0);
            assert.equal(combatPower(hunter)>0,!removeHunter);
            assert.equal(voyageResult(w,e),mode==='pilot'?'Rustjack disabled':'2 of 3 hostiles disabled');
            assertWorld(w);
        }
    }
});
done();
