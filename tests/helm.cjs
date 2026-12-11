'use strict';
const assert = require('node:assert/strict');
const {pair, send, trial} = require('../scripts/helm-study.cjs');
const {step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {test, done} = require('./harness.cjs')('helm');
const measurements = {};

test('Orbit sweeps the contact in either direction while keeping the bow toward it', () => {
    const engage = measurements.engage = trial({kind:'engage'}).samples.at(-1);
    assert(Math.abs(engage.sweepDeg) < 5);
    for (const side of [1,-1]) {
        const orbit = measurements['orbit'+side] = trial({kind:'orbit', side}).samples.at(-1);
        assert.equal(orbit.tick, 300);
        assert(-orbit.sweepDeg * side > 60);
        assert(Math.abs(orbit.targetFromBowDeg) < 25);
        assert(orbit.distance < engage.distance - 100);
    }
});

test('Broadside begins turning outside the firing envelope and holds the selected beam', () => {
    for (const side of [1,-1]) {
        const samples = trial({kind:'broadside', side}).samples;
        const early = samples[1], late = measurements['broadside'+side] = samples.at(-1);
        assert(early.distance > early.requestedRange * 1.4);
        assert(early.targetFromBowDeg * side > 12);
        assert.equal(late.tick, 300);
        assert(Math.abs(late.targetFromBowDeg - side * 90) < 5);
        assert(Math.abs(late.sweepDeg) < 5);
        assert(Math.abs(late.distance - late.requestedRange) < 50);
    }
});

test('Explicit range takes precedence over Orbit and Broadside defaults', () => {
    const ranges = ['engage','orbit','broadside'].map(kind => {
        const {w, ship} = pair();
        send(w,'player',{type:'mission', ships:[ship.id], mission:{kind,range:775}});
        step(w, 1);
        return ship.navigation.desiredRange;
    });
    assert(ranges[0] >= 775);
    assert.deepEqual(ranges, Array(3).fill(ranges[0]));
});

test('Neither maneuver can override zero engine power or invent motion', () => {
    for (const kind of ['orbit','broadside']) {
        const {w, ship} = pair();
        const pose = () => [ship.x, ship.y, ship.angle];
        const start = pose(), ships = [ship.id];
        send(w,'player',{type:'power', ships, power:{engines:0,weapons:.5,shields:.5}});
        send(w,'player',{type:'mission', ships, mission:{kind}});
        step(w,120);
        assertWorld(w);
        assert.equal(ship.currentMission.kind, kind);
        assert.equal(ship.power.engines, 0);
        assert.equal(ship.cap.acceleration, 0);
        assert.equal(ship.cap.turn, 0);
        assert.deepEqual(pose(), start);
    }
});
done(measurements);
