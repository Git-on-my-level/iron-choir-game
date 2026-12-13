"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHANNELS = void 0;
exports.permitted = permitted;
exports.createActor = createActor;
exports.revokeActor = revokeActor;
exports.winningIntent = winningIntent;
exports.issue = issue;
const observation_1 = require("./observation");
const abilities_1 = require("./abilities");
const asteroids_1 = require("./asteroids");
const commands_1 = require("./commands");
const math_1 = require("./math");
const content_1 = require("./content");
const ships_1 = require("./ships");
exports.CHANNELS = [...commands_1.COMMAND_CHANNELS];
function permitted(w, a, s, c) {
    let p = a;
    const visited = new Set();
    while (p) {
        if (visited.has(p.id) || !(0, ships_1.ownsDescendant)(w, p) || !(0, ships_1.inScope)(p, s) || !p.channels.includes(c))
            return false;
        visited.add(p.id);
        if (!p.parent)
            return true;
        p = w.actors.find(x => x.id === p.parent);
        if (!p)
            return false;
    }
    return false;
}
function createActor(w, parentId, input) {
    input = (0, commands_1.validateActorGrant)(input);
    const parent = w.actors.find(a => a.id === parentId);
    if (!parent || !(0, ships_1.ownsDescendant)(w, parent) || !parent.canDelegate)
        throw Error('Delegation is not granted');
    if (!/^[a-zA-Z0-9_-]{1,48}$/.test(input.id) || ['__proto__', 'constructor', 'prototype'].includes(input.id) || w.actors.some(a => a.id === input.id))
        throw Error('Actor ID must be unique (letters, digits, dash, underscore)');
    if (!['local', 'external'].includes(input.kind) || typeof input.canDelegate !== 'boolean' || typeof input.enabled !== 'boolean')
        throw Error('Invalid actor grant');
    if (input.policy !== undefined && !Object.prototype.hasOwnProperty.call(content_1.DOCTRINES, input.policy))
        throw Error('Unknown local policy');
    if (input.canInstallCode && !parent.canInstallCode)
        throw Error('Cannot grant code execution');
    if (w.actors.length >= 256)
        throw Error('Prototype limit: 256 actors');
    if (!input.name || input.name.length > 64 || !(0, math_1.finite)(input.priority) || input.priority < 0 || input.priority > parent.priority || !(0, math_1.finite)(input.expires) || input.expires > w.time + 86400 || input.expires > parent.expires || input.expires <= w.time)
        throw Error('Invalid grant limits');
    if (!Array.isArray(input.channels) || input.channels.some(c => !exports.CHANNELS.includes(c) || !parent.channels.includes(c)))
        throw Error('Cannot grant additional channels');
    if (input.observe !== 'fleet' && input.observe !== 'scope')
        throw Error('Invalid observation scope');
    if (input.observe === 'fleet' && parent.observe !== 'fleet')
        throw Error('Cannot broaden observation scope');
    if (input.scope === 'all') {
        if (parent.scope !== 'all')
            throw Error('Cannot broaden unit scope');
    }
    else if (!Array.isArray(input.scope) || input.scope.some(id => !w.ships.some(s => s.id === id && (0, ships_1.inScope)(parent, s))))
        throw Error('Cannot delegate units outside your grant');
    const a = { ...(0, math_1.deepClone)(input), team: parent.team, parent: parent.id };
    w.actors.push(a);
    (0, ships_1.event)(w, 'agent', `${parent.name} delegated ${a.channels.join(', ')} to ${a.name}`, a.team, undefined, parent.id);
    return a;
}
function revokeActor(w, parentId, id) {
    const a = w.actors.find(a => a.id === id);
    if (!a || a.kind === 'player')
        throw Error('Cannot revoke root actor');
    let p = a.parent;
    while (p && p !== parentId)
        p = w.actors.find(a => a.id === p)?.parent;
    if (p !== parentId)
        throw Error('Not your delegation');
    a.enabled = false;
    (0, ships_1.event)(w, 'agent', `${a.name}: grant revoked`, a.team, undefined, parentId);
}
function winningIntent(w, s, c) {
    return s.intents.filter(i => i.channel === c && i.until > w.time && w.actors.some(a => a.id === i.actor && permitted(w, a, s, c))).sort((a, b) => b.priority - a.priority || b.issued - a.issued || b.id - a.id)[0];
}
function issue(w, actorId, raw, record = true) {
    const reject = (message) => { w.metrics.rejected++; return { ok: false, status: 'rejected', applied: [], rejected: [], tick: w.tick, message }; };
    const a = w.actors.find(a => a.id === actorId);
    if (!a || !(0, ships_1.ownsDescendant)(w, a))
        return reject('Unknown, revoked, or expired actor');
    try {
        raw = (0, commands_1.validateOrder)(raw);
    }
    catch (error) {
        return reject(error instanceof Error ? error.message : 'Invalid command');
    }
    if (raw.priority !== undefined && raw.priority > a.priority)
        return reject('Priority exceeds authority');
    const weaponSkill = raw.type === 'ability' && (raw.ability === 'salvo' || raw.ability === 'scramble' || raw.ability === 'barrage');
    const c = raw.type === 'power' ? 'power' : (raw.type === 'target' || raw.type === 'flight' || weaponSkill) ? 'targeting' : raw.type === 'doctrine' ? 'doctrine' : 'movement';
    const requestedTarget = raw.target ?? raw.mission?.target;
    if (requestedTarget) {
        const friendly = w.ships.find(s => s.id === requestedTarget && s.team === a.team);
        const contacts = (0, observation_1.contactsForActor)(w, a);
        if (raw.mission?.kind === 'ram' && !contacts.some(t => t.id === requestedTarget && !t.neutral && t.team !== a.team && w.time - t.seen < 3))
            return reject('Ram needs a current hostile contact');
        // Terrain is public. Rocks can receive fire orders but confer no movement or observation rights.
        const rock = raw.type === 'target' && (0, asteroids_1.liveRock)(w, requestedTarget);
        if (!friendly && !rock && !contacts.some(t => t.id === requestedTarget && w.time - t.seen < 40))
            return reject('Target not in authorized observations');
        if (friendly && a.observe === 'scope' && !(0, ships_1.inScope)(a, friendly))
            return reject('Friendly reference outside observation scope');
    }
    const applied = [], rejected = [];
    for (const id of [...new Set(raw.ships)]) {
        const s = w.ships.find(s => s.id === id);
        if (!s) {
            rejected.push({ ship: id, reason: 'Unknown ship' });
            continue;
        }
        if (raw.type === 'release') {
            const channels = raw.channels || exports.CHANNELS;
            if (!channels.every(c => permitted(w, a, s, c))) {
                rejected.push({ ship: id, reason: 'Channel not granted' });
                continue;
            }
            s.intents = s.intents.filter(i => !channels.includes(i.channel) || i.actor !== a.id);
            applied.push(id);
            continue;
        }
        if (!permitted(w, a, s, c)) {
            rejected.push({ ship: id, reason: `No ${c} authority` });
            continue;
        }
        if (raw.type === 'ability' && raw.ability) {
            // A one-shot activation must never queue behind, erase, or outrank a stronger lease.
            const owner = winningIntent(w, s, c);
            const reason = owner && owner.actor !== a.id && owner.priority > (raw.priority ?? a.priority)
                ? 'Higher priority order' : (0, abilities_1.activateAbility)(w, s, raw.ability, a.id, raw.boostSide);
            if (reason)
                rejected.push({ ship: id, reason });
            else
                applied.push(id);
            continue;
        }
        const manual = raw.type === 'manual';
        const duration = manual ? .3 : raw.duration === undefined ? 3600 : raw.duration;
        const intent = { id: ++w.nextId, actor: a.id, channel: c, priority: raw.priority ?? a.priority, until: w.time + duration, issued: w.tick, note: raw.note };
        if (raw.type === 'mission' && raw.mission)
            intent.mission = (0, math_1.deepClone)(raw.mission);
        if (raw.type === 'mission' && raw.mission?.kind === 'hold' && !raw.mission.point)
            intent.mission.point = { x: s.x, y: s.y };
        if (raw.type === 'power' && raw.power) {
            const sum = raw.power.engines + raw.power.weapons + raw.power.shields;
            intent.power = { engines: raw.power.engines / sum, weapons: raw.power.weapons / sum, shields: raw.power.shields / sum, mode: raw.power.mode || 'normal', regeneration: raw.power.regeneration || 'auto' };
        }
        if (raw.type === 'doctrine' && raw.doctrine)
            intent.doctrine = raw.doctrine;
        if (raw.type === 'flight' || raw.type === 'target') {
            const previous = s.intents.filter(i => i.actor === a.id && i.channel === 'targeting' && i.until > w.time).sort((a, b) => b.id - a.id)[0];
            if (raw.type === 'flight') {
                intent.flightMode = raw.flightMode;
                intent.target = previous?.target;
                intent.focus = previous?.focus;
                intent.targetPolicy = previous?.targetPolicy;
            }
            else
                intent.flightMode = previous?.flightMode;
        }
        if (raw.type === 'target' && raw.targetPolicy)
            intent.targetPolicy = raw.targetPolicy;
        if (raw.type === 'target' && raw.target)
            intent.target = raw.target;
        if (raw.type === 'target' && raw.focus)
            intent.focus = raw.focus;
        if (raw.type === 'manual' && raw.manual)
            intent.manual = { ...raw.manual };
        // Temporary manual leases coexist with the issuer's persistent mission.
        s.intents = s.intents.filter(i => i.until > w.time && !(i.actor === a.id && i.channel === c && Boolean(i.manual) === manual));
        s.intents.push(intent);
        applied.push(id);
    }
    if (applied.length && raw.type !== 'manual') {
        (0, ships_1.event)(w, 'order', `${a.name} → ${applied.length} ship${applied.length === 1 ? '' : 's'}: ${raw.type === 'mission' ? raw.mission.kind : raw.ability || raw.type}${raw.note ? ` · ${raw.note}` : ''}`, a.team, applied[0], a.id);
    }
    if (record && applied.length) {
        w.commandLog.push({ tick: w.tick, actor: a.id, order: (0, math_1.deepClone)(raw) });
        if (w.commandLog.length > 20000)
            w.commandLog.shift();
    }
    w.metrics.rejected += rejected.length;
    return { ok: applied.length > 0, status: applied.length ? (rejected.length ? 'partial' : 'accepted') : 'rejected', applied, rejected, tick: w.tick, message: applied.length ? 'Accepted. Higher-priority channel leases may suspend execution.' : raw.type === 'ability' && rejected.length === 1 ? rejected[0].reason : 'No authorized subjects' };
}
