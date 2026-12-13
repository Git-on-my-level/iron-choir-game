'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-atlas');
const {encounters,buildEncounter,finishEncounter}=require('../dist/modules/core/voyage-encounters');
const {atlasFields,atlasFoes,passages,radioSites}=require('../dist/modules/core/voyage-atlas');
const {starters}=require('../dist/modules/core/voyage-fits');
const {assertWorld}=require('../dist/modules/core/invariants');
const {issue,winningIntent}=require('../dist/modules/core/permissions');
const {step,disableSubsystem,combatPower}=require('../dist/modules/core/simulation');
const {updateObjective}=require('../dist/modules/core/scenarios');
const {applyCondition}=require('../dist/modules/core/voyage-conditions');
const {dist}=require('../dist/modules/core/math');

const examples=new Map();
const latest=new Map();
const sites=Object.values(passages).flat();
const radio=Object.values(radioSites).flat();
const modes=['pilot','admiral'];
const chart=(seed,depth)=>encounters('pilot',seed,depth,false,true);
for(let depth=0;depth<9;depth++)for(let seed=0;seed<128;seed++){
    chart(seed,depth).forEach(({id},choice)=>{
        if(!examples.has(id))examples.set(id,{seed,depth,choice});
    });
    encounters('pilot',seed,depth,false,true,2).forEach(({id},choice)=>{
        if(!latest.has(id))latest.set(id,{seed,depth,choice});
    });
}
function battle(id,mode='pilot'){
    const edition=examples.has(id)?undefined:2;
    const {seed,depth,choice}=(edition?latest:examples).get(id);
    const fleet=starters.find(s=>s.mode===mode).fleet;
    const e=encounters(mode,seed,depth,false,true,edition)[choice];
    const {world:w}=buildEncounter(mode,seed,depth,choice,fleet,'spear',false,true,edition);
    if(edition)applyCondition(w,e,seed,depth,choice);
    return {e,w,red:w.ships.filter(s=>s.team===1)};
}
const order=(w,s)=>winningIntent(w,s,'movement')?.mission;

test('The published route and the original 27-site journal draw remain available',()=>{
    const route=[['toll','claim'],['letter','shunt'],['iron'],['shoals','mirrors'],['sleeper','map'],
        ['facet'],['molars','brood'],['pulse','refrain'],['voice']];
    const old=new Set();
    for(const [depth,ids] of route.entries()){
        for(const mode of modes){
            assert.deepEqual(encounters(mode,42,depth).map(e=>e.id),ids);
            assert.deepEqual(encounters(mode,42,depth,true,true),encounters(mode,42,depth,true));
        }
        for(let seed=0;seed<128;seed++){
            const row=encounters('pilot',seed,depth);
            assert.deepEqual(row,encounters('pilot',seed,depth,false,false));
            row.forEach(e=>old.add(e.id));
        }
    }
    assert.equal(old.size,27);
    assert.equal(examples.size,51);
    assert.equal(sites.length,24);
    assert(sites.every(site=>examples.has(site.id)&&!old.has(site.id)));
});

test('Each new chart offers four sites per lane with distinct goals and the same geography in both seats',()=>{
    for(let depth=0;depth<9;depth++){
        const lanes=[new Set(),new Set()];
        for(let seed=0;seed<128;seed++){
            const row=chart(seed,depth);
            assert.deepEqual(row.map(e=>e.id),encounters('admiral',seed,depth,true,true).map(e=>e.id));
            if(depth%3===2)assert.deepEqual(row,encounters('pilot',seed,depth));
            else{
                assert.equal(row.length,2);
                assert.notEqual(row[0].kind,row[1].kind);
                assert(row[0].risk<row[1].risk);
            }
            row.forEach((e,i)=>lanes[i].add(e.id));
        }
        assert.deepEqual(lanes.map(set=>set.size),depth%3===2?[1,0]:[4,4]);
    }
    const all=sites.concat(radio);
    assert.equal(new Set(all.map(s=>s.field)).size,Object.keys(atlasFields).length);
    assert.equal(new Set(all.map(s=>s.title)).size,36);
});

test('Edition two preserves the earlier decks and adds one alternative to each lane',()=>{
    assert.equal(latest.size,63);
    assert.equal(radio.length,12);
    assert(radio.every(s=>!examples.has(s.id)&&latest.has(s.id)));
    for(let depth=0;depth<9;depth++){
        const lanes=[new Set(),new Set()];
        for(let seed=0;seed<128;seed++){
            const row=encounters('pilot',seed,depth,false,true,2);
            assert.deepEqual(row.map(e=>e.id),encounters('admiral',seed,depth,false,true,2).map(e=>e.id));
            if(row.length===2){
                assert.notEqual(row[0].kind,row[1].kind);
                assert(row[0].risk<row[1].risk);
            }
            row.forEach((e,i)=>{
                lanes[i].add(e.id);
                assert.equal(!!e.deadline,['convoy','survive'].includes(e.kind));
            });
        }
        assert.deepEqual(lanes.map(s=>s.size),depth%3===2?[1,0]:[5,5]);
        assert.deepEqual(encounters('pilot',42,depth,false,true,2),chart(42,depth));
    }
    assert.deepEqual(encounters('admiral',2735886036,0,false,true,2).map(e=>e.id),['toll','casting']);
});

