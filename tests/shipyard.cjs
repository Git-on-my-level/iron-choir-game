'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {test, done} = require('./harness.cjs')('shipyard');
const {run, materialize} = require('../scripts/shipyard.cjs');
const {validateScenario, validateBlueprint} = require('../dist/modules/core/validation');
const {createWorld, step} = require('../dist/modules/core/simulation');
const {makeShip} = require('../dist/modules/core/ships');
const C = require('../dist/modules/core/content');
const courier = path.resolve(__dirname, '../examples/shipyard/courier.json');
const warden = path.resolve(__dirname, '../examples/shipyard/warden.json');
const cli = (args, input) => spawnSync(process.execPath,
    [path.resolve(__dirname, '../scripts/shipyard.cjs'), ...args], {input, encoding: 'utf8', timeout: 10000});

test('Catalog exposes every stock hull and authored fitting as a usable blueprint', () => {
    const c = run(['catalog']);
    assert.deepEqual(c.choices.hull, Object.keys(C.HULLS));
    assert.deepEqual(c.choices.weapon, Object.keys(C.WEAPONS));
    assert.deepEqual(c.choices.utility, Object.keys(C.UTILITIES));
    for (const id of c.choices.hull) {
        const bp = run(['blueprint', id]);
        assert.deepEqual(bp, c.details.hull[id].stock);
        assert.equal(C.cost(bp), c.details.hull[id].stockCost);
    }
    for (const preset of c.presets) assert.deepEqual(materialize(preset.blueprint), validateBlueprint(preset.blueprint));
});

test('Strict recipe rejects unknown fields, coercion and silently overridden living defenses', () => {
    for (const patch of [
        {armor: '1'}, {reactor: 2.01}, {shieldRadius: null}, {armorLayers: 1.1},
        {reactorType: ['fusion']}, {utility: ['scanner']}, {weapon: 'constructor'},
        {doctrine: '__proto__'}, {hull: ['needle']}, {name: ''}, {redundancy: 1},
        {armour: 2}, {hull: 'gnath', defense: 'shield'}, {hull: 'gnath', defense: 'typo'},
        JSON.parse('{"__proto__":{"armor":2}}')
    ]) assert.throws(() => materialize({hull: 'needle', ...patch}), Error, JSON.stringify(patch));
    for (const v of [null, [], 'needle', {}, {hull: 'unknown'}]) assert.throws(() => materialize(v));
    assert.equal(materialize({hull: 'gnath'}).defense, 'none');
});

test('CLI accepts JSON stdin, exports a raw Foundry blueprint and isolates errors on stderr', () => {
    const good = cli(['blueprint', '-'], '{"hull":"needle","name":"North","weapon":"beam"}');
    assert.equal(good.status, 0, good.stderr);
    assert.deepEqual(JSON.parse(good.stdout), C.blueprint('needle', {name: 'North', weapon: 'beam'}));
    for (const input of ['{"hull":"needle","extra":1}', 'require("node:fs")', ' '.repeat(100001)]) {
        const bad = cli(['inspect', '-'], input);
        assert.equal(bad.status, 1);
        assert.equal(bad.stdout, '');
        assert.ok(JSON.parse(bad.stderr).error);
    }
});

test('Comparison uses constructed hardware, reference costs and signed candidate changes', () => {
    const {base, candidate, delta} = run(['compare', courier, warden]);
    for (const fit of [base, candidate]) {
        const s = makeShip(fit.blueprint, 'comparison', 0, 0, 0);
        assert.equal(fit.stats.cost, C.cost(s.initial));
        assert.equal(fit.stats.generationMW, s.cap.generation);
        assert.ok(Math.abs(fit.stats.thrust - s.cap.thrust) < 0.0001);
        assert.equal(fit.mounts.length, s.cap.weapons);
        assert.equal(fit.parts.armor, s.parts.filter(p => p.kind === 'armor').length);
    }
    assert.equal(delta.cost, candidate.stats.cost - base.stats.cost);
    assert.ok(delta.armorHP > 0 && delta.acceleration < 0 && delta.sensors < 0);
    const stock = run(['inspect', 'cormorant']);
    assert.ok(stock.mounts.some(p => p.connected && p.supplyFraction > 0 && p.supplyFraction < 1));
    assert.ok(stock.warnings.some(w => w.includes('generation')));
});

test('Sandbox export and bounded trial use the same seeded world with ordinary captain decisions', () => {
    const exported = cli(['scenario', courier, warden, '0']);
    assert.equal(exported.status, 0, exported.stderr);
    const config = JSON.parse(exported.stdout);
    assert.deepEqual(validateScenario(config), config);
    assert.equal(config.seed, 0);
    assert.equal(config.mode, 'custom');
    const world = createWorld(config);
    const result = run(['trial', courier, warden, '300', '0']);
    while (!world.ended && world.tick < 300) step(world);
    assert.deepEqual(result.scenario, config);
    assert.deepEqual(result.metrics, world.metrics);
    assert.ok(result.metrics.shots > 0);
    assert.equal(result.tick, world.tick);
    const short = run(['trial', 'needle', 'needle', '1']);
    assert.equal(short.result, 'tick-limit');
    assert.equal(short.tick, 1);
});

test('Rejects unchecked scenario seeds, trial bounds, missing operands and extra arguments', () => {
    for (const value of ['0', '-1', '1.5', '1801', '1e2', 'Infinity'])
        assert.throws(() => run(['trial', 'needle', 'needle', value]), /ticks/);
    assert.throws(() => run(['scenario', 'needle', 'needle', '4294967296']), /seed/);
    assert.throws(() => run(['compare', 'needle']), /Usage/);
    assert.throws(() => run(['inspect', 'needle', 'extra']), /Usage/);
    assert.throws(() => run(['compare', '-', '-']), /stdin/);
});
done();
