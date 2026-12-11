'use strict';
/** Optional deterministic dogfood rollouts; never part of the pre-push timing budget. */
const fs = require('node:fs'), os = require('node:os');
const { createWorld, step } = require('../dist/modules/core/simulation');
const report = {
  build: JSON.parse(fs.readFileSync('dist/build.json')), runtime: process.version,
  cpu: os.cpus()[0]?.model, wallLimitMs: 150000,
  note: 'Headless fixed-step CPU and stock-scenario observations, not rendered FPS or balanced-cost trials. Terminal snapshots are included even on wall-time truncation.', runs: []
};
const modes = process.argv.slice(2);
function numberEnv(key, fallback, min, max) {
  const value = Number(process.env[key] ?? fallback);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < min || value > max)
    throw new Error(`${key} must be an integer in [${min}, ${max}]`);
  return value;
}
const jobs = modes.length ? modes.map(mode => ({
  mode, seed: numberEnv('IC_BENCH_SEED', 42, 0, 2147483647),
  seconds: numberEnv('IC_BENCH_SECONDS', mode === 'salvage' ? 260 : 120, 1, 3600)
})) : [
  { mode: 'alienfleet', seed: 42, seconds: 120 },
  { mode: 'alienfleet', seed: 17, seconds: 120 },
  { mode: 'salvage', seed: 42, seconds: 260 },
  { mode: 'reactorrun', seed: 42, seconds: 120 },
  { mode: 'endless', seed: 42, seconds: 120 }
];
const copy = value => JSON.parse(JSON.stringify(value));
for (const job of jobs) {
  const w = createWorld({ mode: job.mode, seed: job.seed });
  const start = performance.now(), times = [], samples = [], events = [], seen = new Set();
  let truncated = false;
  const base = { ...job, initialBodies: w.ships.length,
    initialParts: w.ships.reduce((n, s) => n + s.parts.length, 0),
    initialReserve: w.ships.reduce((n, s) => n + (s.cap.reserveCraft || 0), 0) };
  const track = s => job.mode === 'alienfleet' ? ['seraph', 'dominion'].includes(s.hull)
    : job.mode === 'salvage' ? true : s.hull === 'umbra' || s.hull === 'eidolon';
  const snapshot = () => copy({
    time: w.time, metrics: w.metrics, bodies: w.ships.length,
    launchedAlive: w.ships.filter(s => s.sortie && s.cap.armed > 0).length,
    ships: w.ships.filter(track).map(s => ({
      id: s.id, root: s.root, name: s.name, x: s.x, y: s.y, vx: s.vx, vy: s.vy,
      angle: s.angle, trace: s.trace, nav: s.navigation, combat: s.combat,
      push: s.pushPlan, force: s.grapple?.force, health: s.cap.integrity,
      armed: s.cap.armed, stock: s.cap.reserveCraft, flight: s.flight,
      core: s.parts.filter(p => p.kind === 'reactor')
        .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
        .slice(0, 1).map(p => ({ hp: p.hp, max: p.maxHp })), aim: s.aim
    }))
  });
  const collectEvents = () => {
    for (const e of w.events) if (!seen.has(e.seq)) {
      seen.add(e.seq);
      if (/ballistic|acquir|sortie|reactor|core|breach/i.test(e.text)) events.push(copy(e));
    }
  };
  for (let second = 0; second <= job.seconds; second++) {
    collectEvents();
    if (second % 10 === 0 || w.ended || second === job.seconds) samples.push(snapshot());
    if (w.ended || second === job.seconds) break;
    for (let tick = 0; tick < 30; tick++) {
      const t = performance.now(); step(w); times.push(performance.now() - t);
    }
    if (performance.now() - start > report.wallLimitMs) { truncated = true; break; }
  }
  collectEvents();
  if (!samples.length || Math.abs(samples.at(-1).time - w.time) > 1e-5) samples.push(snapshot());
  const sorted = times.slice().sort((a, b) => a - b), tail = times.slice(-900).sort((a, b) => a - b);
  const p95 = xs => xs[Math.min(xs.length - 1, Math.floor(xs.length * .95))] || 0;
  const row = { ...base, time: w.time, ended: w.ended, winner: w.winner, truncated,
    wallMs: performance.now() - start, meanMs: times.reduce((a, b) => a + b, 0) / Math.max(1, times.length),
    p95: p95(sorted), tailP95: p95(tail), metrics: w.metrics, samples, events };
  report.runs.push(row);
  console.log(job.mode, job.seed, 'time', w.time.toFixed(1), 'wall', Math.round(row.wallMs), 'ms',
    'p95', row.p95.toFixed(2), 'bodies', w.ships.length, 'launched', w.metrics.craftLaunched,
    'released', w.metrics.wreckReleases, 'impact', w.metrics.debrisStationDamage, 'truncated', truncated);
  fs.writeFileSync('test-results/tactics-rollouts.json', JSON.stringify(report, null, 2) + '\n');
}
