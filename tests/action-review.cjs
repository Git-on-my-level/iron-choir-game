'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('action-review');
const {ActionReview} = require('../dist/modules/core/action-review');
const {createWorld, disableSubsystem, step} = require('../dist/modules/core/simulation');
const {issue} = require('../dist/modules/core/permissions');
const {updateObjective} = require('../dist/modules/core/scenarios');
const {assertWorld} = require('../dist/modules/core/invariants');
const world = mode => createWorld({mode, seed:42});
const leader = w => w.ships.find(s => s.team === 0);
const text = r => r.moments.map(m => m.text).join(' ');
function at(w, time) {w.time = time; w.tick = time * 30;}

test('Disarmament ends a duel without counting the powered hull as destroyed', () => {
    const w = world('duel'), s = leader(w), log = new ActionReview(w,s);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}}).ok);
    disableSubsystem(w,s.id,'weapons');
    for (let i = 0; i < 10 && !w.ended; i++) {step(w,30); log.sample(w);}
    assertWorld(w);
    assert(w.ended);
    const r = log.finish(w);
    assert.equal(r.headline,'Defeat');
    assert.match(text(r), /no connected weapons/);
    assert.equal(r.surviving,1);
    assert.deepEqual(log.finish(w),r);
});

test('Short draw, empty weapon slider and hidden opponents do not invent a loss', () => {
    const w = world('duel'), s = leader(w);
    w.ships = [s, new Proxy({team:1},{get(target,key) {
        assert.equal(key,'team','read live opponent data');
        return target.team;
    }})];
    const log = new ActionReview(w,s);
    s.power.weapons = 0;
    s.cap.firepower = 0;
    w.ended = true;
    w.winner = null;
    const r = log.finish(w);
    assert.equal(r.headline,'Draw');
    assert.equal(r.moments.length,2);
    assert.doesNotMatch(text(r),/no connected weapons/);
});

test('A split root counts once, even when only a fragment has active systems', () => {
    const w = world('duel'), s = leader(w), log = new ActionReview(w,s);
    const fragment = {...s,id:'piece'};
    w.ships.push(fragment, {...s,id:'wing',root:'wing',sortie:{carrierRoot:s.root}});
    s.parts = [];
    w.ended = true;
    w.winner = 0;
    const r = log.finish(w);
    assert.equal(r.deployed,1);
    assert.equal(r.surviving,1);
    assert.equal(r.headline,'Victory');
    assert.doesNotMatch(text(r),/silent/);
});

test('The vault travels on its actual fragment, including a reversal before extraction', () => {
    const w = world('convoy'), s = leader(w), log = new ActionReview(w,s), o = w.objective;
    const cargo = s.parts.find(p => p.id === o.payloadId);
    s.parts = s.parts.filter(p => p !== cargo);
    const piece = {...s,id:'vault',parts:[cargo],x:o.point.x - 800,y:o.point.y};
    w.ships.push(piece);
    at(w,10); log.sample(w);
    piece.x -= 250;
    at(w,20); log.sample(w);
    piece.x = o.point.x;
    at(w,30); updateObjective(w);
    const r = log.finish(w);
    assert.equal(r.headline,'Cargo extracted');
    assert.match(text(r),/half the distance/);
    assert.match(text(r),/farther from extraction/);
    assert.deepEqual(r.moments.map(m => m.time),[10,10,20,30]);
});

test('Cargo destruction and an intact vault at timeout have distinct outcomes', () => {
    for (const destroyed of [true,false]) {
        const w = world('convoy'), s = leader(w), log = new ActionReview(w,s);
        if (destroyed) disableSubsystem(w,s.id,'cargo');
        at(w,w.objective.deadline);
        updateObjective(w);
        assert.equal(log.finish(w).headline,destroyed ? 'Cargo destroyed' : 'Extraction missed');
    }
});

test('Relay control, opposing control and deadline are separate results', () => {
    for (const [winner,headline] of [[0,'Relay secured'],[1,'Relay lost'],[null,'Relay timed out']]) {
        const w = world('relay'), log = new ActionReview(w,leader(w)), o = w.objective;
        at(w,1); o.contested = true; log.sample(w);
        if (winner !== null) o.progress[winner] = o.duration;
        at(w,o.deadline); updateObjective(w);
        const r = log.finish(w);
        assert.equal(r.headline,headline);
        assert.match(text(r),/contested/);
    }
});

test('Loss of a powered brain is reported without claiming the hull vanished', () => {
    const w = world('ebbandrend'), s = w.ships.find(s => s.team === 0 && s.cap.brains);
    assert(s);
    const log = new ActionReview(w,s);
    disableSubsystem(w,s.id,'brain');
    w.ended = true; w.winner = 1;
    assert.match(text(log.finish(w)),/neural control/);
});
done();
