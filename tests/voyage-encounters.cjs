'use strict';
const assert = require('node:assert/strict');
const {test,done} = require('./harness.cjs')('voyage-encounters');
const {buildEncounter,encounters,finishEncounter,guardianIntegrity,patrolDisabled} = require('../dist/modules/core/voyage-encounters');
const {trackForRoot} = require('../dist/modules/core/observation');
const {stageFirstFlight} = require('../dist/modules/core/carriers');
const {voyageResult} = require('../dist/modules/web/aftermath');
const {issue,winningIntent} = require('../dist/modules/core/permissions');
const {starters,fit,upgrades} = require('../dist/modules/core/voyage-fits');
const {assertWorld} = require('../dist/modules/core/invariants');
const {blueprint} = require('../dist/modules/core/content');
const {step,disableSubsystem,combatPower} = require('../dist/modules/core/simulation');
const {damagePart,resolvePower} = require('../dist/modules/core/ships');
const {dist,DT} = require('../dist/modules/core/math');
const {updateObjective}=require('../dist/modules/core/scenarios');

const pilot=[blueprint('cormorant',{name:'Mistral'})];
const squad=[...pilot,blueprint('talon'),blueprint('gnath'),blueprint('cairn'),blueprint('lancer'),blueprint('sundog')];
function cases(mode) {
    const seen=new Map();
    for(let depth=0;depth<9;depth++)for(let seed=0;seed<32;seed++){
        const forks=encounters(mode,seed,depth);
        assert.equal(forks.length,depth%3===2?1:2);
        assert.equal(new Set(forks.map(e=>e.kind)).size,forks.length);
        forks.forEach((e,choice)=>{
            assert.equal(e.kind==='guardian',depth%3===2);
            if(!seen.has(e.id))seen.set(e.id,{e,seed,depth,choice});
        });
    }
    return seen;
}
function battle(id,mode='pilot') {
    const {e,seed,depth,choice}=cases(mode).get(id);
    return {e,...buildEncounter(mode,seed,depth,choice,mode==='pilot'?pilot:squad)};
}

test('All 27 sites at both scales match the chart, physical cargo and observed deployment',()=>{
    for(const mode of ['pilot','admiral']){
        const charts=cases(mode), fleet=mode==='pilot'?pilot:squad;
        assert.equal(charts.size,27);
        for(const {e,seed,depth,choice} of charts.values()){
            const {world:w,roots}=buildEncounter(mode,seed,depth,choice,fleet);
            assertWorld(w);
            assert.equal(w.ended,false);
            assert.deepEqual(roots.map(r=>w.ships.find(s=>s.root===r).name),fleet.map(b=>b.name));
            assert.deepEqual(w.ships.filter(s=>s.team===1).map(s=>s.name),e.enemies);
            if(e.kind==='convoy'||e.kind==='survive'){
                assert.ok(e.deadline>0&&e.objective.includes(e.deadline+'s'));
                assert.equal(w.objective.deadline,e.deadline);
            }else{
                assert.equal(e.deadline,undefined);
                assert.equal(w.objective?.deadline,undefined);
                assert(!Object.hasOwn(JSON.parse(JSON.stringify(e)),'deadline'));
            }
            assert.doesNotMatch(JSON.stringify(w.events),/NaN|undefineds|Infinity/);
            assert.equal(w.metrics.rejected,0);
            assert.ok(w.terrain.some(t=>!t.rim&&t.kind==='asteroid'&&t.hp>0&&t.mass>0),e.id);
            for(const [i,s] of w.ships.entries()){
                for(const other of w.ships.slice(i+1))assert.ok(dist(s,other)>s.radius+other.radius,e.id);
                for(const t of w.terrain)assert.ok(dist(s,t)>s.radius+t.radius,e.id);
                assert.equal(w.contacts[1-s.team].get(s.id).x,Math.round(s.x/3)*3);
                assert.equal(w.contacts[1-s.team].get(s.id).y,Math.round(s.y/3)*3);
            }
            if(e.kind==='convoy'||e.kind==='survive'){
                const o=w.objective;
                assert.ok(!roots.includes(o.targetRoot));
                const vessel=w.ships.find(s=>s.root===o.targetRoot);
                assert.equal(vessel.parts.find(p=>p.id===o.payloadId).kind,e.kind==='convoy'?'cargo':'reactor');
            }
            if(e.target)assert.equal(w.ships.find(s=>s.id==='r1').name,e.target);
            if(e.kind==='guardian')assert.ok(Math.abs(guardianIntegrity(w)-1)<1e-8);
            if(mode==='pilot')assert.ok(Math.cos(w.ships[0].angle)>.9);
        }
    }
});
test('The opening salvo needs aim against Old Iron and the crossing raid leaders',()=>{
    for(const id of ['iron','loft','iris']){
        const {seed,depth,choice}=cases('pilot').get(id);
        const {world:w}=buildEncounter('pilot',id==='iron'?1551680385:seed,depth,choice,starters[0].fleet);
        const mark=w.ships.find(s=>s.id==='r1');
        assert(mark.y*mark.vy<0&&Math.abs(mark.y)>mark.radius);
        assert(issue(w,'player',{type:'ability',ships:['b1'],ability:'salvo'}).ok);
        step(w,60);
        assert(!w.ended&&guardianIntegrity(w)>.9,id);
    }
});
test('The three guardians expose different physical defenses in both seats',()=>{
    for(const mode of ['pilot','admiral']){
        const guardian=id=>battle(id,mode).world.ships.find(s=>s.id==='r1');
        const iron=guardian('iron');
        assert.equal(iron.parts.some(p=>p.kind==='shield'),false);
        const layers=side=>Math.max(...iron.parts.filter(p=>p.kind==='armor'&&p.gx*side>7).map(p=>p.layer+1));
        assert.equal(layers(-1),1);
        assert(layers(1)>layers(-1));
        assert(iron.parts.some(p=>p.kind==='bell'&&p.primary));
        assert(guardian('facet').parts.some(p=>p.kind==='shield'&&p.connected));
        assert(guardian('voice').cap.brains>0);
    }
});
test('New seeds change either lane without moving story gates or scaling encounters against a fit',()=>{
    for(const mode of ['pilot','admiral'])for(let depth=0;depth<9;depth++){
        const rows=Array.from({length:128},(_,seed)=>encounters(mode,seed,depth));
        const lane=index=>new Set(rows.map(xs=>xs[index].id));
        if(depth%3===2)assert.equal(lane(0).size,1);
        else {
            assert.equal(lane(0).size,2);assert.equal(lane(1).size,2);
            assert(rows.every(([a,b])=>a.risk<b.risk&&a.kind!==b.kind));
        }
    }
});

