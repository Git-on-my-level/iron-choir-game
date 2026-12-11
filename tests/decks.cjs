'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('decks');
const {fixture, departure, blocked} = require('../scripts/decks-study.cjs')();
const {step, planCaptain} = require('../dist/modules/core/simulation');
const {issue} = require('../dist/modules/core/permissions');
const {makeShip} = require('../dist/modules/core/ships');
const {blueprint} = require('../dist/modules/core/content');
const {inLaunchLane} = require('../dist/modules/core/traffic');
const {updateCarriers, departureMotion} = require('../dist/modules/core/carriers');
const {assertWorld} = require('../dist/modules/core/invariants');

test('Clear spawns cannot spend stock into rocks farther down each gallery', () => {
    const result = blocked();
    assert.equal(result.launched, 0);
    assert.equal(result.remaining, result.stock);
    assert.match(result.reason, /obstructed/);
});

test('A parked friend blocks just its own lane and the freed deck retries once', () => {
    const {w, home} = fixture();
    const bay = home.parts.find(p=>p.deck);
    const {launchOffset:a, exitOffset:b} = bay.deck;
    const parked = makeShip(blueprint('needle'),'b2',0,bay.x+(a.x+b.x)/2,bay.y+(a.y+b.y)/2);
    w.ships.push(parked);
    const stock = home.cap.reserveCraft;
    step(w);
    assert.equal(home.cap.reserveCraft, stock-2);
    assert.equal(bay.deck.serial, 0);
    parked.y += 4000;
    step(w, 15);
    assert.equal(home.cap.reserveCraft, stock-3);
    assert.equal(bay.deck.serial, 1);
    assertWorld(w);
});

test('Rotating ports transfer local tangent speed and pilots track deck-relative speed', () => {
    const {w, home} = fixture();
    home.omega = .025;
    w.tick = 1;
    w.time = 1/30;
    updateCarriers(w, 1/30);
    const wing = w.ships.filter(c=>c.sortie);
    assert.equal(wing.length, 3);
    for (const craft of wing) {
        const vx = home.vx-home.omega*(craft.y-home.y);
        const vy = home.vy+home.omega*(craft.x-home.x);
        assert(Math.abs(craft.vx-vx-12)<1e-6 && Math.abs(craft.vy-vy)<1e-6);
        const {velocity} = departureMotion(w, craft, home);
        assert(Math.abs(velocity.x-vx-150)<1e-6 && Math.abs(velocity.y-vy)<1e-6);
        assert(Math.hypot(velocity.x, velocity.y) <= craft.cap.maxSpeed);
    }
    assertWorld(w);
});

test('A player movement order takes the pilot out of coordinated departure traffic', () => {
    const {w, home} = fixture();
    step(w);
    const craft = w.ships.find(c=>c.sortie);
    assert(inLaunchLane(w, home, craft));
    const order = {type:'mission', ships:[craft.id], mission:{kind:'hold',point:{x:craft.x,y:craft.y}}};
    assert(issue(w,'player',order).ok);
    assert(!inLaunchLane(w, home, craft));
    planCaptain(w, craft);
    assert.equal(craft.currentMission.kind, 'hold');
    assert.deepEqual(craft.desired, order.mission.point);
});

for (const y of [0,5000,-5000]) test('Moving deck clears three intact pilots toward (5000, '+y+')', () => {
    const result = departure(y);
    assert.equal(result.tick, 450);
    assert.equal(result.launched, 3);
    assert.equal(Object.keys(result.exits).length, 3);
    assert.equal(result.friendlyDamage, 0);
    assert.equal(result.damaged, 0);
    assert(result.samples.every(s=>s.vx>0), 'carrier reversed or stalled');
    assert(result.samples.at(-1).x>600);
});
done();
