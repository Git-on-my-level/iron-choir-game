'use strict';
const assert = require('node:assert/strict');
const {test,done} = require('./harness.cjs')('wing-relief');
const {fixture} = require('../scripts/decks-study.cjs')();
const {step} = require('../dist/modules/core/simulation');
const {damagePart,splitDisconnected,resolvePower} = require('../dist/modules/core/ships');
const {usefulSortie,wingRepresentatives,updateCarriers} = require('../dist/modules/core/carriers');
const {assertWorld} = require('../dist/modules/core/invariants');

function launch() {
    const {w,home}=fixture();
    const bay=home.parts.find(p=>p.deck);
    bay.deck.activeLimit=1;
    step(w);
    const craft=w.ships.find(c=>c.sortie?.bayId===bay.id);
    assert(craft&&usefulSortie(craft));
    // Leave a clear lane and a fully cycled reserve so only the slot can block it.
    craft.y+=2000;
    bay.deck.progress=bay.deck.cycle;
    home.scrambleUntil=90;
    w.tick=16;w.time=w.tick/30;
    for(const p of home.parts)if(p.deck&&p!==bay)p.deck.progress=0;
    return {w,home,bay,craft};
}

for(const kind of ['engine','thruster'])test('Loss of the last '+kind+' frees one berth and spends one reserve',()=>{
    const {w,home,bay,craft}=launch(),stock=bay.deck.stock;
    for(const p of craft.parts.filter(p=>p.kind===kind))damagePart(w,craft,p,p.hp+10);
    splitDisconnected(w,craft);
    resolvePower(craft,0);
    assert(craft.cap.armed&&craft.cap.generation,'armed hulk must survive the fixture');
    assert(!usefulSortie(craft));
    updateCarriers(w,1/30);
    assert.equal(home.flight.stranded,1);
    assert.equal(bay.deck.stock,stock-1);
    assert.equal(bay.deck.serial,2);
    assert.equal(wingRepresentatives(w.ships).filter(s=>s.sortie.bayId===bay.id).length,1);
    assert(w.ships.includes(craft)&&craft.parts.length,'the drifting hull remains physical');
    assertWorld(w);
});

test('Withholding drive power or waiting to reload never frees a second berth',()=>{
    const {w,home,bay,craft}=launch(),stock=bay.deck.stock;
    craft.power.engines=0;
    for(const p of craft.parts)p.cooldown=90;
    resolvePower(craft,0);
    assert.equal(craft.cap.acceleration,0);
    assert(usefulSortie(craft));
    updateCarriers(w,1/30);
    assert.equal(home.flight.stranded??0,0);
    assert.equal(bay.deck.stock,stock);
    assert.equal(bay.deck.serial,1);
    assertWorld(w);
});
done();
