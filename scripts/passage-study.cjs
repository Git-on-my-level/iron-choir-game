#!/usr/bin/env node
'use strict';
const {freshPassage,sail,dock,readiness,legs} = require('../dist/modules/core/passage');
const {step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {sourceHash,sha256} = require('./fingerprint.cjs');
const build = require('../dist/build.json');
if(build.sourceHash!==sourceHash())throw Error('Rebuild the current source first.');
const study={build,runtime:process.version,studyHash:sha256(require('node:fs').readFileSync(__filename)),
    method:'Stock captains without player orders. Carry victory checkpoints including plate wear. No damage injection.',
    limitSeconds:120,paths:[]};
for(const choices of [['railgun','broadside','torpedo'],['beam','scout','deck'],['beam','pulse','torpedo'],['railgun','broadside','deck']]) {
    const battles=[];
    let state=freshPassage();
    for(const choice of choices) {
        const start={...state,choice};
        const {world:w,lead}=sail(start);
        const fleet=w.ships.filter(s=>s.team===0).map(s=>s.name);
        assertWorld(w);
        while(!w.ended&&w.time<study.limitSeconds)step(w);
        assertWorld(w);
        battles.push({title:legs[start.index].title,seed:w.seed,tick:w.tick,seconds:w.time,choice,fleet,
            recoveredArmor:readiness(start),result:!w.ended?'simulation limit':w.winner===0?'victory':w.winner===1?'defeat':'draw',
            flagshipPrimaryShots:lead.combat?.primaryShots??0,launches:w.metrics.craftLaunched??0});
        if(w.winner!==0||!w.ended)break;
        state=dock(start,w,lead.root);
    }
    study.paths.push({choices,battles,completed:state.index===legs.length});
}
study.victories=study.paths.filter(path=>path.completed).length;
console.log(JSON.stringify(study,null,2));
if(study.victories<2)process.exitCode=1;
