'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('first-command');
const {buildMission, defaultEscorts, escortOptions, findFlagship, flagship, missions} = require('../dist/modules/core/first-command');
const {assertWorld} = require('../dist/modules/core/invariants');
const {cost, blueprint} = require('../dist/modules/core/content');
const {step} = require('../dist/modules/core/simulation');
const {damagePart, splitDisconnected, resolvePower} = require('../dist/modules/core/ships');
const mission = i => buildMission(i, flagship(), i === 4 ? defaultEscorts() : []);
const count = (s, kind) => s.parts.filter(p => p.kind === kind).length;

test('Five fresh, sensor-limited deployments retain one named flagship and start in committed states', () => {
    assert.equal(missions.length, 5);
    for (const [i, m] of missions.entries()) {
        const w = mission(i);
        assertWorld(w);
        assert.equal(w.tick, 0);
        assert.equal(w.seed, m.seed);
        assert.equal(w.visibility, 'sensors');
        assert.equal(w.ended, false);
        assert.equal(w.ships.filter(s => s.name === 'Resolute').length, 1);
        assert.equal(findFlagship(w).id, i === 1 ? 'b2' : 'b1');
        assert.equal(findFlagship(w).initial.name, 'Resolute');
        step(w, 3);
        assertWorld(w);
    }
});

test('Duel opens one on one against an armed opponent', () => {
    const w = mission(0);
    assert.deepEqual(w.ships.map(s => s.team), [0, 1]);
    assert(w.ships.every(s => s.cap.armed > 0));
});

test('Crossing uses an actual vault and escort order, losing the vault costs the mission', () => {
    const w = mission(1), o = w.objective;
    assert.equal(o.kind, 'extract');
    const carrier = w.ships.find(s => s.root === o.targetRoot);
    assert.equal(carrier.name, 'Pilgrim');
    assert(findFlagship(w).intents.some(i => i.mission?.kind === 'escort' && i.mission.target === carrier.id));
    const vault = carrier.parts.find(p => p.id === o.payloadId);
    assert.equal(vault.kind, 'cargo');
    damagePart(w, carrier, vault, vault.hp);
    splitDisconnected(w, carrier);
    resolvePower(carrier, 0);
    step(w, 1);
    assertWorld(w);
    assert.equal(w.winner, 1);
});

test('Broken Line removes actual hardware, keeps surviving capability and respects refits', () => {
    for (const weapon of ['railgun', 'beam', 'plasma']) {
        const bp = {...flagship(), weapon};
        const before = findFlagship(buildMission(0, bp, []));
        const w = buildMission(2, bp, []), after = findFlagship(w);
        assert.equal(count(after, weapon), count(before, weapon) - 1);
        assert.equal(count(after, 'engine'), count(before, 'engine') - 1);
        assert(after.cap.armed > 0 && after.cap.acceleration > 0);
        assert(w.ships.filter(s => s.team === 0).every(s => s.damageTaken > 0));
        assertWorld(w);
    }
});

test('The First Hunger fields a living, shieldless hunter with a brain and mandibles', () => {
    const hunter = mission(3).ships.find(s => s.team === 1);
    assert.equal(hunter.hull, 'gnath');
    assert(count(hunter, 'brain') > 0 && count(hunter, 'claw') > 0);
    assert(hunter.cap.shieldMax.every(n => n === 0));
});

test('Finale counts the flagship, accepts detached options and deploys in stable roster order', () => {
    const extras = defaultEscorts();
    assert(extras.reduce((sum, e) => sum + cost(e), cost(flagship())) <= missions[4].budget);
    const w = buildMission(4, flagship(), extras.reverse());
    assert.deepEqual(w.ships.filter(s => s.team === 0).map(s => s.name), ['Resolute', ...defaultEscorts().map(e => e.name)]);
    extras[0].name = 'renamed';
    assert(!defaultEscorts().some(e => e.name === 'renamed'));
    const expensive = escortOptions.slice(0, 4);
    const price = expensive.reduce((sum, e) => sum + cost(e), 0);
    assert(price <= missions[4].budget && price + cost(flagship()) > missions[4].budget);
    assert.throws(() => buildMission(4, flagship(), expensive), /budget/);
});

test('Reject invalid stages, non-flagships, unauthorized or repeated escorts and altered fittings', () => {
    for (const index of [-1, .5, 5, NaN]) assert.throws(() => mission(index));
    assert.throws(() => buildMission(0, blueprint('needle'), []));
    const option = escortOptions[0];
    assert.throws(() => buildMission(1, flagship(), [option]));
    for (const extras of [[option, option], [blueprint('needle')], [{...option, armor:.5}]])
        assert.throws(() => buildMission(4, flagship(), extras), /escort/);
});
done();
