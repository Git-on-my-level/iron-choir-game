'use strict';
const assert = require('node:assert/strict');
const {createWorld, step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {avoidTraffic} = require('../dist/modules/core/navigation');
const {test,done}=require('./harness.cjs')('arrival');
const {dist} = require('../dist/modules/core/math');

// An escort ahead of its anchor must still elicit braking. A speed request
// alone used to stack a starboard dodge for every member of the screen.
test('Escort spacing retains braking without stacking lateral dodges',()=>{
  const w = createWorld({mode: 'convoy', seed: 91});
  step(w, 1);
  const anchor = w.ships.find(s => s.root === w.objective.targetRoot);
  const escort = w.ships.find(s => s.currentMission.kind === 'escort' && s.currentMission.target === anchor.id);
  w.terrain = [];
  anchor.vx = anchor.vy = escort.vx = escort.vy = 0;
  escort.x = anchor.x + 420;
  escort.y = anchor.y;
  const steer = x => avoidTraffic(w, anchor, {x, y: 0}, [escort]).velocity;
  const paced = steer(150);
  assert(paced.x > 0 && paced.x < 150, 'pace the mobile screen');
  assert.equal(paced.y, 0, 'no sideways kick from requested acceleration');
  anchor.vx = 150;
  const closing = steer(0);
  assert(closing.x < 0 && closing.y < 0, 'brake and dodge existing closing momentum');
  anchor.vx = 0;
  escort.currentMission = {kind: 'hold'};
  assert(steer(150).y < 0, 'a held ally cannot be expected to yield');
  assertWorld(w);
});

// Controlled arrival, separate from stock combat. Keep the authored move
// and all five escorts. Move only the finish trigger beyond the route so
// extraction cannot end the run before we measure station keeping.
test('A convoy anchor settles at its waypoint under escort pressure',()=>{
  const w = createWorld({mode: 'convoy', seed: 91});
  const anchor = w.ships.find(s => s.root === w.objective.targetRoot);
  const point = w.objective.point;
  w.ships = w.ships.filter(s => s.team === anchor.team);
  w.terrain = [];
  w.objective.point = {x: point.x + 4000, y: point.y};
  assertWorld(w);
  step(w, 60 * 30);
  assert.equal(w.tick, 1800);
  assert.equal(w.ended, false);
  assert.deepEqual(anchor.currentMission.point, point);
  assert(dist(anchor, point) < 2, 'formation pressure must not displace a settled anchor');
  assert(Math.hypot(anchor.vx, anchor.vy) < 1, 'settle instead of passing through');
  assert.equal(w.metrics.friendlyFleetCollisionDamage || 0, 0);
  assertWorld(w);
});
done();
