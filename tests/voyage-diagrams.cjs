'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-diagrams');
const {diagram,stats,systems}=require('../dist/modules/web/voyage-diagrams');
const {starters,upgrades,fit}=require('../dist/modules/core/voyage-fits');
const {blueprint}=require('../dist/modules/core/content');
const {makeShip}=require('../dist/modules/core/ships');
const {mountStats}=require('../dist/modules/core/fire-control');

test('Every starting hull and recruit has a self-contained plan and physical launch ratings',()=>{
    const blueprints=[...starters.flatMap(s=>s.fleet),...upgrades.filter(u=>u.recruit).map(u=>u.recruit)];
    for(const b of blueprints){
        const ship=makeShip(b,'plan',0,0,0);
        const mounts=ship.parts.filter(p=>p.primary);
        const armor=ship.parts.filter(p=>p.kind==='armor').reduce((sum,p)=>sum+p.maxHp,0);
        const metrics=stats(b);
        const faces=systems(b).shieldFaces;
        assert(Object.isFrozen(faces));
        const preview=require('../dist/modules/web/fitting-preview').trial(b,{group:'tech'});
        assert.equal((preview.match(/data-face="/g)||[]).length,faces.length);
        assert.deepEqual(faces.map(name=>name.toLowerCase()),
            ['bow','starboard','stern','port'].filter((_,i)=>ship.cap.shieldMax[i]>0));
        assert.equal(metrics.speed,Math.round(ship.cap.maxSpeed)+' m/s');
        assert.equal(metrics.guns,String(mounts.length));
        assert.equal(metrics.range,Math.round(Math.max(...mounts.map(p=>mountStats(p).range)))+' m');
        assert.equal(metrics.armor,Math.round(armor).toLocaleString('en-US')+' HP');
        const compact=diagram(b),plan=diagram(b,true);
        assert.match(compact,/^<svg .*preserveAspectRatio="xMidYMid meet" viewBox="[-.0-9 ]+"/);
        assert.match(plan,/stroke-dasharray/);
        assert.doesNotMatch(compact,/stroke-dasharray/);
        assert.doesNotMatch(plan,/NaN|Infinity|undefined|<image|<text|<script|href=| id=/);
        assert(compact.length<12000 && compact.includes('<path'));
    }
});

test('Changes to fitted hardware survive caching and user-supplied names never enter the SVG',()=>{
    const b=starters[0].fleet[0],before=diagram(b);
    const beam=fit('pilot',[b],upgrades.find(p=>p.id==='beam'))[0];
    assert.notEqual(diagram(beam),before);
    assert.equal(diagram({...b,name:'"><foreignObject>untrusted'}),before);
    const ratings=stats(beam);
    ratings.guns='0';
    assert.equal(stats(beam).guns,'4');
    assert.equal(stats(beam).range,'510 m');
    assert.equal(diagram(b),before);
    const anchored=stats(blueprint('wayfarer'));
    assert.equal(anchored.speed,'Fixed');
    assert.equal(anchored.turn,'Fixed');
});
test('A preview shows the exact ship the selected pick will build and never changes the run',()=>{
    const {plans}=require('../dist/modules/web/voyage-pages');
    const {freshProfile,patterns,startRun,readRun,command,offers,spares}=require('../dist/modules/core/voyage');
    for(const starter of starters) {
        const mode=starter.mode;
        let p=startRun({...freshProfile(),patterns:Object.keys(patterns)},starter.id,42);
        for(const [index,ship] of starter.fleet.entries()){
            const page=plans(readRun(p,mode),index,false);
            assert(page.includes(diagram(ship,true)));
            assert.doesNotMatch(page,/undefined|NaN/);
        }
        p=command(p,mode,{type:'launch',fork:1,formation:'spear'});
        p=command(p,mode,{type:'result',ticks:95,plates:starter.fleet.map(()=>76),cause:'clear'});
        for(const yard of [false,true]){
            const r=readRun(p,mode);
            const cards=yard?spares(r):offers(r);
            const initial=JSON.stringify(r);
            for(const [i,card] of cards.entries()){
                const action=yard?'buy':'take';
                const page=plans(r,i+1,yard);
                const next=readRun(command(p,mode,{type:yard?'buy':'draft',id:card.id}),mode);
                assert(page.includes(diagram(next.fleet[card.recruit?next.fleet.length-1:0],true)));
                assert(page.includes('data-action="'+action+':'+card.id+'"'));
                assert(page.includes((card.recruit?'100':'76')+'% armor'));
                assert.doesNotMatch(page,/undefined|NaN/);
                assert.equal(JSON.stringify(r),initial);
            }
            if(!yard)p=command(p,mode,{type:'draft',id:cards[0].id});
        }
    }
});
test('Repairing in the yard locks spending in both the cards and their comparison views',()=>{
    const {plans,yard,route}=require('../dist/modules/web/voyage-pages');
    const {freshProfile,startRun,readRun,command,offers,spares}=require('../dist/modules/core/voyage');
    let p=startRun(freshProfile(),'watch',42);
    const run=()=>readRun(p,'admiral');
    const act=order=>{p=command(p,'admiral',order);};
    act({type:'launch',fork:1,formation:'spear'});
    act({type:'result',ticks:100,plates:[100,70,100],cause:'clear'});
    act({type:'draft',id:offers(run())[0].id});
    assert.equal(run().scrap,3);
    assert.doesNotMatch(plans(run(),1,true),/data-action="buy:[^"]+"[^>]*disabled/);
    act({type:'repair',index:1});
    const r=run();
    assert.equal(r.scrap,1);
    assert.match(route(r,0,'line'),/data-action="yard"[^>]*disabled/);
    const spare=spares(r);
    assert(spare.length>0);
    assert.equal(yard(r).match(/data-action="buy:[^"]+"[^>]*disabled/g).length,spare.length);
    for(const [i,u] of spare.entries()){
        assert.match(plans(r,i+1,true),/data-action="buy:[^"]+"[^>]*disabled/);
        assert.throws(()=>act({type:'buy',id:u.id}));
    }
});
done();
