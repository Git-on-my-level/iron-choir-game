"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBlueprint = validateBlueprint;
exports.validateScenario = validateScenario;
const scenarios_1 = require("./scenarios");
const content_1 = require("./content");
const math_1 = require("./math");
const hull_mods_1 = require("./hull-mods");
function validateBlueprint(value) {
    const x = value;
    if (!x || typeof x !== 'object' || Array.isArray(x) || !Object.prototype.hasOwnProperty.call(content_1.HULLS, x.hull))
        throw Error('Unknown hull');
    if (typeof x.name !== 'string' || x.name.length < 1 || x.name.length > 64)
        throw Error('Name must be 1–64 characters');
    if (x.wing !== undefined && !['interceptor', 'bomber'].includes(x.wing))
        throw Error('Invalid carried wing');
    if (x.wingMix !== undefined && ![0, 1, 2, 3, 4].includes(x.wingMix))
        throw Error('Invalid wing mix');
    if (x.flightMode !== undefined && !['auto', 'hold', 'recall', 'defend', 'assault'].includes(x.flightMode))
        throw Error('Invalid flight mode');
    for (const k of ['armor', 'reactor', 'engine'])
        if (!(0, math_1.finite)(x[k]) || x[k] < .5 || x[k] > 2)
            throw Error(`${k} must be 0.5–2.0`);
    if (!(0, content_1.isWeapon)(x.weapon) || !['shield', 'pd', 'jammer', 'flak', 'none'].includes(x.defense) || !Object.prototype.hasOwnProperty.call(content_1.DOCTRINES, x.doctrine) || typeof x.redundancy !== 'boolean' || (x.utility !== undefined && !Object.prototype.hasOwnProperty.call(content_1.UTILITIES, x.utility)))
        throw Error('Invalid fittings');
    for (const [key, table] of [['reactorType', content_1.REACTORS], ['armorMaterial', content_1.ARMORS], ['armorLayout', content_1.ARMOR_LAYOUTS], ['tileStyle', content_1.TILE_STYLES], ['batteryLayout', content_1.BATTERY_LAYOUTS]])
        if (x[key] !== undefined && !Object.prototype.hasOwnProperty.call(table, x[key]))
            throw Error(`Invalid ${key}`);
    if (x.batteryLayout === 'recessed' && !(0, content_1.supportsRecessed)(x.hull))
        throw Error('Recessed guns require a forked hull');
    if (x.armorLayers !== undefined && (!Number.isInteger(x.armorLayers) || x.armorLayers < 1 || x.armorLayers > 4))
        throw Error('Armor layers must be 1–4');
    if (x.shieldRadius !== undefined && (!(0, math_1.finite)(x.shieldRadius) || x.shieldRadius < 1.02 || x.shieldRadius > 1.85))
        throw Error('Shield radius must be 1.02–1.85');
    if (x.targetPolicy !== undefined && !['threat', 'nearest', 'finish'].includes(x.targetPolicy))
        throw Error('Invalid target policy');
    return (0, content_1.blueprint)(x.hull, { ...(x.mods === undefined ? {} : { mods: (0, hull_mods_1.validateMods)(x.mods, !!content_1.HULLS[x.hull].anatomy) }), ...(x.wingMix === undefined ? {} : { wingMix: x.wingMix }), wing: x.wing || 'interceptor', flightMode: x.flightMode || 'auto', batteryLayout: x.batteryLayout || (0, content_1.blueprint)(x.hull).batteryLayout, hull: x.hull, name: x.name, armor: x.armor, reactor: x.reactor, engine: x.engine, weapon: x.weapon, utility: x.utility || 'standard', defense: x.defense, redundancy: x.redundancy, doctrine: x.doctrine, reactorType: x.reactorType || 'stable', armorMaterial: x.armorMaterial || 'steel', armorLayout: x.armorLayout || 'uniform', tileStyle: x.tileStyle || 'plates', armorLayers: x.armorLayers || 1, shieldRadius: x.shieldRadius || 1.08, targetPolicy: x.targetPolicy || 'threat' });
}
function validateScenario(value) {
    const x = value;
    if (!x || typeof x !== 'object' || Array.isArray(x) || !Object.prototype.hasOwnProperty.call(scenarios_1.SCENARIOS, x.mode) || !(0, math_1.finite)(x.seed) || !Number.isInteger(x.seed) || x.seed < 0 || x.seed > 4294967295)
        throw Error('Invalid scenario mode or seed');
    if (x.visibility !== undefined && !['sensors', 'civic', 'open'].includes(x.visibility))
        throw Error('Invalid visibility mode');
    if (x.terrain !== undefined && typeof x.terrain !== 'boolean')
        throw Error('Terrain must be a boolean');
    const result = { mode: x.mode, seed: x.seed, terrain: Boolean(x.terrain), visibility: x.visibility };
    for (const side of ['blue', 'red']) {
        if (x[side] !== undefined) {
            if (!Array.isArray(x[side]) || x[side].length > 12)
                throw Error('At most 12 fleet entries');
            let total = 0;
            result[side] = x[side].map(entry => {
                if (!entry || !Number.isInteger(entry.count) || entry.count < 0 || entry.count > 70)
                    throw Error('Ship count must be 0–70');
                total += entry.count;
                return { blueprint: validateBlueprint(entry.blueprint), count: entry.count };
            });
            if (total < 1 || total > 120)
                throw Error('Each side needs 1–120 ships');
        }
    }
    return result;
}