test('The seed repeats placements and formations move escorts without changing the opposition',()=>{
    const snapshot=(formation,seed=47)=>buildEncounter('admiral',seed,2,0,squad,formation).world;
    const a=snapshot('spear'),b=snapshot('spear'),line=snapshot('line'),screen=snapshot('screen');
    const positions=w=>w.ships.map(s=>[s.x,s.y,s.angle]);
    assert.deepEqual(positions(a),positions(b));
    assert.deepEqual(a.terrain,b.terrain);
    assert.notDeepEqual(a.terrain,snapshot('spear',48).terrain);
    assert.ok(a.ships[0].x>a.ships[1].x);
    assert.equal(line.ships[0].x,line.ships[1].x);
    assert.ok(screen.ships[0].x<screen.ships[1].x);
    assert.deepEqual(positions(a).slice(6),positions(screen).slice(6));
    assert.throws(()=>buildEncounter('pilot',42,2,1,pilot),/fork/);
    assert.throws(()=>encounters('pilot',42,9),/depth/);
});

test('A battered guardian can withdraw with live escorts and surviving hardware',()=>{
    const {world:w,e}=battle('facet','admiral');
    const boss=w.ships.find(s=>s.id==='r1');
    for(const p of boss.parts)damagePart(w,boss,p,p.maxHp*.42);
    resolvePower(boss,0);
    assert.ok(guardianIntegrity(w)<.60);
    assert.ok(w.ships.some(s=>s.id==='r2'&&combatPower(s)>0));
    const before=w.ships.length;
    finishEncounter(w,e);
    assert.equal(w.winner,0);
    assert.equal(w.ships.length,before);
    assert.equal(voyageResult(w,e),'The Facet withdrew at '+Math.ceil(guardianIntegrity(w)*100)+'% hull');
    assert.equal(voyageResult({...w,visibility:'sensors'},e),'');
    assertWorld(w);
});

