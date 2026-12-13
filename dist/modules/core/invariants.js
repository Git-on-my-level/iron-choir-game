"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditWorld = auditWorld;
exports.assertWorld = assertWorld;
exports.diagnosticState = diagnosticState;
exports.canonicalJSON = canonicalJSON;
const math_1 = require("./math");
function auditWorld(w, maxIssues = 100) {
    const issues = [];
    let truncated = false, partCount = 0;
    const fail = (path, message) => { if (issues.length < maxIssues)
        issues.push({ path, message });
    else
        truncated = true; };
    const numeric = (value, path, min = -Number.MAX_VALUE, max = Number.MAX_VALUE) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < min - 1e-6 || value > max + 1e-6)
        fail(path, `Expected finite value in [${min}, ${max}]`); };
    numeric(w.tick, 'tick', 0, Number.MAX_SAFE_INTEGER);
    if (!Number.isSafeInteger(w.tick))
        fail('tick', 'Expected integer tick');
    numeric(w.time, 'time', 0);
    if (Math.abs(w.time - w.tick * math_1.DT) > 1e-7)
        fail('time', 'Must equal tick × fixed dt');
    numeric(w.rng, 'rng', 0, 4294967295);
    numeric(w.nextId, 'nextId', 0, Number.MAX_SAFE_INTEGER);
    const ids = new Set(), material = new Set();
    for (const s of w.ships) {
        const at = 'ships.' + s.id;
        if (ids.has(s.id))
            fail(at, 'Duplicate body ID');
        ids.add(s.id);
        if (!s.root || s.team !== 0 && s.team !== 1)
            fail(at, 'Invalid root/team');
        for (const key of ['x', 'y', 'vx', 'vy', 'angle', 'omega'])
            numeric(s[key], at + '.' + key);
        for (const key of ['radius', 'inertia', 'originalMass', 'damageTaken', 'damageDealt'])
            numeric(s[key], at + '.' + key, 0);
        for (const key of Object.keys(s.cap)) {
            const value = s.cap[key];
            if (typeof value === 'number')
                numeric(value, at + '.cap.' + key, 0);
        }
        const owned = new Set(s.parts), local = new Map();
        for (const p of s.parts) {
            partCount++;
            const path = at + '.parts.' + p.id, key = s.root + ':' + p.id;
            if (material.has(key))
                fail(path, 'Physical part ID has two owners within one root');
            material.add(key);
            local.set(p.id, p);
            if (!Number.isSafeInteger(p.id) || p.id < 0)
                fail(path + '.id', 'Expected nonnegative integer part ID');
            numeric(p.hp, path + '.hp', 0, p.maxHp);
            numeric(p.maxHp, path + '.maxHp', Number.MIN_VALUE);
            numeric(p.mass, path + '.mass', 0);
            for (const k of ['x', 'y', 'gx', 'gy'])
                numeric(p[k], path + '.' + k);
            for (const k of ['demand', 'output', 'maxCharge', 'cooldown'])
                numeric(p[k], path + '.' + k, k === 'cooldown' ? -math_1.DT : 0);
            numeric(p.charge, path + '.charge', 0, p.maxCharge);
            numeric(p.supplied, path + '.supplied', 0, 1.65);
            if (p.regenCapacity !== undefined) {
                numeric(p.regenCapacity, path + '.regenCapacity', 0);
                numeric(p.regenCharge ?? 0, path + '.regenCharge', 0, p.regenCapacity);
            }
            if (p.deck) {
                numeric(p.deck.stock, path + '.deck.stock', 0, p.deck.capacity);
                if (!Number.isInteger(p.deck.stock))
                    fail(path + '.deck.stock', 'Craft inventory must be integral');
                numeric(p.deck.serial, path + '.deck.serial', 0);
            }
            if (p.deck?.bombers !== undefined) {
                numeric(p.deck.bombers, path + '.deck.bombers', 0, p.deck.stock);
                if (!Number.isInteger(p.deck.bombers))
                    fail(path + '.deck.bombers', 'Bomber inventory must be integral');
            }
            if (p.controlRequired && p.controlled !== true && p.supplied > 1e-7)
                fail(path, 'Uncontrolled hardware cannot receive active supply');
            if (!s.dirty && p.hp <= 0)
                fail(path, 'Destroyed material remains after structural commit');
        }
        for (const [cell, p] of s.grid)
            if (!owned.has(p) || (!s.dirty && p.hp <= 0))
                fail(at + '.grid.' + cell, 'Grid references unowned or destroyed material');
        for (const p of s.parts)
            for (const id of p.links) {
                const other = local.get(id);
                if (other && p.hp > 0 && other.hp > 0 && !other.links.includes(p.id))
                    fail(at + '.parts.' + p.id + '.links', 'Live electrical link is not reciprocal');
            }
        for (let i = 0; i < 4; i++) {
            numeric(s.shields[i], at + '.shields.' + i, 0, s.cap.shieldMax[i]);
            numeric(s.cap.shieldMax[i], at + '.cap.shieldMax.' + i, 0);
        }
    }
    const projectiles = new Set();
    for (const p of w.projectiles) {
        const at = 'projectiles.' + p.id;
        if (projectiles.has(p.id))
            fail(at, 'Duplicate projectile ID');
        projectiles.add(p.id);
        for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy'])
            numeric(p[k], at + '.' + k);
        numeric(p.damage, at + '.damage', 0);
        numeric(p.life, at + '.life', -math_1.DT);
    }
    for (const [key, value] of Object.entries(w.metrics))
        numeric(value, 'metrics.' + key, 0);
    const friendly = w.metrics.friendlyCollisionDamage || 0, classified = (w.metrics.friendlyFleetCollisionDamage || 0) + (w.metrics.friendlyFragmentCollisionDamage || 0);
    if (Math.abs(friendly - classified) > Math.max(1e-6, friendly * 1e-9))
        fail('metrics.friendlyCollisionDamage', 'Inclusive damage must equal fleet + same-root damage');
    return { tick: w.tick, ok: issues.length === 0 && !truncated, issues, truncated, bodies: w.ships.length, parts: partCount, projectiles: w.projectiles.length };
}
function assertWorld(w) {
    const result = auditWorld(w);
    if (!result.ok)
        throw Error(`World invariant failure at tick ${w.tick}: ` + result.issues.slice(0, 12).map(e => e.path + ': ' + e.message).join('; '));
    return result;
}
/** Canonical development-state witness. Deliberately not a save/restore or replay format.
 * Excludes disposable derived query caches and host presentation state. Includes AI memory,
 * RNG, inventories, authority, material, projectiles and sensor memories. */
