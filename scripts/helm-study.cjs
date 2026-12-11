#!/usr/bin/env node
'use strict';
// Paired helm trials. Measure the simulated ships, not requested waypoints.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createWorld, step} = require('../dist/modules/core/simulation');
const {blueprint} = require('../dist/modules/core/content');
const {issue} = require('../dist/modules/core/permissions');
const {refreshSensors} = require('../dist/modules/core/observation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {dist, normAngle} = require('../dist/modules/core/math');
const {sourceHash, sha256} = require('./fingerprint.cjs');

function send(w, actor, order) {
    const receipt = issue(w, actor, order);
    assert(receipt.ok && !receipt.rejected.length, JSON.stringify(receipt));
}
function pair(controlled = true) {
    const blue = [{blueprint:blueprint('cormorant'), count:1}];
    const red = [{blueprint:blueprint('lancer', {weapon:'plasma', armor:.85}), count:1}];
    const w = createWorld({mode:'custom', seed:42, blue, red});
    const [ship, target] = w.ships;
    if (controlled) {
        for (const s of w.ships) {
            s.vx = s.vy = s.omega = 0;
            for (const p of s.parts) p.cooldown = 10000;
        }
        send(w, 'opponent', {type:'mission', ships:[target.id], mission:{kind:'hold'}});
        refreshSensors(w);
    }
    return {w, ship, target};
}

function trial(mission, controlled = true) {
    const {w, ship, target} = pair(controlled);
    const bearing = () => Math.atan2(target.y-ship.y, target.x-ship.x);
    const degrees = r => normAngle(r)*180/Math.PI;
    const start = bearing();
    const order = {type:'mission', ships:[ship.id], mission};
    send(w, 'player', order);
    const samples = [];
    function sample() {
        assertWorld(w);
        samples.push({
            tick:w.tick, x:ship.x, y:ship.y, distance:dist(ship,target),
            sweepDeg:degrees(bearing()-start), targetFromBowDeg:degrees(bearing()-ship.angle),
            acceleration:ship.cap.acceleration, turn:ship.cap.turn, shots:ship.combat?.primaryShots ?? 0,
            trace:ship.trace, requestedRange:ship.navigation.desiredRange
        });
    }
    sample();
    while (w.tick < 300 && !w.ended) {
        step(w);
        if (w.tick % 60 === 0 || w.ended) sample();
    }
    return {seed:w.seed, controlled, order, tick:w.tick, ended:w.ended, winner:w.winner, samples};
}
module.exports = {pair, send, trial};
if (require.main === module) {
    const build = require('../dist/build.json');
    assert.equal(build.sourceHash, sourceHash(), 'Run npm run build first');
    assert.equal(build.artifactHash, sha256(fs.readFileSync(require.resolve('../PLAY.html'))));
    const runs = [];
    for (const controlled of [true,false]) {
        for (const mission of [{kind:'engage'}, {kind:'orbit'}, {kind:'orbit',side:-1},
            {kind:'broadside'}, {kind:'broadside',side:-1}, {kind:'broadside',side:1}]) {
            runs.push(trial(mission, controlled));
        }
    }
    console.log(JSON.stringify({build, runtime:process.version, harness:sha256(fs.readFileSync(__filename)),
        method:'Seed 42 custom Cormorant vs plasma Lancer, 10 seconds or outcome. Controlled trials zero initial velocities, defer all shots and order the opponent to hold. Live trials change only the player mission. Angles are signed clockwise in screen coordinates. Sweep measures the change in line of sight since tick 0.',
        runs}, null, 2));
}