test('All 72 atlas deployments clear physical terrain and ships, keep cargo lanes open and match the chart',()=>{
    for(const mode of modes)for(const site of sites.concat(radio)){
        const {w,e,red}=battle(site.id,mode);
        assertWorld(w);
        assert.equal(w.metrics.rejected,0);
        assert.deepEqual(red.map(s=>s.name),e.enemies);
        assert(red.every(s=>s.cap.armed>0&&s.cap.engines>0),site.id);
        assert.equal(e.kind,site.kind);
        if(e.target)assert.equal(e.target,red[0].name);
        const rocks=w.terrain.filter(t=>!t.rim);
        assert(rocks.length>=2&&rocks.every(t=>t.mass>0&&t.hp>0),site.id);
        for(const [i,s] of w.ships.entries()){
            for(const t of w.ships.slice(i+1))assert(dist(s,t)>s.radius+t.radius,site.id);
            for(const t of rocks)assert(dist(s,t)>s.radius+t.radius,site.id);
        }
        if(e.kind==='convoy')assert(rocks.every(t=>Math.abs(t.y)-t.radius>=425));
        if(site.approach==='tail'){
            assert(red[0].x<w.ships.find(s=>s.root===w.objective.targetRoot).x);
            assert.equal(order(w,red[0]).target,w.objective.targetRoot);
        }
        if(site.approach==='offset'||site.approach==='bypass'){
            const o=w.objective;
            assert(rocks.every(t=>dist(o.point,t)>t.radius+o.radius),site.id);
            if(site.approach==='offset'){
                assert(Math.abs(o.point.y)>0);
                for(const s of [red[0],w.ships[0]])assert(dist(o.point,order(w,s).point)<o.radius);
            }
        }
        if(e.kind==='control'||e.kind==='survive')assert.equal(w.objective.duration,site.seconds);
        if(site.field==='split'||site.field==='cairn')assert(rocks.some(t=>Math.abs(t.y)<t.radius));
        if(site.approach==='screen')assert.deepEqual(order(w,red[1]),{kind:'escort',target:red[0].id});
        if(site.approach==='pincer'&&red[1])assert(red[0].y*red[1].y<0);
        if(site.approach==='pincer'&&e.kind==='hunt'){
            const [a,b]=red.map(s=>order(w,s));
            assert.equal(a.kind,'flank');
            assert.equal(b.kind,'flank');
            assert.equal(a.side,-b.side);
        }
        if(site.approach==='redoubt')assert(dist(order(w,red[0]).point,w.objective.point)<w.objective.radius/2);
        if(site.approach==='wheel')assert.equal(order(w,red[e.kind==='control'?1:0]).kind,'orbit');
        if(site.approach==='broadside')assert.equal(order(w,red[0]).kind,'broadside');
        if(site.approach==='strike')assert.equal(order(w,red[0]).kind,'strike');
        if(site.approach==='stalk')assert.equal(order(w,red[0]),undefined);
        step(w);
        assertWorld(w);
    }
    for(const key of Object.keys(atlasFoes))assert(sites.concat(radio).some(site=>site.pilot.includes(key)),key);
});

test('Radio raids stay open past two minutes and accept either a powered ship or a disabled mark',()=>{
    for(const mode of modes)for(const site of radio.filter(s=>s.approach==='bypass'))for(const link of [true,false]){
        const {w,e,red}=battle(site.id,mode);
        assert.equal(e.transmitter,1);
        assert.equal(w.objective.kind,'rendezvous');
        assert.equal(w.objective.deadline,undefined);
        assert(e.objective.includes(e.target)&&e.objective.includes('transmitter'));
        w.tick=3900;w.time=130;
        updateObjective(w);finishEncounter(w,e);
        assert(!w.ended);
        if(link)Object.assign(w.ships[0],w.objective.point);
        else{
            disableSubsystem(w,'r1','reactor');
            disableSubsystem(w,'r1','weapons');
        }
        updateObjective(w);finishEncounter(w,e);
        assert.equal(w.winner,0,site.id);
        assert.equal(combatPower(red[0])>0,link);
        assert.equal(w.objective.arrived,link?1:0);
    }
});

test('One ordinary Move reaches the transmitter under bomber attack with Cradle still active',()=>{
    const {w,e,red}=battle('airmail');
    const initial=red[0].cap.reserveCraft;
    assert(issue(w,'player',{type:'mission',ships:['b1'],mission:{kind:'move',point:{...w.objective.point}}}).ok);
    while(!w.ended&&w.tick<135){step(w);finishEncounter(w,e);}
    assert.equal(w.metrics.craftLaunched,1);
    assert.equal(red[0].cap.reserveCraft,initial-1);
    const bomber=w.ships.find(s=>s.team===1&&s.sortie);
    assert.equal(bomber.initial.weapon,'bomb');
    while(!w.ended&&w.tick<1200){step(w);finishEncounter(w,e);}
    assert.equal(w.winner,0);
    assert.equal(w.objective.arrived,1);
    assert(combatPower(red[0])>0);
    assertWorld(w);
});

test('Lantern Ark launches a finite fighter behind its escort in ordinary simulation',()=>{
    const {w,e,red}=battle('lantern');
    const initial=red[0].cap.reserveCraft;
    while(!w.ended&&w.tick<130){step(w);finishEncounter(w,e);}
    assert.equal(w.metrics.craftLaunched,1);
    assert.equal(red[0].cap.reserveCraft,initial-1);
    assert(w.ships.some(s=>s.team===1&&s.sortie));
    assert.equal(order(w,red[1]).target,red[0].id);
    assertWorld(w);
});

test('The Towpath courier can extract under its ordinary opening orders',()=>{
    const {w,e}=battle('tow');
    while(!w.ended&&w.tick<3000){step(w);finishEncounter(w,e);}
    assert.equal(w.winner,0);
    assert.equal(w.objective.progress[0],1);
    assert(w.metrics.shots>0);
    assertWorld(w);
});
done();