test('The final chart advertises the actual withdrawal threshold of each different living body',()=>{
    for(const mode of ['pilot','admiral']){
        const {world:w,e}=battle('voice',mode);
        assert.equal(e.withdrawal,mode==='pilot'?45:80);
        assert.ok(e.objective.includes(e.withdrawal+'%'));
        const boss=w.ships.find(s=>s.id==='r1');
        for(const p of boss.parts)damagePart(w,boss,p,p.maxHp*(99-e.withdrawal)/100);
        finishEncounter(w,e);assert.equal(w.ended,false);
        for(const p of boss.parts)damagePart(w,boss,p,p.maxHp*.02);
        finishEncounter(w,e);assert.equal(w.winner,0);
        assert.equal(w.effects.filter(f=>f.kind==='ion').length,3);
    }
});
test('The core takes precedence at jump, and a lost gun does not forfeit survival',()=>{
    for(const breached of [false,true]){
        const {world:w,e}=battle('kindle');
        disableSubsystem(w,'b1','weapons');
        if(breached)disableSubsystem(w,w.objective.targetRoot,'reactor');
        w.tick=Math.round(e.deadline/DT)-1;
        w.time=w.tick*DT;
        step(w);
        finishEncounter(w,e);
        assert.equal(w.winner,breached?1:0);
        assert.equal(w.objective.outcome,breached?'failure':'success');
        assertWorld(w);
    }
});

