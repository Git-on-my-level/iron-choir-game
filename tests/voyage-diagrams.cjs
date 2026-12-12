'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-diagrams');
const {diagram,stats}=require('../dist/modules/web/voyage-diagrams');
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
done();
