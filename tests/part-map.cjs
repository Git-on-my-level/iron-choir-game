'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('part-map');
const {partGroups,partMap}=require('../dist/modules/web/part-map');
const {diagram,sectionDiagram}=require('../dist/modules/web/voyage-diagrams');
const {makeShip}=require('../dist/modules/core/ships');
const {starters,fit,upgrades}=require('../dist/modules/core/voyage-fits');

const build=b=>makeShip(b,'b1',0,0,0);
const tern=starters.find(s=>s.id==='tern').fleet[0];
const refit=id=>fit('pilot',[tern],upgrades.find(u=>u.id===id))[0];
const count=(groups,kind,change)=>groups.filter(g=>g.change===change&&g.parts[0].kind===kind)
    .reduce((n,g)=>n+g.parts.length,0);

test('Every starter exposes its physical layout and each part once, including mixed-size plates',()=>{
    let packed=0;
    for(const b of starters.flatMap(s=>s.fleet)){
        const ship=build(b),html=partMap(b);
        assert(html.includes(diagram(b,true)),b.name);
        assert(!html.includes('data-plan='),b.name);
        assert.doesNotMatch(html,/NaN|Infinity|undefined/);
        const points=[...html.matchAll(/<path data-part="(\d+)"[^>]* d="([^"]+)"/g)];
        const paths=new Map(points.map(m=>[Number(m[1]),m[2]]));
        assert.equal(points.length,ship.parts.length);
        for(const p of ship.parts){
            const path=paths.get(p.id);
            assert(path.startsWith('M'+p.gx*10+' '+p.gy*10),b.name);
            if((p.spanX??1)>1||(p.spanY??1)>1){
                packed++;
                assert(path.includes('h'+10*p.spanX+'v'+10*p.spanY+'h-'));
            }
        }
    }
    assert(packed>0);
});

test('Fire curtain identifies both replacement slots and preserves the fitted rail battery',()=>{
    const next=refit('flak'),before=build(tern),after=build(next);
    const old=partGroups(before,after,true),fresh=partGroups(after,before);
    assert.equal(count(old,'shield','Removed'),4);
    assert.equal(count(old,'repair','Removed'),1);
    assert.equal(count(fresh,'flak','Added'),4);
    assert.equal(count(fresh,'firecontrol','Added'),1);
    for(const g of [old,fresh])assert.equal(count(g,'railgun','Shared'),4);
    const html=partMap(next,tern);
    assert(html.includes('data-plan="before" aria-pressed="false"'));
    assert(html.includes('data-plan="after" aria-pressed="true"'));
    assert(html.includes('Removed · 4 × Shield emitter'));
    assert(html.includes('Added · 1 × Fire-control computer'));
    assert(html.includes('Shared · 4 × Rail battery'));
    assert(html.includes(diagram(tern,true))&&html.includes(diagram(next,true)));
});

test('Relocating a bank, changing its caliber and installing another barrel are distinct',()=>{
    const original=build(tern);
    const broad=partGroups(build({...tern,batteryLayout:'broadside'}),original);
    assert.equal(count(broad,'railgun','Moved'),4);
    assert.equal(count(broad,'railgun','Added'),2);
    const pair=partGroups(build({...tern,mods:['caliber','vector']}),original);
    assert.equal(count(pair,'railgun','Changed'),4);
    assert.equal(count(pair,'railgun','Added'),1);
    assert.equal(count(pair,'engine','Changed'),3);
    const deck=partGroups(build({...starters.find(s=>s.id==='votive').fleet[0],weapon:'beam'}));
    const beams=deck.filter(g=>g.parts[0].kind==='beam');
    assert.equal(beams.length,2);
    assert.notEqual(beams[0].name,beams[1].name);
});

test('Changing the wing mix and spending either reserve updates each physical deck',()=>{
    const b=starters.find(s=>s.id==='votive').fleet[0],old=build(b),mixed=build({...b,wingMix:2});
    const decks=mixed.parts.filter(p=>p.deck);
    assert(decks.length>0);
    assert.equal(count(partGroups(mixed,old),'hangar','Changed'),decks.length);
    assert.match(partMap(mixed,old),/6 fighters · 4 bombers/);
    const other=build({...b,wingMix:2});
    decks[0].deck.bombers--;
    assert.equal(count(partGroups(mixed,other),'hangar','Changed'),1);
    assert.match(partMap(mixed),/7 fighters · 3 bombers/);
    decks[0].deck.stock--;
    assert.match(partMap(mixed),/6 fighters · 3 bombers/);
});

test('Live sections omit lost material without polluting plans or interpolating player text',()=>{
    const live=build(tern),original=diagram(tern,true);
    const dead=live.parts.find(p=>p.kind==='railgun');
    dead.hp=0;
    const html=partMap(live,tern);
    const current=html.split('data-side="before"')[0];
    assert(!current.includes('data-part="'+dead.id+'"'));
    assert(current.includes('Shared · 3 × Rail battery'));
    assert(html.includes('Removed · 1 × Rail battery'));
    assert.notEqual(sectionDiagram(live).svg,original);
    assert.equal(diagram(tern,true),original);
    assert.equal(dead.hp,0);
    assert.doesNotMatch(partMap({...tern,name:'<script>bad()</script>'}),/<script|bad\(\)/);
    live.parts=[];
    assert.match(partMap(live),/No surviving parts/);
    assert.doesNotMatch(partMap(live),/NaN|Infinity/);
});

done();