test('Both seats keep fighting past the former raid, hunt and guardian limits and can still win',()=>{
    for(const mode of ['pilot','admiral'])for(const id of ['iris','shunt','toll','iron','facet','voice']){
        const {world:w,e}=battle(id,mode);
        const limit=e.kind==='guardian'?120:100;
        w.tick=limit*30-1;w.time=w.tick*DT;
        for(let i=0;i<2;i++){
            step(w);finishEncounter(w,e);
            assert(!w.ended,mode+' '+id);
        }
        if(e.withdrawal){
            const mark=w.ships.find(s=>s.id==='r1');
            for(const part of mark.parts)damagePart(w,mark,part,part.maxHp*(101-e.withdrawal)/100);
            resolvePower(mark,0);
        }else{
            for(const ship of w.ships.filter(s=>s.team===1).slice(0,e.quota??1))disableSubsystem(w,ship.id,'weapons');
        }
        if(e.kind==='hunt'){
            w.tick=(limit+1)*30-1;w.time=w.tick*DT;
            step(w);
        }
        finishEncounter(w,e);
        assert.equal(w.winner,0,mode+' '+id);
        assertWorld(w);
    }
});
test('A contested relay stays open past 75s even with a lead. Either side can finish the capture later',()=>{
    for(const mode of ['pilot','admiral'])for(const winner of [0,1]){
        const {world:w,e}=battle('ledger',mode),o=w.objective;
        assert.doesNotMatch(e.objective,/lead|time runs out/);
        for(const ship of w.ships)Object.assign(ship,{x:ship.team?100:-100,y:0});
        for(const progress of [[5.7,0],[0,1],[0,0],[2.03,2]]){
            o.progress=[...progress];
            w.tick=76*30;w.time=w.tick*DT;
            updateObjective(w);finishEncounter(w,e);
            assert(o.contested&&!w.ended);
            assert.deepEqual(o.progress,progress);
        }
        for(const ship of w.ships)if(ship.team!==winner)ship.x=500;
        o.progress[winner]=o.duration-DT;
        updateObjective(w);finishEncounter(w,e);
        assert.equal(w.winner,winner);
        assert.equal(o.outcome,winner?'failure':'success');
        assert.match(voyageResult(w,e),/^Relay · You /);
    }
});
test('A patrol breaks after the advertised quota. Two independent targets still need a full defeat',()=>{
    const {world:w,e}=battle('toll','admiral');
    assert.equal(e.quota,2);
    assert.match(e.objective,/2 of 3/);
    w.tick=180;w.time=w.tick*DT;
    disableSubsystem(w,'r1','weapons');
    assert.equal(patrolDisabled(w,e),1);
    finishEncounter(w,e);assert(!w.ended);
    disableSubsystem(w,'r2','weapons');
    assert.equal(patrolDisabled(w,e),2);
    // Only a capable section of the disabled root can contest that credit.
    const other=w.ships.find(s=>s.id==='r3');
    const fragment={...other,id:'frag',root:'r2'};
    const split={...w,ships:w.ships.concat(fragment)};
    assert.equal(patrolDisabled(split,e),1);
    assert.equal(patrolDisabled({...w,ships:w.ships.concat({...fragment,root:'r3'})},e),2);
    assert.equal(patrolDisabled({...w,ships:w.ships.concat({...fragment,sortie:{}})},e),2);
    finishEncounter(w,e);assert(w.ended&&w.winner===0&&combatPower(other)>0);
    assert.equal(voyageResult(w,e),'2 of 3 hostiles disabled');
    const duel=battle('mirrors');
    assert.equal(duel.e.quota,undefined);
    disableSubsystem(duel.world,'r1','weapons');
    finishEncounter(duel.world,duel.e);
    assert(!duel.world.ended);
});
test('A split mission target follows a fresh armed section, never stale wreckage or a different ship',()=>{
    const hull={id:'r1',root:'r1',seen:3,assessment:'unarmed',radius:70};
    const live={...hull,id:'split',assessment:'armed',radius:40};
    const reports=[hull,{...live,root:'r2',id:'r2',radius:110},{...live,seen:2.4,radius:120},live];
    assert.equal(trackForRoot(reports,'r1',3),live);
    assert.equal(trackForRoot(reports,'r1',3.6),undefined);
    hull.assessment='armed';
    assert.equal(trackForRoot(reports.reverse(),'r1',3),hull);
});
test('Crippling a marked support ship frees the passage with its defensive guns intact',()=>{
    for(const [id,limit] of [['iris',50],['loft',60]]){
        const {world:w,e}=battle(id,'admiral');
        assert.equal(e.withdrawal,limit);assert(e.objective.includes(limit+'%'));
        const mark=w.ships.find(s=>s.id==='r1');
        for(const p of mark.parts)damagePart(w,mark,p,p.maxHp*(99-limit)/100);
        resolvePower(mark,0);
        finishEncounter(w,e);assert(!w.ended);
        for(const p of mark.parts)damagePart(w,mark,p,p.maxHp*.02);
        resolvePower(mark,0);
        assert(combatPower(mark)>0);
        finishEncounter(w,e);assert.equal(w.winner,0);
        assertWorld(w);
    }
});
test('Cantor is the only required target in the Choir Loft',()=>{
    const {world:w,e}=battle('loft','admiral');
    assert.equal(e.target,'Cantor');
    disableSubsystem(w,'r1','reactor');
    disableSubsystem(w,'r1','weapons');
    finishEncounter(w,e);
    assert(w.ships.some(s=>s.team===1&&s.id!=='r1'&&combatPower(s)>0));
    assert.equal(w.winner,0);
});
test('The first wave clears a short crossing before the patrol breaks and later launches need full cycles',()=>{
    for(const [id,cycle,bays] of [['vigil',17,2],['votive',12,1]]){
        const {mode,fleet}=starters.find(s=>s.id===id);
        const {world:w}=buildEncounter(mode,42,0,0,fleet);
        const site=encounters(mode,42,0)[0],ship=w.ships[0];
        const plates=ship.parts.filter(p=>p.deck);
        assert.equal(plates.length,bays);
        for(const p of plates){
            assert.equal(p.deck.cycle-p.deck.progress,4);
            assert.equal(p.deck.stock,p.deck.capacity);
            assert.equal(p.deck.serial,0);
        }
        const initial=ship.cap.reserveCraft;
        while(w.tick<120&&!w.ended){step(w);finishEncounter(w,site);}
        assert(!w.ended&&!w.metrics.craftLaunched);
        step(w);finishEncounter(w,site);
        assert(!w.ended);
        assert.equal(w.metrics.craftLaunched,bays);
        assert.equal(ship.cap.reserveCraft,initial-bays);
        for(const p of plates){
            assert.equal(p.deck.serial,1);
            assert.equal(p.deck.progress,0);assert.equal(p.deck.cycle,cycle);
        }
        assert.throws(()=>stageFirstFlight(w,0));
        assertWorld(w);
    }
});
test('The opening toll and courier route can finish under their own starting orders',()=>{
    // Independent full-health fixtures. No helm input, accelerated clock or forced outcomes.
    const fleet=starters.find(s=>s.id==='tern').fleet;
    for(const depth of [0,1]){
        const e=encounters('pilot',42,depth)[0];
        const {world:w}=buildEncounter('pilot',42,depth,0,fleet);
        while(!w.ended&&w.time<(e.deadline??100)){
            step(w);
            finishEncounter(w,e);
        }
        assert.equal(w.winner,0,e.title);
        assert.ok(w.metrics.shots>0);
        if(depth===1)assert.equal(w.objective.progress[0],1);
        assertWorld(w);
    }
});
test('Relay stations preserve approach lanes, face contacts and allow steering overrides',()=>{
    const {world:w}=battle('pulse','admiral');
    const [flag,escort]=w.ships;
    const station=s=>winningIntent(w,s,'movement').mission;
    for(const s of [flag,escort]){
        assert.equal(station(s).kind,'hold');
        assert.ok(dist(station(s).point,w.objective.point)<w.objective.radius);
    }
    assert.equal(Math.sign(escort.y),Math.sign(station(escort).point.y));
    const red=w.ships.filter(s=>s.team===1);
    assert.equal(red[0].name,'Bone Bell');
    assert.ok(dist(station(red[1]).point,w.objective.point)>w.objective.radius);
    assert.ok(issue(w,'player',{type:'mission',ships:[flag.id],mission:{kind:'move',point:{x:0,y:0}}}).ok);
    assert.equal(station(flag).kind,'move');
    assert.equal(station(escort).kind,'hold');
});

