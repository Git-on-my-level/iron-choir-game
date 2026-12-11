#!/usr/bin/env node
'use strict';
// Run after building. Emit data to stdout so the caller can retain a dated study.
const {missions, escortOptions, findFlagship} = require('../dist/modules/core/first-command');
const {newExpedition, deploy, advance, fleetCost, readiness, finalStage} = require('../dist/modules/core/expedition');
const {step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {sourceHash, sha256} = require('./fingerprint.cjs');
const fs = require('node:fs');
const build = require('../dist/build.json');
if (build.sourceHash !== sourceHash()) throw Error('Build the current source before running the study.');
const limit = 120;
const study = {
    build, runtime:process.version, studyHash:sha256(fs.readFileSync(__filename)),
    method:'Stock captains, no orders or repair kits. Carry armor wear across wins. Retry the same finale checkpoint with Kestrel added.',
    limitSeconds:limit, runs:[]
};

function sortie(state) {
    const w = deploy(state);
    const lead = findFlagship(w);
    const hunter = w.ships.find(s => s.hull === 'gnath');
    const start = performance.now();
    let audits = 0;
    for (;;) {
        assertWorld(w);
        audits++;
        if (w.ended || w.time >= limit) break;
        for (let tick=0; tick<30 && !w.ended; tick++) step(w);
    }
    const record = {
        mission:missions[state.index].title, seed:w.seed, tick:w.tick, seconds:w.time, audits,
        ended:w.ended, result:!w.ended ? 'simulation limit' : w.winner === 0 ? 'victory' : w.winner === 1 ? 'defeat' : 'draw',
        startArmorPercent:readiness(state), flagshipGuns:lead.cap.armed,
        escorts:state.index === finalStage ? state.escorts.map(i => escortOptions[i].name) : undefined,
        fittedCost:state.index === finalStage ? fleetCost(state) : undefined,
        hunterAttacks:hunter && (hunter.combat?.primaryShots ?? 0),
        metrics:w.metrics, elapsedMs:Math.round(performance.now()-start)
    };
    study.runs.push(record);
    if (w.ended && w.winner === 0) return advance(state, w, lead.root);
}

let state = newExpedition();
while (state && state.index < finalStage) state = sortie(state);
if (state) {
    sortie(state);
    const torpedo = escortOptions.findIndex(bp => bp.name === 'Kestrel');
    state = sortie({...state, escorts:[...new Set([...state.escorts, torpedo])]});
}
study.completed = state?.index === missions.length;
process.stdout.write(JSON.stringify(study, null, 2) + '\n');
if (!study.completed || study.runs.some(r => !r.ended)) process.exitCode = 1;
