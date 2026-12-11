'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('blackwake');
const {buildBlackwake, blackwakePositions, flagshipOperational} = require('../dist/modules/core/blackwake');
const {assertWorld} = require('../dist/modules/core/invariants');
const {setVisibility} = require('../dist/modules/core/observation');
const {issue, winningIntent} = require('../dist/modules/core/permissions');
const {ActionReview} = require('../dist/modules/core/action-review');
const {createWorld, disableSubsystem, step} = require('../dist/modules/core/simulation');
const {updateObjective} = require('../dist/modules/core/scenarios');

test('Blackwake deploys the same fleet and opposition on both approaches', () => {
    assert.throws(() => buildBlackwake('unknown'), /deployment/);
    const line = buildBlackwake('line'), flank = buildBlackwake('flank');
    assert.deepEqual(line.initialConfig, flank.initialConfig);
    assert.deepEqual(line.terrain, flank.terrain);
    assert.deepEqual(line.objective, flank.objective);
    assert.notDeepEqual(blackwakePositions('line'), blackwakePositions('flank'));
    for (const [plan, w] of [['line', line], ['flank', flank]]) {
        assertWorld(w);
        assert.equal(w.visibility, 'sensors');
        assert.equal(w.seed, 73);
        assert.equal(w.objective.kind, 'control');
        assert.equal(w.objective.duration, 30);
        assert.equal(w.objective.deadline, 120);
        const blue = w.ships.filter(s => s.team === 0);
        assert.deepEqual(blue.map(({name, x, y}) => ({name, x, y})), blackwakePositions(plan));
        assert.equal(blue.length, 4);
        assert(blue.every(s => !winningIntent(w, s, 'movement')));
        assert.equal(w.ships.filter(s => s.team === 1 && winningIntent(w, s, 'movement')).length, 3);
        // A fresh sensor pass should reveal exactly the same contacts, including uncertainty.
        const opening = w.contacts;
        setVisibility(w, 'sensors');
        assert.deepEqual(opening, w.contacts);
        step(w, 6);
        assertWorld(w);
    }
});

test('Control drains the other clock at half rate and stops during a contest', () => {
    // Isolate objective readings from combat by placing the ships at known stations.
    const w = buildBlackwake('line'), o = w.objective;
    Object.assign(w.ships[0], {x: -100, y: 0});
    o.progress[1] = 5;
    updateObjective(w);
    assert.deepEqual(o.progress, [1 / 30, 5 - 1 / 60]);
    Object.assign(w.ships.find(s => s.team === 1), {x: 100, y: 0});
    updateObjective(w);
    assert(o.contested);
    assert.deepEqual(o.progress, [1 / 30, 5 - 1 / 60]);
    w.time = o.deadline;
    w.tick = w.time * 30;
    updateObjective(w);
    assert.equal(w.winner, 1);
    assertWorld(w);
});

test('Resolute must retain connected propulsion and a weapon on its own body', () => {
    for (const kind of ['engine', 'weapons']) {
        const w = buildBlackwake('line');
        assert(flagshipOperational(w));
        disableSubsystem(w, 'b1', kind);
        assertWorld(w);
        assert(!flagshipOperational(w));
        assert(flagshipOperational(buildBlackwake('line')));
    }
});

test('A sandbox relay with no follow-up still ends at capture', () => {
    const w = createWorld({mode:'relay', seed:73});
    w.objective.progress[0] = w.objective.duration;
    updateObjective(w);
    assert.equal(w.objective.kind, 'control');
    assert.equal(w.winner, 0);
    assert(w.ended);
});

test('Rendezvous requires simultaneous powered roots, excluding sorties, duplicates and passive debris', () => {
    const w = buildBlackwake('line'), o = w.objective;
    const [lead, wing, other, scout] = w.ships;
    for (const s of w.ships) Object.assign(s, {x:0, y:900});
    o.progress[0] = o.duration;
    updateObjective(w);
    assert.equal(o.kind, 'rendezvous');
    assert.equal(o.arrived, 0);
    assert.equal(o.required, 2);
    assert.equal(o.deadline, 45);
    // Isolated eligibility fixture. Restore synthetic identity and power before auditing.
    const originalRoot = wing.root, {generation, stored} = other.cap;
    for (const s of w.ships) Object.assign(s, o.point);
    wing.root = lead.root;
    scout.sortie = {carrierRoot:lead.root, bayId:1, serial:1, home:lead.id};
    other.cap.generation = other.cap.stored = 0;
    updateObjective(w);
    assert.equal(o.arrived, 1);
    assert(!w.ended);
    lead.x = wing.x = 0;
    Object.assign(other.cap, {generation, stored});
    wing.root = originalRoot;
    updateObjective(w);
    assert.equal(o.arrived, 1);
    assert(!w.ended);
    delete scout.sortie;
    w.time = o.deadline;
    w.tick = w.time * 30;
    updateObjective(w);
    assert.equal(o.arrived, 2);
    assert.equal(w.winner, 0);
    assertWorld(w);
});

test('Western line loses hands-off, misses the rendezvous without new orders and wins with two returning ships', () => {
    for (const plan of ['hands-off', 'capture', 'return']) {
        const w = buildBlackwake('line'), o = w.objective, lead = w.ships[0];
        const log = new ActionReview(w, lead);
        function send(id) {
            const receipt = issue(w, 'player', {type:'mission', ships:[id], mission:{kind:'move', point:o.point}});
            assert.deepEqual(receipt.applied, [id]);
        }
        if (plan !== 'hands-off') send('b1');
        while (!w.ended && o.kind === 'control' && w.tick < 3600) {
            step(w);
            log.sample(w);
        }
        assertWorld(w);
        if (plan === 'hands-off') {
            assert.equal(w.winner, 1);
            assert.equal(log.finish(w).headline, 'Relay lost');
            continue;
        }
        assert.equal(w.ended, false);
        assert.equal(w.winner, null);
        assert.equal(o.kind, 'rendezvous');
        assert.equal(w.ships[0], lead);
        assert.equal(o.outcome, undefined);
        assert(o.progress[0] >= 30 - 1e-8);
        const control = [...o.progress], captured = w.tick;
        assert.equal(Math.round(o.deadline * 30), captured + 1350);
        if (plan === 'return') {
            send('b1');
            send('b2');
        }
        while (!w.ended && w.tick < captured + 1350) {
            step(w);
            log.sample(w);
        }
        assertWorld(w);
        assert(w.ended);
        assert.deepEqual(o.progress, control);
        const review = log.finish(w);
        assert(review.moments.some(m => m.time === captured / 30 && m.text.includes('Relay secured')));
        if (plan === 'return') {
            assert.equal(w.winner, 0);
            assert.equal(o.arrived, 2);
            assert(flagshipOperational(w));
            assert.equal(review.headline, 'Escort assembled');
        } else {
            assert.equal(w.tick, captured + 1350);
            assert.equal(w.winner, 1);
            assert.equal(review.headline, 'Rendezvous missed');
        }
    }
});
done();