test('Rook can clear Second Pulse with the recorded rail fitting and two salvos',()=>{
    // Standalone full-health deployment from the seed-42 safe route. The old
    // waypoint order exhausted 100 s with all four guns still operational.
    let fleet=starters.find(s=>s.id==='rook').fleet;
    for(const id of ['citadel','rail','motes','double','repair','ballast','prow'])
        fleet=fit('pilot',fleet,upgrades.find(u=>u.id===id));
    const {world:w,roots}=buildEncounter('pilot',42,7,0,fleet);
    const e=encounters('pilot',42,7)[0];
    while(!w.ended&&w.time<40){
        if(w.tick===0||w.tick===324)assert.ok(issue(w,'player',{type:'ability',ability:'salvo',ships:roots}).ok);
        step(w);
        finishEncounter(w,e);
    }
    assert.equal(w.winner,0);
    assert.equal(w.objective.progress[0],w.objective.duration);
    assertWorld(w);
});

test('The chord reveals another way past the same guardian. Only powered hulls arriving together count',()=>{
    for(const mode of ['pilot','admiral']){
        const layout=signal=>buildEncounter(mode,7,8,0,mode==='pilot'?pilot:squad,'spear',signal).world;
        const dark=layout(false),w=layout(true),o=w.objective;
        assert.equal(dark.objective,undefined);
        assert.deepEqual(w.terrain,dark.terrain);
        assert.deepEqual(w.ships.map(s=>[s.name,s.x,s.y]),dark.ships.map(s=>[s.name,s.x,s.y]));
        assert.equal(o.required,mode==='pilot'?1:2);assert.equal(o.kind,'rendezvous');
        const ship=w.ships[0];
        Object.assign(ship,o.point);updateObjective(w);
        if(mode==='admiral'){
            assert(!w.ended);
            const escort=w.ships[1],root=escort.root;
            Object.assign(escort,o.point);escort.root=ship.root;updateObjective(w);
            assert(!w.ended);assert.equal(o.arrived,1);
            escort.root=root;updateObjective(w);
        }
        assert.equal(w.winner,0);assert.equal(o.outcome,'success');assert.equal(o.arrived,o.required);
        assert.match(voyageResult(w,encounters(mode,7,8,true)[0]),/^Transmitter linked/);
        assert(Math.abs(guardianIntegrity(w)-1)<1e-8);
    }
});
test('Both routes past First Voice stay open after 120s. A timed rendezvous still expires',()=>{
    for(const mode of ['pilot','admiral'])for(const path of ['guardian','transmitter','neither','mandatory']){
        const e=encounters(mode,7,8,true)[0];
        const w=buildEncounter(mode,7,8,0,mode==='pilot'?pilot:squad,'spear',true).world;
        const o=w.objective;
        assert.equal(o.deadline,undefined);
        w.tick=121*30;w.time=w.tick*DT;
        if(path==='mandatory')o.deadline=120;
        if(path==='guardian'){
            const boss=w.ships.find(s=>s.id==='r1');
            for(const part of boss.parts)part.hp*=e.withdrawal/100-.01;
            assert(guardianIntegrity(w)<e.withdrawal/100);
        }
        if(path==='transmitter')for(const s of w.ships.slice(0,o.required))Object.assign(s,o.point);
        updateObjective(w);
        assert.equal(w.ended,path==='mandatory'||path==='transmitter');
        finishEncounter(w,e);
        const won=path==='guardian'||path==='transmitter';
        assert.equal(w.ended,path!=='neither');
        assert.equal(w.winner,won?0:path==='mandatory'?1:null,mode+' '+path);
        assert.equal(o.outcome,won?'success':path==='mandatory'?'failure':undefined);
    }
});
test('First Voice emerges off the pilot’s axis and retains its larger fleet anatomy',()=>{
    for(const mode of ['pilot','admiral']){
        const {world:w}=battle('voice',mode);
        const voice=w.ships.find(s=>s.id==='r1');
        assert.equal(voice.hull,mode==='pilot'?'gnath':'vesper');
        assert.ok(Math.abs(voice.y-w.ships[0].y)>voice.radius);
        assert.ok(voice.cap.brains&&voice.cap.armed);
    }
});
done();