function diagnosticState(w) {
    const { diagnostics, paused, speed, omniscient, contactCache, cachedSpatial, rockBodies, spatialCell, spatialLarge, ...state } = w;
    return { ...state, ships: w.ships.map(s => { const { grid, staticParts, powerGroups, powerGroupsRevision, structuralGraph, collisionHull, ...body } = s; return body; }) };
}
function canonicalJSON(value) {
    const stack = new Set();
    const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    const encode = (x) => {
        if (typeof x === 'number' && !Number.isFinite(x))
            throw Error('Nonfinite value in diagnostic state');
        if (!x || typeof x !== 'object')
            return x;
        if (stack.has(x))
            throw Error('Cyclic diagnostic state');
        stack.add(x);
        let result;
        if (x instanceof Map)
            result = [...x.entries()].map(([k, v]) => [encode(k), encode(v)]).sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
        else if (x instanceof Set)
            result = [...x].map(encode).sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
        else if (Array.isArray(x))
            result = x.map(encode);
        else {
            const out = Object.create(null);
            for (const k of Object.keys(x).sort()) {
                const v = x[k];
                if (v !== undefined)
                    out[k] = encode(v);
            }
            result = out;
        }
        stack.delete(x);
        return result;
    };
    return JSON.stringify(encode(value));
}
