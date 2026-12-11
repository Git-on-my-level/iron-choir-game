#!/usr/bin/env node
'use strict';
// Run after building. Use individual move orders at deployment and at the relay handoff.
const fs = require('node:fs');
const {sourceHash, sha256} = require('./fingerprint.cjs');
const build = require('../dist/build.json');
const {buildBlackwake, flagshipOperational} = require('../dist/modules/core/blackwake');
const {issue} = require('../dist/modules/core/permissions');
const {assertWorld} = require('../dist/modules/core/invariants');
const {step} = require('../dist/modules/core/simulation');
if (build.sourceHash !== sourceHash()) throw Error('Build the current source before running the study.');

function trial(plan, ships, returning = []) {
    const w = buildBlackwake(plan), o = w.objective;
    const orders = [];
    function move(ids) {
        for (const id of ids) {
            const order = {type:'mission', ships:[id], mission:{kind:'move', point:{...o.point}}};
            const receipt = issue(w, 'player', order);
            if (!receipt.ok || receipt.applied.length !== 1) throw Error(receipt.message);
            orders.push({tick:w.tick, order});
        }
    }
    move(ships);
    const fleet = w.ships.filter(s => s.team === 0);
    const peak = [0, 0];
    let contestedTicks = 0, audits = 0, firstContestTick, captureTick;
    assertWorld(w);
    audits++;
    while (!w.ended && w.tick < Math.round(o.deadline * 30)) {
        step(w);
        if (captureTick === undefined && o.kind === 'rendezvous') {
            captureTick = w.tick;
            if (!w.ended) move(returning);
        }
        if (o.contested) {
            contestedTicks++;
            firstContestTick ??= w.tick;
        }
        for (const team of [0, 1]) peak[team] = Math.max(peak[team], o.progress[team]);
        if (w.tick % 30 === 0 || w.tick === captureTick || w.ended) {
            assertWorld(w);
            audits++;
        }
    }
    return {
        plan, seed:w.seed, orders, tick:w.tick, seconds:w.time, audits, firstContestTick, contestedTicks,
        captureTick, arrived:o.arrived, required:o.required, deadline:o.deadline,
        peak, final:o.progress, ended:w.ended, winner:w.winner,
        result:!w.ended ? 'incomplete' : w.winner === 0 ? 'escort assembled'
            : o.kind === 'rendezvous' ? 'rendezvous missed' : o.progress[1] >= o.duration - 1e-8 ? 'relay lost' : 'relay timeout',
        flagshipOperational:flagshipOperational(w), shots:w.metrics.shots, hits:w.metrics.hits,
        originalBodies:fleet.map(s => ({id:s.id, name:s.initial.name, guns:s.cap.armed, engines:s.cap.engines, reason:s.trace}))
    };
}

const study = {
    build, runtime:process.version, studyHash:sha256(fs.readFileSync(__filename)),
    method:'Fixed seed. Individual moves to the objective center at tick zero and, where specified, at relay capture. Other ships under captain control. Progress arrays show blue then red, in seconds. No lab interventions.',
    runs:[
        trial('line', []), trial('flank', []),
        trial('line', ['b2', 'b4']), trial('flank', ['b2', 'b4'], ['b2', 'b4']),
        // Compare the original retreat to sending a reserve when Wisp can no longer make the run.
        trial('flank', ['b2', 'b4'], ['b2', 'b3']),
        trial('line', ['b1']), trial('line', ['b1'], ['b1', 'b2']),
        trial('line', ['b1', 'b2', 'b3', 'b4'])
    ]
};
process.stdout.write(JSON.stringify(study, null, 2) + '\n');
if (study.runs.some(r => !r.ended)) process.exitCode = 1;
