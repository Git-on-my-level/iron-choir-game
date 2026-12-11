#!/usr/bin/env node
'use strict';
// An offline adapter over the same compiled modules as PLAY.html.
const fs = require('node:fs');
const build = require('../dist/build.json');
const C = require('../dist/modules/core/content');
const {validateBlueprint, validateScenario} = require('../dist/modules/core/validation');
const {makeShip} = require('../dist/modules/core/ships');
const {assessShip, usefulWeaponRange} = require('../dist/modules/core/ai-capabilities');
const {mountStats} = require('../dist/modules/core/fire-control');
const {createWorld, step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');

const commands = {
    catalog: '', blueprint: 'FIT', inspect: 'FIT', compare: 'BASE CANDIDATE',
    scenario: 'BLUE RED [seed]', trial: 'BLUE RED [ticks] [seed]'
};
const help = {
    usage: 'node scripts/shipyard.cjs COMMAND [args]', commands,
    fit: 'Hull ID, JSON file or - for stdin. Only hull is required. See docs/SHIPYARD.md.',
    ticks: {min: 1, max: 1800, default: 300}, seed: {min: 0, max: 4294967295, default: 42}
};
const tables = {
    hull: C.HULLS, weapon: C.WEAPONS, doctrine: C.DOCTRINES, utility: C.UTILITIES,
    reactorType: C.REACTORS, armorLayout: C.ARMOR_LAYOUTS, armorMaterial: C.ARMORS,
    batteryLayout: C.BATTERY_LAYOUTS, tileStyle: C.TILE_STYLES, wing: C.WINGS
};
const choices = {
    ...Object.fromEntries(Object.entries(tables).map(([k, table]) => [k, Object.keys(table)])),
    defense: ['none', 'shield', 'pd', 'jammer', 'flak'],
    targetPolicy: ['threat', 'nearest', 'finish'],
    flightMode: ['auto', 'hold', 'recall', 'defend', 'assault']
};
const bounds = {
    armor: [0.5, 2], reactor: [0.5, 2], engine: [0.5, 2], shieldRadius: [1.02, 1.85],
    armorLayers: [1, 4]
};

function catalog() {
    const hull = Object.fromEntries(Object.entries(C.HULLS).map(([id, h]) => [id, {
        tag: h.tag, description: h.description, living: !!h.anatomy,
        stock: C.blueprint(id), stockCost: C.cost(C.blueprint(id))
    }]));
    return {build, ...help, required: ['hull'], choices, bounds, integer: ['armorLayers'],
        name: '1–64 characters', redundancy: 'boolean', livingDefense: 'none',
        details: {...tables, hull}, presets: C.FITTINGS};
}

function materialize(recipe) {
    if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe))
        throw Error('Expected one JSON object with a hull');
    for (const [key, value] of Object.entries(recipe)) {
        if (Object.hasOwn(choices, key)) {
            if (!choices[key].includes(value)) throw Error('Invalid ' + key + '. Choose from ' + choices[key].join(', '));
        } else if (!Object.hasOwn(bounds, key) && key !== 'name' && key !== 'redundancy') {
            throw Error('Unknown blueprint field: ' + key);
        }
    }
    if (!Object.hasOwn(recipe, 'hull')) throw Error('Missing hull');
    if (C.HULLS[recipe.hull].anatomy && recipe.defense !== undefined && recipe.defense !== 'none')
        throw Error('Living hulls require defense "none"');
    return validateBlueprint(C.blueprint(recipe.hull, recipe));
}

function readFit(arg) {
    if (Object.hasOwn(C.HULLS, arg)) return materialize({hull: arg});
    // Bound stdin as well as files, including pipes without a known size.
    const fd = arg === '-' ? 0 : fs.openSync(arg, 'r');
    const data = Buffer.alloc(100001);
    let size = 0;
    try {
        while (size < data.length) {
            const n = fs.readSync(fd, data, size, data.length - size, null);
            if (!n) break;
            size += n;
        }
    } finally {
        if (arg !== '-') fs.closeSync(fd);
    }
    if (size === data.length) throw Error('Blueprint exceeds 100000 bytes');
    let recipe;
    try { recipe = JSON.parse(data.toString('utf8', 0, size)); }
    catch { throw Error('Expected valid blueprint JSON'); }
    return materialize(recipe);
}

