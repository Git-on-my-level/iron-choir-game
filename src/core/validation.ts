import {SCENARIOS} from './scenarios';
import { HULLS, isWeapon, DOCTRINES, UTILITIES, REACTORS, ARMORS, ARMOR_LAYOUTS, TILE_STYLES, blueprint, BATTERY_LAYOUTS, supportsRecessed } from "./content";
import { finite } from "./math";
import { Blueprint, ScenarioConfig } from './types';
import { validateMods } from './hull-mods';
export function validateBlueprint(value: unknown): Blueprint {
    const x = value as Blueprint;
    if (!x || typeof x !== 'object' || Array.isArray(x) || !Object.prototype.hasOwnProperty.call(HULLS, x.hull))
        throw Error('Unknown hull');
    if (typeof x.name !== 'string' || x.name.length < 1 || x.name.length > 64)
        throw Error('Name must be 1–64 characters');
    if(x.wing!==undefined&&!['interceptor','bomber'].includes(x.wing))throw Error('Invalid carried wing');
    if(x.wingMix!==undefined&&![0,1,2,3,4].includes(x.wingMix))throw Error('Invalid wing mix');
    if(x.flightMode!==undefined&&!['auto','hold','recall','defend','assault'].includes(x.flightMode))throw Error('Invalid flight mode');
    for (const k of ['armor', 'reactor', 'engine'] as const)
        if (!finite(x[k]) || x[k] < .5 || x[k] > 2)
            throw Error(`${k} must be 0.5–2.0`);
    if (!isWeapon(x.weapon) || !['shield', 'pd', 'jammer', 'flak','none'].includes(x.defense) || !Object.prototype.hasOwnProperty.call(DOCTRINES, x.doctrine) || typeof x.redundancy !== 'boolean' || (x.utility !== undefined && !Object.prototype.hasOwnProperty.call(UTILITIES, x.utility)))
        throw Error('Invalid fittings');
    for(const [key,table] of [['reactorType',REACTORS],['armorMaterial',ARMORS],['armorLayout',ARMOR_LAYOUTS],['tileStyle',TILE_STYLES],['batteryLayout',BATTERY_LAYOUTS]] as const)if(x[key]!==undefined&&!Object.prototype.hasOwnProperty.call(table,x[key]!))throw Error(`Invalid ${key}`);
    if(x.batteryLayout==='recessed'&&!supportsRecessed(x.hull))throw Error('Recessed guns require a forked hull');
    if(x.armorLayers!==undefined&&(!Number.isInteger(x.armorLayers)||x.armorLayers<1||x.armorLayers>4))throw Error('Armor layers must be 1–4');
    if(x.shieldRadius!==undefined&&(!finite(x.shieldRadius)||x.shieldRadius<1.02||x.shieldRadius>1.85))throw Error('Shield radius must be 1.02–1.85');
    if(x.targetPolicy!==undefined&&!['threat','nearest','finish'].includes(x.targetPolicy))throw Error('Invalid target policy');
    return blueprint(x.hull,{ ...(x.mods===undefined?{}:{mods:validateMods(x.mods,!!HULLS[x.hull].anatomy)}), ...(x.wingMix===undefined?{}:{wingMix:x.wingMix}),wing:x.wing||'interceptor',flightMode:x.flightMode||'auto', batteryLayout:x.batteryLayout||blueprint(x.hull).batteryLayout, hull: x.hull, name: x.name, armor: x.armor, reactor: x.reactor, engine: x.engine, weapon: x.weapon, utility: x.utility || 'standard', defense: x.defense, redundancy: x.redundancy, doctrine: x.doctrine,reactorType:x.reactorType||'stable',armorMaterial:x.armorMaterial||'steel',armorLayout:x.armorLayout||'uniform',tileStyle:x.tileStyle||'plates',armorLayers:x.armorLayers||1,shieldRadius:x.shieldRadius||1.08,targetPolicy:x.targetPolicy||'threat' });
}

export function validateScenario(value: unknown): ScenarioConfig {
    const x = value as ScenarioConfig;
    if (!x || typeof x!=='object' || Array.isArray(x) || !Object.prototype.hasOwnProperty.call(SCENARIOS,x.mode) || !finite(x.seed) || !Number.isInteger(x.seed) || x.seed < 0 || x.seed > 4294967295)
        throw Error('Invalid scenario mode or seed');
    if(x.visibility!==undefined&&!['sensors','civic','open'].includes(x.visibility))throw Error('Invalid visibility mode');
    if(x.terrain!==undefined&&typeof x.terrain!=='boolean')throw Error('Terrain must be a boolean');
    const result: ScenarioConfig = { mode: x.mode, seed: x.seed, terrain: Boolean(x.terrain),visibility:x.visibility };
    for (const side of ['blue', 'red'] as const) {
        if (x[side]!==undefined) {
            if (!Array.isArray(x[side]) || x[side]!.length > 12)
                throw Error('At most 12 fleet entries');
            let total = 0;
            result[side] = x[side]!.map(entry => {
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
