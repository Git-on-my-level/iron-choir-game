#!/usr/bin/env node
// Small paired playtest. Record outcomes for comparison without freezing balance in CI.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { sourceHash, sha256 } = require('./fingerprint.cjs');
const { createWorld, step } = require('../dist/modules/core/simulation');
const { issue } = require('../dist/modules/core/permissions');
const { cost } = require('../dist/modules/core/content');
const { assertWorld } = require('../dist/modules/core/invariants');
const build = require('../dist/build.json');
assert.equal(sourceHash(), build.sourceHash, 'Run npm run build first');
assert.equal(sha256(fs.readFileSync(require.resolve('../PLAY.html'))), build.artifactHash);

function play(mode, seed, change) {
  const w = createWorld({ mode, seed });
  const fleet = team => w.ships.filter(s => s.team === team && !s.neutral);
  const costs = [0, 1].map(team => fleet(team).reduce((sum, s) => sum + cost(s.initial), 0));
  const ships = fleet(0).filter(s => mode === 'duel' || s.hull === 'needle').map(s => s.id);
  const order = change ? { type: 'mission', ships, mission: { kind: mode === 'duel' ? 'orbit' : 'engage' } } : null;
  if (order) {
    assert.ok(ships.length);
    const receipt = issue(w, 'player', order);
    assert.ok(receipt.ok && !receipt.rejected.length, JSON.stringify(receipt));
  }
  assertWorld(w);
  const limit = (w.objective?.deadline ?? 60) * 30;
  while (!w.ended && w.tick < limit) step(w, 1);
  assertWorld(w);
  return { mode, seed, visibility: w.visibility, costs, order, tick: w.tick, ended: w.ended,
    winner: w.winner, progress: w.objective?.progress, shots: w.metrics.shots,
    lastEvent: w.events.at(-1)?.text };
}

const runs = [];
for (const mode of ['duel', 'convoy', 'relay']) {
  for (const seed of [42, 17, 91]) {
    for (const change of [false, true]) runs.push(play(mode, seed, change));
  }
}
console.log(JSON.stringify({ build, runtime: process.version, harness: sha256(fs.readFileSync(__filename)), runs }, null, 2));