const round = n => Number(n.toFixed(4));
function inspect(bp) {
    const ship = makeShip(bp, 'fit', 0, 0, 0), cap = ship.cap, fit = assessShip(ship);
    const mounts = ship.parts.filter(p => C.isWeapon(p.kind));
    const parts = {};
    for (const p of ship.parts) parts[p.kind] = (parts[p.kind] || 0) + 1;
    const demand = ship.parts.reduce((sum, p) => sum + p.demand, 0);
    const stats = {
        cost: C.cost(bp), mass: round(cap.mass), thrust: round(cap.thrust),
        acceleration: round(cap.acceleration), maxSpeed: round(cap.maxSpeed),
        generationMW: round(cap.generation), demandMW: round(demand), allocatedMW: round(cap.powerUse),
        storedMJ: round(cap.stored), poweredIslands: cap.networks,
        installedWeapons: fit.installedWeapons, usableWeapons: fit.usableWeapons,
        suppliedWeapons: mounts.filter(p => p.supplied > 0).length,
        usefulRange: round(usefulWeaponRange(ship)), sensors: round(cap.sensors), comms: round(cap.comms),
        shieldCapacity: round(fit.shielding), repairRate: round(cap.repairRate), reserveCraft: fit.stock,
        armorHP: round(ship.parts.reduce((n, p) => n + (p.kind === 'armor' ? p.hp : 0), 0))
    };
    const warnings = [];
    if (cap.anchored) warnings.push('Anchored hull cannot accelerate.');
    if (demand > cap.generation + 1e-6) warnings.push('Full demand exceeds generation. Stored energy is finite.');
    if (fit.usableWeapons < fit.installedWeapons) warnings.push('Some mounts lack power connections or control.');
    if (bp.utility === 'carrier' && !fit.stock) warnings.push('No reserve craft aboard.');
    return {blueprint: bp, stats, parts, warnings, power: ship.power,
        mounts: mounts.map(p => ({
            kind: p.kind, primary: !!p.primary, delivery: C.weaponDelivery(p.kind),
            range: round(mountStats(p).range), connected: p.connected, supplyFraction: round(p.supplied)
        }))};
}

function scenario(blue, red, seed) {
    return validateScenario({mode: 'custom', visibility: 'sensors', terrain: false, seed,
        blue: [{blueprint: blue, count: 1}], red: [{blueprint: red, count: 1}]});
}

function trial(config, ticks) {
    const world = createWorld(config);
    assertWorld(world);
    const originals = world.ships.slice();
    while (!world.ended && world.tick < ticks) step(world);
    assertWorld(world);
    const flagship = ship => world.ships.includes(ship) ? {
        id: ship.id, integrity: round(ship.cap.integrity), usableWeapons: assessShip(ship).usableWeapons,
        shots: ship.combat?.shots || 0, reason: ship.trace
    } : null;
    return {build, scenario: config, requestedTicks: ticks, tick: world.tick,
        result: !world.ended ? 'tick-limit' : world.winner === null ? 'draw' : ['blue', 'red'][world.winner],
        metrics: world.metrics, blue: flagship(originals.find(s => s.team === 0)),
        red: flagship(originals.find(s => s.team === 1))};
}

function number(arg, key) {
    const {min, max, default: fallback} = help[key];
    if (arg === undefined) return fallback;
    if (!/^\d+$/.test(arg) || Number(arg) < min || Number(arg) > max)
        throw Error(key + ' must be an integer from ' + min + ' to ' + max);
    return Number(arg);
}

function run([command = 'help', ...args]) {
    if (['help', '--help', '-h'].includes(command)) return help;
    if (!Object.hasOwn(commands, command)) throw Error('Unknown command. Run shipyard help.');
    const fields = commands[command].split(' ').filter(Boolean);
    if (args.length < fields.filter(k => !k.startsWith('[')).length || args.length > fields.length)
        throw Error('Usage: ' + command + ' ' + commands[command]);
    if (command === 'catalog') return catalog();
    if (args[0] === '-' && args[1] === '-') throw Error('Only one fit may read stdin');
    const blue = readFit(args[0]);
    if (command === 'blueprint') return blue;
    if (command === 'inspect') return {build, ...inspect(blue)};
    const red = readFit(args[1]);
    if (command === 'compare') {
        const base = inspect(blue), candidate = inspect(red);
        const delta = Object.fromEntries(Object.keys(base.stats).map(k => [k, round(candidate.stats[k] - base.stats[k])]));
        return {build, base, candidate, delta};
    }
    if (command === 'scenario') return scenario(blue, red, number(args[2], 'seed'));
    return trial(scenario(blue, red, number(args[3], 'seed')), number(args[2], 'ticks'));
}

if (require.main === module) {
    try { console.log(JSON.stringify(run(process.argv.slice(2)), null, 2)); }
    catch (error) {
        console.error(JSON.stringify({error: error.message}));
        process.exitCode = 1;
    }
}
module.exports = {run, materialize};
