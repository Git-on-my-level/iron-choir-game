(()=>{const M={"agents/runtime":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaptainRunner = void 0;
/** Responsiveness isolation, NOT a security certification for hostile Workshop code.
 * Opaque-origin iframe + CSP; a worker executes code with a wall-time budget.
 * Only serialized perception enters. Outputs are validated by the game command bus.
 */
class CaptainRunner {
    constructor(code, onError) {
        this.ready = false;
        this.pending = new Map();
        this.sequence = 0;
        this.frame = document.createElement('iframe');
        this.frame.sandbox.add('allow-scripts');
        this.frame.style.display = 'none';
        const workerBody = `"use strict";const exports={};const module={exports};let __seed=1;Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296};self.Date=undefined;self.onmessage=(e)=>{const {id,context}=e.data;try{__seed=(context.tick+1)*73856093;const fn=module.exports.decide||module.exports.default||exports.decide||exports.default;if(typeof fn!=="function")throw Error("Export a decide(context) function");const result=fn(context);const text=JSON.stringify(result);if(!text||text.length>24000)throw Error("Decision exceeds 24 KB");postMessage({id,result:JSON.parse(text)})}catch(err){postMessage({id,error:String(err&&err.message||err)})}};\n${code}`;
        const html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; connect-src 'none'; img-src 'none'"><script>let worker;try{worker=new Worker(URL.createObjectURL(new Blob([${JSON.stringify(workerBody).replace(/</g, '\\u003c')}],{type:'text/javascript'})));worker.onmessage=e=>parent.postMessage(e.data,'*');worker.onerror=e=>parent.postMessage({fatal:'Captain worker error'},'*');onmessage=e=>{if(e.source===parent)worker.postMessage(e.data)};parent.postMessage({ready:true},'*')}catch(e){parent.postMessage({fatal:String(e)},'*')}<\/script>`;
        this.listener = e => {
            if (e.source !== this.frame.contentWindow)
                return;
            const d = e.data;
            if (d?.ready) {
                this.ready = true;
                return;
            }
            if (d?.fatal) {
                onError(String(d.fatal));
                this.dispose();
                return;
            }
            const p = this.pending.get(d?.id);
            if (!p)
                return;
            clearTimeout(p.timer);
            this.pending.delete(d.id);
            if (d.error)
                p.reject(new Error(String(d.error)));
            else if (!d.result || typeof d.result !== 'object')
                p.reject(new Error('Decision must be an object'));
            else
                p.resolve(d.result);
        };
        window.addEventListener('message', this.listener);
        this.frame.srcdoc = html;
        document.body.appendChild(this.frame);
    }
    decide(context) {
        return new Promise((resolve, reject) => {
            if (!this.ready) {
                reject(new Error('Captain warming up'));
                return;
            }
            const id = ++this.sequence;
            const timer = window.setTimeout(() => { this.pending.delete(id); reject(new Error('Captain exceeded 100 ms; fallback active')); this.dispose(); }, 100);
            this.pending.set(id, { resolve, reject, timer });
            this.frame.contentWindow.postMessage({ id, context }, '*');
        });
    }
    dispose() {
        this.ready = false;
        window.removeEventListener('message', this.listener);
        this.frame.remove();
        for (const p of this.pending.values()) {
            clearTimeout(p.timer);
            p.reject(new Error('Captain stopped'));
        }
        this.pending.clear();
    }
}
exports.CaptainRunner = CaptainRunner;

},
"agents/sdk":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

},
"core/abilities":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pilotSkills = pilotSkills;
exports.activateAbility = activateAbility;
const math_1 = require("./math");
const content_1 = require("./content");
const components_1 = require("./components");
const fire_control_1 = require("./fire-control");
const carriers_1 = require("./carriers");
function forwardBank(s) {
    const bank = [];
    const dx = Math.cos(s.angle), dy = Math.sin(s.angle);
    for (const p of s.staticParts?.modules || s.parts) {
        if (!p.primary || !(0, content_1.isWeapon)(p.kind) || (0, content_1.weaponDelivery)(p.kind) === 'contact' || !(0, components_1.systemEnabled)(p) ||
            !p.connected || p.supplied < .03 || p.defenseCooling || !(0, fire_control_1.inMountArc)(s, p, s.angle))
            continue;
        const stats = (0, fire_control_1.mountStats)(p);
        // The extra round has its own recharge. A safed mount cannot fire it.
        if (p.cooldown > stats.cooldown / .15 + 1)
            continue;
        const range = stats.range * 1.8, offset = (0, math_1.rotate)(p.x, p.y, s.angle);
        const end = { x: s.x + offset.x + dx * range, y: s.y + offset.y + dy * range };
        if (!(0, fire_control_1.mountHasLine)(s, p, end))
            continue;
        bank.push({ p, stats, range, origin: (0, fire_control_1.mountMuzzle)(s, p, end) });
    }
    return bank;
}
function deckBlock(w, s, decks) {
    const mode = (0, carriers_1.flightMode)(w, s);
    if (mode === 'hold' || mode === 'recall')
        return 'Reserve held';
    if (!decks.length)
        return 'Decks lost';
    if (!decks.some(p => p.deck.stock > 0))
        return 'Reserve empty';
    const ready = decks.filter(p => p.deck.stock > 0 && (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .05);
    if (!ready.length)
        return 'No deck power';
    const active = (0, carriers_1.wingRepresentatives)(w.ships).filter(c => c.team === s.team);
    if (active.length >= carriers_1.ACTIVE_WING_LIMIT_PER_TEAM || !ready.some(p => active.filter(c => c.sortie.carrierRoot === s.root && c.sortie.bayId === p.id).length < p.deck.activeLimit))
        return 'Wing limit reached';
}
function pilotSkills(w, s) {
    const remaining = (id) => Math.max(0, (s.abilityReady?.[id] ?? 0) - w.tick) * math_1.DT;
    const blocked = w.ended ? 'Battle ended' : s.neutral || !s.parts.length || s.cap.controlledFraction === 0 ? 'No control' : undefined;
    const drive = { id: 'boost', name: 'Drive burst', key: '1', cooldown: 8, remaining: remaining('boost'),
        detail: 'Burst forward for 1 second. Hold Shift to cut the burn and brake.',
        active: (s.boostUntil ?? 0) > w.tick, blocked: blocked || (s.cap.acceleration <= 0 ? 'No powered drive' : undefined) };
    const decks = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.kind === 'hangar' && p.deck);
    if (decks.length || s.initial.utility === 'carrier')
        return [drive, {
                id: 'scramble', name: 'Scramble', key: '2', cooldown: 18, remaining: remaining('scramble'),
                detail: 'Cycle decks rapidly for 5 seconds. Launches spend reserves and need clear lanes.',
                active: (s.scrambleUntil ?? 0) > w.tick, blocked: blocked || deckBlock(w, s, decks)
            }];
    const bank = forwardBank(s);
    return [drive, { id: 'salvo', name: 'Heavy salvo', key: '2', cooldown: 10, remaining: remaining('salvo'),
            detail: 'Fire one heavy round straight ahead from each powered forward gun. No lock required.',
            active: false, range: Math.max(0, ...bank.map(b => b.range + b.p.x)), blocked: blocked || (!bank.length ? 'No forward guns' : undefined) }];
}
/** Called by issue() only after canonical validation and channel arbitration. */
function activateAbility(w, s, id) {
    const skill = pilotSkills(w, s).find(a => a.id === id);
    if (!skill)
        return 'Not fitted';
    if (skill.blocked)
        return skill.blocked;
    if (skill.remaining > 0)
        return 'Recharging';
    const ready = s.abilityReady ?? (s.abilityReady = {});
    ready[id] = w.tick + Math.round(skill.cooldown / math_1.DT);
    if (id === 'boost')
        s.boostUntil = w.tick + Math.round(1 / math_1.DT);
    else if (id === 'scramble')
        s.scrambleUntil = w.tick + Math.round(5 / math_1.DT);
    else {
        const combat = s.combat ?? (s.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
        for (const { p, stats, range, origin } of forwardBank(s)) {
            const speed = Math.max(1100, stats.speed * 1.4), scale = p.weaponScale || 1;
            // An auxiliary kinetic round uses the mount's caliber, condition and present bus supply.
            // It enters normal swept projectile tracing, including terrain, shielding and armor.
            w.projectiles.push({ id: ++w.nextId, kind: 'railgun', salvo: true, team: s.team, source: s.id, ...origin,
                px: origin.x, py: origin.y, vx: Math.cos(s.angle) * speed, vy: Math.sin(s.angle) * speed,
                damage: stats.damage * 3 * Math.min(1, p.supplied * 2) * p.hp / p.maxHp, life: range / speed,
                penetration: stats.penetration, caliber: scale, trail: [] });
            w.effects.push({ kind: 'muzzle', ...origin, vx: s.vx, vy: s.vy, life: .35, maxLife: .35,
                size: Math.max(22, (s.cellSize || 7) * 3), team: s.team, angle: s.angle });
            p.lastShot = s.lastFired = combat.lastVolley = w.time;
            p.cooldown = Math.max(p.cooldown, stats.cooldown / Math.max(.15, p.supplied));
            combat.shots++;
            combat.primaryShots++;
            w.metrics.shots++;
        }
    }
}

},
"core/action-review":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionReview = void 0;
const components_1 = require("./components");
const math_1 = require("./math");
// Count the opening fleet once per root. A powered fragment still counts, a passive wreck does not.
function fleet(w, roots, flagship) {
    const active = new Set();
    let armed = 0, engines = 0, brains = 0, bodies = 0, fired = false, lastDamage = -1;
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || !roots.has(s.root) || !s.parts.length)
            continue;
        if ((0, components_1.hasActiveSystems)(s))
            active.add(s.root);
        if (s.root !== flagship)
            continue;
        bodies++;
        armed += s.cap.armed;
        engines += s.cap.engines;
        brains += s.cap.brains || 0;
        fired || (fired = s.lastFired !== undefined);
        lastDamage = Math.max(lastDamage, s.lastHullDamage ?? -1);
    }
    return { active, armed, engines, brains, bodies, fired, lastDamage };
}
function cargoRange(w) {
    const o = w.objective;
    if (o?.kind !== 'extract')
        return;
    const carrier = w.ships.find(s => s.team === 0 && s.root === o.targetRoot &&
        s.parts.some(p => p.id === o.payloadId && p.hp > 0));
    if (carrier)
        return Math.max(0, (0, math_1.dist)(carrier, o.point) - o.radius);
}
function result(w) {
    const o = w.objective, won = w.winner === 0;
    switch (o?.kind) {
        case 'extract':
            if (won)
                return ['Cargo extracted', 'The vault crossed into the extraction zone.'];
            if (cargoRange(w) === undefined)
                return ['Cargo destroyed', 'The fleet lost the cargo vault.'];
            return ['Extraction missed', 'Time ran out with the vault outside the zone.'];
        case 'control':
            if (won)
                return ['Relay secured', 'Your fleet completed the control window.'];
            if (o.progress[1] >= o.duration - 1e-8)
                return ['Relay lost', 'The opposition completed its control window.'];
            return ['Relay timed out', 'Neither fleet secured the relay before the deadline.'];
        case 'rendezvous':
            return won ? ['Escort assembled', 'The relay is secure and the convoy has its escort.']
                : ['Rendezvous missed', `The relay was secured, but only ${o.arrived} of ${o.required} ships were in position at the deadline.`];
        case 'reactor':
            return won ? ['Core breached', 'The target reactor was destroyed.']
                : ['Strike window closed', 'The target reactor survived the attack.'];
        case 'survival':
            return ['Bastion breached', 'The station lost its containment core.'];
        default:
            if (w.winner === null)
                return ['Draw', 'Neither fleet could continue the attack.'];
            return won ? ['Victory', 'The opposing fleet lost its last offensive capability.']
                : ['Defeat', 'Your fleet lost its last offensive capability.'];
    }
}
/** A player-side log of sampled changes. No world references, event-log parsing or enemy telemetry. */
class ActionReview {
    constructor(w, flagship) {
        this.roots = new Map();
        this.highlights = new Map();
        this.root = flagship.root;
        for (const s of w.ships) {
            if (s.team === 0 && !s.neutral && !s.sortie && !this.roots.has(s.root))
                this.roots.set(s.root, s.name);
        }
        this.previous = fleet(w, this.roots, this.root);
        this.nextTick = w.tick + 15;
        this.initialRange = this.closest = cargoRange(w);
        this.record(w, 'start', 0, `${flagship.name} took the lead.`);
    }
    record(w, key, priority, text) {
        if (!this.highlights.has(key))
            this.highlights.set(key, { time: w.time, priority, text });
    }
    sample(w) {
        if (w.objective?.kind === 'rendezvous')
            this.record(w, 'relay', 7, 'Relay secured. The rendezvous window opened.');
        if (!w.ended && w.tick < this.nextTick)
            return;
        this.nextTick = w.tick + 15;
        const before = this.previous, now = fleet(w, this.roots, this.root);
        this.previous = now;
        const note = (key, priority, text) => this.record(w, key, priority, text);
        if (now.fired)
            note('fire', 1, 'The flagship opened fire.');
        if (now.lastDamage > before.lastDamage)
            note('hit', 2, 'The flagship took hull damage.');
        if (now.bodies > before.bodies)
            note('split', 3, 'The flagship broke into separate hull sections.');
        if (before.brains && !now.brains)
            note('brain', 6, 'The flagship lost neural control.');
        else if (before.active.has(this.root) && !now.active.has(this.root))
            note('offline', 5, 'The flagship fell silent. No active systems remained.');
        else if (before.armed && !now.armed)
            note('guns', 5, 'The flagship had no connected weapons left.');
        else if (before.engines && !now.engines)
            note('drive', 4, 'The flagship lost its last engine.');
        if (!before.active.has(this.root) && now.active.has(this.root))
            note('return', 6, 'Flagship systems came back online.');
        if (!before.armed && now.armed && this.highlights.has('guns'))
            note('rearm', 5, 'The flagship regained a connected weapon.');
        for (const root of before.active) {
            if (root !== this.root && !now.active.has(root)) {
                note('ally', 3, `${this.roots.get(root)} went silent. No active systems remained.`);
                break;
            }
        }
        const range = cargoRange(w);
        if (range !== undefined && this.initialRange !== undefined && this.closest !== undefined) {
            this.closest = Math.min(range, this.closest);
            if (range > 0 && range <= this.initialRange / 2)
                note('half', 4, 'The vault closed half the distance to extraction.');
            if (range > this.closest + 200)
                note('away', 5, 'The vault moved over 200 m farther from extraction.');
        }
        const o = w.objective;
        if (o?.kind === 'control') {
            if (o.contested)
                note('contest', 4, 'Both fleets contested the relay. Control stopped building.');
            if (o.progress[0] >= o.duration / 2)
                note('control', 4, 'Your fleet reached half the required relay time.');
        }
    }
    finish(w) {
        this.sample(w);
        const [headline, ending] = result(w);
        const ranked = [...this.highlights.values()].sort((a, b) => b.priority - a.priority);
        const moments = ranked.slice(0, 3).sort((a, b) => a.time - b.time).map(({ time, text }) => ({ time, text }));
        moments.push({ time: w.time, text: ending });
        const { active, armed } = this.previous;
        const summary = !active.has(this.root) ? 'Flagship offline.'
            : armed ? `Flagship active with ${armed} connected weapon${armed === 1 ? '' : 's'}.`
                : 'Flagship active without connected weapons.';
        return { headline, moments, summary, tip: this.tip(w), surviving: active.size, deployed: this.roots.size };
    }
    tip(w) {
        switch (w.objective?.kind) {
            case 'extract': return 'Send the vault straight to extraction. Use escorts to draw fire off its route.';
            case 'rendezvous': return 'Send powered ships to the rendezvous together. Fragments of the same ship count once.';
            case 'control': return 'Keep a powered ship with sensors or weapons inside the ring. Push rivals outside to score.';
            case 'reactor': return 'Focus on the marked reactor. Damage elsewhere won’t finish the strike.';
            case 'survival': return 'Keep a mobile reserve near the core to intercept ships that slip through.';
        }
        if (this.highlights.has('brain'))
            return 'Protect the brain and its power supply. Missing brains cannot regrow.';
        if (this.highlights.has('guns'))
            return 'A disarmed ship can still screen an ally. Check its engines before sending it forward.';
        return 'Focus fire on one contact at a time. Check your flagship’s firing arcs before committing.';
    }
}
exports.ActionReview = ActionReview;

},
"core/ai-capabilities":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assessShip = assessShip;
exports.usefulWeaponRange = usefulWeaponRange;
exports.survivingBatteryHeading = survivingBatteryHeading;
exports.canRecoverOffense = canRecoverOffense;
/** Captain-facing affordances derived from our own parts, not class or damage-state labels.
 * Installed != connected != currently supplied. Cooling or deprioritizing guns is NOT disarmament.
 */
const math_1 = require("./math");
const content_1 = require("./content");
const components_1 = require("./components");
const fire_control_1 = require("./fire-control");
function assessShip(s) {
    const parts = s.parts.filter(p => p.hp > 0), modules = s.staticParts?.modules || parts;
    const installed = parts.filter(p => (0, content_1.isWeapon)(p.kind)), usable = installed.filter(p => (0, components_1.systemEnabled)(p) && p.connected);
    const primary = usable.filter(p => p.primary);
    const contactBattery = primary.length > 0 && primary.every(p => (0, content_1.weaponDelivery)(p.kind) === 'contact');
    const work = parts.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) ? p.maxHp - p.hp : 0), 0);
    const stock = modules.filter(p => p.kind === 'hangar').reduce((n, p) => n + (p.deck?.stock || 0), 0);
    const living = new Map(parts.map(p => [p.anatomySlot, p]));
    const frontier = s.morphology?.slots.filter(q => !q.part.controlSource && !living.has(q.part.id) && q.neighbors.some(id => { const p = living.get(id); return p && (0, components_1.systemEnabled)(p); })) || [];
    return { contactBattery, installedWeapons: installed.length, usableWeapons: usable.length, melee: usable.filter(p => (0, content_1.weaponDelivery)(p.kind) === 'contact').length, ranged: usable.filter(p => (0, content_1.weaponDelivery)(p.kind) !== 'contact').length,
        mobile: !s.cap.anchored && modules.some(p => p.kind === 'engine' && p.output > 0 && p.connected && (0, components_1.systemEnabled)(p)),
        shielding: s.cap.shieldMax.reduce((a, b) => a + b, 0), shieldReserve: s.shields.reduce((a, b) => a + b, 0), decks: modules.filter(p => p.kind === 'hangar').length, stock,
        repairWork: work, missing: s.cap.missingTissue || 0, repairRate: s.cap.repairRate, biomass: s.cap.repairStock,
        canRegrow: !!s.cap.brains && s.cap.repairRate > 0 && frontier.some(q => q.part.mass <= (s.cap.regrowthMass || 0)) };
}
/** A representative fitted range, rather than one anomalously long gun dictating every role. */
function usefulWeaponRange(s, primaryOnly = false) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => (0, components_1.systemEnabled)(p) && p.connected && (0, content_1.isWeapon)(p.kind) && (!primaryOnly || p.primary));
    if (!mounts.length)
        return 0;
    const ranges = mounts.map(p => ({ range: (0, fire_control_1.mountStats)(p).range, weight: (0, fire_control_1.mountStats)(p).damage / (0, fire_control_1.mountStats)(p).cooldown })).sort((a, b) => a.range - b.range);
    const total = ranges.reduce((n, v) => n + v.weight, 0);
    let n = 0;
    for (const v of ranges) {
        n += v.weight;
        if (n >= total * .35)
            return v.range;
    }
    return ranges[0].range;
}
/** If the bow has gone silent, turn the nearest surviving primary bank into arc.
 * Keep a forward solution when it works. A cooldown is not loss of a gun. */
function survivingBatteryHeading(s, bearing) {
    let best, turn = Infinity;
    for (const p of s.staticParts?.modules || s.parts) {
        if (!p.primary || !p.connected || !(0, components_1.systemEnabled)(p) || !(0, content_1.isWeapon)(p.kind))
            continue;
        const axis = p.mountHeading || 0;
        if (Math.abs((0, math_1.normAngle)(axis)) <= (0, fire_control_1.mountStats)(p).arc)
            return;
        const heading = (0, math_1.normAngle)(bearing - axis), delta = Math.abs((0, math_1.normAngle)(heading - s.angle));
        if (delta < turn) {
            turn = delta;
            best = heading;
        }
    }
    return best;
}
/** Can finite controlled material still rebuild an offensive organ? Used only for battle
 * continuation, not enemy observation or damage. Weighted anatomy paths prevent a tiny
 * reserve plus a distant missing gun from counting as an immortal combatant. */
function canRecoverOffense(s) {
    if (!s.morphology || !s.cap.brains || s.cap.repairRate <= 0 || (s.cap.regrowthMass || 0) <= 0)
        return false;
    const slots = s.morphology.slots, map = new Map(slots.map(q => [q.part.id, q])), present = new Map(s.parts.filter(p => p.hp > 0).map(p => [p.anatomySlot, p]));
    const cost = new Map(), queue = [], limit = s.cap.regrowthMass || 0;
    for (const [id, p] of present)
        if (id !== undefined && (0, components_1.systemEnabled)(p)) {
            cost.set(id, 0);
            queue.push({ id, cost: 0 });
        }
    // Dijkstra over only the authored root anatomy, stopping at the first affordable weapon.
    while (queue.length) {
        queue.sort((a, b) => b.cost - a.cost || b.id - a.id);
        const q = queue.pop();
        if (q.cost !== cost.get(q.id))
            continue;
        const slot = map.get(q.id);
        if (!slot)
            continue;
        if (q.cost > 0 && (0, content_1.isWeapon)(slot.part.kind))
            return true;
        for (const id of slot.neighbors) {
            const next = map.get(id);
            if (!next || next.part.controlSource && !present.has(id))
                continue;
            const charge = present.has(id) ? 0 : next.part.mass, n = q.cost + charge;
            if (n <= limit && n < (cost.get(id) ?? Infinity)) {
                cost.set(id, n);
                queue.push({ id, cost: n });
            }
        }
    }
    return false;
}

},
"core/alien-hulls":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shapeContains = shapeContains;
exports.routeMaterialPower = routeMaterialPower;
const content_1 = require("./content");
const math_1 = require("./math");
function shapeContains(shape, x, y, hx, hy) {
    const u = x / hx, v = y / hy, a = Math.abs(v), r = Math.hypot(u, v);
    if (shape === 'ray') {
        const mantle = ((u - .10) / .88) ** 2 + (v / .88) ** 2 < 1;
        const tail = u > -.98 && u < -.12 && a < .15;
        const slit = u > .38 && a < .14;
        return mantle && !slit || tail;
    }
    if (shape === 'arthropod') {
        const body = ((u + .3) / .60) ** 2 + (v / .42) ** 2 <= 1;
        const jaw = u > -.1 && u < 1 && Math.abs(a - (.27 + .38 * (u + .1))) < .135;
        const bridge = u > -.35 && u < .13 && a < .48;
        const leg = [-.68, -.38, -.08].some(k => Math.abs(u - (k + .23 * (a - .25))) < .095 && a > .25 && a < .91);
        return body || jaw || bridge || leg;
    }
    if (shape === 'polyp') {
        return ((u + .15) / .77) ** 2 + (v / .72) ** 2 < 1 || u > -.08 && u < .97 && Math.abs(a - (.36 + .15 * u)) < .15 || u > -.95 && u < -.25 && a < .19;
    }
    if (shape === 'medusa') {
        const head = ((u + .55) / .44) ** 2 + (v / .88) ** 2 < 1;
        const arm = u > -.5 && u < .98 && (Math.abs(v) < .11 || Math.abs(a - (.38 + .16 * (u + .5))) < .13);
        const neck = u > -.48 && u < -.24 && a < .76;
        return head || arm || neck;
    }
    if (shape === 'mantle') {
        const shell = ((u + .12) / .87) ** 2 + (v / .94) ** 2 < 1;
        const cleft = u > .1 && a < .18 + .13 * u;
        return shell && !cleft || u > -.83 && u < -.05 && a < .45;
    }
    if (shape === 'core') {
        // Thick annulus, wide western mouth, clear nave, and an eastern backbone to the core.
        const ring = r <= 1.01 && r >= .70 && !(u < -.62 && a < .145);
        // A containment collar is real layered cover, with an offset northern maintenance
        // aperture. The broad western trench remains; a direct center-line bomb hits armor.
        const collar = r >= .14 && r <= .205 && !(u < -.065 && v > .03 && v < .18);
        const servicePiers = u > .25 && u < .72 && Math.abs(a - .42) < .045;
        return ring || collar || servicePiers || (u > -.045 && u < .77 && a < .045) || r < .075;
    }
    if (shape === 'crescent')
        return r <= 1.03 && r >= .60 && !(u > .28 && a < .44) || u < -.35 && u > -.70 && a < .20;
    if (shape === 'fork') {
        const center = .39 + .34 * (u + 1) / 2;
        return u > -.98 && u < 1 && Math.abs(a - center) < .16 * (1.1 - u * .35) || u < -.45 && u > -.83 && a < center + .11 || u > -.63 && u < -.15 && a < .21;
    }
    if (shape === 'diamond') {
        const d = Math.abs(u) + Math.abs(v);
        return d <= 1.04 && (d >= .75 || Math.abs(u - v) < .105 || Math.abs(u + v) < .105 || d < .22);
    }
    if (shape === 'ring') {
        const gate = Math.abs(u) > .67 && a < .085;
        return r <= 1.015 && ((r >= .76 && !gate) || r < .19 || Math.abs(u - v) < .067 || Math.abs(u + v) < .067);
    }
    if (shape === 'carrier') {
        const rim = r <= 1.035 && r >= .66 && !(u > .45 && a < .32);
        return rim || u < -.28 && u > -.68 && a < .53 || Math.abs(u + .05) < .07 && a < .8;
    }
    return true;
}
/** Route power through surviving construction, never across a hollow hull's empty court.
 * Intermediate cells become actual destructible buses. Nonadjacent linking is forbidden.
 * Terminal loads are not preferred trunk junctions: intact service/drive hardware should not
 * depend on a gun socket when a material-only bypass exists. Narrow anatomy can still force a
 * shared junction. Redundancy closes physically adjacent junctions, never empty space.
 */
function routeMaterialPower(parts, unit, redundant) {
    const cells = new Map(parts.map(p => [(0, math_1.key)(p.gx, p.gy), p]));
    const hardware = parts.filter(p => p.kind !== 'armor' && p.kind !== 'structure');
    for (const p of parts) {
        p.links = [];
        p.bus = -1;
    }
    const backbone = (p) => ['bus', 'reactor', 'capacitor'].includes(p.kind);
    hardware.sort((a, b) => Number(backbone(b)) - Number(backbone(a)) || a.id - b.id);
    const network = new Set();
    if (!hardware.length)
        return;
    network.add(hardware[0].id);
    const connect = (a, b) => { if (!a.links.includes(b.id))
        a.links.push(b.id); if (!b.links.includes(a.id))
        b.links.push(a.id); };
    const convert = (p) => {
        if (p.kind === 'armor' || p.kind === 'structure') {
            const scale = unit / math_1.CELL, v = content_1.PARTS.bus;
            p.armored = p.kind === 'armor';
            p.kind = 'bus';
            p.shape = 'rect';
            // Preserve paid-for backing HP, mass and armor material. Conductor is an added load,
            // not a reason to replace a structural strut with a fragile bare electrical socket.
            p.mass += v.mass * scale * scale * .12;
        }
    };
    for (const start of hardware.slice(1)) {
        if (network.has(start.id))
            continue;
        let found;
        let previous = new Map();
        // Prefer independent leaf-load paths. A fallback allows physically unavoidable junctions
        // in single-cell bridges; it never grants nonadjacent or uncuttable links.
        for (const leafOnly of [true, false]) {
            const queue = [start], seen = new Set([start.id]);
            previous = new Map();
            for (let i = 0; i < queue.length && !found; i++) {
                const p = queue[i];
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = cells.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                    if (!n || seen.has(n.id))
                        continue;
                    if (leafOnly && n.kind !== 'armor' && n.kind !== 'structure' && !backbone(n))
                        continue;
                    seen.add(n.id);
                    previous.set(n.id, p);
                    if (network.has(n.id)) {
                        found = n;
                        break;
                    }
                    queue.push(n);
                }
            }
            if (found)
                break;
        }
        // A disconnected geometry is a generation error, not permission to teleport power.
        if (!found)
            throw Error('Disconnected hull socket during power routing');
        let p = found;
        while (p !== start) {
            const q = previous.get(p.id);
            convert(q);
            connect(p, q);
            network.add(q.id);
            p = q;
        }
    }
    if (redundant)
        for (const p of parts)
            if (network.has(p.id))
                for (const [dx, dy] of [[1, 0], [0, 1]]) {
                    const q = cells.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                    if (q && network.has(q.id))
                        connect(p, q);
                }
    for (const p of hardware)
        p.bus = p.links[0] ?? -1;
}

},
"core/assault-navigation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.observedClear = observedClear;
exports.toObservedWorld = toObservedWorld;
exports.findBreachRoute = findBreachRoute;
exports.gapRun = gapRun;
exports.weakpointAim = weakpointAim;
const math_1 = require("./math");
const navigation_1 = require("./navigation");
function boxHit(a, b, t, pad = 0) {
    let lo = 0, hi = 1;
    for (const [p, v, min, max] of [[a.x, b.x - a.x, t.x - t.width / 2 - pad, t.x + t.width / 2 + pad], [a.y, b.y - a.y, t.y - t.height / 2 - pad, t.y + t.height / 2 + pad]]) {
        if (Math.abs(v) < 1e-9) {
            if (p < min || p > max)
                return;
            continue;
        }
        let t1 = (min - p) / v, t2 = (max - p) / v;
        if (t1 > t2)
            [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
        if (lo > hi)
            return;
    }
    return lo;
}
function observedClear(c, a, b, pad) {
    return !!c.snapshot && !c.snapshot.tiles.some(t => boxHit(a, b, t, pad) !== undefined);
}
function firstMaterial(c, a, b) {
    let best = Infinity, chosen;
    for (const t of c.snapshot?.tiles || []) {
        const hit = boxHit(a, b, t);
        if (hit !== undefined && hit < best) {
            best = hit;
            chosen = t;
        }
    }
    return chosen;
}
const local = (s, c) => (0, math_1.rotate)(s.x - c.x, s.y - c.y, -c.bearing);
function toObservedWorld(p, c) { const v = (0, math_1.rotate)(p.x, p.y, c.bearing); return { x: c.x + v.x, y: c.y + v.y }; }
/** Dijkstra over <= 8,100 nodes; one construction per committed run, not per tick. */
function findBreachRoute(s, c, reactorsOnly = false) {
    if (!c.snapshot || !c.snapshot.compound || c.quality < .5 || c.radius < s.radius * 4 || (0, math_1.dist)(s, c) > c.radius + 4500)
        return;
    const pad = s.radius * 1.05 + 18, step = Math.max(pad * 1.2, c.radius * 2.5 / 76), half = Math.ceil((c.radius + pad * 3) / step), n = half * 2 + 1, total = n * n;
    if (total > 10000)
        return;
    const blocked = new Uint8Array(total), world = (id) => ({ x: (id % n - half) * step, y: (Math.floor(id / n) - half) * step });
    const cell = (p) => ({ x: (0, math_1.clamp)(Math.round(p.x / step) + half, 0, n - 1), y: (0, math_1.clamp)(Math.round(p.y / step) + half, 0, n - 1) });
    for (const t of c.snapshot.tiles) {
        const a = cell({ x: t.x - t.width / 2 - pad, y: t.y - t.height / 2 - pad }), b = cell({ x: t.x + t.width / 2 + pad, y: t.y + t.height / 2 + pad });
        for (let y = a.y; y <= b.y; y++)
            for (let x = a.x; x <= b.x; x++) {
                const p = world(y * n + x);
                if (Math.abs(p.x - t.x) <= t.width / 2 + pad && Math.abs(p.y - t.y) <= t.height / 2 + pad)
                    blocked[y * n + x] = 1;
            }
    }
    const startPos = local(s, c), at = cell(startPos);
    let start = at.y * n + at.x;
    if (blocked[start]) {
        let best = Infinity;
        for (let id = 0; id < total; id++) {
            if (blocked[id])
                continue;
            const p = world(id), d = (0, math_1.dist)(p, startPos);
            if (d < best && d < pad * 4 && observedClear(c, startPos, p, pad * .65)) {
                best = d;
                start = id;
            }
        }
        if (!Number.isFinite(best))
            return;
    }
    const costs = new Float64Array(total);
    costs.fill(Infinity);
    const prev = new Int32Array(total);
    prev.fill(-1);
    costs[start] = 0;
    const heap = [];
    const push = (id, cost) => { heap.push({ id, cost }); let i = heap.length - 1; while (i) {
        const p = (i - 1) >> 1;
        if (heap[p].cost <= cost)
            break;
        heap[i] = heap[p];
        i = p;
    } heap[i] = { id, cost }; };
    const pop = () => { const out = heap[0], v = heap.pop(); if (heap.length) {
        let i = 0;
        while (i * 2 + 1 < heap.length) {
            let j = i * 2 + 1;
            if (j + 1 < heap.length && heap[j + 1].cost < heap[j].cost)
                j++;
            if (heap[j].cost >= v.cost)
                break;
            heap[i] = heap[j];
            i = j;
        }
        heap[i] = v;
    } return out; };
    push(start, 0);
    while (heap.length) {
        const at = pop(), id = at.id;
        if (at.cost !== costs[id])
            continue;
        const x = id % n, y = Math.floor(id / n);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= n || yy >= n)
                continue;
            const v = yy * n + xx;
            if (blocked[v] || dx && dy && (blocked[y * n + xx] || blocked[yy * n + x]))
                continue;
            const cost = at.cost + step * (dx && dy ? 1.414214 : 1);
            if (cost < costs[v]) {
                costs[v] = cost;
                prev[v] = id;
                push(v, cost);
            }
        }
    }
    const priorities = { reactor: 10, hangar: 7, capacitor: 6, shield: 4.5, engine: 3.5, railgun: 3, beam: 3, flak: 3, bomb: 3, missile: 3, torpedo: 3 };
    let best = -Infinity, end = -1, weak;
    const hardware = c.snapshot.tiles.filter(t => (priorities[t.kind] || 0) > 0 && (!reactorsOnly || t.kind === 'reactor'));
    for (const t of hardware) {
        for (let i = 0; i < 12; i++) {
            const a = i / 12 * Math.PI * 2, stand = Math.max(t.width, t.height) * .5 + Math.max(pad + step * .6, 170), p = cell({ x: t.x + Math.cos(a) * stand, y: t.y + Math.sin(a) * stand }), id = p.y * n + p.x;
            if (blocked[id] || !Number.isFinite(costs[id]))
                continue;
            const vantage = world(id);
            if ((0, math_1.dist)(vantage, t) > 440 + Math.max(t.width, t.height) * .4 || (0, math_1.dist)(vantage, { x: 0, y: 0 }) > c.snapshot.shieldRadius * .97)
                continue;
            if (firstMaterial(c, vantage, t) !== t)
                continue;
            const interior = (0, math_1.clamp)(1 - Math.hypot(t.x, t.y) / c.radius, 0, 1), benefit = priorities[t.kind] * (1 + interior * 1.5) * (1 + (1 - t.health) * .35);
            const score = benefit / (1 + costs[id] / 4500);
            if (score > best) {
                best = score;
                end = id;
                weak = t;
            }
        }
    }
    if (end < 0 || !weak)
        return;
    const raw = [];
    for (let p = end; p >= 0; p = prev[p]) {
        raw.unshift(world(p));
        if (p === start)
            break;
    }
    // Keep wide-clearance turns but remove unnecessary grid micro-waypoints.
    const path = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
        let j = raw.length - 1;
        while (j > i + 1 && !observedClear(c, raw[i], raw[j], pad + step * .1))
            j--;
        path.push(raw[j]);
        i = j;
    }
    return { path, aim: { x: weak.x, y: weak.y }, kind: weak.kind };
}
function gapRun(w, s, c, reactorsOnly = false) {
    let a = s.assault;
    if (a && (a.target !== c.id || !c.snapshot || w.time - c.seen > 2)) {
        s.assault = undefined;
        return;
    }
    if (!a) {
        if (w.time < (s.assaultRetry || 0))
            return;
        s.assaultRetry = w.time + 7 + (s.parts.length % 4);
        const route = findBreachRoute(s, c, reactorsOnly);
        if (!route)
            return;
        a = s.assault = { ...route, target: c.id, revision: c.revision || 0, checked: w.time, cursor: route.path.length > 1 && observedClear(c, local(s, c), route.path[1], s.radius * 1.1 + 18) ? 1 : 0, phase: 'ingress', fired: s.lastBombRelease ?? s.lastFired ?? -1, began: w.time };
        w.metrics.weakpointRuns = (w.metrics.weakpointRuns || 0) + 1;
    }
    const here = local(s, c), tol = Math.max(45, s.radius * .65);
    if (a.phase === 'ingress') {
        while (a.cursor < a.path.length - 1 && (0, math_1.dist)(here, a.path[a.cursor]) < tol + 40)
            a.cursor++;
        if (a.cursor === a.path.length - 1 && ((0, math_1.dist)(here, a.path[a.cursor]) < tol + 75 || (0, math_1.dist)(here, a.aim) < 400 && firstMaterial(c, here, a.aim)?.kind === a.kind)) {
            a.phase = 'release';
            a.began = w.time;
            a.fired = s.lastBombRelease ?? s.lastFired ?? -1;
        }
    }
    const bomb = s.parts.some(p => p.hp > 0 && p.kind === 'bomb'), fired = bomb ? (s.lastBombRelease ?? -1) > a.fired : (s.lastFired ?? -1) > a.fired && w.time - a.began > 3;
    if (a.phase === 'release' && (fired || w.time - a.began > 12)) {
        a.phase = 'egress';
        a.cursor = a.path.length - 1;
        a.began = w.time;
        if (fired)
            w.metrics.weakpointReleases = (w.metrics.weakpointReleases || 0) + 1;
    }
    if (a.phase === 'egress') {
        while (a.cursor > 0 && (0, math_1.dist)(here, a.path[a.cursor]) < tol + 65)
            a.cursor--;
        if (a.cursor === 0 && (0, math_1.dist)(here, a.path[0]) < tol + 90) {
            s.assault = undefined;
            s.attackRun = undefined;
            s.assaultRetry = w.time + 4;
            return;
        }
    }
    // Abort a stale or no-longer-clear plan rather than inventing a hull phase-through power.
    if (w.time - a.checked > 3) {
        a.checked = w.time;
        const to = a.path[a.cursor];
        if (!observedClear(c, here, to, s.radius * .9 + 8) && (0, math_1.dist)(here, to) > s.radius * 2) {
            s.assault = undefined;
            s.assaultRetry = w.time + 2;
            return;
        }
    }
    const goal = toObservedWorld(a.path[a.cursor], c), velocity = (0, navigation_1.arrivalVelocity)(s, goal);
    const maxPass = Math.max(55, Math.min(160, s.cap.maxSpeed * .34, Math.sqrt(Math.max(1, s.cap.acceleration) * Math.max(120, (0, math_1.dist)(s, goal)) * .24)));
    const relative = (0, navigation_1.limited)(velocity, maxPass), v = (0, navigation_1.limited)({ x: relative.x + c.vx, y: relative.y + c.vy }, s.cap.maxSpeed);
    const aim = toObservedWorld(a.aim, c), heading = a.phase === 'release' ? Math.atan2(aim.y - s.y, aim.x - s.x) : Math.atan2(v.y, v.x);
    return { point: goal, velocity: v, heading, trace: a.phase === 'ingress' ? `Breach approach · clear gap → ${a.kind}` : a.phase === 'release' ? `Inside shield · ${a.kind} release solution` : 'Breach egress · retracing clear corridor' };
}
function weakpointAim(s, c) {
    const a = s.assault;
    if (!a || a.target !== c.id || a.phase !== 'release' || !c.snapshot)
        return;
    const t = c.snapshot.tiles.find(t => (0, math_1.dist)(t, a.aim) < 2 && t.kind === a.kind);
    if (!t)
        return;
    const pos = toObservedWorld(a.aim, c);
    return { ...pos, vx: c.vx, vy: c.vy };
}

},
"core/asteroids":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROCK_LIMIT = void 0;
exports.prepareRock = prepareRock;
exports.rockBody = rockBody;
exports.saveRock = saveRock;
exports.rockPolygon = rockPolygon;
exports.liveRock = liveRock;
exports.firstRockHit = firstRockHit;
exports.strikeRock = strikeRock;
exports.advanceRocks = advanceRocks;
exports.fractureRocks = fractureRocks;
exports.seedOutskirts = seedOutskirts;
const ships_1 = require("./ships");
const math_1 = require("./math");
const tiles_1 = require("./tiles");
exports.ROCK_LIMIT = 420;
function prepareRock(t) {
    if (t.kind !== 'asteroid')
        return;
    t.mass ?? (t.mass = Math.max(4, Math.pow(t.radius, 3) * .014));
    // A through-crack follows the span of the boulder, while inertia still follows volume.
    t.maxHp ?? (t.maxHp = Math.max(36, t.radius * 2.4, t.hp ?? 0));
    t.hp ?? (t.hp = t.maxHp);
    t.vx ?? (t.vx = ((0, math_1.hash)(t.seed + 70) - .5) * 3);
    t.vy ?? (t.vy = ((0, math_1.hash)(t.seed + 81) - .5) * 3);
    t.angle ?? (t.angle = (0, math_1.hash)(t.seed + 33) * Math.PI * 2);
    t.omega ?? (t.omega = ((0, math_1.hash)(t.seed + 43) - .5) * .025);
    t.fracture ?? (t.fracture = 0);
}
/** A one-piece boulder proxy keeps terrain out of captains, victory logic and fleet permissions. */
function rockBody(w, t) {
    prepareRock(t);
    const cache = w.rockBodies ?? (w.rockBodies = new Map());
    let s = cache.get(t.id);
    if (!s) {
        const p = { id: 0, gx: 0, gy: 0, x: 0, y: 0, width: t.radius * 2, height: t.radius * 2, kind: 'structure', hp: t.hp, maxHp: t.maxHp, mass: t.mass, demand: 0, output: 0, charge: 0, maxCharge: 0, supplied: 0, cooldown: 0, sector: 0, links: [], bus: -1, connected: false };
        s = { id: t.id, root: t.id, name: 'Drifting rock', neutral: true, hull: 'needle', team: 0, x: t.x, y: t.y, vx: 0, vy: 0, angle: 0, omega: 0, parts: [p], grid: new Map(), offsetX: 0, offsetY: 0, radius: t.radius, collisionHull: [], inertia: 1, collisionGraceUntil: 0, navigation: { phase: 'Ballistic material', brakingDistance: null }, originalMass: t.mass, originalParts: 1, cap: (0, ships_1.emptyCapabilities)(), shields: [0, 0, 0, 0], flash: [0, 0, 0, 0], power: { engines: 0, weapons: 0, shields: 0 }, doctrine: 'sentry', intents: [], currentMission: { kind: 'hold' }, activeBy: { movement: 'physics', targeting: 'physics', power: 'physics', doctrine: 'physics' }, trace: 'Ballistic material', desired: { x: t.x, y: t.y }, desiredAngle: 0, throttle: 0, dirty: false, revision: 0, hitFlash: 0, initial: {}, damageDealt: 0, damageTaken: 0, captainMemory: null, cellSize: t.radius };
        cache.set(t.id, s);
    }
    s.x = t.x;
    s.y = t.y;
    s.vx = t.vx;
    s.vy = t.vy;
    s.angle = t.angle;
    s.omega = t.omega;
    s.cap.mass = t.mass;
    s.inertia = t.mass * t.radius * t.radius * .4;
    s.parts[0].hp = t.hp;
    return s;
}
function saveRock(t, s) { t.x = s.x; t.y = s.y; t.vx = s.vx; t.vy = s.vy; t.angle = s.angle; t.omega = s.omega; t.hp = s.parts[0].hp; }
function rockPolygon(t) {
    const points = [];
    for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + (t.angle || 0), r = t.radius * (.88 + (0, math_1.hash)(t.seed + i) * .12);
        points.push({ x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r });
    }
    return points;
}
function liveRock(w, id) {
    return id ? w.terrain.find(t => t.kind === 'asteroid' && t.id === id && (t.hp ?? 1) > 0) : undefined;
}
/** A charted circle only rejects distant candidates. Clip the full segment against rotating material. */
function firstRockHit(w, a, b) {
    let hit;
    const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x), top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    for (const rock of w.terrain) {
        if (rock.kind !== 'asteroid' || (rock.hp ?? 1) <= 0 || rock.x + rock.radius < left || rock.x - rock.radius > right ||
            rock.y + rock.radius < top || rock.y - rock.radius > bottom || (0, math_1.segmentCircle)(a, b, rock, rock.radius) === null)
            continue;
        const t = (0, tiles_1.segmentPolygon)(a, b, rockPolygon(rock));
        if (t !== undefined && (!hit || t < hit.t))
            hit = { rock, t };
    }
    return hit;
}
function strikeRock(w, t, energy, source, velocity) {
    if (t.kind !== 'asteroid' || (t.hp ?? 1) <= 0 || !Number.isFinite(energy) || energy <= 0)
        return;
    const s = rockBody(w, t), before = s.parts[0].hp;
    (0, ships_1.damagePart)(w, s, s.parts[0], Math.max(0, energy), undefined);
    w.metrics.rockDamage = (w.metrics.rockDamage || 0) + before - s.parts[0].hp;
    // Bounded projectile impulse; not a free source of capital-scale collision energy.
    if (velocity) {
        const speed = Math.hypot(velocity.x, velocity.y) || 1, j = Math.sqrt(before - s.parts[0].hp) * .4;
        s.vx += velocity.x / speed * j / s.cap.mass;
        s.vy += velocity.y / speed * j / s.cap.mass;
    }
    saveRock(t, s);
}
function advanceRocks(w, dt) {
    for (const t of w.terrain)
        if (t.kind === 'asteroid') {
            prepareRock(t);
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.angle += t.omega * dt;
        }
}
function fractureRocks(w) {
    const survivors = w.terrain.filter(t => t.kind !== 'asteroid' || (t.hp ?? 1) > 0), broken = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) <= 0);
    if (!broken.length)
        return;
    // A rock focus ends with that body. Do not release a pilot's other channels,
    // or a policy/flight setting sharing this same targeting lease.
    const gone = new Set(broken.map(t => t.id));
    for (const ship of w.ships)
        ship.intents = ship.intents.filter(intent => {
            if (intent.channel !== 'targeting' || !intent.target || !gone.has(intent.target))
                return true;
            delete intent.target;
            return !!(intent.flightMode || intent.targetPolicy || intent.focus);
        });
    let count = survivors.filter(t => t.kind === 'asteroid').length;
    for (const t of broken) {
        prepareRock(t);
        w.rockBodies?.delete(t.id);
        w.metrics.rocksFractured = (w.metrics.rocksFractured || 0) + 1;
        w.asteroidRevision = (w.asteroidRevision || 0) + 1;
        w.effects.push({ kind: 'blast', x: t.x, y: t.y, vx: t.vx, vy: t.vy, size: t.radius, life: .65, maxLife: .65, team: 0 });
        // Even a chip below the simulation cutoff scatters visible grit. Effects carry no mass.
        for (let i = 0; i < 7; i++) {
            const a = (i + (0, math_1.hash)(t.seed + 270 + i)) * Math.PI * 2 / 7, v = 12 + (0, math_1.hash)(t.seed + 310 + i) * 38;
            w.effects.push({ kind: 'debris', x: t.x, y: t.y, vx: t.vx + Math.cos(a) * v, vy: t.vy + Math.sin(a) * v,
                size: (0, math_1.clamp)(t.radius * .1, 2, 12), angle: a, life: 1.4, maxLife: 1.4, team: 0 });
        }
        if (t.radius < 22 || t.fracture >= 3 || count + 2 > exports.ROCK_LIMIT) {
            w.asteroidMassDust = (w.asteroidMassDust || 0) + t.mass;
            continue;
        }
        const f = .42 + (0, math_1.hash)(t.seed + 19) * .16, angle = (0, math_1.hash)(t.seed + 117) * Math.PI * 2, n = { x: Math.cos(angle), y: Math.sin(angle) };
        count += 2;
        // Disjoint children about the old centre of mass. Shared rotation includes orbital
        // inertia. At most 15% of spent fracture work becomes radial kinetic energy (MJ).
        const separation = t.radius * 1.15, scale = .8 * t.radius, reduced = f * (1 - f);
        const inertia = .4 * scale ** 2 * (f * f + (1 - f) ** 2) + reduced * separation ** 2;
        const spin = t.omega * .4 * t.radius ** 2 / inertia;
        const speed = Math.min(24, Math.sqrt(300 * t.maxHp / (t.mass * reduced)));
        for (let i = 0; i < 2; i++) {
            const fraction = i === 0 ? f : 1 - f, share = i === 0 ? f - 1 : f, offset = share * separation;
            const child = { id: `rock-${++w.nextId}`, kind: 'asteroid', x: t.x + n.x * offset, y: t.y + n.y * offset,
                radius: scale * Math.sqrt(fraction), seed: t.seed * 3 + 101 + i * 53, mass: t.mass * fraction,
                maxHp: t.maxHp * fraction * .55, hp: t.maxHp * fraction * .55,
                vx: t.vx + n.x * share * speed - n.y * offset * spin, vy: t.vy + n.y * share * speed + n.x * offset * spin,
                angle: t.angle, omega: spin, fracture: t.fracture + 1, rim: t.rim };
            survivors.push(child);
        }
    }
    w.terrain = survivors;
}
/** Clumped, multi-depth outskirts with clear navigable channels, not equally spaced giant beads. */
function seedOutskirts(w, extent) {
    if (!w.bounds)
        return;
    const b = w.bounds;
    for (let cluster = 0; cluster < 24; cluster++) {
        const angle = cluster / 24 * Math.PI * 2 + ((0, math_1.random)(w) - .5) * .16, depth = b.radius + b.band * (.30 + (0, math_1.random)(w) * 1.3);
        const count = 5 + Math.floor((0, math_1.random)(w) * 6);
        for (let i = 0; i < count; i++) {
            const a = angle + ((0, math_1.random)(w) - .5) * .18, r = depth + ((0, math_1.random)(w) - .5) * b.band * .85;
            const size = (0, math_1.clamp)(extent * .007, 24, 145) * (.35 + Math.pow((0, math_1.random)(w), 2) * 3.3);
            const t = { id: `rim-${cluster}-${i}`, kind: 'asteroid', x: Math.cos(a) * r, y: Math.sin(a) * r, radius: size, seed: Math.floor((0, math_1.random)(w) * 100000), rim: true };
            if (w.terrain.some(q => q.kind === 'asteroid' && Math.hypot(q.x - t.x, q.y - t.y) < q.radius + t.radius + 12))
                continue;
            prepareRock(t);
            w.terrain.push(t);
        }
    }
    for (const t of w.terrain)
        prepareRock(t);
}

},
"core/behaviors":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.behaviorMotion = behaviorMotion;
const engagement_motion_1 = require("./engagement-motion");
const navigation_1 = require("./navigation");
const math_1 = require("./math");
const traffic_1 = require("./traffic");
function behaviorMotion(w, s, d, target) {
    if (!d.behavior)
        return;
    if (d.behavior === 'regenerate')
        return s.tactical?.role === 'recover' && target ? (0, engagement_motion_1.recoveryMotion)(w, s, target) : undefined;
    if (d.behavior === 'guard') {
        const kin = w.ships.filter(a => a.team === s.team && !a.neutral && a.cap.mass > s.cap.mass * 1.5 && a.cap.firepower > 0).sort((a, b) => b.cap.mass - a.cap.mass || a.id.localeCompare(b.id))[0];
        if (kin) {
            const n = target ? (0, math_1.normalize)(target.x - kin.x, target.y - kin.y) : { x: Math.cos(kin.angle), y: Math.sin(kin.angle) }, slot = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `guard:${kin.root}`)), r = kin.radius + s.radius + 220;
            // A guardian must not stand in its ward's committed contact/ram corridor.
            const contactApproach = kin.tactical?.role === 'melee' || kin.currentMission.kind === 'ram', lane = contactApproach ? (slot >= 0 ? slot + 1 : slot) : slot;
            const ahead = contactApproach ? r * .12 : r, lateral = contactApproach ? lane * r : lane * (s.radius * 2.5 + 120);
            const point = { x: kin.x + n.x * ahead - n.y * lateral, y: kin.y + n.y * ahead + n.x * lateral };
            const v = (0, navigation_1.arrivalVelocity)(s, point);
            return { point, velocity: (0, navigation_1.limited)({ x: v.x + kin.vx, y: v.y + kin.vy }, s.cap.maxSpeed), heading: Math.atan2(n.y, n.x), trace: 'Living perimeter · persistent guard station' };
        }
    }
    if (d.behavior === 'melee' && target)
        return (0, engagement_motion_1.meleeMotion)(w, s, target);
    return;
}

},
"core/blackwake":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blackwakeRules = void 0;
exports.blackwakePositions = blackwakePositions;
exports.flagshipOperational = flagshipOperational;
exports.buildBlackwake = buildBlackwake;
const ai_capabilities_1 = require("./ai-capabilities");
const content_1 = require("./content");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const simulation_1 = require("./simulation");
exports.blackwakeRules = {
    seed: 73, duration: 30, deadline: 120, radius: 330,
    rendezvous: { point: { x: -1200, y: 0 }, radius: 350, required: 2, seconds: 45 }
};
function blackwakePositions(plan) {
    if (plan !== 'line' && plan !== 'flank')
        throw Error('Unknown Blackwake deployment.');
    return [
        { name: 'Resolute', x: -870, y: -125 },
        { name: 'Ember', ...(plan === 'line' ? { x: -870, y: 125 } : { x: -280, y: 865 }) },
        { name: 'Kestrel', x: -1130, y: -310 },
        { name: 'Wisp', ...(plan === 'line' ? { x: -730, y: 340 } : { x: 80, y: 730 }) }
    ];
}
// The same hull must retain both systems. Separate fragments cannot combine their capabilities.
function flagshipOperational(w) {
    const lead = w.ships.find(s => s.team === 0 && s.id === s.root && s.name === 'Resolute');
    if (!lead)
        return false;
    const { mobile, usableWeapons } = (0, ai_capabilities_1.assessShip)(lead);
    return mobile && usableWeapons > 0;
}
function buildBlackwake(plan) {
    const positions = blackwakePositions(plan);
    const blue = [
        (0, content_1.blueprint)('cormorant', { name: positions[0].name }),
        (0, content_1.blueprint)('cormorant', { name: positions[1].name, weapon: 'plasma' }),
        (0, content_1.blueprint)('lancer', { name: positions[2].name, weapon: 'torpedo', doctrine: 'artillery' }),
        (0, content_1.blueprint)('needle', { name: positions[3].name, weapon: 'beam', engine: 1.6 })
    ];
    const red = [
        (0, content_1.blueprint)('cormorant', { name: 'Gallows', weapon: 'plasma' }),
        (0, content_1.blueprint)('needle', { name: 'Rook', weapon: 'beam' }),
        (0, content_1.blueprint)('cormorant', { name: 'Scour', weapon: 'railgun' }),
        (0, content_1.blueprint)('lancer', { name: 'Vigil', weapon: 'torpedo', doctrine: 'artillery' })
    ];
    const single = (blueprint) => ({ blueprint, count: 1 });
    const { seed, duration, deadline, radius } = exports.blackwakeRules;
    const w = (0, simulation_1.createWorld)({ mode: 'custom', seed, blue: blue.map(single), red: red.map(single) });
    w.objective = { kind: 'control', title: 'BLACKWAKE RELAY', point: { x: 0, y: 0 },
        radius, duration, deadline, progress: [0, 0], contested: false };
    const rally = exports.blackwakeRules.rendezvous;
    w.afterControl = { ...rally, point: { ...rally.point } };
    w.terrain.push({ id: 'blackwake-north', kind: 'asteroid', x: 10, y: -530, radius: 105, seed: 12 }, { id: 'blackwake-spur', kind: 'asteroid', x: -545, y: 535, radius: 95, seed: 18 });
    const eastern = [{ x: 560, y: -115 }, { x: 490, y: 145 }, { x: 920, y: 350 }, { x: 1090, y: -325 }];
    const fleet = [...blue, ...red];
    for (const [i, s] of w.ships.entries()) {
        const { x, y } = positions[i] ?? eastern[i - blue.length];
        s.name = s.initial.name = fleet[i].name;
        s.x = x;
        s.y = y;
        s.home = { x, y };
        s.desired = { x, y };
        s.angle = s.desiredAngle = Math.atan2(-y, -x);
    }
    // Discard all observations earned at the underlying custom scenario's temporary spawn points.
    (0, observation_1.setVisibility)(w, 'sensors');
    const stations = [{ x: 125, y: -120 }, { x: 125, y: 120 }, { x: 245, y: 0 }];
    const attackers = w.ships.filter(s => s.team === 1);
    for (const [i, point] of stations.entries()) {
        const receipt = (0, permissions_1.issue)(w, 'opponent', { type: 'mission', ships: [attackers[i].id],
            mission: { kind: 'move', point } });
        if (!receipt.ok)
            throw Error(receipt.message);
    }
    return w;
}

},
"core/carriers":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTIVE_WING_LIMIT_PER_TEAM = void 0;
exports.usefulSortie = usefulSortie;
exports.wingRepresentatives = wingRepresentatives;
exports.flightMode = flightMode;
exports.sortieHome = sortieHome;
exports.updateCarriers = updateCarriers;
exports.drainLocalEnergy = drainLocalEnergy;
exports.carrierLaunchReach = carrierLaunchReach;
exports.carrierStation = carrierStation;
exports.rallyPoint = rallyPoint;
exports.wingMission = wingMission;
exports.departureMotion = departureMotion;
const traffic_1 = require("./traffic");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const content_1 = require("./content");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const fire_control_1 = require("./fire-control");
const asteroids_1 = require("./asteroids");
const navigation_1 = require("./navigation");
exports.ACTIVE_WING_LIMIT_PER_TEAM = 36;
function usefulSortie(s) { return !!s.sortie && s.parts.length > 0 && s.cap.armed > 0 && (s.cap.generation > 1 || s.cap.stored > 1); }
function wingRepresentatives(ships) { const roots = new Map(); for (const s of ships)
    if (usefulSortie(s)) {
        const old = roots.get(s.root);
        if (!old || s.cap.mass > old.cap.mass)
            roots.set(s.root, s);
    } return [...roots.values()]; }
function flightMode(w, s) { return (0, permissions_1.winningIntent)(w, s, 'targeting')?.flightMode || s.initial.flightMode || 'auto'; }
function sortieHome(w, s) {
    if (!s.sortie)
        return;
    return w.ships.find(h => h.root === s.sortie.carrierRoot && h.parts.some(p => p.id === s.sortie.bayId && p.hp > 0 && p.deck));
}
/** Clearance is a safety check, not added sensor intelligence: no hidden positions are returned. */
function clearLaunch(w, mother, p, craft) {
    if (p.deck?.protected && p.deck.launchOffset && p.deck.exitOffset) {
        const local = { x: p.x + p.deck.launchOffset.x, y: p.y + p.deck.launchOffset.y };
        const q = (0, math_1.rotate)(local.x, local.y, mother.angle), exit = (0, math_1.rotate)(p.x + p.deck.exitOffset.x, p.y + p.deck.exitOffset.y, mother.angle);
        craft.x = mother.x + q.x;
        craft.y = mother.y + q.y;
        craft.angle = Math.atan2(exit.y - q.y, exit.x - q.x);
        if (w.terrain.some(t => t.kind === 'asteroid' && (0, math_1.dist)(t, craft) < t.radius + craft.radius + 18))
            return false;
        if (w.ships.some(s => s.parts.length && (0, math_1.dist)(s, craft) < s.radius + craft.radius + 20 && (0, geometry_1.bodyContact)(s, craft)))
            return false;
        const offsets = p.deck.exitPath || [p.deck.exitOffset], points = offsets.map(q => { const z = (0, math_1.rotate)(p.x + q.x, p.y + q.y, mother.angle); return { x: mother.x + z.x, y: mother.y + z.y }; });
        // Validate every leg of the protected departure corridor, including the craft's swept width.
        // A gallery can bend around containment armor; it does not phase through that armor.
        let from = { x: craft.x, y: craft.y };
        for (const end of points) {
            const v = (0, math_1.normalize)(end.x - from.x, end.y - from.y), r = craft.radius + 12;
            const corner = (point, side) => ({ x: point.x - v.y * r * side, y: point.y + v.x * r * side });
            const lane = [corner(from, -1), corner(end, -1), corner(end, 1), corner(from, 1)];
            if (w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.pointSegment)(t, from, end) < t.radius + r && (0, geometry_1.polygonContact)(lane, (0, asteroids_1.rockPolygon)(t))))
                return false;
            for (const hull of w.ships) {
                // Deck traffic knows friendly material. Hidden hostiles cannot veto a
                // distant route. Physical overlap at the spawn was checked above.
                if (hull.team !== mother.team || hull.neutral || !hull.parts.length || (0, math_1.pointSegment)(hull, from, end) > hull.radius + r)
                    continue;
                // Adjacent ports can feed the same gallery in sequence. The lead
                // pilot is already under way, with ordinary traffic separation.
                if ((0, traffic_1.inLaunchLane)(w, mother, hull) && hull.wingLaunchedAt === w.time)
                    continue;
                if ((0, geometry_1.materialPolygonContact)(hull, lane))
                    return false;
            }
            from = end;
        }
        craft.angle = Math.atan2(points[0].y - craft.y, points[0].x - craft.x);
        craft.departure = { carrierRoot: mother.root, bayId: p.id, points: offsets.map(q => ({ ...q })), cursor: 0 };
        return true;
    }
    const offset = (0, math_1.rotate)(p.x, p.y, mother.angle), normal = (0, math_1.normalize)(offset.x, offset.y);
    const base = Math.atan2(normal.y, normal.x), unit = mother.cellSize || 7;
    for (const turn of [0, .45, -.45, .9, -.9]) {
        const a = base + turn, v = { x: Math.cos(a), y: Math.sin(a) };
        craft.x = mother.x + offset.x + v.x * (unit * 1.7 + craft.radius * 1.4 + 25);
        craft.y = mother.y + offset.y + v.y * (unit * 1.7 + craft.radius * 1.4 + 25);
        craft.angle = a;
        if (w.terrain.some(t => t.kind === 'asteroid' && (0, math_1.dist)(t, craft) < t.radius + craft.radius + 18))
            continue;
        if (w.ships.some(s => s.parts.length && (0, math_1.dist)(s, craft) < s.radius + craft.radius + 20 && (0, geometry_1.bodyContact)(s, craft)))
            continue;
        if (w.bounds && (0, math_1.dist)(craft, w.bounds.center) > w.bounds.radius)
            continue;
        return true;
    }
    return false;
}
function updateCarriers(w, dt) {
    const active = wingRepresentatives(w.ships), teamActive = [active.filter(s => s.team === 0).length, active.filter(s => s.team === 1).length];
    for (const s of w.ships.slice()) {
        const bays = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.kind === 'hangar' && p.deck);
        if (!bays.length) {
            s.flight = undefined;
            continue;
        }
        // Scramble accelerates actual deck work and permits a defensive launch without a contact.
        // The normal inventory, power, traffic, recall and active-wing checks remain in force.
        const scrambling = s.scrambleUntil !== undefined && w.tick <= s.scrambleUntil;
        const mode = flightMode(w, s), children = active.filter(a => a.sortie.carrierRoot === s.root && bays.some(b => b.id === a.sortie.bayId));
        const status = { bays: bays.length, stock: 0, active: children.length, available: 0, mode, progress: 0, reason: 'Ready / awaiting observed target' };
        const contacts = (0, observation_1.contactsForShip)(w, s).filter(c => !c.neutral && w.time - c.seen < 2.5 && c.assessment !== 'unarmed' && (0, math_1.dist)(s, (0, fire_control_1.targetSurface)(s, c)) < carrierLaunchReach(s));
        for (const p of bays) {
            const deck = p.deck, running = active.filter(a => a.sortie.carrierRoot === s.root && a.sortie.bayId === p.id).length;
            status.stock += deck.stock;
            status.available += p.connected && p.supplied > .05 ? 1 : 0;
            if (!deck.stock)
                continue;
            if (mode === 'hold' || mode === 'recall') {
                status.reason = mode === 'recall' ? 'Recall · regroup only / no replacement or repair' : 'Reserve held · existing wing keeps its orders';
                continue;
            }
            if (!p.connected || p.supplied <= .05) {
                status.reason = 'Launch work stopped · flight-deck power unavailable';
                continue;
            }
            deck.progress = Math.min(deck.cycle, deck.progress + dt * (scrambling ? 18 : 1) * Math.min(1.65, p.supplied) * (0, math_1.clamp)(p.hp / p.maxHp, .1, 1));
            status.progress = Math.max(status.progress, deck.progress / deck.cycle);
            if (running >= deck.activeLimit) {
                status.reason = 'Active wing cap · preserving reserve';
                continue;
            }
            if (teamActive[s.team] >= exports.ACTIVE_WING_LIMIT_PER_TEAM) {
                status.reason = 'Side-wide 36-craft deployment cap · reserve preserved';
                continue;
            }
            if (!contacts.length && !scrambling || s.neutral) {
                status.reason = 'Ready / awaiting observed target in launch envelope';
                continue;
            }
            if (deck.progress < deck.cycle) {
                status.reason = 'Flight deck cycling · supplied by weapon bus';
                continue;
            }
            // Retry blocked ports at 2 Hz, not thirty expensive hull constructions per second.
            if (w.tick % 15 !== 1)
                continue;
            const serial = deck.serial + 1, craft = (0, ships_1.makeShip)((0, content_1.wingBlueprint)(deck.wing), `wing-${w.nextId + 1}`, s.team, 0, 0);
            if (!clearLaunch(w, s, p, craft)) {
                status.reason = 'Launch lane obstructed · reserve preserved';
                continue;
            }
            ++w.nextId;
            deck.serial = serial;
            deck.stock--;
            deck.progress = 0;
            status.stock--;
            status.active++;
            p.mass = Math.max(deck.dryMass, p.mass - deck.craftMass);
            s.originalMass = Math.max(1, s.originalMass - deck.craftMass);
            s.revision++;
            s.staticParts = undefined;
            (0, geometry_1.rebuildHull)(s);
            craft.name = `${s.initial.name} / ${content_1.WINGS[deck.wing].label.split(' ')[0]} ${p.id}.${serial}`;
            craft.initial.name = craft.name;
            craft.sortie = { carrierRoot: s.root, bayId: p.id, serial, home: s.id };
            craft.vx = s.vx - s.omega * (craft.y - s.y) + Math.cos(craft.angle) * 12;
            craft.vy = s.vy + s.omega * (craft.x - s.x) + Math.sin(craft.angle) * 12;
            craft.desiredVelocity = { x: craft.vx, y: craft.vy };
            craft.wingLaunchedAt = w.time;
            craft.home = { x: s.x, y: s.y };
            craft.desired = { x: craft.x, y: craft.y };
            craft.desiredAngle = craft.angle;
            w.ships.push(craft);
            active.push(craft);
            teamActive[s.team]++;
            // A scope on a parent hull explicitly includes its spawned material descendants, just as splits.
            // Add IDs to every ancestor that already owns this parent, preserving all channel/expiry limits.
            for (const actor of w.actors)
                if (Array.isArray(actor.scope) && (0, ships_1.inScope)(actor, s) && !actor.scope.includes(craft.id))
                    actor.scope.push(craft.id);
            w.metrics.craftLaunched = (w.metrics.craftLaunched || 0) + 1;
            w.effects.push({ kind: 'launch', x: craft.x, y: craft.y, vx: s.vx, vy: s.vy, life: 1.2, maxLife: 1.2, size: Math.max(40, craft.radius * 1.3), team: s.team, angle: craft.angle });
            (0, ships_1.event)(w, 'system', `${s.name}: ${content_1.WINGS[deck.wing].label} launched · ${deck.stock} in this bay`, s.team, s.id);
            (0, ships_1.resolvePower)(s, 0);
            status.reason = 'Wing away · finite reserves';
        }
        // Summarize the whole ship, not whichever empty bay happened to be visited last.
        if (mode === 'hold' || mode === 'recall')
            status.reason = mode === 'recall' ? 'Recall · regroup only / no replacement or repair' : 'Reserve held · existing wing keeps its orders';
        else if (status.stock === 0)
            status.reason = 'Reserve exhausted · survivors remain independent';
        s.flight = status;
        if (w.tick % 6 === 1)
            coordinateWing(w, s, contacts);
        status.phase = s.wingPlan?.phase;
        status.sorties = s.wingPlan?.cycle || 0;
        status.mustering = active.filter(a => a.sortie?.carrierRoot === s.root && a.wingAssigned !== s.wingPlan?.cycle).length;
    }
}
/** A hardware impact can drain only its already connected island. Armor/frames insulate it. */
function drainLocalEnergy(w, s, part, budget) {
    if (part.kind === 'armor' || part.kind === 'structure' || !Number.isFinite(budget) || budget <= 0)
        return 0;
    const group = s.powerGroups?.find(g => g.includes(part));
    if (!group)
        return 0;
    let remaining = budget, drained = 0;
    for (const p of group)
        if (p.kind === 'capacitor' && p.hp > 0) {
            const amount = Math.min(remaining, p.charge);
            p.charge -= amount;
            remaining -= amount;
            drained += amount;
            if (remaining <= 0)
                break;
        }
    w.metrics.energyDrained = (w.metrics.energyDrained || 0) + drained;
    return drained;
}
function carrierLaunchReach(s) { return Math.max(9000, Math.min(24000, s.cap.sensors * .95 + s.radius)); }
function wingTarget(w, s, contacts) {
    const pref = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target, mode = flightMode(w, s);
    const active = contacts.filter(c => !c.neutral && c.assessment !== 'unarmed');
    if (pref) {
        const c = active.find(c => c.id === pref);
        if (c)
            return c;
    }
    return active.filter(c => mode !== 'defend' || (0, math_1.dist)(s, c) < s.radius + 3200 + c.radius).sort((a, b) => {
        const score = (c) => Math.max(100, (0, math_1.dist)(s, c) - c.radius) / (s.initial.wing === 'bomber' ? Math.max(1, c.radius / 150) : 1);
        return score(a) - score(b) || a.id.localeCompare(b.id);
    })[0];
}
/** A safe service point inside the operation envelope, not endless range-kiting into the belt. */
function carrierStation(w, s, target) {
    const home = s.home || s, reference = target || { x: 0, y: 0 }, away = (0, math_1.normalize)(home.x - reference.x, home.y - reference.y);
    // Keep the carrier behind the screen. Do not chase an enemy with the deck itself.
    let point = { x: home.x, y: home.y };
    if (target && target.radius > s.radius * .3 && (0, math_1.dist)(home, target) < s.radius + target.radius + 1500) {
        point = { x: target.x + away.x * (s.radius + target.radius + 1900), y: target.y + away.y * (s.radius + target.radius + 1900) };
    }
    if (target && (0, math_1.dist)(home, target) - target.radius > carrierLaunchReach(s) * .9) {
        const toward = (0, math_1.normalize)(target.x - home.x, target.y - home.y), advance = Math.min(carrierLaunchReach(s) * .45, (0, math_1.dist)(home, target) - target.radius - carrierLaunchReach(s) * .8);
        point = { x: home.x + toward.x * advance, y: home.y + toward.y * advance };
    }
    if (w.bounds) {
        const safe = Math.max(400, w.bounds.radius - s.radius - Math.max(550, s.radius * .25)), d = (0, math_1.dist)(point, w.bounds.center);
        if (d > safe) {
            const n = (0, math_1.normalize)(point.x - w.bounds.center.x, point.y - w.bounds.center.y);
            point = { x: w.bounds.center.x + n.x * safe, y: w.bounds.center.y + n.y * safe };
        }
    }
    return { point, heading: w.ships.some(c => (0, traffic_1.inLaunchLane)(w, s, c)) ? s.angle : target && target.radius > s.radius * .3 ? Math.atan2(target.y - s.y, target.x - s.x) - Math.PI / 2 : s.desiredAngle };
}
/** Individual muster points occupy a broad exterior arc, not a pile of fighters at one coordinate. */
function rallyPoint(w, home, craft, target) {
    const i = (0, traffic_1.trafficSlot)(w, craft, `wing:${home.root}`), lane = (0, traffic_1.signedLane)(i % 15), ring = Math.floor(i / 15);
    const angle = (target ? Math.atan2(target.y - home.y, target.x - home.x) : home.angle) + lane * .17;
    const r = home.radius + Math.max(500, craft.radius * 8) + ring * Math.max(280, craft.radius * 4) + (i % 2) * 180;
    return { x: home.x + Math.cos(angle) * r, y: home.y + Math.sin(angle) * r };
}
/** Finite launches are batched by readiness. Replacement craft muster instead of streaming solo. */
function coordinateWing(w, home, contacts) {
    const mode = flightMode(w, home), children = wingRepresentatives(w.ships).filter(s => s.sortie?.carrierRoot === home.root);
    const target = wingTarget(w, home, contacts);
    let plan = home.wingPlan;
    if (!plan)
        plan = home.wingPlan = { phase: 'muster', since: w.time, cycle: 0 };
    if (mode === 'recall') {
        plan.phase = 'recover';
        plan.since = w.time;
        return;
    }
    if (mode === 'hold')
        return;
    if (plan.phase === 'recover' && w.time - plan.since > 5) {
        plan.phase = 'muster';
        plan.since = w.time;
    }
    const deployed = children.filter(s => s.wingAssigned === plan.cycle && plan.cycle > 0);
    if (plan.phase === 'attack' && (w.time - plan.since > 48 || deployed.length < 2 || !target)) {
        plan.phase = 'recover';
        plan.since = w.time;
        return;
    }
    if (plan.phase === 'attack')
        return;
    const fresh = children.filter(s => (!s.wingAssigned || plan.phase !== 'attack') && !s.departure);
    const ready = fresh.filter(s => (0, math_1.dist)(s, rallyPoint(w, home, s, target)) < 1000);
    const batch = home.initial.wing === 'bomber' ? 3 : 6, stock = home.cap.reserveCraft || 0;
    const emergency = target && (0, math_1.dist)(home, target) - target.radius < home.radius + 1500;
    const minimum = emergency ? 2 : stock === 0 ? Math.min(batch, fresh.length) : batch;
    if (target && fresh.length >= Math.max(1, minimum) && (ready.length >= minimum || w.time - plan.since > 50 && fresh.length >= Math.max(2, minimum))) {
        plan.phase = 'attack';
        plan.since = w.time;
        plan.cycle++;
        plan.target = target.id;
        for (const craft of fresh)
            craft.wingAssigned = plan.cycle;
        w.metrics.wingSorties = (w.metrics.wingSorties || 0) + 1;
        (0, ships_1.event)(w, 'system', `${home.name}: wing sortie ${plan.cycle} · ${fresh.length} craft committed together`, home.team, home.id);
    }
}
/** Returns defaults only. Explicit player/agent movement orders always bypass this helper. */
function wingMission(w, s, home) {
    const reports = (0, observation_1.contactsForShip)(w, home).filter(c => w.time - c.seen < 3), target = wingTarget(w, home, reports), plan = home.wingPlan, mode = flightMode(w, home);
    if (mode === 'recall')
        return { kind: 'escort', target: home.id };
    const assigned = plan?.phase === 'attack' && s.wingAssigned === plan.cycle;
    if (assigned && target) {
        if (mode === 'defend' && (0, math_1.dist)(home, target) - target.radius > home.radius + 3200)
            return { kind: 'move', point: rallyPoint(w, home, s, target) };
        return { kind: s.initial.weapon === 'bomb' || target.radius > s.radius * 7 ? 'strike' : 'engage', target: target.id, point: { x: home.x, y: home.y }, leash: carrierLaunchReach(home) };
    }
    return { kind: 'move', point: rallyPoint(w, home, s, target) };
}
/** Local-frame sheltered launch transit. Ordinary hull/asteroid collision is never disabled.
 * Manual movement wins; recalling a wing does not refund stock or teleport it through plating. */
function departureMotion(w, s, home) {
    const d = s.departure;
    if (!d)
        return;
    const bay = home.parts.find(p => p.id === d.bayId && p.hp > 0 && p.deck);
    if (!bay?.deck?.launchOffset || d.cursor >= d.points.length) {
        s.departure = undefined;
        return;
    }
    const local = d.points[d.cursor], q = (0, math_1.rotate)(bay.x + local.x, bay.y + local.y, home.angle), point = { x: home.x + q.x, y: home.y + q.y };
    if ((0, math_1.dist)(s, point) < Math.max(80, s.radius * 1.5)) {
        d.cursor++;
        return departureMotion(w, s, home);
    }
    // Limit speed relative to the deck. Its translation and the local tangent
    // at the pilot (not the distant exit) are already part of the motion.
    const start = d.cursor ? d.points[d.cursor - 1] : bay.deck.launchOffset;
    const leg = (0, math_1.rotate)(local.x - start.x, local.y - start.y, home.angle), axis = (0, math_1.normalize)(leg.x, leg.y);
    const dx = point.x - s.x, dy = point.y - s.y;
    const cross = -axis.y * dx + axis.x * dy;
    // Correct sideways drift along the entire leg, not just at its far end.
    const approach = (0, navigation_1.arrivalVelocity)(s, point), along = axis.x * approach.x + axis.y * approach.y;
    const v = (0, navigation_1.limited)({ x: along * axis.x - cross * axis.y, y: along * axis.y + cross * axis.x }, 150);
    const velocity = (0, navigation_1.limited)({ x: v.x + home.vx - home.omega * (s.y - home.y), y: v.y + home.vy + home.omega * (s.x - home.x) }, s.cap.maxSpeed);
    return { point, velocity, heading: Math.atan2(point.y - s.y, point.x - s.x) };
}

},
"core/catalog-validation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTENT_CATALOG = void 0;
exports.inspectCatalog = inspectCatalog;
exports.assertCatalog = assertCatalog;
/** Build-time content contracts. These checks do not run inside the combat tick.
 * TypeScript checks shapes; this validator checks finite ranges and cross-table references.
 */
const content_1 = require("./content");
const operation_packs_1 = require("./operation-packs");
const scenarios_1 = require("./scenarios");
const validation_1 = require("./validation");
const drift_pack_1 = require("./drift-pack");
exports.CONTENT_CATALOG = { hulls: content_1.HULLS, parts: content_1.PARTS, weapons: content_1.WEAPONS, doctrines: content_1.DOCTRINES, utilities: content_1.UTILITIES, maps: operation_packs_1.MAPS, packs: operation_packs_1.OPERATION_PACKS, scenarios: scenarios_1.SCENARIOS, fittings: content_1.FITTINGS };
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function inspectCatalog(c = exports.CONTENT_CATALOG) {
    const issues = [];
    const fail = (path, message) => { issues.push({ path, message }); };
    const obj = (x, path) => {
        if (!x || typeof x !== 'object' || Array.isArray(x)) {
            fail(path, 'Expected an object');
            return;
        }
        return x;
    };
    const num = (x, path, min = 0, max = Number.MAX_SAFE_INTEGER, integer = false) => {
        if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max || (integer && !Number.isInteger(x)))
            fail(path, `Expected ${integer ? 'integer' : 'finite number'} in [${min}, ${max}]`);
    };
    const text = (x, path) => { if (typeof x !== 'string' || !x.trim())
        fail(path, 'Expected nonempty text'); };
    const ref = (table, x, path) => { if (!own(table, x))
        fail(path, 'Unknown reference: ' + String(x)); };
    const power = (x, path) => { const p = obj(x, path); if (!p)
        return; for (const k of ['engines', 'weapons', 'shields'])
        num(p[k], path + '.' + k, 0, 1); if (Number(p.engines) + Number(p.weapons) + Number(p.shields) < .01)
        fail(path, 'Power weights cannot all be zero'); };
    const fitting = (x, path) => { try {
        (0, validation_1.validateBlueprint)(x);
    }
    catch (e) {
        fail(path, e instanceof Error ? e.message : String(e));
    } };
    const fleet = (x, path) => {
        if (!Array.isArray(x) || !x.length || x.length > 12) {
            fail(path, 'Expected 1–12 fleet entries');
            return;
        }
        let total = 0;
        for (const [i, v] of x.entries()) {
            const f = obj(v, `${path}[${i}]`);
            if (!f)
                continue;
            num(f.count, `${path}[${i}].count`, 0, 70, true);
            total += Number(f.count);
            fitting(f.blueprint, `${path}[${i}].blueprint`);
        }
        num(total, path + '.total', 1, 120, true);
    };
    for (const [table, values] of Object.entries(c))
        if (table !== 'fittings' && (!values || typeof values !== 'object' || !Object.keys(values).length))
            fail(table, 'Registry must not be empty');
    for (const [id, v] of Object.entries(c.parts)) {
        const path = 'parts.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.label, path + '.label');
        for (const k of ['hp', 'mass'])
            num(p[k], path + '.' + k, Number.MIN_VALUE);
        for (const k of ['demand', 'output'])
            num(p[k], path + '.' + k);
    }
    for (const [id, v] of Object.entries(c.weapons)) {
        const path = 'weapons.' + id, p = obj(v, path);
        if (!p)
            continue;
        ref(c.parts, id, path);
        text(p.label, path + '.label');
        for (const k of ['range', 'damage', 'cooldown'])
            num(p[k], path + '.' + k, Number.MIN_VALUE);
        for (const k of ['speed', 'penetration', 'shieldFactor', 'armorFactor', 'splash', 'turnRate'])
            num(p[k], path + '.' + k);
        num(p.arc, path + '.arc', Number.MIN_VALUE, Math.PI * 2);
        for (const k of ['windup', 'drainFactor', 'shieldDisruption', 'premium', 'traverse', 'traverseScaling'])
            if (p[k] !== undefined)
                num(p[k], path + '.' + k);
        const delivery = p.delivery ?? 'projectile';
        if (!['projectile', 'beam', 'contact'].includes(String(delivery)))
            fail(path + '.delivery', 'Unknown delivery');
        if (p.splashShare !== undefined) {
            num(p.splashShare, path + '.splashShare', Number.MIN_VALUE, 1);
            if (delivery !== 'projectile' || !(Number(p.splash) > 0) || p.penetration !== 0)
                fail(path + '.splashShare', 'Shared splash requires a positive-radius, nonpenetrating projectile');
        }
        if (delivery === 'projectile' && !(Number(p.speed) > 0))
            fail(path + '.speed', 'Projectiles need positive speed');
        if (p.guided && (delivery !== 'projectile' || !(Number(p.turnRate) > 0)))
            fail(path + '.guided', 'Guidance requires a projectile with positive turn rate');
        if (p.interceptable && delivery !== 'projectile')
            fail(path + '.interceptable', 'Only projectiles can be intercepted');
        for (const k of ['guided', 'interceptable'])
            if (p[k] !== undefined && typeof p[k] !== 'boolean')
                fail(path + '.' + k, 'Expected boolean');
        if (p.pattern !== undefined) {
            const a = obj(p.pattern, path + '.pattern');
            if (a) {
                num(a.count, path + '.pattern.count', 1, 64, true);
                num(a.spacing, path + '.pattern.spacing', 0, Math.PI);
                num(a.jitter, path + '.pattern.jitter', 0, Math.PI);
            }
            if (delivery !== 'projectile')
                fail(path + '.pattern', 'Projectile patterns require projectile delivery');
        }
        if (p.contactSweep !== undefined) {
            const a = obj(p.contactSweep, path + '.contactSweep');
            if (a) {
                num(a.rays, path + '.contactSweep.rays', 1, 16, true);
                num(a.arc, path + '.contactSweep.arc', 0, Math.PI);
            }
            if (delivery !== 'contact')
                fail(path + '.contactSweep', 'Cutting sweeps require contact delivery');
        }
    }
    for (const [id, v] of Object.entries(c.doctrines)) {
        const path = 'doctrines.' + id, p = obj(v, path);
        if (!p)
            continue;
        if (p.id !== id)
            fail(path + '.id', 'Must match registry key');
        text(p.name, path + '.name');
        for (const k of ['range', 'aggression', 'retreat'])
            num(p[k], path + '.' + k, 0, 1);
        num(p.leash, path + '.leash');
        num(p.orbit, path + '.orbit', 0, 1);
        for (const k of ['approach', 'attack', 'withdraw'])
            power(p[k], path + '.' + k);
        if (!['center', 'engines', 'weapons', 'reactors', 'brain'].includes(String(p.focus)))
            fail(path + '.focus', 'Unknown aim focus');
        if (p.behavior !== undefined && !['melee', 'regenerate', 'guard', 'triage', 'picket', 'crossfire', 'siege'].includes(String(p.behavior)))
            fail(path + '.behavior', 'Unknown behavior adapter');
        if (p.recovery !== undefined) {
            const a = obj(p.recovery, path + '.recovery');
            if (a) {
                for (const k of ['enter', 'exit', 'reserveLow', 'reserveReady'])
                    num(a[k], path + '.recovery.' + k, 0, 1);
                for (const k of ['min', 'max', 'cooldown'])
                    num(a[k], path + '.recovery.' + k);
                if (Number(a.enter) > Number(a.exit) || Number(a.reserveLow) > Number(a.reserveReady) || Number(a.min) > Number(a.max))
                    fail(path + '.recovery', 'Recovery thresholds/deadlines must be ordered');
            }
        }
    }
    for (const [id, v] of Object.entries(c.hulls)) {
        const path = 'hulls.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.name, path + '.name');
        for (const k of ['nx', 'ny'])
            num(p[k], path + '.' + k, 1, 2048, true);
        num(p.bays, path + '.bays', 0, 128, true);
        num(p.engine, path + '.engine');
        num(p.cost, path + '.cost', Number.MIN_VALUE);
        if (p.cell !== undefined)
            num(p.cell, path + '.cell', Number.MIN_VALUE, 10000);
        if (p.drive !== undefined) {
            const d = obj(p.drive, path + '.drive');
            if (d)
                for (const k of ['thrust', 'turn', 'demand', 'mass'])
                    num(d[k], path + '.drive.' + k, Number.MIN_VALUE);
        }
        if (p.defaults !== undefined) {
            const d = obj(p.defaults, path + '.defaults');
            if (d) {
                if (d.weapon !== undefined)
                    ref(c.weapons, d.weapon, path + '.defaults.weapon');
                if (d.utility !== undefined)
                    ref(c.utilities, d.utility, path + '.defaults.utility');
                if (d.doctrine !== undefined)
                    ref(c.doctrines, d.doctrine, path + '.defaults.doctrine');
            }
        }
        if (p.anatomy !== undefined) {
            const a = obj(p.anatomy, path + '.anatomy');
            if (a) {
                num(a.biomass, path + '.anatomy.biomass', Number.MIN_VALUE);
                num(a.repairMultiplier, path + '.anatomy.repairMultiplier', Number.MIN_VALUE);
                const brain = obj(a.brain, path + '.anatomy.brain');
                if (brain) {
                    num(brain.x, path + '.anatomy.brain.x', -1, 1);
                    num(brain.y, path + '.anatomy.brain.y', -1, 1);
                }
            }
        }
        if (c === exports.CONTENT_CATALOG) {
            try {
                fitting((0, content_1.blueprint)(id), path + '.defaultFitting');
            }
            catch (e) {
                fail(path, String(e));
            }
        }
    }
    for (const [id, v] of Object.entries(c.utilities)) {
        const path = 'utilities.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.label, path + '.label');
        text(p.description, path + '.description');
        num(p.cost, path + '.cost');
        if (p.modules !== undefined && !own(drift_pack_1.MODULE_PACKAGES, id))
            fail(path + '.modules', 'Register paired hardware in MODULE_PACKAGES');
        if (own(drift_pack_1.MODULE_PACKAGES, id)) {
            const modules = p.modules;
            if (!Array.isArray(modules) || modules.length !== 2 || modules[0] === modules[1])
                fail(path + '.modules', 'Choose two distinct hardware sockets');
            else
                for (const [i, kind] of modules.entries()) {
                    const slot = path + '.modules[' + i + ']';
                    ref(c.parts, kind, slot);
                    if (!drift_pack_1.PACKAGE_PARTS.some(allowed => allowed === kind))
                        fail(slot, 'Module needs a specialized placement rule');
                }
        }
    }
    for (const [id, v] of Object.entries(c.maps)) {
        const path = 'maps.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.name, path + '.name');
        num(p.front, path + '.front', 1, 250000);
        if (!Array.isArray(p.terrain))
            fail(path + '.terrain', 'Expected terrain array');
        else
            for (const [i, t] of p.terrain.entries()) {
                const q = obj(t, `${path}.terrain[${i}]`);
                if (q) {
                    if (!['asteroid', 'nebula'].includes(String(q.kind)))
                        fail(`${path}.terrain[${i}].kind`, 'Unknown terrain');
                    num(q.x, `${path}.terrain[${i}].x`, -250000, 250000);
                    num(q.y, `${path}.terrain[${i}].y`, -250000, 250000);
                    num(q.radius, `${path}.terrain[${i}].radius`, Number.MIN_VALUE, 100000);
                }
            }
        if (!Array.isArray(p.labels))
            fail(path + '.labels', 'Expected label array');
        else
            for (const [i, l] of p.labels.entries()) {
                const q = obj(l, `${path}.labels[${i}]`);
                if (q) {
                    text(q.text, `${path}.labels[${i}].text`);
                    const point = obj(q.point, `${path}.labels[${i}].point`);
                    if (point) {
                        num(point.x, `${path}.labels[${i}].point.x`, -250000, 250000);
                        num(point.y, `${path}.labels[${i}].point.y`, -250000, 250000);
                    }
                }
            }
    }
    const numbers = new Set();
    for (const [id, v] of Object.entries(c.scenarios)) {
        const path = 'scenarios.' + id, p = obj(v, path);
        if (!p)
            continue;
        for (const k of ['number', 'title', 'description', 'detail', 'count', 'tactic'])
            text(p[k], path + '.' + k);
        if (numbers.has(String(p.number)))
            fail(path + '.number', 'Scenario number must be unique');
        numbers.add(String(p.number));
    }
    for (const [id, v] of Object.entries(c.packs)) {
        const path = 'packs.' + id, p = obj(v, path);
        if (!p)
            continue;
        ref(c.maps, p.map, path + '.map');
        ref(c.scenarios, id, path + '.scenario');
        if (!['sensors', 'civic', 'open'].includes(String(p.visibility)))
            fail(path + '.visibility', 'Invalid visibility');
        fleet(p.blue, path + '.blue');
        fleet(p.red, path + '.red');
    }
    c.fittings.forEach((v, i) => { const p = obj(v, `fittings[${i}]`); if (p)
        fitting(p.blueprint, `fittings[${i}].blueprint`); });
    if (c === exports.CONTENT_CATALOG)
        for (const id of Object.keys(scenarios_1.SCENARIOS)) {
            const f = (0, scenarios_1.authoredFleets)(id);
            if (f) {
                fleet(f.blue, `authoredFleets.${id}.blue`);
                fleet(f.red, `authoredFleets.${id}.red`);
            }
        }
    return issues;
}
function assertCatalog() {
    const errors = inspectCatalog();
    if (errors.length)
        throw Error('Content validation failed:\n' + errors.map(e => e.path + ': ' + e.message).join('\n'));
    return { hulls: Object.keys(content_1.HULLS).length, weapons: Object.keys(content_1.WEAPONS).length, utilities: Object.keys(content_1.UTILITIES).length, doctrines: Object.keys(content_1.DOCTRINES).length, scenarios: Object.keys(scenarios_1.SCENARIOS).filter(k => k !== 'custom').length, fittings: content_1.FITTINGS.length };
}

},
"core/close-defense":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.coolDefense = coolDefense;
exports.defenseReady = defenseReady;
exports.heatDefense = heatDefense;
const math_1 = require("./math");
function coolDefense(p, dt) {
    if (!p.closeDefense)
        return;
    p.defenseHeat = Math.max(0, (p.defenseHeat || 0) - dt * .085 * (p.coolingMultiplier || 1));
    if (p.defenseCooling && p.defenseHeat <= .32)
        p.defenseCooling = false;
    if (p.defenseHeat >= 1)
        p.defenseCooling = true;
}
function defenseReady(s, p, c, dt) {
    if (!p.closeDefense)
        return true;
    if (p.defenseCooling)
        return false;
    if (p.defenseTrack?.target !== c.id)
        p.defenseTrack = { target: c.id, lock: 0 };
    p.defenseTrack.lock = Math.min(2, p.defenseTrack.lock + dt * (0, math_1.clamp)(Math.min(c.quality, s.cap.tracking || .25), .1, 1) * (p.fireControl || 1));
    return p.defenseTrack.lock >= .45;
}
function heatDefense(p) {
    if (!p.closeDefense)
        return;
    p.defenseHeat = (p.defenseHeat || 0) + .36;
    if (p.defenseHeat >= 1)
        p.defenseCooling = true;
}

},
"core/collisions":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IMPACT = void 0;
exports.resolveImpact = resolveImpact;
exports.collideHulls = collideHulls;
const asteroids_1 = require("./asteroids");
const math_1 = require("./math");
const geometry_1 = require("./geometry");
const material_1 = require("./material");
const ships_1 = require("./ships");
exports.IMPACT = { restitution: .12, friction: .2, harmlessSpeed: 10, damagePerMJ: .9 };
const cross = (a, b) => a.x * b.y - a.y * b.x;
function localImpact(w, s, point, budget, other) {
    if (budget <= 0)
        return 0;
    const p = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle);
    const radius = (s.cellSize || math_1.CELL) * (4 + Math.min(5, Math.sqrt(budget / 55)));
    const candidates = (0, material_1.materialCandidates)(s, { minX: p.x - radius, minY: p.y - radius, maxX: p.x + radius, maxY: p.y + radius }).map(part => ({ part, d: Math.hypot(part.x - p.x, part.y - p.y) })).sort((a, b) => a.d - b.d || a.part.id - b.part.id);
    // Crush a local patch from the surface inward. Exhaustion cannot teleport damage to the far side.
    const reach = (s.cellSize || math_1.CELL) * (2 + Math.min(5, Math.sqrt(budget / 55)));
    const nearest = candidates[0]?.d ?? 0;
    const before = s.damageTaken;
    let remaining = budget;
    for (const { part, d } of candidates) {
        if (remaining < .01 || d > nearest + reach)
            break;
        if (part.hp <= 0)
            continue;
        const resistance = (part.kind === 'armor' || part.armored) ? .78 : 1;
        const cost = Math.min(remaining, part.hp / resistance);
        (0, ships_1.damagePart)(w, s, part, cost * resistance, other);
        remaining -= cost;
    }
    return s.damageTaken - before;
}
function impactFeedback(w, a, b, m, speed, energy, da, db) {
    const key = b ? [a.id, b.id].sort().join('|') : `${a.id}|terrain`;
    const previous = w.impactPairs.get(key) ?? -10;
    if (speed < exports.IMPACT.harmlessSpeed)
        return;
    w.metrics.collisions++;
    w.metrics.collisionDamage += da + db;
    if (b) {
        const pushedA = a.lastPushedBy && w.time - a.lastPushedBy.time < 180 && a.lastPushedBy.team !== b.team && !b.neutral, pushedB = b.lastPushedBy && w.time - b.lastPushedBy.time < 180 && b.lastPushedBy.team !== a.team && !a.neutral;
        if (pushedA || pushedB) {
            w.metrics.debrisImpacts = (w.metrics.debrisImpacts || 0) + 1;
            w.metrics.debrisDamage = (w.metrics.debrisDamage || 0) + (pushedA ? db : 0) + (pushedB ? da : 0);
            w.metrics.debrisStationDamage = (w.metrics.debrisStationDamage || 0) + (pushedA && b.cap.anchored ? db : 0) + (pushedB && a.cap.anchored ? da : 0);
        }
    }
    if (b && !a.neutral && !b.neutral && a.team === b.team) {
        w.metrics.friendlyCollisionDamage = (w.metrics.friendlyCollisionDamage || 0) + da + db;
        // Keep the inclusive historic counter. A shattered body's own pieces can
        // recontact without any captain making a traffic decision. Distinguish that
        // work from collisions between independent fleet roots; never disable it.
        const metric = a.root === b.root ? 'friendlyFragmentCollisionDamage' : 'friendlyFleetCollisionDamage';
        w.metrics[metric] = (w.metrics[metric] || 0) + da + db;
    }
    a.lastImpact = { time: w.time, speed, damage: da };
    if (b)
        b.lastImpact = { time: w.time, speed, damage: db };
    // Damage is impulse-derived every time; cooldown only deduplicates sound/text/visual receipts.
    if (w.time - previous < .65)
        return;
    w.impactPairs.set(key, w.time);
    const size = (0, math_1.clamp)(18 + Math.sqrt(energy) * 2.4, 20, 145);
    const vx = b ? (a.vx + b.vx) * .5 : a.vx, vy = b ? (a.vy + b.vy) * .5 : a.vy;
    w.effects.push({ kind: 'impact', x: m.point.x, y: m.point.y, vx: vx * .2, vy: vy * .2, life: 1.15, maxLife: 1.15, size, team: a.team, angle: Math.atan2(m.normal.y, m.normal.x), strength: (0, math_1.clamp)(Math.sqrt(energy) / 20, .12, 1), ships: b ? [a.id, b.id] : [a.id] });
    for (let i = 0; i < 8; i++) {
        const sign = i % 2 ? 1 : -1, v = 18 + i * 7;
        w.effects.push({ kind: 'debris', x: m.point.x, y: m.point.y, vx: vx - m.normal.y * v * sign + m.normal.x * (i - 4) * 3, vy: vy + m.normal.x * v * sign + m.normal.y * (i - 4) * 3, life: 1.8 + i * .1, maxLife: 2.5, size: 2 + i % 3, team: a.team, angle: i });
    }
    if (!a.neutral)
        (0, ships_1.event)(w, 'damage', `${a.name}: HULL IMPACT · ${Math.round(speed)} m/s closure · ${Math.round(da)} structural damage`, a.team, a.id);
    if (b && !b.neutral)
        (0, ships_1.event)(w, 'damage', `${b.name}: HULL IMPACT · ${Math.round(speed)} m/s closure · ${Math.round(db)} structural damage`, b.team, b.id);
}
/** Resolves one contact. Exported to allow deterministic momentum/energy regression fixtures. */
function resolveImpact(w, a, b, m, remainingContact) {
    let residual = m;
    const n = m.normal, ra = { x: m.point.x - a.x, y: m.point.y - a.y }, rb = b ? { x: m.point.x - b.x, y: m.point.y - b.y } : { x: 0, y: 0 };
    const ma = a.cap.anchored ? Infinity : Math.max(1, a.cap.mass), mb = b && !b.cap.anchored ? Math.max(1, b.cap.mass) : Infinity, ia = a.cap.anchored ? Infinity : Math.max(1, a.inertia), ib = b && !b.cap.anchored ? Math.max(1, b.inertia) : Infinity;
    const invA = 1 / ma, invB = 1 / mb;
    const va = { x: a.vx - a.omega * ra.y, y: a.vy + a.omega * ra.x }, vb = b ? { x: b.vx - b.omega * rb.y, y: b.vy + b.omega * rb.x } : { x: 0, y: 0 };
    const rel = { x: vb.x - va.x, y: vb.y - va.y }, vn = rel.x * n.x + rel.y * n.y;
    const effectiveInv = invA + invB + cross(ra, n) ** 2 / ia + cross(rb, n) ** 2 / ib;
    if (vn < 0 && effectiveInv > 0) {
        const restitution = -vn < exports.IMPACT.harmlessSpeed ? 0 : -vn > 45 ? .015 : exports.IMPACT.restitution;
        // Crush FIRST. Never separate or reflect off material this impact already erased.
        const energy = .5 / effectiveInv * Math.max(0, vn * vn - exports.IMPACT.harmlessSpeed ** 2) * (1 - restitution ** 2) / 1000;
        const budget = energy * exports.IMPACT.damagePerMJ;
        const da = localImpact(w, a, m.point, b ? budget * .5 : budget, b);
        const db = b ? localImpact(w, b, m.point, budget * .5, a) : 0;
        if (a.dirty && !a.neutral)
            (0, geometry_1.rebuildHull)(a);
        if (b?.dirty && !b.neutral)
            (0, geometry_1.rebuildHull)(b);
        residual = remainingContact ? remainingContact() : b ? (0, geometry_1.bodyContact)(a, b) : m;
        // No surviving contact: pay the dissipated work with a reciprocal impulse, then
        // retain the remaining forward momentum. This is discrete crush, not soft-body.
        const spent = budget > 0 ? (0, math_1.clamp)((da + db) / budget, 0, 1) : 0;
        const response = residual ? 1 + restitution : 1 - Math.sqrt(Math.max(0, 1 - spent * (1 - restitution ** 2)));
        const j = -response * vn / effectiveInv;
        const apply = (impulse) => {
            a.vx -= impulse.x * invA;
            a.vy -= impulse.y * invA;
            a.omega -= cross(ra, impulse) / ia;
            if (b) {
                b.vx += impulse.x * invB;
                b.vy += impulse.y * invB;
                b.omega += cross(rb, impulse) / ib;
            }
        };
        apply({ x: n.x * j, y: n.y * j });
        const tangent = { x: -n.y, y: n.x };
        const nowA = { x: a.vx - a.omega * ra.y, y: a.vy + a.omega * ra.x }, nowB = b ? { x: b.vx - b.omega * rb.y, y: b.vy + b.omega * rb.x } : { x: 0, y: 0 };
        const vt = (nowB.x - nowA.x) * tangent.x + (nowB.y - nowA.y) * tangent.y;
        const jt = (0, math_1.clamp)(-vt / (invA + invB + cross(ra, tangent) ** 2 / ia + cross(rb, tangent) ** 2 / ib), -j * exports.IMPACT.friction, j * exports.IMPACT.friction);
        apply({ x: tangent.x * jt, y: tangent.y * jt });
        impactFeedback(w, a, b, m, -vn, energy, da, db);
    }
    // Positional correction does not create velocity or damage.
    if (invA + invB === 0 || !residual)
        return;
    const correction = Math.max(0, residual.depth - .12) * .75 / (invA + invB), rn = residual.normal;
    a.x -= rn.x * correction * invA;
    a.y -= rn.y * correction * invA;
    if (b) {
        b.x += rn.x * correction * invB;
        b.y += rn.y * correction * invB;
    }
}
function collideHulls(w) {
    const hulls = new Map();
    const hull = (s) => { let h = hulls.get(s.id); if (!h) {
        h = (0, geometry_1.worldHull)(s);
        hulls.set(s.id, h);
    } return h; };
    // Sweep-and-prune over extents; no thousands of empty 240m hash buckets around a station.
    const bodies = w.ships.filter(s => s.parts.length > 0).sort((a, b) => (a.x - a.radius) - (b.x - b.radius) || a.id.localeCompare(b.id));
    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            if (b.x - b.radius > a.x + a.radius + math_1.CELL)
                break;
            if (Math.abs(a.y - b.y) > a.radius + b.radius + math_1.CELL || (0, math_1.dist)(a, b) > a.radius + b.radius + math_1.CELL)
                continue;
            if (a.root === b.root && w.time < Math.max(a.collisionGraceUntil, b.collisionGraceUntil))
                continue;
            if (a.cap.anchored && b.cap.anchored)
                continue;
            const m = (0, geometry_1.bodyContact)(a, b);
            if (!m)
                continue;
            resolveImpact(w, a, b, m);
            hulls.delete(a.id);
            hulls.delete(b.id);
        }
        for (const t of w.terrain) {
            if (t.kind !== 'asteroid' || (0, math_1.dist)(a, t) > a.radius + t.radius + math_1.CELL)
                continue;
            if ((t.hp ?? 1) <= 0)
                continue;
            const polygon = (0, asteroids_1.rockPolygon)(t), m = (0, geometry_1.materialPolygonContact)(a, polygon);
            if (m) {
                const rock = (0, asteroids_1.rockBody)(w, t), before = rock.parts[0].hp;
                resolveImpact(w, a, rock, m, () => rock.parts[0].hp > 0 ? (0, geometry_1.materialPolygonContact)(a, (0, asteroids_1.rockPolygon)(t)) : undefined);
                w.metrics.rockDamage = (w.metrics.rockDamage || 0) + before - rock.parts[0].hp;
                (0, asteroids_1.saveRock)(t, rock);
                hulls.delete(a.id);
            }
        }
    }
    const rocks = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0).sort((a, b) => a.x - a.radius - (b.x - b.radius));
    for (let i = 0; i < rocks.length; i++)
        for (let j = i + 1; j < rocks.length; j++) {
            const a = rocks[i], b = rocks[j];
            if (b.x - b.radius > a.x + a.radius)
                break;
            // A previous pair in this same sweep may have consumed either body.
            if (a.hp <= 0)
                break;
            if (b.hp <= 0 || Math.abs(a.y - b.y) > a.radius + b.radius || (0, math_1.dist)(a, b) > a.radius + b.radius)
                continue;
            const m = (0, geometry_1.polygonContact)((0, asteroids_1.rockPolygon)(a), (0, asteroids_1.rockPolygon)(b));
            if (!m)
                continue;
            const A = (0, asteroids_1.rockBody)(w, a), B = (0, asteroids_1.rockBody)(w, b), before = a.hp + b.hp;
            resolveImpact(w, A, B, m, () => A.parts[0].hp > 0 && B.parts[0].hp > 0 ? (0, geometry_1.polygonContact)((0, asteroids_1.rockPolygon)(a), (0, asteroids_1.rockPolygon)(b)) : undefined);
            (0, asteroids_1.saveRock)(a, A);
            (0, asteroids_1.saveRock)(b, B);
            w.metrics.rockDamage = (w.metrics.rockDamage || 0) + Math.max(0, before - (a.hp + b.hp));
        }
    if (w.tick % 300 === 0)
        for (const [key, time] of w.impactPairs)
            if (w.time - time > 10)
                w.impactPairs.delete(key);
}

},
"core/commands":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COMMAND_CHANNELS = void 0;
exports.validateOrder = validateOrder;
exports.validateActorGrant = validateActorGrant;
const math_1 = require("./math");
const content_1 = require("./content");
exports.COMMAND_CHANNELS = ['movement', 'targeting', 'power', 'doctrine'];
const record = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
function text(x, name, max = 160) {
    if (typeof x !== 'string' || !x.length || x.length > max)
        throw Error(`${name} must be a nonempty string of at most ${max} characters`);
    return x;
}
function number(x, name, min, max) {
    if (!(0, math_1.finite)(x) || x < min || x > max)
        throw Error(`Invalid ${name}`);
    return x;
}
function choice(x, values, name) {
    if (typeof x !== 'string' || !values.includes(x))
        throw Error(`Invalid ${name}`);
    return x;
}
function validateOrder(value) {
    if (!record(value))
        throw Error('Command must be an object');
    const x = value;
    const type = choice(x.type, ['mission', 'power', 'target', 'doctrine', 'release', 'manual', 'flight', 'ability'], 'command type');
    if (!Array.isArray(x.ships) || x.ships.length < 1 || x.ships.length > 300)
        throw Error('Select 1–300 ship IDs');
    const out = { type, ships: [...new Set(x.ships.map(id => text(id, 'Ship ID')))] };
    if (x.duration !== undefined)
        out.duration = number(x.duration, 'duration', 0, 86400);
    if (x.priority !== undefined)
        out.priority = number(x.priority, 'priority', 0, 100);
    if (x.note !== undefined) {
        if (typeof x.note !== 'string' || x.note.length > 240)
            throw Error('Note too long');
        out.note = x.note;
    }
    if (type === 'mission') {
        if (!record(x.mission))
            throw Error('Mission must be an object');
        const m = x.mission;
        const mission = { kind: choice(m.kind, ['engage', 'move', 'hold', 'ram', 'push', 'broadside', 'strike', 'orbit', 'escort', 'retreat', 'flank'], 'mission') };
        if (m.point !== undefined) {
            if (!record(m.point))
                throw Error('Waypoint must be an object');
            mission.point = { x: number(m.point.x, 'waypoint x', -250000, 250000), y: number(m.point.y, 'waypoint y', -250000, 250000) };
        }
        if (mission.kind === 'move' && !mission.point)
            throw Error('Move needs a waypoint');
        if (m.target !== undefined)
            mission.target = text(m.target, 'Target ID');
        if (mission.kind === 'ram' && !mission.target)
            throw Error('Ram needs a hostile contact');
        if (m.range !== undefined)
            mission.range = number(m.range, 'range', 0, 100000);
        if (m.leash !== undefined)
            mission.leash = number(m.leash, 'leash', 0, 200000);
        if (m.facing !== undefined)
            mission.facing = number(m.facing, 'facing', -Number.MAX_VALUE, Number.MAX_VALUE);
        if (m.side !== undefined) {
            if (m.side !== 1 && m.side !== -1)
                throw Error('Side must be -1 or 1');
            mission.side = m.side;
        }
        out.mission = mission;
    }
    if (type === 'power') {
        if (!record(x.power))
            throw Error('Power must be an object');
        const p = x.power;
        const power = { engines: number(p.engines, 'engine weight', 0, 1), weapons: number(p.weapons, 'weapon weight', 0, 1), shields: number(p.shields, 'shield weight', 0, 1) };
        if (power.engines + power.weapons + power.shields < .01)
            throw Error('Power weights must have a positive total');
        if (p.mode !== undefined)
            power.mode = choice(p.mode, ['normal', 'charge', 'burst'], 'power mode');
        if (p.regeneration !== undefined)
            power.regeneration = choice(p.regeneration, ['auto', 'hold', 'burst'], 'regeneration mode');
        out.power = power;
    }
    if (type === 'ability')
        out.ability = choice(x.ability, ['boost', 'salvo', 'scramble'], 'pilot ability');
    if (type === 'manual') {
        if (!record(x.manual))
            throw Error('Manual control must be an object');
        const m = x.manual;
        out.manual = { heading: number(m.heading, 'heading', -Number.MAX_VALUE, Number.MAX_VALUE), throttle: number(m.throttle, 'throttle', -1, 1), strafe: number(m.strafe, 'strafe', -1, 1) };
        if (m.turn !== undefined)
            out.manual.turn = number(m.turn, 'turn', -1, 1);
        if (m.brake !== undefined) {
            if (typeof m.brake !== 'boolean' || m.turn === undefined)
                throw Error('Brake requires direct steering and a boolean');
            out.manual.brake = m.brake;
        }
    }
    if (type === 'flight')
        out.flightMode = choice(x.flightMode, ['auto', 'hold', 'recall', 'defend', 'assault'], 'flight mode');
    if (type === 'doctrine') {
        const id = text(x.doctrine, 'Doctrine ID');
        if (!Object.prototype.hasOwnProperty.call(content_1.DOCTRINES, id))
            throw Error('Unknown doctrine');
        out.doctrine = id;
    }
    if (type === 'target') {
        if (x.target !== undefined)
            out.target = text(x.target, 'Target ID');
        if (x.focus !== undefined)
            out.focus = choice(x.focus, ['center', 'engines', 'weapons', 'reactors', 'brain'], 'target preference');
        if (x.targetPolicy !== undefined)
            out.targetPolicy = choice(x.targetPolicy, ['threat', 'nearest', 'finish'], 'target policy');
    }
    if (type === 'release' && x.channels !== undefined) {
        if (!Array.isArray(x.channels) || x.channels.length > exports.COMMAND_CHANNELS.length)
            throw Error('Channels must be an array of channel names');
        out.channels = [...new Set(x.channels.map(c => choice(c, exports.COMMAND_CHANNELS, 'channel')))];
    }
    return out;
}
/** Project grants rather than spreading transport objects into live authority state. */
function validateActorGrant(value) {
    if (!record(value))
        throw Error('Grant must be an object');
    const x = value;
    const id = text(x.id, 'Actor ID', 48);
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || ['__proto__', 'constructor', 'prototype'].includes(id))
        throw Error('Invalid actor ID');
    if (typeof x.enabled !== 'boolean' || typeof x.canDelegate !== 'boolean' || (x.canInstallCode !== undefined && typeof x.canInstallCode !== 'boolean'))
        throw Error('Invalid grant flags');
    if (!Array.isArray(x.channels) || x.channels.length > 4)
        throw Error('Invalid grant channels');
    const channels = [...new Set(x.channels.map(c => choice(c, exports.COMMAND_CHANNELS, 'channel')))];
    let scope;
    if (x.scope === 'all')
        scope = 'all';
    else {
        if (!Array.isArray(x.scope) || x.scope.length > 300)
            throw Error('Scope must be all or up to 300 ship IDs');
        scope = [...new Set(x.scope.map(id => text(id, 'Scope ID')))];
    }
    const out = { id, name: text(x.name, 'Actor name', 64), scope, channels, observe: choice(x.observe, ['fleet', 'scope'], 'observation scope'), priority: number(x.priority, 'priority', 0, 100), expires: number(x.expires, 'expiry', 0, Number.MAX_SAFE_INTEGER), enabled: x.enabled, canDelegate: x.canDelegate, kind: choice(x.kind, ['local', 'external'], 'actor kind') };
    if (x.canInstallCode !== undefined)
        out.canInstallCode = x.canInstallCode;
    if (x.policy !== undefined) {
        const id = text(x.policy, 'Policy ID');
        if (!Object.prototype.hasOwnProperty.call(content_1.DOCTRINES, id))
            throw Error('Unknown policy');
        out.policy = id;
    }
    return out;
}

},
"core/components":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.needsControlRecovery = exports.systemEnabled = void 0;
exports.resolveControl = resolveControl;
exports.hasActiveSystems = hasActiveSystems;
exports.canAct = canAct;
exports.capabilityReason = capabilityReason;
const resources_1 = require("./resources");
const nerves = new WeakMap();
const controlKinds = new WeakMap();
function resolveControl(s, dt) {
    let kinds = controlKinds.get(s);
    const material = s.materialRevision ?? s.revision;
    if (!kinds || kinds.parts !== s.parts || kinds.revision !== material) {
        kinds = { parts: s.parts, revision: material, needed: s.parts.some(p => p.controlRequired || p.controlSource) };
        controlKinds.set(s, kinds);
    }
    if (!kinds.needed)
        return;
    const available = new Set();
    for (const group of s.powerGroups || []) {
        const energy = group.reduce((n, p) => n + (p.kind === 'reactor' ? p.output * Math.max(.15, p.hp / p.maxHp) : p.kind === 'capacitor' && dt > 0 && s.power.mode !== 'charge' ? (0, resources_1.dischargeAllowance)(p, dt) / dt : 0), 0);
        const sources = group.filter(p => p.controlSource && p.hp > 0), demand = sources.reduce((n, p) => n + p.demand, 0), supply = s.power.mode === 'charge' ? energy * .32 : energy;
        if (supply >= demand)
            for (const p of sources)
                available.add(p.id);
    }
    const sources = [...available].sort((a, b) => a - b).join(','), revision = s.materialRevision ?? s.revision;
    let cache = nerves.get(s);
    if (!cache || cache.revision !== revision || cache.sources !== sources || s.dirty) {
        const parts = new Map(s.parts.filter(p => p.hp > 0 && p.controlConductor).map(p => [p.id, p])), reached = new Set(), queue = [];
        for (const id of available) {
            const p = parts.get(id);
            if (p) {
                queue.push(p);
                reached.add(id);
            }
        }
        for (let i = 0; i < queue.length; i++)
            for (const id of s.structuralGraph?.get(queue[i].id) || []) {
                const p = parts.get(id);
                if (p && !reached.has(id)) {
                    reached.add(id);
                    queue.push(p);
                }
            }
        cache = { revision, sources, reached };
        nerves.set(s, cache);
    }
    for (const p of s.parts)
        p.controlled = !p.controlRequired || cache.reached.has(p.id);
}
const systemEnabled = (p) => p.hp > 0 && (!p.controlRequired || p.controlled === true);
exports.systemEnabled = systemEnabled;
function hasActiveSystems(s) {
    const c = s.cap;
    if (c.controlledFraction === 0)
        return false;
    return c.generation > 0 || c.stored > 0 || c.sensors > 0 || c.comms > 0 || c.acceleration > 0 || c.turn > 0 || c.firepower > 0 || c.repairRate > 0 || (c.serviceRate || 0) > 0 || (c.launchReady || 0) > 0;
}
function canAct(s) {
    const c = s.cap;
    return c.acceleration > 0 || c.turn > 0 || c.firepower > 0 || (c.serviceRate || 0) > 0 || (c.launchReady || 0) > 0 || (c.grappleForce || 0) > 0;
}
/** Explicit reason from present physical capabilities, not a cosmetic damage-state enum. */
function capabilityReason(s) {
    if (s.parts.some(p => p.controlRequired) && !s.parts.some(p => p.controlRequired && p.controlled))
        return 'Neural path lost · no powered brain in surviving tissue';
    if (!hasActiveSystems(s))
        return 'Passive wreck · no powered active systems';
    return undefined;
}
/** A surviving but browned-out brain may recover from a power order; a missing brain may not. */
const needsControlRecovery = (s) => s.cap.brains === 0 && (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.controlSource);
exports.needsControlRecovery = needsControlRecovery;

},
"core/content":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DRIFT_FITTINGS = exports.WINGS = exports.BATTERY_LAYOUTS = exports.CONTACT_TTL = exports.TILE_STYLES = exports.ARMOR_LAYOUTS = exports.ARMORS = exports.REACTORS = exports.FITTINGS = exports.UTILITIES = exports.WEAPONS = exports.PARTS = exports.DRIFT_WEAPONS = exports.DOCTRINES = exports.DEFAULT_POWER = exports.HULLS = exports.isModulePackage = exports.MODULE_PACKAGES = exports.DRIFT_HULLS = void 0;
exports.isWeapon = isWeapon;
exports.weaponDelivery = weaponDelivery;
exports.isGuided = isGuided;
exports.isInterceptable = isInterceptable;
exports.blueprint = blueprint;
exports.cost = cost;
exports.wingBlueprint = wingBlueprint;
exports.carrierBayCount = carrierBayCount;
exports.deckSpecification = deckSpecification;
const drift_pack_1 = require("./drift-pack");
var drift_pack_2 = require("./drift-pack");
Object.defineProperty(exports, "DRIFT_HULLS", { enumerable: true, get: function () { return drift_pack_2.DRIFT_HULLS; } });
Object.defineProperty(exports, "MODULE_PACKAGES", { enumerable: true, get: function () { return drift_pack_2.MODULE_PACKAGES; } });
Object.defineProperty(exports, "isModulePackage", { enumerable: true, get: function () { return drift_pack_2.isModulePackage; } });
exports.HULLS = {
    saros: { name: 'Saros', nx: 43, ny: 19, bays: 4, engine: 6, cost: 16000, tag: 'LANCE DESTROYER', cell: 14, guns: 4, shape: 'fork', drive: { thrust: 1.8, turn: 2.2, demand: 1.45, mass: 1.3 }, description: 'A slender twin-spar gunship. Wind up focused lances, hold a real firing solution, then displace. Fragile spars punish careless charges.', defaults: { weapon: 'lance', utility: 'firecontrol', doctrine: 'siege', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.4 } },
    moraine: { name: 'Moraine', nx: 53, ny: 29, bays: 5, engine: 7, cost: 46000, tag: 'SIEGE ARSENAL', cell: 21, guns: 6, shape: 'diamond', drive: { thrust: 2, turn: 2, demand: 1.6, mass: 1.4 }, description: 'A hollow siege frame with deep-penetrating sabot accelerators. Slow heavy rounds punish large targets; fighters can exploit the reload.', defaults: { weapon: 'sabot', utility: 'firecontrol', doctrine: 'siege', batteryLayout: 'axial', reactorType: 'fusion', armorLayers: 2, engine: 1.5 } },
    hospice: { name: 'Hospice', nx: 37, ny: 31, bays: 4, engine: 5, cost: 18000, tag: 'REPAIR TENDER', cell: 14, guns: 2, shape: 'diamond', drive: { thrust: 2, turn: 2, demand: 1.4, mass: 1.3 }, description: 'A mobile maintenance lattice. Finite nanoforge charges restore allied surviving parts through clear, short-range service corridors. No resurrection or replenishment.', defaults: { weapon: 'beam', utility: 'nanoforge', doctrine: 'triage', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6, armor: 1.2 } },
    bellwether: { name: 'Bellwether', nx: 29, ny: 21, bays: 3, engine: 5, cost: 1900, tag: 'EW / RELAY PICKET', guns: 2, shape: 'crescent', description: 'A fast communications crescent carrying jammers and a relay mast. Pickets ahead of an armed ward; suppression beams weaken shields and drain struck capacitor islands.', defaults: { weapon: 'siphon', utility: 'relay', defense: 'jammer', doctrine: 'picket', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6 } },
    censer: { name: 'Censer', nx: 33, ny: 25, bays: 3, engine: 5, cost: 3200, tag: 'INTERCEPTION ESCORT', guns: 4, shape: 'ring', description: 'A small open ring with flechette fans, point defense and powered heat exchangers. Takes an exterior picket station; cooling only helps connected defense posts.', defaults: { weapon: 'flechette', utility: 'heatsink', defense: 'pd', doctrine: 'picket', batteryLayout: 'distributed', reactorType: 'fusion', engine: 1.5 } },
    veilfin: { name: 'Veilfin', nx: 39, ny: 25, bays: 3, engine: 6, cost: 17000, tag: 'LIVING / FLANK PREDATOR', cell: 14, guns: 4, shape: 'ray', drive: { thrust: 1.8, turn: 2, demand: 1.4, mass: 1.3 }, description: 'A broad nervous mantle and tapered spinal tail. Takes a committed oblique firing bearing, suppresses shields with siphon organs, and regrows tissue from finite biomass. No shields.', anatomy: { brain: { x: -.27, y: 0 }, repairMultiplier: 8, biomass: 10500 }, defaults: { weapon: 'siphon', utility: 'repair', doctrine: 'crossfire', defense: 'none', batteryLayout: 'axial', reactorType: 'fusion', engine: 1.6 } },
    gnath: { name: 'Gnath', nx: 25, ny: 19, bays: 2, engine: 4, cost: 1450, tag: 'LIVING / MAULER', guns: 4, shape: 'arthropod', description: 'A jointed hunter with paired cutting mandibles. Its thin waist conducts neural control; severed claws go inert.', anatomy: { brain: { x: -.32, y: 0 }, repairMultiplier: 5, biomass: 1400 }, defaults: { weapon: 'claw', defense: 'none', utility: 'repair', doctrine: 'mauler', engine: 1.6, reactor: 1.4, reactorType: 'fusion', armor: 1.15, batteryLayout: 'axial' } },
    vesper: { name: 'Vespermaw', nx: 35, ny: 25, bays: 3, engine: 5, cost: 12000, tag: 'LIVING / SPORE STALKER', cell: 14, guns: 4, shape: 'polyp', description: 'A swollen spore sac on a nervous stalk. Guided cysts can be intercepted. It withdraws briefly to mend and bud new tissue, then returns. Biomass is finite.', anatomy: { brain: { x: -.2, y: 0 }, repairMultiplier: 7, biomass: 6000 }, defaults: { weapon: 'spore', defense: 'none', utility: 'repair', doctrine: 'stalker', engine: 1.5, reactorType: 'fusion', batteryLayout: 'axial' } },
    bastionleaf: { name: 'Bastionleaf', nx: 41, ny: 33, bays: 4, engine: 6, cost: 35000, tag: 'LIVING / BROOD GUARD', cell: 21, guns: 6, shape: 'mantle', description: 'Layered chitin, defensive spore organs and a fragile central ganglion. Guards larger kin instead of stacking on their center.', anatomy: { brain: { x: -.24, y: 0 }, repairMultiplier: 9, biomass: 16000 }, defaults: { weapon: 'spore', defense: 'none', utility: 'repair', doctrine: 'broodguard', armor: 1.4, armorLayers: 2, reactorType: 'fusion', batteryLayout: 'distributed' } },
    myriarch: { name: 'Myriarch', nx: 61, ny: 49, bays: 6, engine: 8, cost: 140000, tag: 'LIVING / GANGLION TITAN', cell: 28, guns: 8, drive: { thrust: 4.4, turn: 6, demand: 2.5, mass: 2.0 }, shape: 'medusa', description: 'One brain, many vascular limbs. Long mandibles, protected metabolic organs, rechargeable regenerative surges and deep but finite fabrication reserves. Killing it does not kill the independent brains of its kin.', anatomy: { brain: { x: -.48, y: 0 }, repairMultiplier: 12, biomass: 84000 }, defaults: { weapon: 'claw', defense: 'none', utility: 'repair', doctrine: 'mauler', engine: 1.6, reactor: 1.5, armor: 1.3, reactorType: 'fusion', batteryLayout: 'axial' } },
    mule: { name: 'Mule', nx: 35, ny: 23, bays: 3, engine: 6, cost: 11000, tag: 'SALVAGE CORVETTE', cell: 14, guns: 2, shape: 'fork', description: 'Reinforced twin jaws, oversized drives, and power-hungry induction grapples. Accelerates wrecks with equal-and-opposite reaction; no free momentum.' },
    crescent: { name: 'Sickle', nx: 23, ny: 17, bays: 2, engine: 2, cost: 520, tag: 'CRESCENT FIGHTER', guns: 2, shape: 'crescent', description: 'Swept crescent with separated drives. Agile, wide firing geometry, fragile horns.' },
    talon: { name: 'Talon', nx: 35, ny: 23, bays: 3, engine: 4, cost: 1450, tag: 'FORK CORVETTE', guns: 4, shape: 'fork', description: 'Two tapered booms and a small rear core. Clear forward firing lanes, weak cross-links.' },
    lyra: { name: 'Lyra', nx: 45, ny: 35, bays: 4, engine: 5, cost: 24000, tag: 'LATTICE FRIGATE', cell: 21, guns: 6, shape: 'diamond', description: 'A hollow diamond and diagonal spokes. Radial systems, little dead mass, vulnerable joints.' },
    seraph: { name: 'Seraph', nx: 77, ny: 45, bays: 8, engine: 10, cost: 235000, tag: 'OPEN-FRAME CAPITAL', cell: 56, guns: 12, shape: 'fork', description: 'Long drive-and-weapon spars instead of a solid slab. Lower mass, faster commitment; destroying a neck can sever a whole spar.' },
    aureole: { name: 'Aureole', nx: 75, ny: 75, bays: 8, engine: 8, cost: 360000, tag: 'RING CITADEL', cell: 63, guns: 16, shape: 'ring', description: 'Armor and projectors close to the shield perimeter. Two narrow gates, an empty court and exposed radial bridges.' },
    umbra: { name: 'Umbra', nx: 101, ny: 101, bays: 8, engine: 0, cost: 1250000, tag: 'REACTOR FORTRESS', cell: 110, guns: 12, station: true, shape: 'core', description: 'A hollow battle moon. Its western trench leads to an exposed containment core. The gaps are real, and the reactor is not a scripted kill switch.' },
    eidolon: { name: 'Eidolon', nx: 81, ny: 51, bays: 6, engine: 8, cost: 190000, tag: 'CROWN CARRIER', cell: 42, guns: 6, drive: { thrust: 4, turn: 6, demand: 2, mass: 1.8 }, shape: 'carrier', description: 'Swept open wings around a sheltered launch court. Heavy flight decks, oversized service drives and a modest dual-purpose battery. Exhausted decks stop drawing launch power; the ship becomes a mobile fire-support platform.' },
    needle: { name: 'Needle', nx: 13, ny: 7, bays: 1, engine: 1, cost: 180, tag: 'INTERCEPTOR' },
    cormorant: { name: 'Cormorant', nx: 25, ny: 13, bays: 2, engine: 3, cost: 680, tag: 'CORVETTE' },
    bastion: { name: 'Bastion', nx: 37, ny: 19, bays: 3, engine: 4, cost: 1900, tag: 'HEAVY CORVETTE' },
    leviathan: { name: 'Leviathan', nx: 51, ny: 27, bays: 5, engine: 6, cost: 5300, tag: 'PATROL FRIGATE' },
    lancer: { name: 'Lancer', nx: 21, ny: 9, bays: 2, engine: 3, cost: 570, tag: 'STRIKE CORVETTE' },
    bulwark: { name: 'Bulwark', nx: 27, ny: 21, bays: 3, engine: 3, cost: 1450, tag: 'SCREEN CORVETTE' },
    tender: { name: 'Pilgrim', nx: 33, ny: 15, bays: 3, engine: 3, cost: 1300, tag: 'SUPPORT CORVETTE' },
    atlas: { name: 'Atlas', nx: 39, ny: 17, bays: 4, engine: 5, cost: 16000, tag: 'FRIGATE', cell: 21, guns: 8 },
    regent: { name: 'Regent', nx: 55, ny: 23, bays: 6, engine: 7, cost: 64000, tag: 'CRUISER', cell: 42, guns: 12 },
    dominion: { name: 'Dominion', nx: 71, ny: 31, bays: 8, engine: 10, cost: 220000, tag: 'BATTLESHIP', cell: 63, guns: 16 },
    sovereign: { name: 'Sovereign', nx: 91, ny: 39, bays: 10, engine: 12, cost: 780000, tag: 'DREADNOUGHT', cell: 84, guns: 20 },
    wayfarer: { name: 'Wayfarer', nx: 61, ny: 49, bays: 8, engine: 0, cost: 380000, tag: 'SMALL STATION', cell: 126, guns: 24, station: true },
    orison: { name: 'Orison Basilica', nx: 121, ny: 91, bays: 12, engine: 0, cost: 2600000, tag: 'HABITAT FORTRESS', cell: 280, guns: 40, station: true },
    district: { name: 'Arcology district', nx: 45, ny: 29, bays: 6, engine: 0, cost: 190000, tag: 'STATION SECTOR', cell: 140, guns: 12, station: true },
    ...drift_pack_1.DRIFT_HULLS
};
exports.DEFAULT_POWER = { engines: .34, weapons: .4, shields: .26 };
exports.DOCTRINES = {
    triage: { id: 'triage', name: 'Triage marshal', behavior: 'triage', range: .8, aggression: .15, retreat: .16, orbit: 0, leash: 10000, focus: 'center', approach: { engines: .55, weapons: .15, shields: .3 }, attack: { engines: .25, weapons: .2, shields: .55 }, withdraw: { engines: .65, weapons: .05, shields: .3 } },
    picket: { id: 'picket', name: 'Electronic / interception picket', behavior: 'picket', range: .65, aggression: .4, retreat: .12, orbit: 0, leash: 10000, focus: 'weapons', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .3, weapons: .5, shields: .2 }, withdraw: { engines: .65, weapons: .15, shields: .2 } },
    crossfire: { id: 'crossfire', name: 'Committed crossfire', behavior: 'crossfire', range: .65, aggression: .7, retreat: .1, orbit: 0, leash: 16000, focus: 'weapons', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .3, weapons: .6, shields: .1 }, withdraw: { engines: .7, weapons: .2, shields: .1 } },
    siege: { id: 'siege', name: 'Brace, volley, displace', behavior: 'siege', range: .82, aggression: .4, retreat: .18, orbit: 0, leash: 16000, focus: 'reactors', approach: { engines: .55, weapons: .3, shields: .15 }, attack: { engines: .1, weapons: .68, shields: .22 }, withdraw: { engines: .65, weapons: .2, shields: .15 } },
    mauler: { recovery: { enter: .68, exit: .91, reserveLow: .18, reserveReady: .65, min: 4, max: 18, cooldown: 14 }, id: 'mauler', name: 'Mandible hunter', behavior: 'melee', range: .25, aggression: 1, retreat: 0, orbit: 0, leash: 8000, focus: 'center', approach: { engines: .65, weapons: .35, shields: 0 }, attack: { engines: .35, weapons: .65, shields: 0 }, withdraw: { engines: .8, weapons: .2, shields: 0 } },
    stalker: { recovery: { enter: .78, exit: .94, reserveLow: .30, reserveReady: .72, min: 4, max: 22, cooldown: 12 }, id: 'stalker', name: 'Feed, mend, return', behavior: 'regenerate', range: .72, aggression: .6, retreat: 0, orbit: 0, leash: 8500, focus: 'weapons', approach: { engines: .5, weapons: .5, shields: 0 }, attack: { engines: .25, weapons: .75, shields: 0 }, withdraw: { engines: .75, weapons: .25, shields: 0 } },
    broodguard: { id: 'broodguard', name: 'Living perimeter', behavior: 'guard', range: .7, aggression: .5, retreat: 0, orbit: 0, leash: 6000, focus: 'center', approach: { engines: .45, weapons: .55, shields: 0 }, attack: { engines: .25, weapons: .75, shields: 0 }, withdraw: { engines: .7, weapons: .3, shields: 0 } },
    balanced: { id: 'balanced', name: 'Line commander', range: .77, aggression: .5, retreat: .18, orbit: 0, leash: 1000, focus: 'center', approach: { engines: .54, weapons: .24, shields: .22 }, attack: { engines: .2, weapons: .48, shields: .32 }, withdraw: { engines: .62, weapons: .1, shields: .28 } },
    interceptor: { id: 'interceptor', name: 'Knife fighter', range: .55, aggression: .8, retreat: .12, orbit: 1, leash: 1800, focus: 'engines', approach: { engines: .65, weapons: .2, shields: .15 }, attack: { engines: .4, weapons: .45, shields: .15 }, withdraw: { engines: .7, weapons: .05, shields: .25 } },
    artillery: { id: 'artillery', name: 'Long-range kiter', range: .94, aggression: .2, retreat: .35, orbit: .1, leash: 750, focus: 'weapons', approach: { engines: .4, weapons: .35, shields: .25 }, attack: { engines: .22, weapons: .53, shields: .25 }, withdraw: { engines: .65, weapons: .05, shields: .3 } },
    escort: { id: 'escort', name: 'Close escort', range: .7, aggression: .3, retreat: .2, orbit: .3, leash: 500, focus: 'center', approach: { engines: .45, weapons: .25, shields: .3 }, attack: { engines: .25, weapons: .35, shields: .4 }, withdraw: { engines: .55, weapons: .1, shields: .35 } },
    aggressive: { id: 'aggressive', name: 'Breakthrough', range: .44, aggression: 1, retreat: 0, orbit: 0, leash: 2500, focus: 'engines', approach: { engines: .6, weapons: .3, shields: .1 }, attack: { engines: .23, weapons: .64, shields: .13 }, withdraw: { engines: .5, weapons: .4, shields: .1 } },
    broadside: { id: 'broadside', name: 'Line-of-battle captain', range: .78, aggression: .5, retreat: .16, orbit: 0, leash: 18000, focus: 'center', approach: { engines: .45, weapons: .3, shields: .25 }, attack: { engines: .12, weapons: .59, shields: .29 }, withdraw: { engines: .6, weapons: .12, shields: .28 } },
    bomber: { id: 'bomber', name: 'Strike-run leader', range: .65, aggression: .75, retreat: .16, orbit: 0, leash: 16000, focus: 'center', approach: { engines: .68, weapons: .2, shields: .12 }, attack: { engines: .36, weapons: .52, shields: .12 }, withdraw: { engines: .72, weapons: .1, shields: .18 } },
    carrier: { id: 'carrier', name: 'Wing marshal', range: 1, aggression: .15, retreat: .3, orbit: 0, leash: 20000, focus: 'center', approach: { engines: .35, weapons: .5, shields: .15 }, attack: { engines: .1, weapons: .66, shields: .24 }, withdraw: { engines: .3, weapons: .5, shields: .2 } },
    pusher: { id: 'pusher', name: 'Wreck marshal', range: .65, aggression: .3, retreat: .2, orbit: 0, leash: 22000, focus: 'center', approach: { engines: .55, weapons: .25, shields: .2 }, attack: { engines: .65, weapons: .20, shields: .15 }, withdraw: { engines: .65, weapons: .15, shields: .2 } },
    sentry: { id: 'sentry', name: 'Hold the line', range: .85, aggression: 0, retreat: 0, orbit: 0, leash: 0, focus: 'center', approach: { engines: .15, weapons: .5, shields: .35 }, attack: { engines: .08, weapons: .57, shields: .35 }, withdraw: { engines: .1, weapons: .55, shields: .35 } }
};
function batteryColumn(key) {
    return Object.fromEntries(Object.entries(drift_pack_1.DRIFT_BATTERIES).map(([id, entry]) => [id, entry[key]]));
}
exports.DRIFT_WEAPONS = batteryColumn('profile');
exports.PARTS = {
    lance: { label: 'Focused lance', hp: 52, mass: 10, demand: 105, output: 0, color: '#bceaff' },
    sabot: { label: 'Siege accelerator', hp: 72, mass: 15, demand: 76, output: 0, color: '#ffca9b' },
    flechette: { label: 'Flechette fan', hp: 44, mass: 6, demand: 40, output: 0, color: '#d8efb4' },
    siphon: { label: 'Suppression emitter', hp: 45, mass: 7, demand: 72, output: 0, color: '#dda5f3' },
    nanoforge: { label: 'Remote nanoforge', hp: 90, mass: 24, demand: 80, output: 0, color: '#83e7ba' },
    firecontrol: { label: 'Fire-control computer', hp: 36, mass: 7, demand: 34, output: .55, color: '#a5cbff' },
    heatsink: { label: 'Defense heat exchanger', hp: 65, mass: 13, demand: 28, output: .8, color: '#84d1d3' },
    relay: { label: 'Fleet relay mast', hp: 32, mass: 9, demand: 30, output: 0, color: '#e9d79c' },
    brain: { label: 'Ganglion brain', hp: 85, mass: 12, demand: 12, output: 0, color: '#fac2dc' },
    claw: { label: 'Mandible organ', hp: 100, mass: 8, demand: 32, output: 0, color: '#e7e8bd' },
    spore: { label: 'Spore cyst', hp: 65, mass: 7, demand: 38, output: 0, color: '#b7e880' },
    grapple: { label: 'Induction grapple', hp: 140, mass: 42, demand: 100, output: 4000, color: '#eac28a' },
    ion: { label: 'Ion siphon', hp: 42, mass: 6, demand: 62, output: 0, color: '#b5a2ff' },
    shard: { label: 'Shard fan', hp: 42, mass: 5, demand: 34, output: 0, color: '#8aefd3' },
    hangar: { label: 'Flight deck', hp: 170, mass: 95, demand: 100, output: 0, color: '#d6b270' },
    resonator: { label: 'Resonance vane', hp: 35, mass: 12, demand: 44, output: 0, color: '#ecbaff' },
    armor: { label: 'Armor plate', hp: 62, mass: 2.1, demand: 0, output: 0, color: '#566574' },
    structure: { label: 'Structural frame', hp: 28, mass: .8, demand: 0, output: 0, color: '#263843' },
    reactor: { label: 'Reactor', hp: 120, mass: 8, demand: 0, output: 100, color: '#e4ae55' },
    capacitor: { label: 'Capacitor', hp: 55, mass: 3, demand: 0, output: 0, color: '#b5a8ef' },
    bus: { label: 'Power bus', hp: 45, mass: 1.5, demand: 0, output: 0, color: '#f1c875' },
    engine: { label: 'Main drive', hp: 80, mass: 5, demand: 35, output: 0, color: '#63daf0' },
    thruster: { label: 'Maneuvering drive', hp: 38, mass: 2, demand: 8, output: 0, color: '#52aec2' },
    railgun: { label: 'Rail battery', hp: 60, mass: 5, demand: 35, output: 0, color: '#cedee5' },
    beam: { label: 'Beam emitter', hp: 50, mass: 4, demand: 45, output: 0, color: '#97ded6' },
    missile: { label: 'Missile rack', hp: 45, mass: 5, demand: 23, output: 0, color: '#e49668' },
    pd: { label: 'Point defense', hp: 38, mass: 2.5, demand: 12, output: 0, color: '#eac98c' },
    shield: { label: 'Shield emitter', hp: 60, mass: 4, demand: 24, output: 0, color: '#78a9ef' },
    sensor: { label: 'Sensor array', hp: 35, mass: 2, demand: 8, output: 0, color: '#c4badc' },
    comms: { label: 'Communications', hp: 40, mass: 2, demand: 5, output: 0, color: '#b6caab' },
    jammer: { label: 'Jammer', hp: 42, mass: 3, demand: 28, output: 0, color: '#c58cd9' },
    plasma: { label: 'Plasma accelerator', hp: 54, mass: 6, demand: 55, output: 0, color: '#c791ff' },
    torpedo: { label: 'Siege torpedo tube', hp: 42, mass: 8, demand: 30, output: 0, color: '#efa771' },
    flak: { label: 'Flak battery', hp: 48, mass: 4, demand: 26, output: 0, color: '#f4d098' },
    repair: { label: 'Repair fabricator', hp: 48, mass: 9, demand: 30, output: 0, color: '#91d3a9' },
    scanner: { label: 'Deep-scan array', hp: 32, mass: 5, demand: 24, output: 0, color: '#9ed2ff' },
    cargo: { label: 'Mission cargo vault', hp: 200, mass: 28, demand: 0, output: 0, color: '#d6b877' },
    bomb: { label: 'Breach-bomb bay', hp: 40, mass: 11, demand: 28, output: 0, color: '#ffbc85' },
    anchor: { label: 'Structural anchor', hp: 1200, mass: 120, demand: 0, output: 0, color: '#7ba99e' },
    ...batteryColumn('part')
};
exports.WEAPONS = {
    lance: { label: 'Focused lance', description: 'Long, narrow, penetrating beam. Requires continuous powered tracking to wind up; losing the solution cancels charge. Slow reload and fragile hardware.', range: 1050, speed: 0, damage: 155, cooldown: 6.2, arc: .72, penetration: 4, shieldFactor: .8, armorFactor: .95, splash: 0, turnRate: 0, color: '#bceaff', delivery: 'beam', damageType: 'energy', windup: 1.1, premium: .22 },
    sabot: { label: 'Siege sabot', description: 'Heavy unguided kinetic penetrator. Deep local penetration, poor shield efficiency, narrow arc and a long reload. No homing or splash.', range: 1320, speed: 570, damage: 225, cooldown: 8.5, arc: .95, penetration: 8, shieldFactor: .52, armorFactor: 1.05, splash: 0, turnRate: 0, color: '#ffca9b', premium: .2 },
    flechette: { label: 'Flechette fan', description: 'Seven physical projectiles in a wide fan. Strong close coverage, poor armor penetration and deliberately short caliber-scaled reach.', range: 390, speed: 940, damage: 16, cooldown: 1.55, arc: 2.9, penetration: 0, shieldFactor: .6, armorFactor: .24, splash: 0, turnRate: 0, color: '#d8efb4', pattern: { count: 7, spacing: .05, jitter: .012 }, reachCurve: 'fan', premium: .06 },
    siphon: { label: 'Suppression beam', description: 'Short accurate beam. Drains shields and briefly suppresses the struck sector; a hull hit drains only that power island. Does not steal energy or disable an entire ship.', range: 560, speed: 0, damage: 20, cooldown: 1.5, arc: 2.25, penetration: 0, shieldFactor: 3.1, armorFactor: .15, splash: 0, turnRate: 0, color: '#dda5f3', delivery: 'beam', damageType: 'energy', drainFactor: 9, shieldDisruption: 2.8, premium: .12 },
    claw: { delivery: 'contact', label: 'Contact mandibles', description: 'Powered articulated mandibles. Three short physical cutting traces share one damage budget; they cannot reach through a gap, rock or friendly hull. Strong sustained contact, no automatic latch or ramming bonus.', range: 100, speed: 0, damage: 210, cooldown: .85, arc: 1.65, penetration: 5, shieldFactor: .65, armorFactor: .95, traverse: 4.8, traverseScaling: .25, contactSweep: { rays: 3, arc: .28 }, splash: 0, turnRate: 0, color: '#e8edb4' },
    spore: { guided: true, interceptable: true, label: 'Guided spore cysts', description: 'Slow, interceptable cysts with local splash. Fresh observed tracks guide them; a severed launcher is inert.', range: 730, speed: 170, damage: 95, cooldown: 3.2, arc: 2.2, penetration: 0, shieldFactor: .85, armorFactor: .8, splash: 22, turnRate: 1.1, color: '#b7e880' },
    ion: { damageType: 'energy', drainFactor: 7, shieldDisruption: 2.4, label: 'Ion siphon', description: 'Very low structural damage; 3.6× shield drain. A hull hit bleeds a finite amount of capacitor energy in the STRUCK power island. No global shutdown.', range: 850, speed: 520, damage: 24, cooldown: 2.6, arc: 2.1, penetration: 0, shieldFactor: 3.6, armorFactor: .22, splash: 0, turnRate: 0, color: '#c8a4ff' },
    shard: { pattern: { count: 5, spacing: .042, jitter: .022 }, reachCurve: 'fan', label: 'Shard fan', description: 'Five independent close-range shards. Wide shot pattern and good anti-craft coverage; poor armor penetration and short reach.', range: 480, speed: 850, damage: 18, cooldown: 1.4, arc: 2.9, penetration: 0, shieldFactor: .65, armorFactor: .25, splash: 0, turnRate: 0, color: '#8ef5c9' },
    bomb: { interceptable: true, reachCurve: 'bomb', premium: .18, label: 'Breach bombs', description: 'Short-range inertial demolition charge. Long reload; fly beneath a shield, release, and escape. Can be intercepted.', range: 480, speed: 420, damage: 920, cooldown: 18, arc: 3.14, penetration: 0, shieldFactor: .38, armorFactor: 1.05, splash: 95, turnRate: 0, color: '#ffa870' },
    railgun: { label: 'Rail battery', description: 'Fast penetrator. Breaches armor; narrow forward fire arc.', range: 770, speed: 800, damage: 86, cooldown: 2.4, arc: 1.8, penetration: 4, shieldFactor: 1, armorFactor: .72, splash: 0, turnRate: 0, color: '#acefff' },
    beam: { delivery: 'beam', damageType: 'energy', premium: .09, label: 'Beam emitter', description: 'Accurate, frequent fire. No travel time; short reach and little penetration.', range: 510, speed: 0, damage: 34, cooldown: .68, arc: 2.2, penetration: 0, shieldFactor: 1, armorFactor: .72, splash: 0, turnRate: 0, color: '#77e4df' },
    missile: { guided: true, interceptable: true, premium: .05, label: 'Guided missiles', description: 'Mobile long-range attack. Tracking needs fresh shared contacts; vulnerable to point defense.', range: 950, speed: 210, damage: 110, cooldown: 4.5, arc: 3.14, penetration: 0, shieldFactor: 1, armorFactor: .72, splash: 25.6, turnRate: 2.2, color: '#ffe5ac' },
    plasma: { damageType: 'energy', premium: .12, label: 'Plasma accelerator', description: '2.2× shield drain, weak against armor. Slow unguided bolts; high power demand.', range: 640, speed: 310, damage: 65, cooldown: 2.1, arc: 1.6, penetration: 0, shieldFactor: 2.2, armorFactor: .38, splash: 0, turnRate: 0, color: '#d29cff' },
    torpedo: { guided: true, interceptable: true, premium: .15, label: 'Siege torpedoes', description: 'Heavy local blast. Slow reload and turn; dodge or intercept them before impact.', range: 1150, speed: 135, damage: 230, cooldown: 9, arc: 1.35, penetration: 0, shieldFactor: .85, armorFactor: .92, splash: 39, turnRate: .58, color: '#ffb875' },
    flak: { label: 'Flak battery', description: 'Area interception first, short-range hull fire second. Low penetration; slow sustained interception.', range: 420, speed: 640, damage: 24, cooldown: .85, arc: 3.14, penetration: 0, shieldFactor: .7, armorFactor: .4, splash: 10, turnRate: 0, color: '#ffe1a2' },
    ...exports.DRIFT_WEAPONS
};
function isWeapon(kind) { return Object.prototype.hasOwnProperty.call(exports.WEAPONS, kind); }
function weaponDelivery(kind) { return isWeapon(kind) ? exports.WEAPONS[kind].delivery || 'projectile' : 'projectile'; }
function isGuided(kind) { return isWeapon(kind) && exports.WEAPONS[kind].guided === true; }
function isInterceptable(kind) { return isWeapon(kind) && exports.WEAPONS[kind].interceptable === true; }
exports.UTILITIES = {
    nanoforge: { label: 'Remote nanoforges', description: 'Powered short-range service beams spend finite maintenance charges to restore surviving allied material. No missing-part reconstruction, brain revival, ammunition or biomass resupply. Solid obstacles block service.', cost: 1300 },
    firecontrol: { label: 'Fire-control computers', description: 'Powered local-island targeting support improves turret traverse and defense acquisition. Does not reveal hidden contacts or exceed the quality of an earned report.', cost: 430 },
    heatsink: { label: 'Defense heat exchangers', description: 'Powered heat exchangers increase cooling of close-defense mounts in the SAME electrical island. They do not remove primary-gun reloads or change damage.', cost: 390 },
    relay: { label: 'Fleet relay masts', description: 'A long-range communications link for sharing earned reports. Does not create contacts, extend a sensor beam or bypass terrain occlusion.', cost: 350 },
    grapple: { label: 'Salvage grapples', description: 'Short-range powered coupling. Moves wrecks by spending thrust and power; reaction force, torque and collision damage remain real.', cost: 2400 },
    carrier: { label: 'Flight decks / finite wing', description: 'Physical stocked craft, heavy decks and continuous weapon-bus power. Auto launches from clear hull ports; Hold preserves reserves; Recall regroups survivors without repairing or refunding them.', cost: 3800 },
    resonator: { label: 'Resonance vanes', description: 'Fragile, power-hungry utility nodes boost shield capacity and regeneration in the SAME power island. Costs space that could hold a scanner, repair fabricator or flight deck.', cost: 260 },
    standard: { label: 'Standard systems', description: 'No additional utility mass or power demand.', cost: 0 },
    repair: { label: 'Repair fabricators', description: 'Finite material repairs surviving damaged parts on this hull. Cannot replace a destroyed part. Draws shared utility power.', cost: 150 },
    scanner: { label: 'Deep-scan arrays', description: 'Powered long-range observation. Fragile, heavier, and competing for utility power; does not bypass occlusion.', cost: 120 },
    cargo: { label: 'Cargo vault', description: 'A heavy physical payload. Used by extraction objectives; no direct combat bonus.', cost: 100 },
    ...drift_pack_1.MODULE_PACKAGES
};
exports.FITTINGS = [];
function blueprint(hull, patch = {}) { return { wing: 'interceptor', flightMode: 'auto', hull, name: exports.HULLS[hull].name, batteryLayout: exports.HULLS[hull].station ? 'distributed' : (exports.HULLS[hull].cell || 7) >= 42 ? 'broadside' : 'axial', armor: 1, reactor: 1, engine: 1, weapon: 'railgun', defense: 'shield', utility: hull === 'eidolon' || hull === 'umbra' ? 'carrier' : 'standard', reactorType: 'stable', armorLayout: 'uniform', armorMaterial: 'steel', armorLayers: 1, tileStyle: 'plates', shieldRadius: 1.08, targetPolicy: 'threat', redundancy: true, doctrine: exports.HULLS[hull].station ? 'sentry' : (patch.utility === 'carrier' || hull === 'eidolon') ? 'carrier' : patch.weapon === 'bomb' ? 'bomber' : (exports.HULLS[hull].cell || 7) >= 42 ? 'broadside' : hull === 'needle' ? 'interceptor' : hull === 'leviathan' ? 'artillery' : 'balanced', ...exports.HULLS[hull].defaults, ...patch, ...(exports.HULLS[hull].anatomy ? { defense: 'none' } : {}) }; }
function cost(bp) { return Math.round((exports.REACTORS[bp.reactorType || 'stable'].cost) * exports.HULLS[bp.hull].cost * (.45 + .22 * bp.armor + .2 * bp.reactor + .1 * bp.engine + (bp.redundancy ? .09 : 0) + (bp.batteryLayout === 'broadside' ? .18 : 0) + (exports.WEAPONS[bp.weapon].premium || 0)) + exports.UTILITIES[bp.utility || 'standard'].cost * exports.HULLS[bp.hull].bays + exports.HULLS[bp.hull].cost * ((bp.armorLayers || 1) - 1) * .14 + exports.HULLS[bp.hull].cost * Math.max(0, (bp.shieldRadius || 1.08) - 1.08) * .2) + (bp.utility === 'carrier' ? carrierBayCount(bp) * deckSpecification(bp).stock * cost(wingBlueprint(bp.wing || 'interceptor')) : 0); }
// Presets are ordinary editable fittings, not class-specific combat rules.
exports.FITTINGS.push({ name: 'Wisp / knife fighter', hint: 'Beam interceptor; speed and close-range pressure.', blueprint: blueprint('needle', { name: 'Wisp', weapon: 'beam', armor: .7, engine: 1.45 }) }, { name: 'Lancer / siege strike', hint: 'Fragile torpedo corvette. Flank, launch, break away.', blueprint: blueprint('lancer', { name: 'Lancer', weapon: 'torpedo', armor: .8, engine: 1.4, doctrine: 'artillery' }) }, { name: 'Vesper / shield breaker', hint: 'Plasma strips shields; use a kinetic wing to exploit the opening.', blueprint: blueprint('cormorant', { name: 'Vesper', weapon: 'plasma', reactor: 1.35 }) }, { name: 'Bulwark / flak screen', hint: 'Broad, heavy escort. Keep attackers inside the defensive envelope.', blueprint: blueprint('bulwark', { name: 'Bulwark', weapon: 'railgun', defense: 'flak', utility: 'repair', doctrine: 'escort' }) }, { name: 'Pilgrim / pathfinder', hint: 'A fragile long-range sensor platform. Protect its arrays.', blueprint: blueprint('tender', { name: 'Pilgrim', weapon: 'missile', defense: 'pd', utility: 'scanner', doctrine: 'artillery' }) }, { name: 'Cathedral / line anchor', hint: 'Capital firepower with redundant buses and repair reserves.', blueprint: blueprint('leviathan', { name: 'Cathedral', weapon: 'railgun', utility: 'repair', doctrine: 'balanced' }) });
/** Game tuning, not claimed engineering units. Breach energy is a finite damage reservoir. */
exports.REACTORS = {
    stable: { label: 'Distributed fission', description: 'Compact and forgiving. Low output; a local breach stays small.', output: 1, storage: 1, discharge: 1, hp: 1, mass: 1, breach: 1, radius: 1, cost: 1 },
    fusion: { label: 'Heavy fusion plant', description: '3.2× sustained output. Heavy shielding and a wider local breach; lower output per tonne than antimatter.', output: 3.2, storage: 1.3, discharge: 1.5, hp: 2.8, mass: 4.5, breach: 3, radius: 1.8, cost: 1.55 },
    volatile: { label: 'Antimatter furnace', description: '6× output in a vulnerable core. A containment failure can cut the hull and strike nearby vessels.', output: 6, storage: 1.5, discharge: 2, hp: .85, mass: 2.2, breach: 24, radius: 5.5, cost: 2.15 },
    pulse: { label: 'Pulse plant + capacitor bank', description: 'Only 0.72× sustained generation. 12× energy storage and 8× discharge support brief overdrive windows.', output: .72, storage: 12, discharge: 8, hp: 1.2, mass: 2.4, breach: 1.7, radius: 1.6, cost: 1.35 }
};
exports.ARMORS = {
    steel: { label: 'Steel composite', mass: 1, hp: 1, kinetic: 1, energy: 1 },
    ceramic: { label: 'Ceramic laminate', mass: .8, hp: .85, kinetic: .72, energy: 1.12 },
    ablative: { label: 'Ablative layers', mass: 1.15, hp: 1.25, kinetic: 1.15, energy: .65 }
};
exports.ARMOR_LAYOUTS = {
    uniform: 'Even coverage; no favored approach.',
    citadel: 'A second internal armored box protects core power systems. Ends remain expendable.',
    prow: 'Deep forward armor at the expense of stern protection. Facing becomes a commitment.',
    spaced: 'An outer skin, air gap and inner belt connected by occasional ribs. Blasts and penetrators must cross actual layers.'
};
exports.TILE_STYLES = {
    plates: 'Compact square and wedge plates. More pieces; local damage stays local.',
    bulkheads: 'Long armored plates and transverse beams. Fewer seams and heavier frames; losing a beam opens a larger area.',
    truss: 'Light long frames. Less mass and less structural HP; fragile links can detach large assemblies.'
};
exports.CONTACT_TTL = 40;
exports.FITTINGS.push({ name: 'Atlas / armored spear', hint: 'Three forward ceramic belts; fast shield stripping with plasma.', blueprint: blueprint('atlas', { name: 'Armored Spear', armorLayout: 'prow', armorLayers: 3, armorMaterial: 'ceramic', weapon: 'plasma', reactorType: 'fusion', tileStyle: 'bulkheads' }) }, { name: 'Regent / held lightning', hint: 'Charge finite reserves, then burst during a committed firing pass.', blueprint: blueprint('regent', { name: 'Held Lightning', reactorType: 'pulse', armorLayout: 'citadel', armorLayers: 2, weapon: 'railgun' }) }, { name: 'Regent / unquiet heart', hint: 'Exceptional sustained generation with a catastrophic containment risk.', blueprint: blueprint('regent', { name: 'Unquiet Heart', reactorType: 'volatile', armorLayout: 'spaced', armorLayers: 2, weapon: 'plasma' }) }, { name: 'Sovereign / moving fortress', hint: 'Kilometer hull; layered citadel, broad shields, separate batteries and repair stock.', blueprint: blueprint('sovereign', { name: 'Moving Fortress', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 3, shieldRadius: 1.4, tileStyle: 'bulkheads', utility: 'repair' }) }, { name: 'Wayfarer / small station', hint: 'Anchored perimeter defense with a wide shield that attackers can enter.', blueprint: blueprint('wayfarer', { name: 'Wayfarer Gate', reactorType: 'fusion', armorLayout: 'spaced', armorLayers: 3, shieldRadius: 1.65, weapon: 'railgun', doctrine: 'sentry' }) });
exports.BATTERY_LAYOUTS = {
    axial: { label: 'Axial / chase guns', description: 'Forward-facing main battery. Chase or present the armored prow.' },
    broadside: { label: 'Broadside / line battery', description: '50% more physical primary mounts down the flanks, with restricted arcs. More mass and power demand; needs a beam-on bearing.' },
    distributed: { label: 'Distributed coverage', description: 'Primary mounts cover multiple bearings. Less concentrated fire on one face.' }
};
exports.FITTINGS.push({ name: 'Judgement / broadside battleship', hint: 'Heavy fusion, layered citadel, long-range lateral rail batteries. Use Broadside or select a firing side.', blueprint: blueprint('dominion', { name: 'Judgement', weapon: 'railgun', reactorType: 'fusion', armorLayers: 3, armorLayout: 'citadel', batteryLayout: 'broadside', doctrine: 'broadside' }) }, { name: 'Moth / breach bomber', hint: 'Accelerate in, release beneath the shield, withdraw during its 18-second reload.', blueprint: blueprint('lancer', { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse', doctrine: 'bomber' }) }, { name: 'Orison / traversable fortress', hint: 'A continuous 34 km C-shaped habitat: a real gate, nave, piers and interior docks. Compound collision respects the empty space.', blueprint: blueprint('orison', { name: 'Orison Basilica', weapon: 'railgun', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 2, defense: 'flak', tileStyle: 'bulkheads', doctrine: 'sentry' }) });
exports.WINGS = {
    interceptor: { label: 'Mote interceptor', description: 'Twelve stored craft per bay, four active. Prepare coordinated groups; launch replacements over several minutes. Defend screens the carrier; Assault commits grouped strikes.', stock: 12, active: 4, cycle: 12 },
    bomber: { label: 'Wraith bomber', description: 'Eight stored bombers per bay, three active. Slow deck cycles and coordinated waves rather than single-ship feeding. All reserves remain finite.', stock: 8, active: 3, cycle: 17 }
};
function wingBlueprint(wing) {
    return blueprint('needle', { name: wing === 'bomber' ? 'Wraith' : 'Mote', weapon: wing === 'bomber' ? 'bomb' : 'beam', armor: .65, engine: 1.7, reactor: 1.25, doctrine: wing === 'bomber' ? 'bomber' : 'interceptor', utility: 'standard', defense: 'shield' });
}
function carrierBayCount(bp) { return bp.utility === 'carrier' ? (exports.HULLS[bp.hull].shape === 'core' ? 8 : Math.min(4, Math.max(1, Math.floor(exports.HULLS[bp.hull].bays / 2)))) : 0; }
exports.FITTINGS.push({ name: 'Mule / wreck driver', hint: 'Induction grapples, oversized engines and reinforced jaws. Push spent hulks into enemy formations; movement orders still override.', blueprint: blueprint('mule', { name: 'Wreck Driver', utility: 'grapple', weapon: 'beam', engine: 2, reactor: 1.8, reactorType: 'fusion', armor: 1.3, armorLayout: 'prow', armorLayers: 2, doctrine: 'pusher' }) }, { name: 'Sickle / glass knife', hint: 'Swept wings and short-range shards. Fragile but agile; choose when to commit.', blueprint: blueprint('crescent', { name: 'Glass Knife', weapon: 'shard', armor: .7, engine: 1.7, doctrine: 'interceptor', tileStyle: 'truss' }) }, { name: 'Talon / empty quiver', hint: 'Forked torpedo corvette. Less dead mass; a bad hit can sever a weapon boom.', blueprint: blueprint('talon', { name: 'Empty Quiver', weapon: 'torpedo', armor: .8, engine: 1.4, doctrine: 'artillery', tileStyle: 'truss' }) }, { name: 'Lyra / velvet eclipse', hint: 'Ion siphons strip shields; breached power islands lose capacitor reserves. Needs hull-killing allies.', blueprint: blueprint('lyra', { name: 'Velvet Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .8, shieldRadius: 1.04 }) }, { name: 'Seraph / wind through gold', hint: 'A mobile open capital: broadside spars, lighter ceramic layers and fragile necks.', blueprint: blueprint('seraph', { name: 'Wind Through Gold', weapon: 'railgun', reactorType: 'fusion', armor: .75, armorMaterial: 'ceramic', tileStyle: 'truss', batteryLayout: 'broadside', doctrine: 'broadside', engine: 1.5 }) }, { name: 'Aureole / rim of heaven', hint: 'Close-fitting perimeter shields, outboard vanes and a hollow court. Enter a gate or strip its exposed field nodes.', blueprint: blueprint('aureole', { name: 'Rim of Heaven', weapon: 'shard', reactorType: 'fusion', utility: 'resonator', armorLayout: 'uniform', armorLayers: 2, shieldRadius: 1.03, batteryLayout: 'distributed', doctrine: 'sentry' }) }, { name: 'Eidolon / twelve little suns', hint: 'Thirty-six finite beam fighters across three powered decks; twelve active at once. Recall regroups; it does not regenerate the wing.', blueprint: blueprint('eidolon', { name: 'Twelve Little Suns', weapon: 'ion', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', armor: .8, tileStyle: 'truss', doctrine: 'carrier', batteryLayout: 'distributed' }) }, { name: 'Eidolon / carried thunder', hint: 'Twenty-four finite breach bombers across three powered decks. Launch behind an escort; protect flight-deck power and irreplaceable reserve craft.', blueprint: blueprint('eidolon', { name: 'Carried Thunder', weapon: 'railgun', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', armor: .85, doctrine: 'carrier', batteryLayout: 'distributed' }) });
/** Deep magazines are installed deck variants: reserves have real carried mass/reference cost.
 * More stock does not raise the global active-craft ceiling or instantly deploy an entire wing. */
function deckSpecification(bp) {
    const base = exports.WINGS[bp.wing || 'interceptor'];
    return exports.HULLS[bp.hull].shape === 'core' ? { stock: base.stock * 3, active: bp.wing === 'bomber' ? 2 : 3, cycle: base.cycle * 1.5 } : base;
}
// The expansion is four ordinary hull/fitting records. Runtime systems never name these hulls.
for (const hull of ['gnath', 'vesper', 'bastionleaf', 'myriarch'])
    exports.FITTINGS.push({ name: exports.HULLS[hull].name + ' / The Threnody', hint: exports.HULLS[hull].description, blueprint: blueprint(hull) });
// Counterpoint specialists use exactly the same editable blueprint and fitting path.
for (const hull of ['saros', 'moraine', 'hospice', 'bellwether', 'censer', 'veilfin']) {
    exports.FITTINGS.push({ name: exports.HULLS[hull].name + ' / Counterpoint', hint: exports.HULLS[hull].description, blueprint: blueprint(hull) });
}
exports.DRIFT_FITTINGS = Object.keys(drift_pack_1.DRIFT_HULLS).map(id => {
    const h = drift_pack_1.DRIFT_HULLS[id];
    return { name: h.name + ' / ' + h.tag, hint: h.description, blueprint: blueprint(id) };
});
exports.FITTINGS.push(...exports.DRIFT_FITTINGS);

},
"core/drift-pack":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DRIFT_HULLS = exports.MODULE_PACKAGES = exports.PACKAGE_PARTS = exports.DRIFT_BATTERIES = void 0;
exports.battery = battery;
exports.isModulePackage = isModulePackage;
/** Keep the physical socket and its firing profile together under one ID. */
function battery(mount, profile) {
    const part = { ...mount, label: profile.label, color: profile.color, output: 0 };
    return { part, profile };
}
exports.DRIFT_BATTERIES = {
    choir: battery({ hp: 41, mass: 8, demand: 39 }, {
        label: 'Choir rack', color: '#ffd37b',
        description: 'Three guided rockets spread out and turn back onto a fresh track. Each can be intercepted. Long reload between volleys.',
        range: 1030, speed: 245, damage: 47, cooldown: 5.8, arc: 2.45, penetration: 0,
        shieldFactor: .82, armorFactor: .74, splash: 12, splashShare: .2, turnRate: 1.6,
        guided: true, interceptable: true, pattern: { count: 3, spacing: .26, jitter: .02 }, premium: .16
    }),
    bell: battery({ hp: 76, mass: 17, demand: 96 }, {
        label: 'Bell mortar', color: '#ff916f',
        description: 'Hold a powered track for 0.8 s to launch one explosive shell. Slow flight rewards a steady target. Point defense can stop it.',
        range: 885, speed: 325, damage: 198, cooldown: 4.8, arc: 1.15, penetration: 0,
        shieldFactor: .54, armorFactor: .98, splash: 48, splashShare: .56, turnRate: 0,
        interceptable: true, windup: .8, premium: .19
    }),
    staticfan: battery({ hp: 34, mass: 4, demand: 58 }, {
        label: 'Static fan', color: '#acbcff',
        description: 'Four short-range bolts suppress struck shield sectors. Quick follow-up shots, high power draw and little bite against armor.',
        range: 360, speed: 760, damage: 8, cooldown: .92, arc: 2.65, penetration: 0,
        shieldFactor: 2.25, armorFactor: .17, splash: 0, turnRate: 0, damageType: 'energy',
        shieldDisruption: 1.25, pattern: { count: 4, spacing: .075, jitter: .012 }, reachCurve: 'fan', premium: .11
    })
};
/** Only hardware that can be installed by ordinary interior placement. Decks,
 * grapples and service ports have separate stock or surface constraints. */
exports.PACKAGE_PARTS = ['scanner', 'relay', 'firecontrol', 'heatsink', 'capacitor', 'repair'];
exports.MODULE_PACKAGES = {
    lookout: {
        label: 'Lookout suite', cost: 540, modules: ['scanner', 'relay'],
        description: 'One deep scanner and one relay share the utility budget. A long link carries earned reports even if the fragile scanner falls.'
    },
    sentinel: {
        label: 'Sentinel suite', cost: 880, modules: ['firecontrol', 'heatsink'],
        description: 'One fire-control computer and one heat exchanger. Fit close defense to use the cooling. Each helps only its own power island.'
    },
    ballast: {
        label: 'Ballast suite', cost: 490, modules: ['capacitor', 'repair'],
        description: 'One extra capacitor and one repair fabricator. Finite stores buy time under fire. A charged bank adds a breach hazard.'
    }
};
function isModulePackage(id) {
    return Object.prototype.hasOwnProperty.call(exports.MODULE_PACKAGES, id);
}
exports.DRIFT_HULLS = {
    petrel: {
        name: 'Petrel', tag: 'RELAY SCOUT', nx: 25, ny: 17, bays: 2, engine: 4, guns: 2, cost: 920, shape: 'crescent',
        description: 'Scout ahead and relay sightings. The light crescent carries a jammer but no shields.',
        defaults: { weapon: 'choir', utility: 'lookout', defense: 'jammer', doctrine: 'picket', engine: 1.65, armor: .7, tileStyle: 'truss', reactorType: 'fusion' }
    },
    sundog: {
        name: 'Sundog', tag: 'SALVO CORVETTE', nx: 31, ny: 21, bays: 3, engine: 5, guns: 4, cost: 1850, shape: 'fork',
        description: 'Cross the flank and fire salvos from twin booms. Losing a spar cuts the salvo.',
        defaults: { weapon: 'choir', utility: 'ballast', doctrine: 'crossfire', engine: 1.5, armor: .85, armorMaterial: 'ceramic', reactorType: 'pulse', reactor: 1.6 }
    },
    cairn: {
        name: 'Cairn', tag: 'BREACH MONITOR', nx: 35, ny: 19, bays: 4, engine: 4, guns: 4, cost: 3900,
        description: 'Brace behind an armored prow to charge the mortars. A turn exposes the thin stern.',
        defaults: { weapon: 'bell', utility: 'ballast', doctrine: 'siege', armorLayout: 'prow', armorLayers: 2, armor: 1.4, tileStyle: 'bulkheads', reactorType: 'fusion' }
    },
    chime: {
        name: 'Chime', tag: 'SCREEN CUTTER', nx: 33, ny: 29, bays: 3, engine: 5, guns: 4, cost: 2950, shape: 'ring',
        description: 'Screen a ward with cooled defense posts. Spread static fire covers several bearings but struggles to break armor.',
        defaults: { weapon: 'staticfan', utility: 'sentinel', defense: 'pd', doctrine: 'picket', batteryLayout: 'distributed', engine: 1.5, reactorType: 'fusion' }
    },
    fulmar: {
        name: 'Fulmar', tag: 'SHIELD HARRIER', nx: 21, ny: 11, bays: 2, engine: 3, guns: 2, cost: 690,
        description: 'Rush a shield sector, then let heavier allies finish. A light frame leaves little margin on the way out.',
        defaults: { weapon: 'staticfan', utility: 'lookout', doctrine: 'interceptor', engine: 1.85, armor: .65, armorMaterial: 'ceramic', tileStyle: 'truss', reactorType: 'fusion' }
    },
    mooring: {
        name: 'Mooring', tag: 'BROADSIDE FRIGATE', nx: 45, ny: 33, bays: 5, engine: 6, guns: 4, cost: 19500, cell: 14, shape: 'diamond',
        drive: { thrust: 2, turn: 2.2, demand: 1.55, mass: 1.4 },
        description: 'Turn to expose a bank of three mortars. The hollow frame leaves fragile links between banks.',
        defaults: { weapon: 'bell', utility: 'sentinel', doctrine: 'broadside', batteryLayout: 'broadside', reactorType: 'fusion', engine: 1.4, armorLayout: 'citadel', armorMaterial: 'ablative' }
    }
};

},
"core/drift":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chartStorm = chartStorm;
exports.erodeOutskirts = erodeOutskirts;
const math_1 = require("./math");
const ships_1 = require("./ships");
const asteroids_1 = require("./asteroids");
// Anchor the front beyond the initial belt. Destroying a rock must never move the hazard.
function chartStorm(w) {
    const b = w.bounds;
    if (!b)
        return;
    let edge = b.radius + 2 * b.band;
    for (const t of w.terrain)
        if (t.rim)
            edge = Math.max(edge, (0, math_1.dist)(b.center, t) + t.radius);
    b.stormRadius = edge + Math.max(100, b.band * .15);
}
const pulseTicks = 15;
function erodeOutskirts(w) {
    const b = w.bounds;
    if (!b?.stormRadius || w.tick % pulseTicks)
        return;
    // Sample material, not the bounding circle. A bow can cross while the stern is safe.
    // Stable per-tile wear gives the hull time to shed parts instead of vanishing in one frame.
    const r = b.stormRadius;
    for (const s of w.ships) {
        if (!s.parts.length || (0, math_1.dist)(s, b.center) + s.radius <= r)
            continue;
        const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
        for (const p of s.parts) {
            if (p.hp <= 0)
                continue;
            const x = s.x - b.center.x + p.x * cos - p.y * sin, y = s.y - b.center.y + p.x * sin + p.y * cos;
            const depth = Math.hypot(x, y) - r;
            if (depth <= 0)
                continue;
            const rate = .012 + .055 * (0, math_1.clamp)(depth / b.band, 0, 1);
            const dose = p.maxHp * (.8 + .4 * (0, math_1.hash)(p.id + 317)) * rate * pulseTicks * math_1.DT;
            const before = p.hp;
            (0, ships_1.damagePart)(w, s, p, dose);
            w.metrics.stormDamage = (w.metrics.stormDamage || 0) + before - p.hp;
        }
    }
    // Stray mineral fragments use the same fracture and dust accounting as impacts.
    for (const t of w.terrain) {
        if (t.kind !== 'asteroid' || !t.hp || !t.maxHp)
            continue;
        const depth = (0, math_1.dist)(t, b.center) - r;
        if (depth > 0)
            (0, asteroids_1.strikeRock)(w, t, t.maxHp * (.012 + .055 * (0, math_1.clamp)(depth / b.band, 0, 1)) * pulseTicks * math_1.DT);
    }
}

},
"core/engagement-motion":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.meleeMotion = meleeMotion;
exports.screeningMotion = screeningMotion;
exports.supportBatteryMotion = supportBatteryMotion;
exports.recoveryMotion = recoveryMotion;
const content_1 = require("./content");
const fire_control_1 = require("./fire-control");
const navigation_1 = require("./navigation");
const math_1 = require("./math");
const traffic_1 = require("./traffic");
const components_1 = require("./components");
/** The target face is queried from a MOUNT, then the required body pose is solved. A long
 * horn elsewhere on the hull cannot masquerade as a weapon or force backing out of reach.
 */
function meleeMotion(w, s, target) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => (0, content_1.isWeapon)(p.kind) && (0, content_1.weaponDelivery)(p.kind) === 'contact' && (0, components_1.systemEnabled)(p) && p.connected);
    if (!mounts.length)
        return;
    target = (0, fire_control_1.predictedContact)(target, w.time);
    const bearing = Math.atan2(target.y - s.y, target.x - s.x);
    const choices = mounts.map(p => {
        const committed = s.engagement?.target === target.id && s.engagement.mount === p.id ? s.engagement.heading : undefined;
        // Commit a contact approach axis. Re-aiming the BODY at the target while sliding an
        // off-axis mandible into place creates an endless self-induced orbit.
        const wanted = (0, math_1.normAngle)(bearing - (p.mountHeading || 0));
        const heading = committed === undefined ? wanted : Math.abs((0, math_1.normAngle)(wanted - committed)) > .55 ? (0, math_1.normAngle)(committed + (0, math_1.clamp)((0, math_1.normAngle)(wanted - committed), -.12, .12)) : committed;
        const offset = (0, math_1.rotate)(p.x, p.y, heading);
        const origin = { x: s.x + offset.x, y: s.y + offset.y };
        const face = (0, fire_control_1.contactSurface)(origin, target), n = (0, math_1.normalize)(face.x - origin.x, face.y - origin.y);
        const reach = (0, fire_control_1.mountStats)(p).range * .55;
        const point = { x: face.x - n.x * reach - offset.x, y: face.y - n.y * reach - offset.y };
        const sticky = s.engagement?.target === target.id && s.engagement.mount === p.id;
        return { p, heading, point, face, n, reach, score: (0, math_1.dist)(s, point) + Math.abs((0, math_1.normAngle)(heading - s.angle)) * s.radius * .35 - (sticky ? Math.max(80, s.radius * .35) : 0) + (s.engagement?.failedMount === p.id ? s.radius * 2 : 0) };
    }).sort((a, b) => a.score - b.score || a.p.id - b.p.id);
    const chosen = choices[0];
    if (s.engagement?.target !== target.id || s.engagement.mount !== chosen.p.id)
        s.engagement = { target: target.id, mount: chosen.p.id, since: w.time, heading: chosen.heading };
    else
        s.engagement.heading = chosen.heading;
    const { point, heading, face } = chosen, d = (0, math_1.dist)(s, point);
    const n = (0, math_1.normalize)(point.x - s.x, point.y - s.y), speed = Math.min(s.cap.maxSpeed, d * 1.15, Math.sqrt(Math.max(0, 2 * s.cap.acceleration * .32 * d)));
    const v = { x: n.x * speed, y: n.y * speed }, match = (0, math_1.clamp)(1 - d / Math.max(400, chosen.reach * 4), 0, 1), follow = (0, navigation_1.limited)({ x: target.vx, y: target.vy }, s.cap.maxSpeed * .95);
    // Feedforward is bounded and LOCAL: a distant fleeing target cannot drag a capital backwards.
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + follow.x * match, y: v.y + follow.y * match }, s.cap.maxSpeed), heading,
        trace: d < chosen.reach * .45 ? 'Mandibles working · physical contact geometry' : `Committed approach · mandible ${chosen.p.id}` };
}
function screeningMotion(w, s, target, ally) {
    const n = (0, math_1.normalize)(target.x - ally.x, target.y - ally.y), lane = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `screen:${ally.root}`));
    const stand = ally.radius + s.radius + Math.max(90, s.radius * .12), spacing = s.radius * 1.25 + 80;
    const point = { x: ally.x + n.x * stand - n.y * lane * spacing, y: ally.y + n.y * stand + n.x * lane * spacing };
    const strongest = s.cap.shieldMax.map((max, i) => ({ i, score: s.shields[i] + s.cap.shieldRegen[i] * 4 + max * .1 })).sort((a, b) => b.score - a.score || a.i - b.i)[0].i;
    const heading = Math.atan2(n.y, n.x) - strongest * Math.PI / 2, v = (0, navigation_1.arrivalVelocity)(s, point);
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + ally.vx, y: v.y + ally.vy }, s.cap.maxSpeed), heading, trace: `Shield interposition · protecting ${ally.name}` };
}
function supportBatteryMotion(w, s, target) {
    const bank = (0, fire_control_1.broadsideBearing)(s, target), envelope = (0, fire_control_1.batteryEnvelope)(s, target, bank.heading, .72);
    const n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), range = envelope.range;
    const point = { x: target.x - n.x * range, y: target.y - n.y * range }, d = (0, math_1.dist)(s, target);
    return { point, velocity: (0, navigation_1.combatVelocity)(s, target, range, 0, 1), heading: d > range * 1.25 ? Math.atan2(n.y, n.x) : bank.heading, trace: ((s.cap.reserveCraft || 0) > 0 ? 'Wing deployed' : 'Deck exhausted') + (d > range * 1.1 ? ' · advancing to support battery' : ' · supporting fire / local defense') };
}
/** Fixed withdrawal anchor and deadline belong to policy, not a waypoint receding forever. */
function recoveryMotion(w, s, target) {
    const memory = s.behaviorMemory ?? (s.behaviorMemory = { resting: true, since: w.time });
    if (!memory.anchor) {
        const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), distance = Math.min(850, Math.max(180, s.cap.maxSpeed * 5));
        memory.anchor = { x: s.x + n.x * distance, y: s.y + n.y * distance };
    }
    const point = memory.anchor;
    return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: `Mending withdrawal · ${s.regeneration?.phase || s.growth?.phase || 'repairing'} / recharge and return` };
}

},
"core/expedition":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newExpedition = exports.fleetCost = exports.fitted = exports.finalStage = exports.captains = exports.fits = void 0;
exports.restoreExpedition = restoreExpedition;
exports.readiness = readiness;
exports.deploy = deploy;
exports.outcome = outcome;
exports.advance = advance;
const content_1 = require("./content");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const first_command_1 = require("./first-command");
exports.fits = [
    { name: 'Railgun', help: 'Pierce hull plating from range.', patch: {} },
    { name: 'Beam', help: 'Fast drives and accurate fire against small targets.', patch: { weapon: 'beam', engine: 1.4 } },
    { name: 'Plasma', help: 'Trade range for shield pressure and a larger reactor.', patch: { weapon: 'plasma', reactor: 1.4 } },
];
exports.captains = ['balanced', 'interceptor', 'artillery', 'aggressive'];
exports.finalStage = first_command_1.missions.length - 1;
const fitted = (s) => ({ ...(0, first_command_1.flagship)(), ...exports.fits[s.fit].patch, doctrine: s.doctrine });
exports.fitted = fitted;
const fleetCost = (s) => s.escorts.reduce((n, i) => n + (0, content_1.cost)(first_command_1.escortOptions[i]), (0, content_1.cost)((0, exports.fitted)(s)));
exports.fleetCost = fleetCost;
const newExpedition = () => ({
    index: 0, fit: 0, doctrine: (0, first_command_1.flagship)().doctrine, kits: 2, repair: false, plates: [], times: [],
    escorts: (0, first_command_1.defaultEscorts)().map(bp => first_command_1.escortOptions.findIndex(x => x.name === bp.name))
});
exports.newExpedition = newExpedition;
const indexIn = (value, length) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < length;
const validTime = (t) => Number.isFinite(t) && t >= 0 && t < 1e7;
// The checkpoint holds a fitting and drydock inventory. A live world never crosses this boundary.
function restoreExpedition(raw) {
    if (!raw)
        return (0, exports.newExpedition)();
    try {
        const s = JSON.parse(raw);
        if (!s || !indexIn(s.index, first_command_1.missions.length + 1) || !indexIn(s.fit, exports.fits.length) ||
            !exports.captains.includes(s.doctrine) || !indexIn(s.kits, 3) || typeof s.repair !== 'boolean' ||
            !Array.isArray(s.escorts) || s.escorts.length > first_command_1.escortOptions.length ||
            !s.escorts.every((n) => indexIn(n, first_command_1.escortOptions.length)) ||
            new Set(s.escorts).size !== s.escorts.length || !Array.isArray(s.times) ||
            s.times.length !== s.index || !s.times.every(validTime) || !Array.isArray(s.plates) ||
            !s.plates.every((n) => Number.isFinite(n) && n >= .4 && n <= 1) ||
            (s.repair && (!s.kits || !s.plates.some((n) => n < 1))) ||
            (s.previous !== undefined && (!s.previous || !validTime(s.previous.time) ||
                !['Victory', 'Defeat', 'Draw'].includes(s.previous.outcome))))
            return (0, exports.newExpedition)();
        if (s.plates.length && s.plates.length !== armor((0, ships_1.makeShip)((0, exports.fitted)(s), 'preview', 0, 0, 0)).length)
            return (0, exports.newExpedition)();
        return s;
    }
    catch {
        return (0, exports.newExpedition)();
    }
}
const armor = (s) => s.parts.filter(p => p.kind === 'armor').sort((a, b) => a.id - b.id);
function readiness(s) {
    return s.plates.length ? Math.round(100 * s.plates.reduce((a, b) => a + b, 0) / s.plates.length) : 100;
}
function deploy(s) {
    if (!first_command_1.missions[s.index])
        throw Error('This tour is complete.');
    if (s.index === exports.finalStage && (0, exports.fleetCost)(s) > first_command_1.missions[s.index].budget)
        throw Error('Fleet exceeds the deployment budget.');
    const w = (0, first_command_1.buildMission)(s.index, (0, exports.fitted)(s), s.index === exports.finalStage ? s.escorts.map(i => first_command_1.escortOptions[i]) : []);
    const ship = (0, first_command_1.findFlagship)(w);
    if (!ship)
        throw Error('Missing flagship at deployment');
    if (s.plates.length && !(s.repair && s.kits > 0)) {
        const taken = ship.damageTaken, last = ship.lastHullDamage, flash = ship.hitFlash;
        armor(ship).forEach((p, i) => (0, ships_1.damagePart)(w, ship, p, Math.max(0, p.hp - p.maxHp * (s.plates[i] ?? 1))));
        // Yard wear predates this sortie and must not register as incoming fire.
        ship.damageTaken = taken;
        ship.lastHullDamage = last;
        ship.hitFlash = flash;
        (0, ships_1.resolvePower)(ship, 0);
        (0, observation_1.refreshSensors)(w);
    }
    return w;
}
function outcome(w) {
    return { time: w.time, outcome: w.winner === 0 ? 'Victory' : w.winner === 1 ? 'Defeat' : 'Draw' };
}
function advance(s, w, root) {
    if (!w.ended || w.winner !== 0 || !first_command_1.missions[s.index])
        throw Error('Mission incomplete');
    // The yard rebuilds lost systems. Salvage surviving plates from every fragment, keyed by original ID.
    const recovered = new Map();
    for (const body of w.ships)
        if (body.root === root && body.team === 0)
            for (const p of armor(body))
                recovered.set(p.id, p.hp / p.maxHp);
    const plates = armor((0, ships_1.makeShip)((0, exports.fitted)(s), 'preview', 0, 0, 0)).map(p => Math.min(1, Math.max(.4, recovered.get(p.id) ?? 0)));
    const { previous, ...loadout } = s;
    return { ...loadout, index: s.index + 1, kits: s.kits - (s.repair ? 1 : 0), repair: false, plates,
        times: [...s.times, w.time] };
}

},
"core/fire-control":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasHeavyBank = void 0;
exports.mountStats = mountStats;
exports.interceptPoint = interceptPoint;
exports.predictedContact = predictedContact;
exports.contactSurface = contactSurface;
exports.targetSurface = targetSurface;
exports.contactApproachCost = contactApproachCost;
exports.targetScore = targetScore;
exports.chooseTarget = chooseTarget;
exports.inMountArc = inMountArc;
exports.broadsideBearing = broadsideBearing;
exports.contactRayHits = contactRayHits;
exports.guideProjectile = guideProjectile;
exports.mountMuzzle = mountMuzzle;
exports.mountHasLine = mountHasLine;
exports.chooseTacticalTarget = chooseTacticalTarget;
exports.batteryEnvelope = batteryEnvelope;
const content_1 = require("./content");
const math_1 = require("./math");
const tiles_1 = require("./tiles");
/** Derived immutable weapon data; cache lifetime follows the physical part, never a replay field. */
const weaponStatsCache = new WeakMap();
function mountStats(p) {
    const scale = p.weaponScale || 1, cached = weaponStatsCache.get(p);
    if (cached && cached.kind === p.kind && cached.scale === scale && cached.arc === p.mountArc && cached.closeDefense === p.closeDefense)
        return cached.value;
    const value = Object.freeze(deriveMountStats(p));
    weaponStatsCache.set(p, { kind: p.kind, scale, arc: p.mountArc, closeDefense: p.closeDefense, value });
    return value;
}
function deriveMountStats(p) {
    const base = content_1.WEAPONS[(0, content_1.isWeapon)(p.kind) ? p.kind : 'railgun'];
    const scale = Math.max(1, p.weaponScale || 1), heavy = Math.max(0, scale - 1);
    // Caliber creates reach and punch, not a faster fighter-killing version of every weapon.
    const rangeScale = (0, content_1.weaponDelivery)(p.kind) === 'contact' ? Math.sqrt(scale) : base.reachCurve === 'fan' ? 1 + .5 * Math.log2(scale) : base.reachCurve === 'bomb' ? 1 + .35 * Math.log2(scale) : 1 + 1.6 * Math.pow(heavy, .91);
    if (p.closeDefense)
        return { ...base, range: Math.min(1250, base.range * (1 + .45 * Math.log2(scale))), damage: Math.min(42, base.damage * 1.15),
            speed: base.speed, cooldown: Math.max(.95, base.cooldown), splash: base.splash, turnRate: base.turnRate,
            turretRate: 1.8, arc: p.mountArc ?? 1.6 };
    return { ...base, range: base.range * rangeScale, damage: base.damage * Math.pow(scale, 1.28),
        speed: base.speed * (1 + Math.log2(scale) * .22), cooldown: base.cooldown * (1 + Math.log2(scale) * .40),
        splash: base.splash * Math.sqrt(scale), turnRate: base.turnRate / Math.max(1, Math.sqrt(scale) * .7),
        turretRate: (base.traverse ?? 3.2) / Math.pow(scale, base.traverseScaling ?? .82), arc: p.mountArc ?? base.arc };
}
/** Constant-velocity intercept for projectiles with absolute (non-inherited) muzzle speed. */
function interceptPoint(origin, target, speed, maxTime = 20) {
    if (speed <= 0)
        return { ...target, time: 0, possible: true };
    const rx = target.x - origin.x, ry = target.y - origin.y;
    const a = target.vx ** 2 + target.vy ** 2 - speed ** 2, b = 2 * (rx * target.vx + ry * target.vy), c = rx * rx + ry * ry;
    let t = Infinity;
    if (Math.abs(a) < 1e-8) {
        if (Math.abs(b) > 1e-8)
            t = -c / b;
    }
    else {
        const d = b * b - 4 * a * c;
        if (d >= 0) {
            const q = Math.sqrt(d), ts = [(-b - q) / (2 * a), (-b + q) / (2 * a)].filter(v => v >= 0);
            t = Math.min(...ts);
        }
    }
    const possible = Number.isFinite(t) && t >= 0 && t <= maxTime;
    t = possible ? t : Math.min(maxTime, Math.sqrt(c) / speed);
    return { x: target.x + target.vx * t, y: target.y + target.vy * t, time: t, possible };
}
function predictedContact(c, time) {
    const dt = (0, math_1.clamp)(time - c.seen, 0, .35);
    return dt ? { ...c, x: c.x + c.vx * dt, y: c.y + c.vy * dt } : c;
}
function contactSurface(origin, c) { return targetSurface(origin, c, 'material'); }
/** An observed physical face, including interior walls; not a distant center or a filled hangar. */
function targetSurface(origin, c, focus = 'center') {
    const local = (0, math_1.rotate)(origin.x - c.x, origin.y - c.y, -c.bearing), snapshot = c.snapshot;
    // Ganglion focus is an aim point from a fresh, sufficiently detailed report.
    // Ray/material tests still hit intervening tissue first; this never bypasses armor.
    if (focus === 'brain' && c.quality > .65 && snapshot) {
        const brain = snapshot.tiles.filter(t => t.kind === 'brain').sort((a, b) => (a.x - local.x) ** 2 + (a.y - local.y) ** 2 - ((b.x - local.x) ** 2 + (b.y - local.y) ** 2))[0];
        if (brain) {
            const p = (0, math_1.rotate)(brain.x, brain.y, c.bearing);
            return { x: c.x + p.x, y: c.y + p.y, vx: c.vx, vy: c.vy };
        }
    }
    let point = { x: 0, y: 0 }, closest = Infinity, inside = { x: 0, y: 0 };
    if (snapshot && (snapshot.compound || focus === 'material')) {
        for (const tile of snapshot.tiles) {
            let x = (0, math_1.clamp)(local.x, tile.x - tile.width / 2, tile.x + tile.width / 2), y = (0, math_1.clamp)(local.y, tile.y - tile.height / 2, tile.y + tile.height / 2);
            if (tile.shape === 'wedge') {
                const poly = (0, tiles_1.tilePolygon)(tile);
                let best = Infinity;
                for (let i = 0; i < poly.length; i++) {
                    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dy = b.y - a.y, t = (0, math_1.clamp)(((local.x - a.x) * dx + (local.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = a.x + t * dx, py = a.y + t * dy, d = (local.x - px) ** 2 + (local.y - py) ** 2;
                    if (d < best) {
                        best = d;
                        x = px;
                        y = py;
                    }
                }
            }
            // Squared distances preserve the nearest-face ordering without millions of hypot calls.
            const dx = local.x - x, dy = local.y - y, d = dx * dx + dy * dy;
            if (d < closest) {
                closest = d;
                point = { x, y };
                inside = { x: tile.x, y: tile.y };
            }
        }
    }
    else if (snapshot?.hull.length) {
        const hull = snapshot.hull;
        for (let i = 0; i < hull.length; i++) {
            const a = hull[i], b = hull[(i + 1) % hull.length], dx = b.x - a.x, dy = b.y - a.y;
            const t = (0, math_1.clamp)(((local.x - a.x) * dx + (local.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            const q = { x: a.x + t * dx, y: a.y + t * dy }, d = (0, math_1.dist)(local, q);
            if (d < closest) {
                closest = d;
                point = q;
            }
        }
        if (focus !== 'center' && c.quality > .6)
            point.x += (focus === 'engines' ? -.12 : focus === 'weapons' ? .08 : 0) * c.radius;
    }
    if (Number.isFinite(closest)) {
        const n = (0, math_1.normalize)(inside.x - point.x, inside.y - point.y), amount = focus === 'material' ? .35 : Math.min(12, c.radius * .03);
        point.x += n.x * amount;
        point.y += n.y * amount;
        const world = (0, math_1.rotate)(point.x, point.y, c.bearing);
        return { x: c.x + world.x, y: c.y + world.y, vx: c.vx, vy: c.vy };
    }
    if (c.radius > 0) {
        const n = (0, math_1.normalize)(origin.x - c.x, origin.y - c.y), inset = Math.min(c.radius, Math.max(0, (0, math_1.dist)(origin, c) - 20));
        point = { x: n.x * inset, y: n.y * inset };
    }
    return { x: c.x + point.x, y: c.y + point.y, vx: c.vx, vy: c.vy };
}
const hasHeavyBank = (s) => (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.connected && p.primary && (p.weaponScale || 1) > 3);
exports.hasHeavyBank = hasHeavyBank;
/** Time-to-contact estimate from authorized kinematics and surviving contact mounts.
 * Hull radius alone is not melee reach. A fast lateral/receding escort can be a much
 * worse engagement than a farther capital; secondaries still defend against it locally.
 */
function contactApproachCost(s, c) {
    const mounts = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.connected && p.controlled !== false && (0, content_1.weaponDelivery)(p.kind) === 'contact');
    if (!mounts.length)
        return;
    const n = (0, math_1.normalize)(c.x - s.x, c.y - s.y), speed = Math.max(10, s.cap.maxSpeed);
    // Evaluate the closest two physical mounts, not every tile for every possible bank.
    const origins = mounts.map(p => { const o = (0, math_1.rotate)(p.x, p.y, s.angle); return { p, x: s.x + o.x, y: s.y + o.y }; }).sort((a, b) => (0, math_1.dist)(a, c) - (0, math_1.dist)(b, c) || a.p.id - b.p.id).slice(0, 2);
    const gap = Math.min(...origins.map(o => Math.max(0, (0, math_1.dist)(o, contactSurface(o, c)) - mountStats(o.p).range * .55)));
    const angle = Math.min(...origins.map(o => Math.abs((0, math_1.normAngle)(Math.atan2(c.y - o.y, c.x - o.x) - s.angle - (o.p.mountHeading || 0)))));
    const turnSeconds = 2 * Math.sqrt(angle / Math.max(.002, s.cap.turn));
    const receding = c.vx * n.x + c.vy * n.y, transverse = Math.abs(c.vx * n.y - c.vy * n.x);
    const closure = Math.max(speed * .12, speed - Math.max(0, receding));
    const pursuitPenalty = receding > speed * .85 ? 4 : 1;
    return (gap + 180 + turnSeconds * speed * .3) * (speed / closure) * pursuitPenalty * (1 + Math.min(3, transverse / speed) * .7);
}
function targetScore(s, c, policy = 'threat', heavyBank) {
    const distance = Math.max(25, (0, math_1.dist)(s, c) - c.radius - s.radius);
    if (policy === 'nearest')
        return distance;
    if (policy === 'finish')
        return distance * (c.assessment === 'unarmed' ? .18 : .9) * (c.id === s.aim ? .8 : 1);
    const threat = c.assessment === 'unarmed' ? .025 : Math.max(.3, c.threat ?? .7);
    const heavy = heavyBank ?? (0, exports.hasHeavyBank)(s);
    // Aimable target extent matters to a slow heavy bank. Small targets are still handled by
    // local secondary batteries, and explicit/Nearest/Finish targeting can override this preference.
    const suitability = heavy ? (0, math_1.clamp)(c.radius / Math.max(100, s.radius * .35), .09, 1) : 1;
    const approach = content_1.DOCTRINES[s.doctrine].behavior === 'melee' ? contactApproachCost(s, c) : undefined;
    return (approach ?? (distance + 180)) / (1 + Math.sqrt(Math.min(10, threat)) * 1.7) / suitability * (c.assessment === 'unarmed' ? 25 : 1) * (c.id === s.aim ? .87 : 1);
}
function chooseTarget(s, contacts, policy = 'threat', explicit) {
    const allowed = contacts.filter(c => !c.neutral);
    const chosen = explicit ? allowed.find(c => c.id === explicit) : undefined;
    if (chosen)
        return chosen;
    const heavy = (0, exports.hasHeavyBank)(s);
    return allowed.map(c => ({ c, score: targetScore(s, c, policy, heavy) })).sort((a, b) => a.score - b.score || a.c.id.localeCompare(b.c.id))[0]?.c;
}
function inMountArc(s, p, angle) {
    return Math.abs((0, math_1.normAngle)(angle - s.angle - (p.mountHeading || 0))) <= mountStats(p).arc;
}
/** Side is a firing side, +1 starboard / -1 port. No bonus; only real mounts count. */
function broadsideBearing(s, c, requestedSide) {
    const bearing = Math.atan2(c.y - s.y, c.x - s.x), values = [-1, 1].map(side => {
        const heading = (0, math_1.normAngle)(bearing - side * Math.PI / 2);
        let available = 0;
        for (const p of s.parts)
            if (p.hp > 0 && p.connected && (0, content_1.isWeapon)(p.kind)) {
                const stats = mountStats(p);
                if (Math.abs((0, math_1.normAngle)(bearing - heading - (p.mountHeading || 0))) <= stats.arc)
                    available += stats.damage / stats.cooldown;
            }
        const turn = Math.abs((0, math_1.normAngle)(heading - s.angle)), sticky = s.broadside?.target === c.id && s.broadside.side === side ? 1.15 : 1;
        return { heading, side, available, score: available * sticky / (1 + turn * .17) };
    });
    return requestedSide ? values.find(v => v.side === requestedSide) : values.sort((a, b) => b.score - a.score || a.side - b.side)[0];
}
function contactRayHits(c, origin, direction, length) {
    const a = (0, math_1.rotate)(origin.x - c.x, origin.y - c.y, -c.bearing), q = (0, math_1.rotate)(direction.x * length, direction.y * length, -c.bearing), b = { x: a.x + q.x, y: a.y + q.y };
    if (c.snapshot?.compound)
        return c.snapshot.tiles.some(t => (0, tiles_1.segmentPolygon)(a, b, (0, tiles_1.tilePolygon)(t)) !== undefined);
    if (c.snapshot?.hull.length)
        return (0, tiles_1.segmentPolygon)(a, b, c.snapshot.hull) !== undefined;
    return false;
}
/** Do not hunt for a different point on a plate when the present course will already hit it. */
function guideProjectile(p, c, dt) {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < .01)
        return;
    const dir = { x: p.vx / speed, y: p.vy / speed }, surface = targetSurface(p, c);
    const estimate = (0, math_1.clamp)((0, math_1.dist)(p, surface) / speed, 0, p.life);
    const predicted = { ...c, x: c.x + c.vx * estimate, y: c.y + c.vy * estimate };
    const reach = Math.min(speed * p.life, (0, math_1.dist)(p, c) + c.radius * 2 + speed);
    if (contactRayHits(predicted, p, dir, reach))
        return;
    if (!p.guidanceAim)
        p.guidanceAim = (0, math_1.rotate)(surface.x - c.x, surface.y - c.y, -c.bearing);
    const local = (0, math_1.rotate)(p.guidanceAim.x, p.guidanceAim.y, c.bearing);
    const aim = { x: c.x + local.x, y: c.y + local.y, vx: c.vx, vy: c.vy };
    const solution = interceptPoint(p, aim, speed, Math.max(.1, p.life));
    const current = Math.atan2(p.vy, p.vx), wanted = Math.atan2(solution.y - p.y, solution.x - p.x);
    const angle = current + (0, math_1.clamp)((0, math_1.normAngle)(wanted - current), -(p.guidanceTurn ?? content_1.WEAPONS[p.kind].turnRate) * dt, (p.guidanceTurn ?? content_1.WEAPONS[p.kind].turnRate) * dt);
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
}
/** A local turret solution must be attainable from its own position, not the fleet's center. */
function mountMuzzle(s, p, toward) {
    const local = (0, math_1.rotate)(toward.x - s.x, toward.y - s.y, -s.angle), n = (0, math_1.normalize)(local.x - p.x, local.y - p.y);
    const exit = Math.min(Math.abs(n.x) > 1e-8 ? (0, tiles_1.tileWidth)(p) / 2 / Math.abs(n.x) : Infinity, Math.abs(n.y) > 1e-8 ? (0, tiles_1.tileHeight)(p) / 2 / Math.abs(n.y) : Infinity) + .8;
    const v = (0, math_1.rotate)(p.x + n.x * exit, p.y + n.y * exit, s.angle);
    return { x: s.x + v.x, y: s.y + v.y };
}
function mountHasLine(s, p, toward) {
    if (!s.compound)
        return true; // Conventional hull weapons are deck mounted; compound arms are cover.
    return !(0, tiles_1.raycastTile)(s, mountMuzzle(s, p, toward), toward, p.id);
}
/** Spread comparable captains without forbidding focus fire. Only friendly assignments and
 * authorized reports enter this heuristic. Explicit targets and non-Threat policies bypass it. */
function chooseTacticalTarget(w, s, contacts, policy = 'threat', explicit) {
    if (explicit || policy !== 'threat')
        return chooseTarget(s, contacts, policy, explicit);
    const ion = (s.staticParts?.modules || s.parts).some(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind) && !!content_1.WEAPONS[p.kind].drainFactor);
    const loads = new Map(), heavy = (0, exports.hasHeavyBank)(s);
    for (const ally of w.ships)
        if (ally !== s && ally.team === s.team && ally.aim && ally.cap.armed > 0 && ally.radius < s.radius * 3 && ally.radius > s.radius / 3)
            loads.set(ally.aim, (loads.get(ally.aim) || 0) + 1);
    const ranked = contacts.filter(c => !c.neutral).map(c => {
        const load = loads.get(c.id) || 0;
        const shielded = c.snapshot?.shields.some(v => v > .12);
        return { c, score: targetScore(s, c, policy, heavy) * (1 + Math.min(4, load) * .32) * (ion && shielded === false ? 2.2 : 1) };
    });
    const best = ranked.sort((a, b) => a.score - b.score || a.c.id.localeCompare(b.c.id))[0];
    const current = ranked.find(r => r.c.id === s.targetCommit?.id && r.c.assessment !== 'unarmed');
    // A capital turn takes time. Switch immediately for a materially better opportunity,
    // not because an ally claimed the same target a fraction of a second later.
    const chosen = current && best && best.c.id !== current.c.id && best.score > current.score * (w.time - (s.targetCommit?.since || 0) < 7 ? .55 : .78) ? current.c : best?.c;
    if (chosen && s.targetCommit?.id !== chosen.id)
        s.targetCommit = { id: chosen.id, since: w.time };
    return chosen;
}
/** Standoff is measured from the selected bank's muzzles. A hull-center correction can
 * accidentally leave the entire battery out of range on a wide, hollow ship. */
function batteryEnvelope(s, c, heading, fraction) {
    const n = (0, math_1.normalize)(c.x - s.x, c.y - s.y), center = (0, math_1.dist)(s, c), face = targetSurface(s, c);
    const targetDepth = Math.max(0, center - (0, math_1.dist)(s, face));
    const options = [];
    for (const p of s.staticParts?.modules || s.parts) {
        if (!(0, content_1.isWeapon)(p.kind) || !p.primary || p.hp <= 0 || !p.connected)
            continue;
        const stats = mountStats(p), offset = (0, math_1.rotate)(p.x, p.y, heading);
        const along = offset.x * n.x + offset.y * n.y, across = offset.x * n.y - offset.y * n.x;
        if (Math.abs((0, math_1.normAngle)(Math.atan2(n.y, n.x) - heading - (p.mountHeading || 0))) > stats.arc)
            continue;
        const usable = stats.range * fraction;
        options.push({ reach: targetDepth + along + Math.sqrt(Math.max(0, usable * usable - across * across)), weight: stats.damage / stats.cooldown });
    }
    if (!options.length)
        return { range: targetDepth + 500 + s.radius * .6, mounts: 0 };
    options.sort((a, b) => a.reach - b.reach);
    const total = options.reduce((n, p) => n + p.weight, 0);
    let weight = 0, reach = options[0].reach;
    // A weighted lower quartile lets most of the useful bank fire, not just its longest gun.
    for (const option of options) {
        weight += option.weight;
        reach = option.reach;
        if (weight >= total * .25)
            break;
    }
    const forwardHull = Math.max(0, ...s.collisionHull.map(p => { const q = (0, math_1.rotate)(p.x, p.y, heading); return q.x * n.x + q.y * n.y; }));
    return { range: Math.max(targetDepth + forwardHull + 80, reach), mounts: options.length };
}

},
"core/first-command":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escortOptions = exports.missions = void 0;
exports.flagship = flagship;
exports.findFlagship = findFlagship;
exports.defaultEscorts = defaultEscorts;
exports.buildMission = buildMission;
const content_1 = require("./content");
const observation_1 = require("./observation");
const ships_1 = require("./ships");
const simulation_1 = require("./simulation");
const validation_1 = require("./validation");
exports.missions = [
    {
        title: 'The Duel', seed: 42, budget: 0,
        objective: 'Disable the opposing Lancer.',
        briefing: 'A lone raider has challenged Resolute. Your captain can fight unaided. Watch the first exchange, then take command.',
        hint: 'Keep the raider at range. Release movement orders to let your captain choose the distance.'
    },
    {
        title: 'The Crossing', seed: 42, budget: 0,
        objective: 'Deliver Pilgrim’s cargo vault to the beacon within 180 seconds.',
        briefing: 'Pilgrim is already on course. Two raiders are closing on the transport. Resolute starts on escort duty.',
        hint: 'Keep Pilgrim moving east. Select Resolute alone to intercept a raider. You can extract while enemies are still firing.'
    },
    {
        title: 'The Broken Line', seed: 44, budget: 0,
        objective: 'Neutralize both attackers with your damaged group.',
        briefing: 'Resolute lost a gun and a main drive. Your torpedo escort also lost a drive. Both ships can still maneuver and fire.',
        hint: 'Inspect the surviving mounts. Concentrate fire on one contact and leave room for the torpedoes.'
    },
    {
        title: 'The First Hunger', seed: 26, budget: 0,
        objective: 'Survive the Gnath’s charge and stop its attacks.',
        briefing: 'The hunter has no shields. It regrows missing tissue while its brain survives. A torpedo escort has joined Resolute.',
        hint: 'Open distance before the jaws close. Keep both ships firing so the hunter has little time to mend.'
    },
    {
        title: 'Iron Choir', seed: 42, budget: 3600,
        objective: 'Break the opposing fleet’s offensive capability.',
        briefing: 'A Gnath trails a three-ship vanguard. Fit a fleet around Resolute. Each escort is available once and the flagship counts toward the budget.',
        hint: 'Focus fire on the vanguard before the hunter reaches your formation. Leave a clear lane for your own ships.'
    }
];
function flagship() {
    return (0, content_1.blueprint)('cormorant', { name: 'Resolute' });
}
function findFlagship(w) {
    return w.ships.find(s => s.team === 0 && s.id === s.root && s.name === 'Resolute');
}
const screen = (0, content_1.blueprint)('bulwark', { name: 'Ward', weapon: 'beam', defense: 'flak', doctrine: 'escort' });
const torpedo = (0, content_1.blueprint)('lancer', { name: 'Kestrel', weapon: 'torpedo', doctrine: 'artillery' });
const scout = (0, content_1.blueprint)('needle', { name: 'Wisp', weapon: 'beam' });
exports.escortOptions = [
    screen, torpedo, scout,
    (0, content_1.blueprint)('cormorant', { name: 'Ember', weapon: 'plasma' }),
    (0, content_1.blueprint)('crescent', { name: 'Hook', weapon: 'beam', engine: 1.5, doctrine: 'interceptor' })
];
function defaultEscorts() {
    return exports.escortOptions.slice(3).map(bp => ({ ...bp }));
}
function muster(ship, extras, budget) {
    const used = new Set();
    for (const input of extras) {
        const bp = (0, validation_1.validateBlueprint)(input);
        const option = exports.escortOptions.find(o => o.name === bp.name);
        if (!option || used.has(bp.name) || JSON.stringify((0, validation_1.validateBlueprint)(option)) !== JSON.stringify(bp))
            throw Error('Choose each listed escort at most once.');
        used.add(bp.name);
    }
    // Roster order determines formation, independent of the order in which boxes were checked.
    const escorts = exports.escortOptions.filter(option => used.has(option.name));
    if (escorts.reduce((total, escort) => total + (0, content_1.cost)(escort), (0, content_1.cost)(ship)) > budget)
        throw Error('Fleet exceeds the fitted-cost budget.');
    return escorts;
}
function breakLine(w) {
    for (const s of w.ships.filter(s => s.team === 0)) {
        const drive = s.parts.find(p => p.kind === 'engine');
        (0, ships_1.damagePart)(w, s, drive, drive.hp);
        if (s === findFlagship(w)) {
            const gun = s.parts.find(p => (0, content_1.isWeapon)(p.kind));
            (0, ships_1.damagePart)(w, s, gun, gun.hp);
        }
        (0, ships_1.splitDisconnected)(w, s);
        (0, ships_1.resolvePower)(s, 0);
    }
}
function buildMission(index, ship, extras) {
    if (!Number.isInteger(index) || !exports.missions[index])
        throw Error('Unknown First Command mission.');
    if (!Array.isArray(extras) || (index !== 4 && extras.length))
        throw Error('Escort selection is only available for Iron Choir.');
    const { seed, budget } = exports.missions[index];
    const lead = (0, validation_1.validateBlueprint)(ship);
    if (lead.hull !== 'cormorant' || lead.name !== 'Resolute')
        throw Error('First Command requires Resolute.');
    const raider = (0, content_1.blueprint)('lancer', { name: 'Reaver', weapon: 'plasma', armor: .85 });
    const fighter = (0, content_1.blueprint)('needle', { name: 'Ash', weapon: 'beam' });
    const corvette = (0, content_1.blueprint)('cormorant', { name: 'Cinder', weapon: 'plasma' });
    const gnath = (0, content_1.blueprint)('gnath');
    let blue = [lead], red = [raider];
    switch (index) {
        case 1:
            // The convoy operation assigns its route and physical payload to the first vessel.
            blue = [(0, content_1.blueprint)('tender', { name: 'Pilgrim', utility: 'cargo', armor: 1.4, engine: 1.7, doctrine: 'escort' }), lead];
            red = [raider, fighter];
            break;
        case 2:
            blue.push(torpedo);
            red = [corvette, fighter];
            break;
        case 3:
            blue.push(torpedo);
            red = [gnath];
            break;
        case 4:
            blue.push(...muster(lead, extras, budget));
            red = [corvette, raider, fighter, gnath];
            break;
    }
    const single = (blueprint) => ({ blueprint, count: 1 });
    const w = (0, simulation_1.createWorld)({ mode: index === 1 ? 'convoy' : 'custom', seed, blue: blue.map(single), red: red.map(single) });
    // createWorld numbers every vessel in multi-ship fleets, even singleton entries.
    for (const [i, s] of w.ships.entries()) {
        const name = (i < blue.length ? blue[i] : red[i - blue.length]).name;
        s.name = s.initial.name = name;
    }
    if (index === 2)
        breakLine(w);
    (0, observation_1.refreshSensors)(w);
    return w;
}

},
"core/fleet-support":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.maintenanceNeed = maintenanceNeed;
exports.supportAlly = supportAlly;
exports.servicePath = servicePath;
exports.updateFleetSupport = updateFleetSupport;
const components_1 = require("./components");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const asteroids_1 = require("./asteroids");
const fire_control_1 = require("./fire-control");
const spatial_1 = require("./spatial");
const math_1 = require("./math");
const needs = new WeakMap();
const maintenancePriority = (p) => p.controlSource ? 8 : p.kind === 'reactor' ? 7 : (0, content_1.isWeapon)(p.kind) ? 6 : p.kind === 'engine' ? 5 : p.kind === 'nanoforge' || p.kind === 'repair' ? 4 : p.kind === 'armor' ? 2 : 1;
/** Health revisions cache wound sorting; neural/power eligibility may change without damage. */
function maintenanceNeed(s) {
    let cached = needs.get(s);
    if (!cached || cached.revision !== s.revision || cached.parts !== s.parts) {
        const wounds = s.parts.filter(p => p.hp > 0 && p.hp < p.maxHp - .01);
        wounds.sort((a, b) => maintenancePriority(b) - maintenancePriority(a) || (a.hp / a.maxHp - b.hp / b.maxHp) || a.id - b.id);
        cached = { revision: s.revision, parts: s.parts, wounds };
        needs.set(s, cached);
    }
    const parts = cached.wounds.filter(components_1.systemEnabled);
    return { parts, work: parts.reduce((n, p) => n + p.maxHp - p.hp, 0), priority: parts.length ? maintenancePriority(parts[0]) : 0 };
}
function eligibleAlly(s, a) {
    return a !== s && a.team === s.team && !a.neutral && a.parts.length > 0 && (a.cap.generation > 0 || a.cap.stored > 0) && a.cap.controlledFraction !== 0;
}
/** Allocate tenders among useful casualties; a healthy heavy ally is the standby station. */
function supportAlly(w, s) {
    const allies = w.ships.filter(a => eligibleAlly(s, a) && (0, math_1.dist)(s, a) < a.radius + s.radius + 8500);
    const ranked = allies.map(a => {
        const n = maintenanceNeed(a), load = w.ships.filter(q => q !== s && q.team === s.team && q.tactical?.role === 'triage' && q.tactical.ally === a.id).length;
        return { a, score: (n.work > 2 ? 100 + n.priority * 15 + Math.sqrt(n.work) : Math.sqrt(a.cap.mass) * .025) / (1 + Math.max(0, (0, math_1.dist)(s, a) - a.radius - s.radius) / 1800) / (1 + load * 1.5) * (s.tactical?.ally === a.id ? 1.18 : 1) };
    });
    return ranked.sort((a, b) => b.score - a.score || a.a.id.localeCompare(b.a.id))[0]?.a;
}
/** Service enters at real material. Once delivered, nanites mend surviving connected
 * sections on that body. Another body or rock between the endpoints blocks delivery. */
function servicePath(w, s, mount, ally, part) {
    const offset = (0, math_1.rotate)(part.x, part.y, ally.angle), toward = { x: ally.x + offset.x, y: ally.y + offset.y };
    const from = (0, fire_control_1.mountMuzzle)(s, mount, toward), hit = (0, tiles_1.raycastTile)(ally, from, toward);
    if (!hit)
        return;
    const to = hit.point;
    if ((0, math_1.dist)(from, to) > (mount.serviceRange || 0) || !(0, fire_control_1.mountHasLine)(s, mount, to))
        return;
    for (const rock of w.terrain)
        if (rock.kind === 'asteroid' && (rock.hp ?? 1) > 0 && (0, tiles_1.segmentPolygon)(from, to, (0, asteroids_1.rockPolygon)(rock)) !== undefined)
            return;
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    for (const body of (0, spatial_1.queryBodies)(w, mid.x, mid.y, (0, math_1.dist)(from, to) / 2 + 10))
        if (body !== s && body !== ally && (0, tiles_1.raycastTile)(body, from, to))
            return;
    return { from, to };
}
function updateFleetSupport(w, dt) {
    if (!Number.isFinite(dt) || dt <= 0)
        return;
    for (const s of w.ships) {
        const mounts = (s.staticParts?.modules || s.parts).filter(p => p.kind === 'nanoforge' && p.hp > 0);
        if (!mounts.length) {
            if (s.support) {
                s.support.phase = 'offline';
                s.support.reason = 'No surviving service module';
                s.support.stock = 0;
            }
            continue;
        }
        const status = s.support ?? (s.support = { phase: 'standby', reason: 'No allied casualty in service range', restored: 0, stock: 0 });
        status.stock = mounts.reduce((n, p) => n + p.charge, 0);
        status.phase = status.stock > 0 ? 'standby' : 'exhausted';
        status.reason = status.stock > 0 ? 'No allied casualty in service range' : 'Finite maintenance charges exhausted';
        status.target = undefined;
        const active = mounts.filter(p => (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .03 && p.charge > 0);
        if (!active.length) {
            if (status.stock > 0) {
                status.phase = 'offline';
                status.reason = 'Service hardware is disconnected or unpowered';
            }
            continue;
        }
        const candidates = w.ships.filter(a => eligibleAlly(s, a) && maintenanceNeed(a).work > 0 && (0, math_1.dist)(s, a) < s.radius + a.radius + (s.cap.serviceRange || 0))
            .sort((a, b) => Number(b.id === s.tactical?.ally) - Number(a.id === s.tactical?.ally) || maintenanceNeed(b).priority - maintenanceNeed(a).priority || (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b) || a.id.localeCompare(b.id));
        let serviced = false, blocked = false;
        for (const mount of active) {
            let selected;
            for (const ally of candidates) {
                // Bounded candidate delivery points; all repair work still targets actual living parts.
                for (const part of maintenanceNeed(ally).parts.slice(0, 12)) {
                    const path = servicePath(w, s, mount, ally, part);
                    if (path) {
                        selected = { ally, part, path };
                        break;
                    }
                    blocked = true;
                }
                if (selected)
                    break;
            }
            if (!selected)
                continue;
            const { ally, part, path } = selected, work = Math.min(part.maxHp - part.hp, mount.charge, (mount.serviceRate || 0) * mount.supplied * (mount.hp / mount.maxHp) * dt);
            if (work <= 0)
                continue;
            part.hp = Math.min(part.maxHp, part.hp + work);
            mount.charge = Math.max(0, mount.charge - work);
            ally.revision++;
            s.revision++;
            w.metrics.repaired += work;
            w.metrics.remoteRepaired = (w.metrics.remoteRepaired || 0) + work;
            w.metrics.serviceSpent = (w.metrics.serviceSpent || 0) + work;
            status.restored += work;
            status.target = ally.id;
            status.phase = 'repairing';
            status.reason = `Surface delivery to ${ally.name} · surviving sections only`;
            serviced = true;
            const stats = s.combat ?? (s.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
            stats.restored = (stats.restored || 0) + work;
            stats.serviceSeconds = (stats.serviceSeconds || 0) + dt;
            if (w.tick % 3 === 0)
                w.effects.push({ kind: 'repair', x: path.from.x, y: path.from.y, vx: 0, vy: 0, to: path.to, life: .17, maxLife: .17, size: 4, team: s.team, ships: [s.id, ally.id] });
        }
        if (!serviced && blocked) {
            status.phase = 'blocked';
            status.reason = 'No clear in-range material delivery lane';
            w.metrics.serviceBlocked = (w.metrics.serviceBlocked || 0) + 1;
        }
        if (!serviced && !candidates.length && s.tactical?.ally) {
            status.phase = 'approach';
            status.reason = 'Following assigned service station';
        }
        status.stock = mounts.reduce((n, p) => n + p.charge, 0);
    }
}

},
"core/geometry":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.convexHull = convexHull;
exports.rebuildHull = rebuildHull;
exports.worldHull = worldHull;
exports.polygonContact = polygonContact;
exports.projectedRadius = projectedRadius;
exports.materialPolygonContact = materialPolygonContact;
exports.bodyContact = bodyContact;
const math_1 = require("./math");
const material_1 = require("./material");
const tiles_1 = require("./tiles");
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function convexHull(points) {
    const p = points.sort((a, b) => a.x - b.x || a.y - b.y).filter((v, i, a) => !i || v.x !== a[i - 1].x || v.y !== a[i - 1].y);
    if (p.length < 3)
        return p;
    const lo = [], hi = [];
    for (const v of p) {
        while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], v) <= 0)
            lo.pop();
        lo.push(v);
    }
    for (let i = p.length - 1; i >= 0; i--) {
        const v = p[i];
        while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], v) <= 0)
            hi.pop();
        hi.push(v);
    }
    lo.pop();
    hi.pop();
    return lo.concat(hi);
}
function rebuildHull(s) {
    const points = [];
    let inertia = 0;
    for (const p of s.parts) {
        if (p.hp <= 0)
            continue;
        inertia += p.mass * (p.x * p.x + p.y * p.y + ((0, tiles_1.tileWidth)(p) ** 2 + (0, tiles_1.tileHeight)(p) ** 2) / 12);
        // Mixed plates contribute their actual outer shape; no re-expansion into fine cells.
        points.push(...(0, tiles_1.tilePolygon)(p));
    }
    s.materialRevision = (s.materialRevision || 0) + 1;
    s.collisionHull = convexHull(points);
    s.inertia = Math.max(1, inertia);
}
const hullCache = new WeakMap();
function worldHull(s) {
    const revision = s.materialRevision ?? s.revision, c = hullCache.get(s);
    if (c && c.revision === revision && c.x === s.x && c.y === s.y && c.angle === s.angle)
        return c.hull;
    const hull = s.collisionHull.map(p => { const v = (0, math_1.rotate)(p.x, p.y, s.angle); return { x: s.x + v.x, y: s.y + v.y }; });
    hullCache.set(s, { revision, x: s.x, y: s.y, angle: s.angle, hull });
    return hull;
}
function projection(p, n) { let lo = Infinity, hi = -Infinity; for (const v of p) {
    const d = v.x * n.x + v.y * n.y;
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
} return [lo, hi]; }
/** Convex SAT with the contact located in the intersection, not at either body's origin. */
function polygonContact(a, b) {
    if (a.length < 3 || b.length < 3)
        return;
    let depth = Infinity, normal = { x: 1, y: 0 };
    for (const poly of [a, b])
        for (let i = 0; i < poly.length; i++) {
            const p = poly[i], q = poly[(i + 1) % poly.length], len = Math.hypot(q.x - p.x, q.y - p.y);
            if (len < 1e-8)
                continue;
            const n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
            const [al, ah] = projection(a, n), [bl, bh] = projection(b, n);
            if (ah <= bl || bh <= al)
                return;
            const left = ah - bl, right = bh - al, overlap = Math.min(left, right);
            if (overlap < depth) {
                depth = overlap;
                normal = left < right ? n : { x: -n.x, y: -n.y };
            }
        }
    // Clip A by B (both CCW from the monotone hull) to get a stable contact patch.
    let patch = a.slice();
    for (let i = 0; i < b.length && patch.length; i++) {
        const p = b[i], q = b[(i + 1) % b.length], input = patch;
        patch = [];
        for (let j = 0; j < input.length; j++) {
            const x = input[j], y = input[(j + 1) % input.length], dx = cross(p, q, x), dy = cross(p, q, y);
            if (dx >= -1e-7)
                patch.push(x);
            if ((dx >= 0) !== (dy >= 0)) {
                const t = dx / (dx - dy);
                patch.push({ x: x.x + (y.x - x.x) * t, y: x.y + (y.y - x.y) * t });
            }
        }
    }
    if (!patch.length)
        return;
    // Mean of extreme tangent coordinates avoids vertex-density bias along flat bows.
    const tangent = { x: -normal.y, y: normal.x };
    const [nl, nh] = projection(patch, normal), [tl, th] = projection(patch, tangent);
    const n = (nl + nh) * .5, t = (tl + th) * .5;
    return { normal, depth, point: { x: normal.x * n + tangent.x * t, y: normal.y * n + tangent.y * t } };
}
function projectedRadius(s, n, angle = s.angle) {
    const local = (0, math_1.rotate)(n.x, n.y, -angle);
    let r = 0;
    for (const v of s.collisionHull)
        r = Math.max(r, Math.abs(v.x * local.x + v.y * local.y));
    return r;
}
/** SAT against actual material. Convex broadphase never fills hangars or navigation channels. */
function materialPolygonContact(wall, polygon) {
    const local = (0, material_1.localPolygon)(wall, polygon);
    if (!local.length)
        return;
    let best;
    for (const part of (0, material_1.materialCandidates)(wall, (0, material_1.localBounds)(local))) {
        const contact = polygonContact((0, tiles_1.tilePolygon)(part), local);
        if (contact && (!best || contact.depth > best.depth))
            best = contact;
    }
    if (!best)
        return;
    const n = (0, math_1.rotate)(best.normal.x, best.normal.y, wall.angle), p = (0, math_1.rotate)(best.point.x, best.point.y, wall.angle);
    return { depth: best.depth, normal: n, point: { x: wall.x + p.x, y: wall.y + p.y } };
}
/** Every hull is a union of surviving plates, regardless of its authored shape/class.
 * Convex SAT rejects candidates only. A destroyed corridor in a formerly solid hull
 * is as real as a purpose-built station gate. */
function bodyContact(a, b) {
    const ah = worldHull(a), bh = worldHull(b);
    if (!polygonContact(ah, bh))
        return;
    const other = a.parts.length <= b.parts.length ? a : b, wall = other === a ? b : a;
    const wallHull = wall === a ? ah : bh;
    let best;
    for (const part of (0, material_1.materialCandidates)(other, (0, material_1.localBounds)((0, material_1.localPolygon)(other, wallHull)))) {
        const m = materialPolygonContact(wall, (0, material_1.worldPart)(other, part));
        if (m && (!best || m.depth > best.depth))
            best = m;
    }
    if (!best)
        return;
    return { ...best, normal: wall === a ? best.normal : { x: -best.normal.x, y: -best.normal.y } };
}

},
"core/invariants":function(module,exports,require){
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

},
"core/lifecycle":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyCapabilities = emptyCapabilities;
exports.fragmentBody = fragmentBody;
function emptyCapabilities() {
    return { mass: 0, integrity: 0, generation: 0, stored: 0, powerUse: 0, thrust: 0, acceleration: 0, turn: 0, maxSpeed: 0, weapons: 0, armed: 0, firepower: 0, sensors: 0, comms: 0, jammer: 0, repairRate: 0, repairStock: 0, scanBoost: 0, shieldMax: [0, 0, 0, 0], shieldRegen: [0, 0, 0, 0], engines: 0, sections: 0, networks: 0 };
}
function fragmentBody(parent, parts, at) {
    return {
        id: at.id, root: parent.root, name: `${parent.initial.name} · fragment`, hull: parent.hull, team: parent.team,
        x: at.x, y: at.y, vx: at.vx, vy: at.vy, angle: parent.angle, omega: parent.omega,
        parts, grid: new Map(), cellSize: parent.cellSize, offsetX: at.offsetX, offsetY: at.offsetY, radius: 0, collisionHull: [], inertia: 1,
        compound: parent.compound, neutral: parent.neutral, stationGroup: parent.stationGroup,
        morphology: parent.morphology, sortie: parent.sortie ? { ...parent.sortie } : undefined,
        home: parent.home ? { ...parent.home } : undefined, lastPushedBy: parent.lastPushedBy ? { ...parent.lastPushedBy } : undefined, lastHullDamage: parent.lastHullDamage,
        // Cooldowns follow separated hardware. Active bursts stay on the original controller.
        ...(parent.abilityReady ? { abilityReady: { ...parent.abilityReady } } : {}),
        originalMass: at.mass, originalParts: parts.length, cap: emptyCapabilities(),
        shields: [0, 0, 0, 0], flash: [0, 0, 0, 0], shieldDisruption: parent.shieldDisruption?.slice(),
        power: { ...parent.power }, doctrine: parent.doctrine, intents: [], currentMission: { kind: 'engage' },
        activeBy: { movement: 'captain', targeting: 'captain', power: 'captain', doctrine: 'captain' },
        trace: 'Separated body; captain reassessing surviving capabilities',
        desired: { x: at.x, y: at.y }, desiredAngle: parent.angle, throttle: 0,
        navigation: { phase: 'Reassessing separated section', brakingDistance: 0 }, collisionGraceUntil: at.time + .8,
        dirty: false, revision: parent.revision + 1, hitFlash: 0, initial: { ...parent.initial }, damageDealt: 0, damageTaken: 0, captainMemory: null
    };
}

},
"core/material":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localBounds = localBounds;
exports.partBounds = partBounds;
exports.materialCandidates = materialCandidates;
exports.localPolygon = localPolygon;
exports.worldPart = worldPart;
exports.nearestMaterialPoint = nearestMaterialPoint;
const math_1 = require("./math");
const tiles_1 = require("./tiles");
const spatial_1 = require("./spatial");
function localBounds(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
}
function partBounds(p) { return { minX: p.x - (0, tiles_1.tileWidth)(p) / 2, maxX: p.x + (0, tiles_1.tileWidth)(p) / 2, minY: p.y - (0, tiles_1.tileHeight)(p) / 2, maxY: p.y + (0, tiles_1.tileHeight)(p) / 2 }; }
function materialCandidates(s, b) {
    const unit = s.cellSize || math_1.CELL, x0 = Math.floor((b.minX + s.offsetX) / unit - .5), x1 = Math.ceil((b.maxX + s.offsetX) / unit + .5), y0 = Math.floor((b.minY + s.offsetY) / unit - .5), y1 = Math.ceil((b.maxY + s.offsetY) / unit + .5);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > s.grid.size * 2 + 8)
        return s.parts.filter(p => p.hp > 0 && (0, spatial_1.overlaps)(partBounds(p), b));
    const parts = new Map();
    for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
            const p = s.grid.get(`${x},${y}`);
            if (p && p.hp > 0 && (0, spatial_1.overlaps)(partBounds(p), b))
                parts.set(p.id, p);
        }
    return [...parts.values()].sort((a, b) => a.id - b.id);
}
function localPolygon(s, points) { return points.map(p => (0, math_1.rotate)(p.x - s.x, p.y - s.y, -s.angle)); }
function worldPart(s, p) { return (0, tiles_1.tilePolygon)(p).map(v => { const q = (0, math_1.rotate)(v.x, v.y, s.angle); return { x: s.x + q.x, y: s.y + q.y }; }); }
/** Nearest actual tissue/plate in a bounded neighborhood; no filled convex court. */
function nearestMaterialPoint(s, point, radius) {
    const local = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle);
    let best = Infinity, nearest;
    for (const p of materialCandidates(s, { minX: local.x - radius, minY: local.y - radius, maxX: local.x + radius, maxY: local.y + radius })) {
        const poly = (0, tiles_1.tilePolygon)(p);
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((local.x - a.x) * dx + (local.y - a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy))), q = { x: a.x + t * dx, y: a.y + t * dy }, d = (q.x - local.x) ** 2 + (q.y - local.y) ** 2;
            if (d < best) {
                best = d;
                nearest = q;
            }
        }
    }
    if (!nearest)
        return;
    const q = (0, math_1.rotate)(nearest.x, nearest.y, s.angle);
    return { x: s.x + q.x, y: s.y + q.y };
}

},
"core/math":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deepClone = exports.finite = exports.key = exports.rotate = exports.normalize = exports.normAngle = exports.dist = exports.lerp = exports.clamp = exports.CELL = exports.DT = exports.TAU = void 0;
exports.random = random;
exports.hash = hash;
exports.pointSegment = pointSegment;
exports.segmentCircle = segmentCircle;
exports.TAU = Math.PI * 2, exports.DT = 1 / 30, exports.CELL = 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
exports.clamp = clamp;
const lerp = (a, b, t) => a + (b - a) * t;
exports.lerp = lerp;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
exports.dist = dist;
const normAngle = (a) => ((a + Math.PI) % exports.TAU + exports.TAU) % exports.TAU - Math.PI;
exports.normAngle = normAngle;
const normalize = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
exports.normalize = normalize;
const rotate = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
exports.rotate = rotate;
const key = (x, y) => `${x},${y}`;
exports.key = key;
function random(w) { let t = w.rng += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); w.rng >>>= 0; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function hash(n) { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function pointSegment(p, a, b) { const x = b.x - a.x, y = b.y - a.y; const t = (0, exports.clamp)(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y); }
function segmentCircle(a, b, c, r) {
    const dx = b.x - a.x, dy = b.y - a.y, fx = a.x - c.x, fy = a.y - c.y;
    const A = dx * dx + dy * dy;
    if (A < 1e-10)
        return fx * fx + fy * fy <= r * r ? 0 : null;
    const B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - r * r, D = B * B - 4 * A * C;
    if (C < 0)
        return 0;
    if (D < 0)
        return null;
    const t = (-B - Math.sqrt(D)) / (2 * A);
    return t >= 0 && t <= 1 ? t : null;
}
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
exports.finite = finite;
const deepClone = (x) => JSON.parse(JSON.stringify(x));
exports.deepClone = deepClone;

},
"core/metabolism":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.glandRate = exports.intrinsicRepairRate = exports.REGENERATION = void 0;
exports.regenerationStatus = regenerationStatus;
exports.prepareRegeneration = prepareRegeneration;
const components_1 = require("./components");
const math_1 = require("./math");
exports.REGENERATION = Object.freeze({ passiveFraction: .00045, rechargeDelay: 4, workMultiplier: 6, reserveSeconds: 7, rechargeSeconds: 14, restartFraction: .30 });
const intrinsicRepairRate = (s) => s.cap.brains ? s.parts.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) ? (p.passiveRepair || 0) * Math.sqrt(p.hp / p.maxHp) : 0), 0) : 0;
exports.intrinsicRepairRate = intrinsicRepairRate;
const glandRate = (s, p) => 7 * (p.repairMultiplier || 1) * Math.sqrt((s.cellSize || 7) / 7) * exports.REGENERATION.workMultiplier * Math.min(1, p.supplied) * p.hp / p.maxHp;
exports.glandRate = glandRate;
function regenerationStatus(s) {
    return s.regeneration ?? (s.regeneration = { phase: 'idle', reason: 'Living tissue is intact', charge: 0, capacity: 0, passiveRate: 0, burstRate: 0, rechargeRate: 0, delay: 0, active: false, passiveRestored: 0, burstRestored: 0, workSpent: 0 });
}
/** Sources remain per physical gland. No shared reservoir survives a split or crosses
 * an unpowered nerve. Calling this with dt=0 cannot charge, spend or heal anything.
 */
function prepareRegeneration(w, s, dt, wounds, growth) {
    if (!Number.isFinite(dt) || dt <= 0)
        return { available: 0, spend: () => { } };
    const status = regenerationStatus(s), glands = s.parts.filter(p => p.regenCapacity !== undefined && (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .01 && s.cap.brains);
    status.passiveRate = (0, exports.intrinsicRepairRate)(s);
    status.capacity = glands.reduce((n, p) => n + (p.regenCapacity || 0), 0);
    status.burstRate = glands.reduce((n, p) => n + (0, exports.glandRate)(s, p), 0);
    status.rechargeRate = glands.reduce((n, p) => n + (p.regenRecharge || 0) * Math.min(1, p.supplied) * p.hp / p.maxHp, 0);
    status.delay = Math.max(0, exports.REGENERATION.rechargeDelay - (w.time - (s.lastHullDamage ?? -Infinity)));
    const command = s.power.regeneration || 'auto';
    if (!s.cap.brains || !glands.length) {
        status.active = false;
        status.phase = s.cap.brains ? 'depleted' : 'inert';
        status.reason = s.cap.brains ? 'No supplied regenerative gland; intrinsic mending continues' : 'No powered brain; living systems are inert';
        status.charge = 0;
        return { available: 0, spend: () => { } };
    }
    const workRemains = wounds > 1e-7 || growth;
    if (!workRemains || command === 'hold')
        status.active = false;
    if (!status.active && status.delay <= 0 && dt > 0) {
        for (const p of glands) {
            const gain = Math.min(Math.max(0, (p.regenCapacity || 0) - (p.regenCharge || 0)), (p.regenRecharge || 0) * Math.min(1, p.supplied) * p.hp / p.maxHp * dt);
            p.regenCharge = (p.regenCharge || 0) + gain;
            w.metrics.regenRecharged = (w.metrics.regenRecharged || 0) + gain;
        }
    }
    status.charge = glands.reduce((n, p) => n + (p.regenCharge || 0), 0);
    const trigger = growth || wounds > Math.max(8, status.burstRate * .18);
    if (!status.active && workRemains && command !== 'hold' && (command === 'burst' || trigger) && status.charge >= (command === 'burst' ? 1e-7 : status.capacity * exports.REGENERATION.restartFraction))
        status.active = true;
    if (status.charge < 1e-7)
        status.active = false;
    const sources = glands.map(p => ({ p, available: Math.min(p.regenCharge || 0, (0, exports.glandRate)(s, p) * Math.max(0, dt)) }));
    const available = status.active ? sources.reduce((n, q) => n + q.available, 0) : 0;
    const describe = () => {
        status.phase = status.active ? 'surging' : status.delay > 0 && status.charge < status.capacity ? 'delayed' : status.charge < status.capacity - .001 ? 'recharging' : 'idle';
        status.reason = status.active ? 'Spending regenerative charge; fabrication also consumes biomass' : status.delay > 0 && status.charge < status.capacity ? 'Hull impacts delay surge recharge; intrinsic mending continues' : command === 'hold' ? 'Holding surge reserve; intrinsic mending continues' : status.charge < status.capacity - .001 ? 'Powered glands rebuilding surge reserve' : 'Surge reserve ready';
    };
    describe();
    let remaining = available;
    return { available, spend: (amount) => {
            const spent = Number.isFinite(amount) ? (0, math_1.clamp)(amount, 0, remaining) : 0;
            remaining -= spent;
            if (spent > 0 && available > 0)
                for (const q of sources)
                    q.p.regenCharge = Math.max(0, (q.p.regenCharge || 0) - spent * q.available / available);
            status.charge = glands.reduce((n, p) => n + (p.regenCharge || 0), 0);
            status.workSpent += spent;
            w.metrics.regenWorkSpent = (w.metrics.regenWorkSpent || 0) + spent;
            if (status.charge < 1e-7)
                status.active = false;
            describe();
            s.cap.regenCharge = status.charge;
            s.cap.regenCapacity = status.capacity;
        } };
}

},
"core/navigation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.limited = limited;
exports.arrivalVelocity = arrivalVelocity;
exports.combatVelocity = combatVelocity;
exports.avoidTraffic = avoidTraffic;
exports.stoppingDistance = stoppingDistance;
exports.reportedStoppingDistance = reportedStoppingDistance;
exports.spreadVelocity = spreadVelocity;
const traffic_1 = require("./traffic");
const material_1 = require("./material");
const spatial_1 = require("./spatial");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const station_navigation_1 = require("./station-navigation");
const fire_control_1 = require("./fire-control");
const math_1 = require("./math");
const observation_1 = require("./observation");
const geometry_1 = require("./geometry");
function limited(v, speed) { const n = Math.hypot(v.x, v.y); return n > speed && n > 0 ? { x: v.x * speed / n, y: v.y * speed / n } : v; }
function arrivalVelocity(s, point) {
    const dx = point.x - s.x, dy = point.y - s.y, d = Math.hypot(dx, dy);
    // A smooth arrival envelope eliminates the discontinuous 8m on/off chase switch.
    const speed = Math.min(s.cap.maxSpeed, d * .28, Math.sqrt(Math.max(0, 2 * s.cap.acceleration * .14 * d)));
    return d < .4 ? { x: 0, y: 0 } : { x: dx / d * speed, y: dy / d * speed };
}
function combatVelocity(s, target, range, orbit, side, pursue = false) {
    const d = (0, math_1.dist)(s, target), n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), t = { x: -n.y, y: n.x };
    const error = d - range, band = Math.max(8, range * .035);
    const outside = Math.sign(error) * Math.max(0, Math.abs(error) - band);
    const braking = Math.sqrt(2 * Math.max(.01, s.cap.acceleration) * .14 * Math.abs(outside));
    const radial = (0, math_1.clamp)(outside * .42, -Math.min(s.cap.maxSpeed * .7, braking), Math.min(s.cap.maxSpeed, braking));
    // True orbit = bounded tangential velocity, NOT a waypoint that constantly moves sideways.
    // Reserve thrust for radial corrections and braking. Ordinary doctrine
    // strafing keeps its lower turn demand.
    const fraction = s.currentMission.kind === 'orbit' ? .38 : .22;
    const tangential = Math.min(s.cap.maxSpeed * .62, Math.sqrt(Math.max(0, s.cap.acceleration * fraction * range))) * orbit * side;
    // Matching the target's velocity removes incidental relative tangential drift for range keeping.
    // Match relative motion only after acquiring our firing envelope. Copying a rushing
    // opponent's world velocity from far away made slower capitals sail BACKWARDS.
    const match = (0, math_1.clamp)(1 - Math.max(0, Math.abs(error) - band) / Math.max(100, range * .40), 0, 1);
    const drift = limited({ x: target.vx, y: target.vy }, s.cap.maxSpeed * .85);
    // When a target is pulling away, a world-speed brake curve alone can stall at
    // exactly its retreat speed outside firing range. Match only its outward
    // component here. Incoming traffic still gets the normal approach controller.
    const follow = pursue && outside > 0 ? Math.max(0, drift.x * n.x + drift.y * n.y) * (1 - match) : 0;
    return limited({ x: drift.x * match + n.x * (radial + follow) + t.x * tangential,
        y: drift.y * match + n.y * (radial + follow) + t.y * tangential }, s.cap.maxSpeed);
}
// A mobile escort already steers relative to its anchor. It owns the formation
// offset, while both ships still reserve turn clearance and brake for traffic.
function screens(anchor, other) {
    return other.team === anchor.team && !other.neutral && other.cap.acceleration > .1
        && other.currentMission.kind === 'escort' && other.currentMission.target === anchor.id;
}
/** Test the small ally's swept disc against our actual plates in our local frame.
 * A projected hull width alone can stop both ships across a completely clear lane.
 * Turn clearance is reserved separately, even if this translation is safe. */
function crossesMaterial(s, other, relative) {
    // Include reaction time and the weaker lateral braking axis. The captain
    // revisits this local prediction every steering update.
    const horizon = (0, math_1.clamp)(1 + Math.hypot(relative.x, relative.y) / Math.max(1, s.cap.acceleration * .4), 1, 12);
    const a = (0, math_1.rotate)(other.x - s.x, other.y - s.y, -s.angle), v = (0, math_1.rotate)(relative.x, relative.y, -s.angle);
    const b = { x: a.x - v.x * horizon, y: a.y - v.y * horizon }, pad = other.radius + 35;
    const parts = (0, material_1.materialCandidates)(s, { minX: Math.min(a.x, b.x) - pad, maxX: Math.max(a.x, b.x) + pad,
        minY: Math.min(a.y, b.y) - pad, maxY: Math.max(a.y, b.y) + pad });
    return parts.some(p => (0, math_1.segmentCircle)(a, b, p, pad + Math.hypot((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)) / 2) !== null);
}
function avoidTraffic(w, s, desired, candidates) {
    let velocity = { ...desired }, obstacle, mostUrgent = 0, turnBlocked = false, turnConflict = false;
    const visible = (0, observation_1.contactsForShip)(w, s).filter(c => w.time - c.seen < .8);
    const stopping = stoppingDistance(s), nearbyHostile = s.radius + Math.max(850, stopping * 1.4);
    // Never use hidden hostile velocity to steer. Contacts supply approximate geometry.
    const traffic = [];
    for (const o of candidates) {
        if (o === s || !o.parts.length || o.root === s.root && w.time < Math.max(o.collisionGraceUntil, s.collisionGraceUntil))
            continue;
        if (o.compound && w.chart?.structures.some(st => st.id === o.root))
            continue; // Moving hollow hulls are traffic too; only surveyed walls use local material avoidance.
        if (o.team === s.team || o.neutral) {
            // A pilot in a working gallery tracks its local moving lane. Do not
            // brake the whole deck against the empty court's convex projection.
            // Revert to ordinary traffic near actual plating or on override.
            if ((0, traffic_1.inLaunchLane)(w, s, o) && !(0, material_1.nearestMaterialPoint)(s, o, o.radius + 45))
                continue;
            if (o.radius > s.radius * 3) {
                // A hollow friend is material, not a force field occupying its entire court.
                // Reserve a stopping corridor through actual material, including the small
                // hull's beam. A nearest-point repulsion alone misses a long spar at speed.
                const transit = (0, traffic_1.inLaunchLane)(w, o, s);
                // Predict a gallery collision in the same frame as its pilot.
                const vx = o.vx - (transit ? o.omega * (s.y - o.y) : 0), vy = o.vy + (transit ? o.omega * (s.x - o.x) : 0);
                const rv = { x: s.vx - vx, y: s.vy - vy }, speed = Math.hypot(rv.x, rv.y);
                if (speed > 12) {
                    const dir = (0, math_1.normalize)(rv.x, rv.y), brake = Math.max(.05, s.cap.acceleration * .24), stop = speed * speed / (2 * brake) + speed * 2 + 90;
                    let clearance = Infinity;
                    for (const offset of [-s.radius * .9, 0, s.radius * .9]) {
                        const a = { x: s.x - dir.y * offset, y: s.y + dir.x * offset }, b = { x: a.x + dir.x * (stop + s.radius), y: a.y + dir.y * (stop + s.radius) }, hit = (0, tiles_1.raycastTile)(o, a, b);
                        if (hit)
                            clearance = Math.min(clearance, (0, math_1.dist)(a, hit.point) - s.radius);
                    }
                    if (clearance < stop) {
                        const allowed = Math.sqrt(2 * brake * Math.max(0, clearance - 90)) * .72, toward = (velocity.x - vx) * dir.x + (velocity.y - vy) * dir.y;
                        if (toward > allowed) {
                            velocity.x -= dir.x * (toward - allowed);
                            velocity.y -= dir.y * (toward - allowed);
                            obstacle = 'braking for friendly material';
                            mostUrgent = 1;
                        }
                    }
                }
                const nearest = (0, material_1.nearestMaterialPoint)(o, s, Math.max(320, s.radius * 3));
                if (nearest) {
                    const q = { x: nearest.x - o.x, y: nearest.y - o.y };
                    traffic.push({ id: o.id, ...nearest, vx: o.vx - o.omega * q.y, vy: o.vy + o.omega * q.x, radius: 10, label: 'friendly hull surface' });
                }
                // A small mobile escort must see the material swept by a large ally's
                // requested turn, otherwise only the capital waits and neither yields.
                const yaw = (0, math_1.normAngle)(o.desiredAngle - o.angle);
                if (s.currentMission.kind !== 'hold' && o.cap.turn > .001 && Math.abs(yaw) > .12 && !transit) {
                    for (const fraction of [.5, 1]) {
                        const planned = { ...o, angle: o.angle + yaw * fraction }, face = (0, material_1.nearestMaterialPoint)(planned, s, Math.max(180, s.radius * 2));
                        if (face)
                            traffic.push({ id: o.id + ':turn', ...face, vx: o.vx, vy: o.vy, radius: 12, label: 'reserved friendly turn' });
                    }
                }
            }
            else
                traffic.push({ id: o.id, x: o.x, y: o.y, vx: o.vx, vy: o.vy, radius: o.radius, body: o, label: 'friendly traffic' });
        }
    }
    const closingForContact = s.currentMission.kind === 'engage' && s.currentMission.range === undefined && (s.tactical?.role === 'melee' || (!s.tactical && content_1.DOCTRINES[s.doctrine].behavior === 'melee') ||
        (s.tactical?.role === 'ordered' && !!s.aim && s.engagement?.target === s.aim));
    for (const c of visible) {
        // Only reports close enough to contribute may pay for an observed material face.
        if ((s.x - c.x) ** 2 + (s.y - c.y) ** 2 > (nearbyHostile + c.radius) ** 2)
            continue;
        // Contact attackers accept hostile body contact as combat, not a traffic violation.
        // Otherwise a passing escort can make a mauler reverse away from the whole battle.
        // Tiny hostile wrecks retain real impact damage but no capital-sized
        // steering exclusion. Larger wrecks and charted walls still need clearance.
        if (s.currentMission.kind === 'ram' || closingForContact && (c.assessment !== 'unarmed' || c.radius * 6 < s.radius) || s.pushPlan?.wreck === c.id && s.pushPlan.phase !== 'release')
            continue;
        if (w.chart?.structures.some(st => st.id === c.root))
            continue; // Charted local material is handled below.
        const face = (0, fire_control_1.targetSurface)(s, c);
        if ((0, math_1.dist)(s, face) < nearbyHostile)
            traffic.push({ id: c.id, x: face.x, y: face.y, vx: c.vx, vy: c.vy, radius: 8, observedRadius: c.radius, label: 'hostile hull' });
    }
    for (const wall of (0, station_navigation_1.nearbyChartWalls)(w, s, s.radius + Math.max(650, Math.min(6000, stopping * 1.6))))
        traffic.push({ ...wall, vx: 0, vy: 0, label: 'charted station wall' });
    for (const t of w.terrain)
        if (t.kind === 'asteroid' && (0, math_1.dist)(s, t) < s.radius + t.radius + 850)
            traffic.push({ ...t, vx: t.vx || 0, vy: t.vy || 0, label: 'drifting asteroid' });
    for (const o of traffic) {
        const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
        if (d < .001)
            continue;
        const n = { x: dx / d, y: dy / d };
        // Projected extents prevent long ships from needing absurd broadside spacing.
        const current = (0, geometry_1.projectedRadius)(s, n) + (o.body ? (0, geometry_1.projectedRadius)(o.body, n) : o.radius);
        // Reserve the swept envelope before a long friendly hull yaws across an escort lane.
        const forecast = o.body ? Math.max((0, geometry_1.projectedRadius)(s, n), (0, geometry_1.projectedRadius)(s, n, s.desiredAngle)) + Math.max((0, geometry_1.projectedRadius)(o.body, n), (0, geometry_1.projectedRadius)(o.body, n, o.body.desiredAngle)) : current;
        const extent = Math.max(current, forecast);
        const rightOfWay = !!o.body && s.cap.mass > o.body.cap.mass * 8;
        if (o.body && d < forecast + Math.max(35, s.radius * .10) && forecast > current + 10) {
            turnConflict = true;
            s.turnWaitSince ?? (s.turnWaitSince = w.time);
            // Preserve immediate swept clearance; give a mobile escort a yielding window.
            // A deliberately held/immobile friend never loses its physical protection.
            const cannotYield = o.body.currentMission.kind === 'hold' || o.body.cap.acceleration < .1;
            if (!rightOfWay || cannotYield || w.time - s.turnWaitSince < 3)
                turnBlocked = true;
        }
        // Reserve reaction space from relative motion, not only hull size. A freshly
        // disarmed escort changing stations must not cut through a faster wingmate.
        const friendlyMargin = o.body ? Math.min(240, Math.hypot(s.vx - o.vx, s.vy - o.vy) * .35) : 0;
        const safe = extent + Math.max(35, Math.min(240, s.radius * .2 + friendlyMargin));
        const actual = { x: s.vx - o.vx, y: s.vy - o.vy }, requested = { x: velocity.x - o.vx, y: velocity.y - o.vy };
        // Braking a request does not erase existing momentum. Predict from whichever
        // velocity is still carrying us toward the obstruction, not their average.
        const rel = actual.x * n.x + actual.y * n.y > requested.x * n.x + requested.y * n.y ? actual : requested;
        const closing = rel.x * n.x + rel.y * n.y;
        const horizon = (0, math_1.clamp)(Math.max(7, Math.abs(closing) / Math.max(.1, s.cap.acceleration * .35) + 2), 7, 28);
        const look = (0, math_1.clamp)((dx * rel.x + dy * rel.y) / (rel.x * rel.x + rel.y * rel.y + 1), 0, horizon);
        const miss = Math.hypot(dx - rel.x * look, dy - rel.y * look);
        const proximity = (0, math_1.clamp)((safe + 35 - d) / 65, 0, 1);
        const projected = closing > 1 && look > 0 && miss < safe ? (0, math_1.clamp)((horizon - look) / (horizon * .75), 0, 1) : 0;
        const threat = Math.max(proximity, projected);
        if (threat < .01)
            continue;
        if (closingForContact && rightOfWay && o.body && !o.body.neutral && o.body.currentMission.kind !== 'hold' && o.radius * 3 < s.radius
            && !crossesMaterial(s, o.body, requested) && !crossesMaterial(s, o.body, actual))
            continue;
        if (threat > mostUrgent) {
            mostUrgent = threat;
            obstacle = o.label;
        }
        // Right of way belongs to the much more inertial hull. Small craft yield;
        // a parked carrier must not flee its own screen one nudge at a time.
        // Apply the same conservative size-only rule to observed tiny intruders.
        // Their pilot must evade; a capital cannot sidestep a fighter in its own court.
        // This affects steering only: actual contacts still exchange momentum and damage.
        if (o.body && s.cap.mass > o.body.cap.mass * 8 || o.observedRadius !== undefined && s.radius > o.observedRadius * 6) {
            // Small escorts already reserve our swept envelope; they must yield to our turn.
            // Holding both bodies here caused an indefinite captain/escort deadlock.
            if (Math.hypot(desired.x, desired.y) > 5) {
                const toward = velocity.x * n.x + velocity.y * n.y;
                if (toward > 0) {
                    velocity.x -= n.x * toward * threat;
                    velocity.y -= n.y * toward * threat;
                }
            }
            continue;
        }
        // Deterministic starboard convention: oncoming ships choose opposite WORLD sides.
        const side = { x: n.y, y: -n.x };
        // An anchor accelerating toward a screen should pace it, not sidestep
        // every escort in the same direction. Keep braking on the predicted
        // course and dodge when existing momentum outruns the requested close.
        const pace = o.body && screens(s, o.body) && rel === requested;
        const lateral = pace ? 0 : Math.min(s.cap.maxSpeed * .65, 25 + Math.max(0, closing) * .4) * threat;
        velocity.x += side.x * lateral;
        velocity.y += side.y * lateral;
        const gap = Math.max(0, d - safe), allowed = Math.sqrt(2 * Math.max(.01, s.cap.acceleration * .32) * gap) * .75;
        const brake = Math.max(0, closing - allowed) * threat + Math.max(0, safe - d) * 1.2;
        velocity.x -= n.x * brake;
        velocity.y -= n.y * brake;
    }
    if (!turnConflict)
        s.turnWaitSince = undefined;
    return { velocity: limited(velocity, s.cap.maxSpeed), obstacle, turnBlocked };
}
function stoppingDistance(s) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < .1)
        return 0;
    const dir = (0, math_1.rotate)(s.vx / speed, s.vy / speed, -s.angle);
    const decel = s.cap.acceleration * Math.max(.05, Math.min(Math.abs(dir.x) > 1e-5 ? .78 / Math.abs(dir.x) : Infinity, Math.abs(dir.y) > 1e-5 ? .4 / Math.abs(dir.y) : Infinity));
    return decel > .001 ? speed * speed / (2 * decel) : Infinity;
}
/** JSON-safe telemetry: null means current drives cannot stop this motion. */
function reportedStoppingDistance(s) { const d = stoppingDistance(s); return Number.isFinite(d) ? d : null; }
/** Formation pressure acts before collision avoidance. Spread among friendly neighbors, never
 * invent adversary positions. No repulsion across station walls or from a huge mother hull. */
function spreadVelocity(w, s, desired) {
    let vx = desired.x, vy = desired.y;
    for (const a of (0, spatial_1.queryBodies)(w, s.x, s.y, s.radius * 5.4 + 100)) {
        if (a === s || a.team !== s.team || a.neutral || a.cap.acceleration < .1 || a.radius > s.radius * 3 || a.radius < s.radius / 3)
            continue;
        if (screens(s, a))
            continue;
        const d = (0, math_1.dist)(s, a), comfort = (s.radius + a.radius) * 1.35 + 65;
        if (d >= comfort || d < 1)
            continue;
        const n = (0, math_1.normalize)(s.x - a.x, s.y - a.y), push = Math.min(s.cap.maxSpeed * .32, (comfort - d) * .38);
        vx += n.x * push;
        vy += n.y * push;
    }
    return limited({ x: vx, y: vy }, s.cap.maxSpeed);
}

},
"core/observation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.obscured = obscured;
exports.sensorFactor = sensorFactor;
exports.contactSnapshot = contactSnapshot;
exports.refreshSensors = refreshSensors;
exports.setVisibility = setVisibility;
exports.fullView = fullView;
exports.contactsForShip = contactsForShip;
exports.ownView = ownView;
exports.contactsForActor = contactsForActor;
exports.observe = observe;
const spatial_1 = require("./spatial");
const geometry_1 = require("./geometry");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const math_1 = require("./math");
const ships_1 = require("./ships");
function obscured(w, a, b) { return w.terrain.some(t => t.kind === 'asteroid' && t.x + t.radius >= Math.min(a.x, b.x) && t.x - t.radius <= Math.max(a.x, b.x) && t.y + t.radius >= Math.min(a.y, b.y) && t.y - t.radius <= Math.max(a.y, b.y) && (0, math_1.pointSegment)(t, a, b) < t.radius * .93); }
function sensorFactor(w, p) { return w.terrain.some(t => t.kind === 'nebula' && (0, math_1.dist)(t, p) < t.radius) ? .76 : 1; }
/** Memory images are produced only at an actual observation, never from unseen world state. */
function contactSnapshot(enemy, previous) {
    if (previous?.revision === enemy.revision && previous.snapshot)
        return { ...previous.snapshot, pulse: (enemy.cap.controlledFraction || 0) > 0, shields: enemy.shields.map((v, i) => enemy.cap.shieldMax[i] > 0 ? v / enemy.cap.shieldMax[i] : 0) };
    return { organic: enemy.parts.some(p => p.controlConductor), pulse: (enemy.cap.controlledFraction || 0) > 0, compound: enemy.compound, angle: enemy.angle, radius: enemy.radius, hull: enemy.collisionHull.map(v => ({ ...v })),
        tiles: enemy.parts.filter(p => p.hp > 0).map(p => ({ x: p.x, y: p.y, width: (0, tiles_1.tileWidth)(p), height: (0, tiles_1.tileHeight)(p), shape: p.shape || 'rect', wedgeSide: p.wedgeSide || 0, kind: p.kind, health: Math.ceil(p.hp / p.maxHp * 4) / 4 })),
        shields: enemy.shields.map((v, i) => enemy.cap.shieldMax[i] > 0 ? v / enemy.cap.shieldMax[i] : 0), shieldRadius: enemy.cap.shieldRadius || enemy.radius * 1.08 };
}
/** A report contains estimates and an observed silhouette; no hidden module state. */
function makeContact(enemy, previous, time, quality, collisionThreat = false, snapshot) {
    const uncertainty = quality > .65 ? 3 : quality > .4 ? 18 : 55, emission = time - (enemy.lastFired ?? -100) < 5;
    const assessment = quality > .55 ? (enemy.cap.armed > 0 || (enemy.cap.launchReady || 0) > 0 || (enemy.cap.grappleForce || 0) > 0 || collisionThreat ? 'armed' : 'unarmed') : (previous?.assessment || 'unknown');
    return { id: enemy.id, root: enemy.root, revision: quality > .36 ? enemy.revision : previous?.revision, neutral: enemy.neutral,
        name: quality > .55 ? enemy.name : (previous?.name || 'Unresolved contact'), team: enemy.team,
        x: Math.round(enemy.x / uncertainty) * uncertainty, y: Math.round(enemy.y / uncertainty) * uncertainty,
        vx: Math.round(enemy.vx / 3) * 3, vy: Math.round(enemy.vy / 3) * 3, bearing: quality > .85 ? enemy.angle : Math.round(enemy.angle * (quality > .65 ? 2048 : 200)) / (quality > .65 ? 2048 : 200),
        hull: quality > .45 ? enemy.hull : (previous?.hull || 'unknown'), confidence: quality, seen: time, radius: Math.round(enemy.radius / 5) * 5, quality,
        carrierEstimate: quality > .55 ? enemy.cap.hangars : previous?.carrierEstimate,
        massEstimate: quality > .55 ? Math.round(enemy.cap.mass / 500) * 500 : previous?.massEstimate, mobilityEstimate: quality > .55 ? Math.round(enemy.cap.acceleration * 10) / 10 : previous?.mobilityEstimate,
        threat: quality > .55 ? Math.min(10, enemy.cap.firepower / 4 + (enemy.cap.launchReady || 0) * 1.5 + (collisionThreat ? 2 : 0)) : previous?.threat,
        armedEstimate: quality > .55 ? enemy.cap.armed : previous?.armedEstimate, assessment,
        lastFire: emission ? time : previous?.lastFire, signature: quality < .36 && emission ? 'emission' : 'track',
        snapshot: quality > .36 ? (snapshot ? snapshot() : contactSnapshot(enemy, previous)) : previous?.snapshot };
}
function refreshSensors(w) {
    w.contactCache.clear();
    const open = w.visibility === 'open', civic = w.visibility === 'civic';
    const envelopes = new Map();
    const live = w.ships.filter(s => s.parts.length > 0), byId = new Map(live.map(s => [s.id, s]));
    const index = new spatial_1.BodyIndex(live);
    // One immutable silhouette per actually observed body per refresh. Observers still
    // independently earn detection/quality; sharing the geometry allocation grants no vision.
    const snapshots = new Map();
    const snapshot = (enemy, previous) => () => { if (!snapshots.has(enemy.id))
        snapshots.set(enemy.id, contactSnapshot(enemy, previous)); return snapshots.get(enemy.id); };
    // Compute each observer once. Civic transmitters are physical ships, not a permanent fog cheat.
    for (const s of live) {
        if (s.neutral && !civic && !open || s.cap.sensors <= 0) {
            w.localContacts.delete(s.id);
            continue;
        }
        const prior = new Map((w.localContacts.get(s.id) || []).map(c => [c.id, c])), local = [];
        const candidates = open ? live : index.circle(s.x, s.y, s.cap.sensors * 2.4 * 1.16 * 1.16);
        for (const enemy of candidates) {
            if (enemy === s || !s.neutral && !enemy.neutral && enemy.team === s.team)
                continue;
            const old = prior.get(enemy.id);
            if (open) {
                local.push(makeContact(enemy, old, w.time, 1, false, snapshot(enemy, old)));
                continue;
            }
            const d = (0, math_1.dist)(s, enemy), signal = Math.min(2.4, 1 + Math.sqrt(enemy.radius / 150) * .28);
            let range = s.cap.sensors * Math.min(sensorFactor(w, s), sensorFactor(w, enemy));
            if (enemy.cap.jammer > 0 && d < enemy.radius + 1200)
                range /= 1 + enemy.cap.jammer * .16;
            const emission = w.time - (enemy.lastFired ?? -100) < 5;
            const reach = range * signal * (old && w.time - old.seen < 2 ? 1.16 : 1) * (emission ? 1.16 : 1);
            if (range <= 0 || d > reach + enemy.radius)
                continue;
            let face = { x: enemy.x, y: enemy.y }, surface = d;
            const hull = envelopes.get(enemy.id) || (0, geometry_1.worldHull)(enemy);
            envelopes.set(enemy.id, hull);
            for (let i = 0; i < hull.length; i++) {
                const a = hull[i], b = hull[(i + 1) % hull.length], dx = b.x - a.x, dy = b.y - a.y, t = (0, math_1.clamp)(((s.x - a.x) * dx + (s.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), p = { x: a.x + dx * t, y: a.y + dy * t }, v = (0, math_1.dist)(s, p);
                if (v < surface) {
                    surface = v;
                    face = p;
                }
            }
            if (surface > reach || obscured(w, s, face))
                continue;
            const quality = (0, math_1.clamp)(1 - (surface + enemy.radius * .045) / Math.max(1, range) * .6, .18, 1);
            const closure = ((s.vx - enemy.vx) * (enemy.x - s.x) + (s.vy - enemy.vy) * (enemy.y - s.y)) / Math.max(1, d);
            local.push(makeContact(enemy, old, w.time, quality, closure > 35 && surface < closure * 12, snapshot(enemy, old)));
        }
        const current = new Set(local.map(c => c.id));
        // A newly observed child invalidates one stale WHOLE-parent image in local memory too.
        const revisedRoots = new Set(local.filter(c => c.root && c.id !== c.root).map(c => c.root));
        for (const old of prior.values())
            if (!current.has(old.id) && !revisedRoots.has(old.id) && w.time - old.seen < content_1.CONTACT_TTL)
                local.push(old);
        w.localContacts.set(s.id, local);
    }
    for (const id of w.localContacts.keys())
        if (!byId.has(id))
            w.localContacts.delete(id);
    for (const team of [0, 1]) {
        const seen = new Map();
        for (const s of live) {
            if (!(s.team === team && !s.neutral || civic && s.neutral && s.cap.comms > 100))
                continue;
            for (const c of w.localContacts.get(s.id) || []) {
                if (!c.neutral && c.team === team)
                    continue;
                const old = seen.get(c.id);
                if (!old || c.seen > old.seen || c.seen === old.seen && c.quality > old.quality)
                    seen.set(c.id, c);
            }
        }
        if (open)
            for (const enemy of live)
                if (enemy.team !== team || enemy.neutral)
                    seen.set(enemy.id, makeContact(enemy, w.contacts[team].get(enemy.id), w.time, 1, false, snapshot(enemy, w.contacts[team].get(enemy.id))));
        for (const [id, c] of w.contacts[team])
            if (w.time - c.seen > content_1.CONTACT_TTL || open && !byId.has(id))
                w.contacts[team].delete(id);
        for (const c of seen.values())
            if (c.root && c.id !== c.root) {
                const old = w.contacts[team].get(c.root);
                if (old && old.seen < c.seen && !seen.has(c.root))
                    w.contacts[team].delete(c.root);
            }
        for (const [id, c] of seen)
            w.contacts[team].set(id, c);
    }
}
/** Sandbox administration, not an actor privilege. Both sides receive the same rule. */
function setVisibility(w, mode) {
    if (!['sensors', 'civic', 'open'].includes(mode))
        throw Error('Invalid visibility mode');
    w.visibility = mode;
    w.omniscient = false;
    w.contacts = [new Map(), new Map()];
    w.localContacts.clear();
    w.contactCache.clear();
    refreshSensors(w);
}
function fullView(w) { return w.omniscient || w.visibility === 'open'; }
function contactsForShip(w, s) {
    if (w.visibility === 'open')
        return Array.from(w.contacts[s.team].values()).filter(c => c.neutral || c.team !== s.team);
    const cached = w.contactCache.get(s.id);
    if (cached)
        return cached.contacts;
    const own = w.localContacts.get(s.id) || [];
    if (s.cap.comms < 100)
        return own;
    // Radio reports are shared only from in-range powered transmitters, not magic faction omniscience.
    const map = new Map(own.map(c => [c.id, c]));
    for (const friend of w.ships) {
        if (friend.cap.comms < 100 || !(friend.neutral ? w.visibility === 'civic' : friend.team === s.team) || (!friend.neutral && (0, math_1.dist)(friend, s) > Math.min(friend.cap.comms, s.cap.comms)))
            continue;
        for (const c of w.localContacts.get(friend.id) || []) {
            if (!c.neutral && c.team === s.team)
                continue;
            if (!map.has(c.id) || map.get(c.id).seen < c.seen || map.get(c.id).seen === c.seen && map.get(c.id).quality < c.quality)
                map.set(c.id, c);
        }
    }
    const result = Array.from(map.values());
    w.contactCache.set(s.id, { tick: w.tick, contacts: result });
    return result;
}
function ownView(s) { return { regeneration: s.regeneration ? { ...s.regeneration } : undefined, support: s.support ? { ...s.support } : undefined, tactical: s.tactical ? { ...s.tactical, alternatives: s.tactical.alternatives.map(o => ({ ...o })), progress: s.tactical.progress ? { ...s.tactical.progress } : undefined } : undefined, growth: s.growth ? { ...s.growth } : undefined, combat: s.combat ? { ...s.combat } : undefined, push: s.pushPlan ? { wreck: s.pushPlan.wreck, goal: { ...s.pushPlan.goal }, phase: s.pushPlan.phase, force: s.grapple?.force || 0, plannedSpeed: s.pushPlan.plannedSpeed, runway: s.pushPlan.runway, flightTime: s.pushPlan.flightTime, miss: s.pushPlan.miss } : undefined, flight: s.flight ? { ...s.flight } : undefined, sortie: s.sortie ? { ...s.sortie } : undefined, id: s.id, name: s.name, hull: s.hull, x: s.x, y: s.y, vx: s.vx, vy: s.vy, heading: s.angle, capabilities: { ...s.cap, shieldMax: s.cap.shieldMax.slice(), shieldRegen: s.cap.shieldRegen.slice() }, power: { ...s.power }, shields: s.shields.slice(), mission: { ...s.currentMission, point: s.currentMission.point ? { ...s.currentMission.point } : undefined }, activeBy: { ...s.activeBy }, trace: s.trace, navigation: { ...s.navigation }, doctrine: s.doctrine }; }
/** Orders and observations must agree about which reports an actor can use. */
function contactsForActor(w, a) {
    if (a.observe === 'fleet')
        return Array.from(w.contacts[a.team].values());
    const byId = new Map();
    for (const s of w.ships) {
        if (s.neutral || s.team !== a.team || !(0, ships_1.inScope)(a, s))
            continue;
        for (const c of contactsForShip(w, s)) {
            const old = byId.get(c.id);
            if (!old || c.seen > old.seen || (c.seen === old.seen && c.quality > old.quality))
                byId.set(c.id, c);
        }
    }
    return Array.from(byId.values());
}
function observe(w, actorId, since = 0) {
    const a = w.actors.find(a => a.id === actorId);
    if (!a || !(0, ships_1.ownsDescendant)(w, a))
        throw Error('Actor unavailable');
    const ships = w.ships.filter(s => s.team === a.team && !s.neutral && (a.observe === 'fleet' || (0, ships_1.inScope)(a, s)));
    const contacts = contactsForActor(w, a);
    const allowed = new Set(ships.map(s => s.id));
    return { bounds: w.bounds ? { ...w.bounds, center: { ...w.bounds.center } } : undefined, siege: w.siege ? { ...w.siege } : undefined, visibility: w.visibility || 'sensors', chart: w.chart ? JSON.parse(JSON.stringify(w.chart)) : undefined, version: 1, tick: w.tick, time: w.time, actor: a.id, permissions: { scope: a.scope === 'all' ? 'all' : a.scope.slice(), channels: a.channels.slice(), priority: a.priority, canDelegate: a.canDelegate, canInstallCode: Boolean(a.canInstallCode), expires: a.expires, observation: a.observe, parent: a.parent }, ships: ships.map(ownView), contacts: contacts.map(c => ({ ...c, snapshot: undefined, confidence: c.confidence * (0, math_1.clamp)(1 - (w.time - c.seen) / content_1.CONTACT_TTL, 0, 1) })), terrain: w.terrain.map(t => ({ ...t })), objective: w.objective ? { ...w.objective, point: { ...w.objective.point }, progress: [...w.objective.progress] } : undefined, events: w.events.filter(e => e.seq > since && e.team === a.team && (a.observe === 'fleet' || e.ship && allowed.has(e.ship))).slice(-60).map(e => ({ ...e })), summary: { controlled: ships.filter(s => (0, ships_1.inScope)(a, s)).length, visibleContacts: contacts.length }, cursor: w.eventSeq };
}

},
"core/operation-packs":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPERATION_PACKS = exports.MAPS = void 0;
exports.operationPack = operationPack;
exports.configurePack = configurePack;
const content_1 = require("./content");
const math_1 = require("./math");
const ships_1 = require("./ships");
exports.MAPS = {
    breakwater: { name: 'BREAKWATER', front: 620, briefing: 'Right-click a boulder to break cover. Keep the fleet inside the violet front. Exposed material corrodes faster deeper in the gas.', terrain: [
            { kind: 'asteroid', x: -70, y: -355, radius: 116 }, { kind: 'asteroid', x: 55, y: 315, radius: 132 },
            { kind: 'asteroid', x: 32, y: -820, radius: 147 }, { kind: 'asteroid', x: -15, y: 850, radius: 92 },
            { kind: 'nebula', x: 180, y: 1250, radius: 310 }, { kind: 'nebula', x: -105, y: -1280, radius: 275 }
        ],
        labels: [{ text: 'BREAKWATER  /  NORTH CUT', point: { x: 0, y: -568 } }, { text: 'SOUTH PASS', point: { x: 0, y: 592 } }] },
    narrows: { name: 'THE NARROWS', front: 470, briefing: 'One boat, one line of fire. Use the rocks as cover between salvos or shoot a passage through them.', terrain: [
            { kind: 'asteroid', x: 0, y: 0, radius: 82 }, { kind: 'asteroid', x: 220, y: -510, radius: 92 }, { kind: 'asteroid', x: -210, y: 460, radius: 65 }
        ],
        labels: [{ text: 'THE NARROWS', point: { x: 0, y: -780 } }] },
    ebbReach: { name: 'EBB REACH', front: 700, briefing: 'A living reserve replenishes work, never fabrication mass. Break contact to recharge; rejoin before support is overwhelmed. Shields remain real intercepting fields.', terrain: [
            { kind: 'nebula', x: -1300, y: -2600, radius: 700 }, { kind: 'nebula', x: 1600, y: 2700, radius: 700 }, { kind: 'asteroid', x: 100, y: -2400, radius: 160 }, { kind: 'asteroid', x: -100, y: 2400, radius: 160 }
        ],
        labels: [{ text: 'EBB REACH / PRESSURE AND RECOVERY', point: { x: 0, y: -3400 } }, { text: 'OPEN CONTACT CHANNEL', point: { x: 0, y: 1300 } }] },
    glassRange: { name: 'GLASS RANGE', front: 900, briefing: 'Two equipped Lyras cost 80,944; three identically equipped Atlases cost 81,984. No scripted damage, reinforcements or class bonuses.', terrain: [],
        labels: [{ text: 'GLASS RANGE / HOLLOW FIELDS, SOLID PLATE', point: { x: 0, y: -2100 } }] },
    counterpointReach: { name: 'COUNTERPOINT REACH', front: 720, briefing: 'Complementary captains, local-island support hardware and finite allied maintenance. No scripted casualties, repairs or victories.', terrain: [
            { kind: 'asteroid', x: 0, y: -1280, radius: 170 }, { kind: 'asteroid', x: 40, y: 1450, radius: 185 }, { kind: 'nebula', x: 200, y: -2200, radius: 650 }
        ],
        labels: [{ text: 'COUNTERPOINT / SIX ROLES, ONE FLEET', point: { x: 0, y: -2700 } }, { text: 'SERVICE LANES / KEEP CLEAR', point: { x: -1600, y: 2100 } }] },
    mercySound: { name: 'MERCY SOUND', front: 620, briefing: 'Repair is earned surface delivery. Kill a service mast, drain its reserves, or block its lane and support stops.', terrain: [
            { kind: 'asteroid', x: 10, y: -650, radius: 120 }, { kind: 'asteroid', x: -30, y: 800, radius: 130 }, { kind: 'asteroid', x: 120, y: 1600, radius: 150 }
        ],
        labels: [{ text: 'MERCY SOUND / A FLEET IS MORE THAN ITS GUNS', point: { x: 0, y: -1900 } }] },
    obliqueGarden: { name: 'OBLIQUE GARDEN', front: 850, briefing: 'Living predators commit observed flanks. Reports still need sensors or communications; weak sectors are not hidden-state knowledge.', terrain: [
            { kind: 'nebula', x: 0, y: 100, radius: 640 }, { kind: 'nebula', x: 130, y: -1550, radius: 700 }, { kind: 'asteroid', x: 50, y: 950, radius: 120 }, { kind: 'asteroid', x: -140, y: -780, radius: 105 }
        ],
        labels: [{ text: 'OBLIQUE GARDEN / EARN THE ANGLE', point: { x: 0, y: -2700 } }] },
    chorusRift: { name: 'CHORUS RIFT', front: 1000, terrain: [
            { kind: 'nebula', x: 0, y: -1800, radius: 850 }, { kind: 'nebula', x: 250, y: 1850, radius: 750 },
            { kind: 'asteroid', x: -80, y: -1150, radius: 190 }, { kind: 'asteroid', x: 100, y: 1280, radius: 210 },
            { kind: 'asteroid', x: 0, y: -2050, radius: 140 }, { kind: 'asteroid', x: 60, y: 2270, radius: 160 }
        ],
        labels: [{ text: 'THE CHORUS RIFT / LIVING MATERIAL', point: { x: 0, y: -2850 } }, { text: 'CLEAR CENTRAL CHANNEL', point: { x: 0, y: 450 } }] },
    nerveReef: { name: 'NERVE REEF', front: 950, terrain: [
            { kind: 'asteroid', x: 0, y: -740, radius: 110 }, { kind: 'asteroid', x: 110, y: 820, radius: 150 }, { kind: 'asteroid', x: -200, y: 1280, radius: 90 }
        ],
        labels: [{ text: 'NERVE REEF / CUT THE LIMB, NOT THE SILHOUETTE', point: { x: 0, y: -1500 } }] },
    sporeGarden: { name: 'SPORE GARDEN', front: 900, terrain: [
            { kind: 'nebula', x: -100, y: -650, radius: 720 }, { kind: 'nebula', x: 140, y: 750, radius: 760 },
            { kind: 'asteroid', x: 20, y: 0, radius: 130 }, { kind: 'asteroid', x: -160, y: -1150, radius: 130 }, { kind: 'asteroid', x: 140, y: 1350, radius: 170 }
        ],
        labels: [{ text: 'SPORE GARDEN / SENSORS DO NOT SEE THROUGH ROCK', point: { x: 0, y: -2200 } }] }
};
const fit = (h, count, patch = {}) => ({ blueprint: (0, content_1.blueprint)(h, patch), count });
exports.OPERATION_PACKS = {
    breakwater: { map: 'breakwater', visibility: 'open', meta: { number: '36', title: 'BREAKWATER', description: 'Make your own firing lane.',
            detail: 'Six new designs face a shield wall. Send a Fulmar through the gap to strip a sector, then bring the mortars to bear. The center rocks can take only so many hits.',
            count: 'DRIFT / FLEET ACTION', tactic: 'Right-click a rock to fire at it without changing course. Watch for the gold rocket salvos and the orange mortar windup. The violet gas beyond the belt eats exposed hull.' },
        blue: [fit('mooring', 1), fit('cairn', 1), fit('sundog', 1), fit('chime', 1), fit('petrel', 1), fit('fulmar', 2)],
        red: [fit('atlas', 1, { name: 'Long Watch', weapon: 'plasma', reactorType: 'fusion' }), fit('bulwark', 2, { weapon: 'ion', defense: 'shield' }), fit('lancer', 2, { weapon: 'torpedo' }), fit('needle', 3)] },
    narrows: { map: 'narrows', visibility: 'open', meta: { number: '37', title: 'THE NARROWS', description: 'Outrun the mortar.',
            detail: 'Your Sundog against a heavier Cairn. Use the center rock to cover your reload. Watch the orange windup before you cross.',
            count: 'DRIFT / SINGLE SHIP', tactic: 'Press P for direct helm control. Use WASD to steer, 1 to burst forward and 2 for a bow volley. C switches to Classic. Right-click a boulder to break it. A molten crack means cover is failing.' },
        blue: [fit('sundog', 1)], red: [fit('cairn', 1)] },
    ebbandrend: { map: 'ebbReach', visibility: 'open', meta: { number: '34', title: 'EBB AND REND', description: 'Hunger returns with the tide.', detail: 'Command a Myriarch, spore stalkers and mandible hunters against a hollow shield fleet. Intrinsic tissue repair never spends biomass; regenerative surges recharge between pressure windows. Fabricating missing anatomy still costs finite carried material.', count: 'NEW / LIVING AGAINST HOLLOW', tactic: 'Watch the green surge reserve in the inspector. Hold reserve for a slow recovery or use Mend now. Stalkers and depleted, wounded maulers make bounded withdrawals and rejoin. Get mandibles onto actual material; inside a field, a shield is not body armor. Severed brainless limbs never recover.' },
        blue: [fit('myriarch', 1, { name: 'The Returning Hunger' }), fit('vesper', 2, { name: 'Second Breath' }), fit('gnath', 6, { name: 'Tide Tooth' })],
        red: [fit('seraph', 1, { name: 'Glass Cathedral' }), fit('lyra', 1, { name: 'Rimlight' }), fit('talon', 4, { name: 'Splinter' }), fit('crescent', 4, { name: 'Silver Eye', weapon: 'ion' })] },
    glassandiron: { map: 'glassRange', visibility: 'open', meta: { number: '35', title: 'GLASS AND IRON', description: 'Fields and frames against mass and plate.', detail: 'Two fusion-powered resonant Lyras meet three equivalently fitted Atlases, with fleet budgets within 1.3 percent. The map is open: power routing, emitter placement, maneuver and real impacts decide the exchange.', count: 'NEW / NEAR-EQUAL-BUDGET STUDY', tactic: 'The Lyras have stronger projected reserves and armored conduits, but exposed field hardware and open firing courts remain real weaknesses. Focus a face or use shield-disrupting fittings in the Foundry. This is a reproducible matchup, not a guaranteed winner.' },
        blue: [fit('lyra', 2, { name: 'Glass Measure', weapon: 'railgun', utility: 'resonator', reactorType: 'fusion' })],
        red: [fit('atlas', 3, { name: 'Iron Measure', weapon: 'railgun', utility: 'resonator', reactorType: 'fusion' })] },
    counterpoint: { map: 'counterpointReach', visibility: 'open', meta: { number: '31', title: 'COUNTERPOINT', description: 'Different instruments. One fleet.', detail: 'Lance destroyers, siege guns, finite repair tenders, relay pickets, cooled interception rings and living flank predators meet a mixed industrial–Threnody force. Every contribution comes from ordinary hardware.', count: 'NEW / COMBINED ARMS', tactic: 'Watch Saros brace and wind up its lances. Hospice follows useful casualties and spends maintenance stock; Censer intercepts while Bellwether shares earned reports. Veilfin holds a committed flank. Inspect captain decisions and service telemetry. Orders still override autonomous movement.' },
        blue: [fit('moraine', 1, { name: 'Weight of Silence' }), fit('saros', 2, { name: 'Silver Interval' }), fit('hospice', 2, { name: 'Open Hand' }), fit('bellwether', 2, { name: 'Far Listener' }), fit('censer', 3, { name: 'Candle Guard' }), fit('veilfin', 2, { name: 'The Other Voice' })],
        red: [fit('regent', 1, { name: 'Iron Refrain', weapon: 'plasma', reactorType: 'fusion' }), fit('bastionleaf', 1), fit('vesper', 2), fit('atlas', 2, { weapon: 'torpedo', reactorType: 'fusion', doctrine: 'aggressive' }), fit('gnath', 5)] },
    manyhands: { map: 'mercySound', visibility: 'open', meta: { number: '32', title: 'MANY HANDS', description: 'A maintenance ship needs a fleet.', detail: 'Two tenders, a lance ship and an interception screen hold against torpedo and plasma attackers. No damage is pre-scripted: tenders must find real casualties, get a clear delivery lane and spend finite stock.', count: 'NEW / SUPPORT DOGFOOD', tactic: 'A tender does not replace missing parts, refill magazines or grow a dead brain. Hold or move one manually to test range and obstruction. Destroy its nanoforges in Systems Lab to remove support physically. Multiple tenders distribute work rather than copying health.' },
        blue: [fit('saros', 1, { name: 'Last Candle' }), fit('hospice', 2, { name: 'Many Hands' }), fit('censer', 3, { name: 'Spare Breath' })],
        red: [fit('atlas', 1, { name: 'The Invoice', weapon: 'plasma', reactorType: 'fusion', doctrine: 'aggressive' }), fit('talon', 3, { weapon: 'torpedo', doctrine: 'aggressive' }), fit('cormorant', 3, { weapon: 'missile', doctrine: 'aggressive' })] },
    oblique: { map: 'obliqueGarden', visibility: 'sensors', meta: { number: '33', title: 'THE OBLIQUE HUNGER', description: 'The shortest path is not the best angle.', detail: 'Command Veilfin predators and hunting kin in a sensor-limited garden against a protected siege line. Flanking uses earned geometry; suppression hits a real shield sector or capacitor island.', count: 'NEW / LIVING CROSSFIRE', tactic: 'Living ships have no shields and finite biomass. Veilfin can weaken a field but does not steal power. Attack bearings stay committed instead of endlessly orbiting. Enemy cold spots influence decisions only when visible in a sufficiently detailed report.' },
        blue: [fit('veilfin', 4, { name: 'Whispering Fin' }), fit('vesper', 1), fit('gnath', 5)],
        red: [fit('moraine', 1, { name: 'Closed Answer' }), fit('saros', 1), fit('censer', 3), fit('bellwether', 2)] },
    secondnature: { map: 'nerveReef', visibility: 'open', meta: { number: '30', title: 'SECOND NATURE', description: 'Lose a weapon. Find another purpose.', detail: 'A living titan and an industrial carrier fight alongside shield escorts. Captains re-evaluate damaged hardware, commit an approach and explain their choices. Use the Systems Lab to disarm an escort or excise a living limb.', count: 'NEW / ADAPTIVE CAPTAINS', tactic: 'Select the Myriarch to see real mandible engagement. Move the carrier while it launches; depleted decks transition to supporting fire. Destroy all weapons on a shield escort to provoke interposition, or on an unshielded mobile ship to provoke a physical ram. Player movement and power orders always win.' },
        blue: [fit('myriarch', 1, { name: 'Memory of Teeth' }), fit('eidolon', 1, { name: 'After the Launch', utility: 'carrier', weapon: 'beam', reactorType: 'fusion', doctrine: 'carrier' }), fit('bulwark', 2, { name: 'Last Shelter', weapon: 'railgun', defense: 'shield', utility: 'standard' }), fit('lancer', 2, { name: 'Last Argument', weapon: 'torpedo', defense: 'none', engine: 1.7, doctrine: 'aggressive' })],
        red: [fit('atlas', 2, { name: 'Counterpoint', weapon: 'plasma', reactorType: 'fusion', doctrine: 'aggressive' }), fit('bastion', 3, { weapon: 'plasma' }), fit('cormorant', 4, { weapon: 'beam' })] },
    firsthunger: { map: 'chorusRift', visibility: 'open', meta: { number: '27', title: 'THE FIRST HUNGER', description: 'They have no shields. They have nerves.', detail: 'The Threnody enters the Chorus Rift: a ganglion titan, chitin guards, spore stalkers and mandible hunters. Tissue mends and regrows; limbs can be cut from their brain. Every creature has its own vulnerable nervous system.', count: 'NEW / LIVING FLEET', tactic: 'Keep range from mandibles. Intercept spore cysts. Cut narrow neural bridges or destroy the visible brain in a high-quality track. Surviving brainless tissue keeps drifting; it cannot fight or heal. Independent creatures do not die with the titan.' },
        blue: [fit('atlas', 2, { name: 'Riftwatch', weapon: 'railgun', reactorType: 'fusion', doctrine: 'balanced' }), fit('atlas', 1, { name: 'Lantern Deck', utility: 'carrier', weapon: 'beam', reactorType: 'fusion', doctrine: 'carrier' }), fit('bulwark', 3, { name: 'Hearthguard', weapon: 'flak', defense: 'flak', utility: 'repair' }), fit('lancer', 4, { name: 'Needle of Glass', weapon: 'torpedo', engine: 1.5, doctrine: 'artillery' }), fit('needle', 4, { name: 'Watchfire', weapon: 'beam', engine: 1.4 })],
        red: [fit('myriarch', 1, { name: 'She Who Remembers Hunger' }), fit('bastionleaf', 2, { name: 'Hands of the Choir' }), fit('vesper', 3, { name: 'Breathing Cyst' }), fit('gnath', 8, { name: 'Little Hunger' })] },
    nervecut: { map: 'nerveReef', visibility: 'open', meta: { number: '28', title: 'A THOUGHT SEVERED', description: 'A living anatomy laboratory.', detail: 'Command a Myriarch and its hunting kin against a conventional patrol. Open Systems view to see neural paths. Use the sandbox brain intervention or physically cut a limb; compare with an industrial power island.', count: 'NEW / ANATOMY LAB', tactic: 'The brain is a destructible component, not the vessel ID. A brain-bearing fragment remains alive. A brainless fragment has no thrust, sensors, weapons or regeneration, even with intact metabolic organs.' },
        blue: [fit('myriarch', 1, { name: 'Anatomy of Want' }), fit('vesper', 1), fit('gnath', 2)],
        red: [fit('atlas', 1, { name: 'Dissection', weapon: 'railgun', reactorType: 'fusion' }), fit('cormorant', 2, { name: 'Scalpel', weapon: 'beam' })] },
    sporegarden: { map: 'sporeGarden', visibility: 'sensors', meta: { number: '29', title: 'WHERE THE SPORES SLEEP', description: 'Withdraw. Mend. Return.', detail: 'Command living stalkers among nebulae and finite rock bodies. Guided spores need earned tracks; wounded stalkers mend and recharge their surge reserve while withdrawing, then rejoin the fight.', count: 'NEW / LIVING SKIRMISH', tactic: 'Watch the separate surge reserve and finite fabrication mass. Regrowth consumes finite biomass and spreads from surviving, controlled tissue. A destroyed brain stays destroyed. A severed sensory crown cannot acquire targets for the rest of a brainless limb.' },
        blue: [fit('bastionleaf', 1), fit('vesper', 3), fit('gnath', 4)],
        red: [fit('atlas', 1, { weapon: 'beam', reactorType: 'fusion' }), fit('cormorant', 3, { weapon: 'plasma' }), fit('needle', 5, { weapon: 'beam' })] }
};
function operationPack(mode) { return Object.prototype.hasOwnProperty.call(exports.OPERATION_PACKS, mode) ? exports.OPERATION_PACKS[mode] : undefined; }
function configurePack(w) {
    const pack = operationPack(w.mode);
    if (!pack)
        return;
    const map = exports.MAPS[pack.map];
    if (!w.initialConfig.visibility)
        w.visibility = pack.visibility;
    w.terrain = [];
    for (const team of [0, 1]) {
        const sign = team === 0 ? -1 : 1, placed = [];
        const fleet = w.ships.filter(s => s.team === team).sort((a, b) => b.radius - a.radius || a.id.localeCompare(b.id));
        for (const s of fleet) {
            // Circle clearance is conservative at deployment only; all runtime interaction is material.
            const rear = (s.cap.launchReady || 0) > 0 ? 1400 : 0;
            for (let slot = 0; slot < 150; slot++) {
                const lane = slot === 0 ? 0 : (slot % 2 ? -1 : 1) * Math.ceil(slot / 2);
                const candidate = { x: sign * (map.front + s.radius + rear + Math.floor(slot / 30) * 450), y: lane * Math.max(230, s.radius * .8 + 160) };
                if (placed.some(a => (0, math_1.dist)(a, candidate) < a.radius + s.radius + 130))
                    continue;
                s.x = candidate.x;
                s.y = candidate.y;
                break;
            }
            s.angle = team === 0 ? 0 : Math.PI;
            s.vx = 0;
            s.vy = 0;
            s.omega = 0;
            s.desired = { x: s.x, y: s.y };
            s.desiredAngle = s.angle;
            s.home = { x: s.x, y: s.y };
            placed.push(s);
        }
    }
    for (const [i, t] of map.terrain.entries())
        if (t.kind === 'nebula' || !w.ships.some(s => (0, math_1.dist)(s, t) < s.radius + t.radius + 100))
            w.terrain.push({ ...t, id: `${pack.map}-${i}`, seed: i * 37 + 19 });
    w.chart = { name: map.name, structures: [], nodes: [], labels: map.labels.map(l => ({ text: l.text, point: { ...l.point } })) };
    (0, ships_1.event)(w, 'system', `${map.name}: ${map.briefing || 'Living systems use physical brains, rechargeable mending, finite fabrication and ordinary collision. No faction-wide death trigger.'}`, 0);
}

},
"core/operations":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tugBlueprint = void 0;
exports.wreckFrom = wreckFrom;
exports.configureNewOperations = configureNewOperations;
exports.siegeWave = siegeWave;
exports.updateSiege = updateSiege;
const content_1 = require("./content");
const ships_1 = require("./ships");
const permissions_1 = require("./permissions");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const station_navigation_1 = require("./station-navigation");
const tugBlueprint = () => (0, content_1.blueprint)('mule', { name: 'Wreck Driver', utility: 'grapple', weapon: 'beam', engine: 2, reactor: 1.8, reactorType: 'fusion', armor: 1.3, armorLayout: 'prow', armorLayers: 2, doctrine: 'pusher' });
exports.tugBlueprint = tugBlueprint;
function wreckFrom(bp, id, x, y) {
    const s = (0, ships_1.makeShip)(bp, id, 1, x, y);
    s.name = bp.name;
    s.initial.name = bp.name;
    // A preexisting stripped hull: no functioning reactors, anchors, guns or stored reserve.
    for (const p of s.parts) {
        if (!['armor', 'structure'].includes(p.kind)) {
            p.kind = 'structure';
            p.output = 0;
            p.demand = 0;
            p.charge = p.maxCharge = 0;
            p.deck = undefined;
            p.links = [];
            p.breachEnergy = 0;
        }
        p.hp *= .65;
    }
    s.revision++;
    s.powerGroups = undefined;
    s.staticParts = undefined;
    (0, ships_1.rebuildGrid)(s);
    (0, ships_1.resolvePower)(s, 0);
    s.shields = [0, 0, 0, 0];
    s.initial.doctrine = s.doctrine = 'sentry';
    return s;
}
const put = (s, x, y, angle = 0) => { s.x = x; s.y = y; s.angle = angle; s.desired = { x, y }; s.desiredAngle = angle; s.home = { x, y }; };
function startOrder(w, s, mission) { (0, permissions_1.issue)(w, s.team === 0 ? 'player' : 'opponent', { type: 'mission', ships: [s.id], mission, priority: 15, note: 'Operation starting order; freely overridable' }); }
function configureNewOperations(w) {
    if (w.mode === 'salvage') {
        w.visibility = w.initialConfig.visibility || 'open';
        w.terrain = [];
        const target = w.ships.find(s => s.team === 1);
        put(target, 9500, 0, Math.PI);
        startOrder(w, target, { kind: 'hold' });
        const wreck = wreckFrom((0, content_1.blueprint)('regent', { name: 'Spent Inquisitor', armor: .8, armorLayers: 1, tileStyle: 'truss' }), 'ammunition', -9500, 0);
        w.ships.push(wreck);
        w.ships.filter(s => s.team === 0).forEach((s, i) => { put(s, -5400 - i * 650, (i === 0 ? -1 : 1) * 2700); });
        w.chart = { name: 'SALVAGE RANGE / KNOWN MASS', structures: [], nodes: [], labels: [{ text: 'SPENT CAPITAL · MOVABLE MATERIAL', point: { x: -9500, y: -2300 } }, { text: '19 km RANGE · ACCELERATE THEN RELEASE', point: { x: 0, y: 2900 } }, { text: 'FORTIFIED RECEIVER', point: { x: 9500, y: -3200 } }] };
        (0, ships_1.event)(w, 'system', 'Wreck drivers use powered short-range grapples. Take the stern, build velocity, release. Collision physics decides the damage.', 0);
    }
    if (w.mode === 'endless') {
        w.visibility = w.initialConfig.visibility || 'open';
        w.terrain = [];
        const station = w.ships.find(s => s.team === 0 && s.hull === 'umbra');
        put(station, 0, 0);
        startOrder(w, station, { kind: 'hold' });
        const core = station.parts.find(p => p.kind === 'reactor');
        w.objective = { kind: 'survival', title: 'LASTLIGHT · HOLD AGAINST THE SIEGE', point: { x: core.x, y: core.y }, radius: 350, targetRoot: station.root, payloadId: core.id, duration: 600, progress: [0, 0], contested: false, deadline: 1e9 };
        const defenders = w.ships.filter(s => s.team === 0 && s !== station);
        const placements = [[-7200, -6500], [-7500, 5000], [5000, 8000], [-6400, -2400], [-7000, 2500], [-6800, 1300]];
        defenders.forEach((s, i) => { const p = placements[i] || [-7000 - i * 300, 5500 + i * 400]; put(s, p[0], p[1], Math.PI); if (s.initial.doctrine !== 'carrier')
            startOrder(w, s, { kind: s.initial.batteryLayout === 'broadside' ? 'broadside' : 'engage', point: { x: s.x, y: s.y }, leash: 2600 }); });
        let y = -5000;
        for (const s of w.ships.filter(s => s.team === 1)) {
            put(s, -16000 - s.radius, y);
            y += s.radius * 2 + 300;
        }
        w.siege = { wave: 1, next: 55, interval: 55, activeLimit: 56, deferred: 0, arrived: w.ships.filter(s => s.team === 1).length, targetRoot: station.root };
        w.chart = { name: 'LASTLIGHT / PUBLIC STATION SURVEY', structures: [(0, station_navigation_1.surveyStation)(station)], nodes: [-10500, -6500, -4200, -2200].map(x => ({ x, y: 0 })), labels: [{ text: 'LASTLIGHT · FINITE DEFENDERS', point: { x: 0, y: -7000 } }, { text: 'WESTERN APERTURE', point: { x: -5200, y: 1400 } }, { text: 'SIEGE APPROACH / EXTERNAL WAVES', point: { x: -17500, y: -7800 } }] };
        (0, ships_1.event)(w, 'system', 'Lastlight has finite ships and hangar stock. Besiegers arrive from outside the map; later waves bring wreck drivers. Nothing is healed or destroyed by a timer.', 0);
    }
}
function siegeWave(wave) {
    const bomb = () => (0, content_1.blueprint)('lancer', { name: 'Breach wing', weapon: 'bomb', engine: 1.8, armor: 1.1, reactorType: 'pulse', doctrine: 'bomber' });
    const ion = () => (0, content_1.blueprint)('lyra', { name: 'Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .85 });
    const list = [ion(), (0, content_1.blueprint)('atlas', { name: 'Siege screen', weapon: 'plasma', reactorType: 'fusion', defense: 'flak' }), bomb(), bomb(), bomb()];
    if (wave >= 2)
        list.push((0, exports.tugBlueprint)());
    if (wave % 3 === 0)
        list.push((0, content_1.blueprint)('regent', { name: 'Thunder line', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }));
    if (wave >= 5)
        list.push((0, content_1.blueprint)(wave % 2 ? 'seraph' : 'dominion', { name: 'Siege capital', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }));
    if (wave % 4 === 0)
        list.push((0, content_1.blueprint)('eidolon', { name: 'Night carrier', utility: 'carrier', wing: 'bomber', weapon: 'ion', reactorType: 'fusion', doctrine: 'carrier', batteryLayout: 'distributed' }));
    return list;
}
/** Arrival is atomic. Backpressure postpones a wave; it never erases wrecks to buy frame time. */
function updateSiege(w) {
    const siege = w.siege;
    if (!siege || w.ended || w.time < siege.next)
        return;
    const active = new Set(w.ships.filter(s => s.team === 1 && !s.neutral && (s.cap.armed > 0 || (s.cap.launchReady || 0) > 0 || (s.cap.grappleForce || 0) > 0)).map(s => s.root)).size;
    const fleet = siegeWave(siege.wave + 1);
    if (active + fleet.length > siege.activeLimit || w.ships.filter(s => s.parts.length > 0).length > 220) {
        siege.next = w.time + 12;
        siege.deferred++;
        return;
    }
    // Search a published western entry band. Previous immobile arrivals must not
    // permanently block the exact coordinates of every later wave.
    let made;
    for (let attempt = 0; attempt < 12 && !made; attempt++) {
        const batch = [], center = ((siege.wave + attempt) % 5 - 2) * 2600, x = -17000 - Math.floor(attempt / 5) * 1800;
        let y = center - fleet.length * 450, clear = true;
        for (let i = 0; i < fleet.length; i++) {
            const s = (0, ships_1.makeShip)(fleet[i], `siege-${siege.wave + 1}-${w.nextId + i + 1}`, 1, x - i % 2 * 2100, y);
            y += s.radius * 2 + 450;
            s.name = `Wave ${siege.wave + 1} / ${fleet[i].name}`;
            s.initial.name = s.name;
            s.home = { x: s.x, y: s.y };
            if ([...w.ships, ...batch].some(o => o.parts.length && (0, math_1.dist)(s, o) < s.radius + o.radius + 20 && (0, geometry_1.bodyContact)(s, o)) || w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.dist)(s, t) < s.radius + t.radius + 20)) {
                clear = false;
                break;
            }
            batch.push(s);
        }
        if (clear)
            made = batch;
    }
    if (!made) {
        siege.next = w.time + 8;
        siege.deferred++;
        return;
    }
    w.nextId += made.length;
    w.ships.push(...made);
    siege.wave++;
    siege.arrived += made.length;
    siege.next = w.time + siege.interval;
    w.metrics.waves = (w.metrics.waves || 0) + 1;
    (0, ships_1.event)(w, 'system', `Siege wave ${siege.wave}: ${made.length} vessels crossing the approach. Defender reserves remain finite.`, 0);
}

},
"core/passage":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readiness = exports.available = exports.freshPassage = exports.drafts = exports.legs = void 0;
exports.flagship = flagship;
exports.restorePassage = restorePassage;
exports.sail = sail;
exports.dock = dock;
const content_1 = require("./content");
const observation_1 = require("./observation");
const ships_1 = require("./ships");
const simulation_1 = require("./simulation");
exports.legs = [
    { title: 'The Toll', seed: 83, objective: 'Disable the toll ship.', story: 'A single Lancer is collecting passage money at gunpoint. Your corvette Tern is the first ship in a month to turn and fight.', hint: 'Let your captain open fire. Right-click a contact to concentrate fire, or open space to move.' },
    { title: 'The Manifest', seed: 57, objective: 'Get Pilgrim’s vault to the eastern beacon in 180 seconds.', story: 'The vault holds the names of everyone still waiting on the far shore. Two raiders know which ship carries it.', hint: 'Pilgrim already has a course. Keep its lane clear and intercept the raiders with Tern.' },
    { title: 'The Last Boat', seed: 42, objective: 'Disable the Gnath.', story: 'The boats are away. A lone Gnath has picked up their trail. Turn the fleet back for one last stand.', hint: 'Keep your distance from the Gnath. Focus fire so it has less time to regrow.' }
];
exports.drafts = [['railgun', 'beam'], ['broadside', 'pulse', 'scout'], ['deck', 'control', 'torpedo']];
const freshPassage = () => ({ index: 0, choices: [], times: [], plates: [] });
exports.freshPassage = freshPassage;
const available = (s) => exports.drafts[s.index] ?? [];
exports.available = available;
function flagship(s) {
    const picks = [...s.choices, s.choice];
    const patch = { name: 'Tern', weapon: picks.includes('beam') ? 'beam' : 'railgun' };
    if (picks.includes('broadside'))
        Object.assign(patch, { batteryLayout: 'broadside', doctrine: 'broadside' });
    if (picks.includes('pulse'))
        Object.assign(patch, { reactorType: 'pulse', engine: 1.7 });
    if (picks.includes('deck'))
        patch.utility = 'carrier';
    if (picks.includes('control'))
        patch.utility = 'firecontrol';
    return (0, content_1.blueprint)('cormorant', patch);
}
const armor = (ship) => ship.parts.filter(p => p.kind === 'armor').sort((a, b) => a.id - b.id);
const readiness = (s) => s.plates.length ? Math.round(100 * s.plates.reduce((a, b) => a + b, 0) / s.plates.length) : 100;
exports.readiness = readiness;
// Derive the fitting and roster from prior draft picks. Only victories enter this ledger.
function restorePassage(raw) {
    try {
        const s = JSON.parse(raw ?? 'null');
        if (!s || !Number.isInteger(s.index) || s.index < 1 || s.index > exports.legs.length ||
            !Array.isArray(s.times) || s.times.length !== s.index || !s.times.every((t) => Number.isFinite(t) && t > 0) ||
            !Array.isArray(s.choices) || s.choices.length !== s.index || !Array.isArray(s.plates) ||
            !s.plates.every((x) => Number.isFinite(x) && x >= .4 && x <= 1))
            return (0, exports.freshPassage)();
        const check = (0, exports.freshPassage)();
        for (const c of s.choices) {
            if (!(0, exports.available)(check).includes(c))
                return (0, exports.freshPassage)();
            check.choices.push(c);
            check.index++;
        }
        if (s.plates.length !== armor((0, ships_1.makeShip)(flagship({ ...check, choice: check.choices[0] }), 'preview', 0, 0, 0)).length)
            return (0, exports.freshPassage)();
        return { ...check, plates: s.plates, times: s.times };
    }
    catch {
        return (0, exports.freshPassage)();
    }
}
function sail(s) {
    if (!(0, exports.available)(s).includes(s.choice))
        throw Error('Invalid passage order.');
    const blue = [flagship(s)], orders = [...s.choices, s.choice];
    if (orders.includes('scout'))
        blue.push((0, content_1.blueprint)('crescent', { name: 'Pip', weapon: 'railgun', engine: 1.5, doctrine: 'interceptor' }));
    if (orders.includes('torpedo'))
        blue.push((0, content_1.blueprint)('lancer', { name: 'Sable', weapon: 'torpedo', doctrine: 'artillery' }));
    if (s.index === 2)
        blue.push((0, content_1.blueprint)('needle', { name: 'Lark', weapon: 'beam' }));
    if (s.index === 1)
        blue.unshift((0, content_1.blueprint)('tender', { name: 'Pilgrim', utility: 'cargo', armor: 1.4, engine: 1.7, doctrine: 'escort' }));
    const raider = (0, content_1.blueprint)('lancer', { name: 'Harrier', weapon: 'plasma' });
    const fighter = (0, content_1.blueprint)('needle', { name: 'Shrike', weapon: 'beam' });
    const red = s.index === 0 ? [raider] : s.index === 1 ? [{ ...raider, name: 'Jackal' }, fighter] : [(0, content_1.blueprint)('gnath')];
    const single = (blueprint) => ({ blueprint, count: 1 });
    const world = (0, simulation_1.createWorld)({ mode: s.index === 1 ? 'convoy' : 'custom', seed: exports.legs[s.index].seed, blue: blue.map(single), red: red.map(single) });
    const manifest = [...blue, ...red];
    world.ships.forEach((ship, i) => ship.name = ship.initial.name = manifest[i].name);
    const lead = world.ships.find(ship => ship.name === 'Tern');
    if (s.index) {
        // A new mount can replace an armor socket. Match the old hull by grid location.
        const previous = (0, ships_1.makeShip)(flagship({ ...s, choice: s.choices[0] }), 'preview', 0, 0, 0);
        const wear = new Map(armor(previous).map((p, i) => [p.gx + ',' + p.gy, s.plates[i]]));
        const { damageTaken, lastHullDamage, hitFlash } = lead;
        armor(lead).forEach(p => (0, ships_1.damagePart)(world, lead, p, p.hp - p.maxHp * (wear.get(p.gx + ',' + p.gy) ?? 1)));
        Object.assign(lead, { damageTaken, lastHullDamage, hitFlash });
        (0, ships_1.resolvePower)(lead, 0);
    }
    (0, observation_1.refreshSensors)(world);
    return { world, lead };
}
function dock(s, w, root) {
    if (!(0, exports.available)(s).includes(s.choice) || !w.ended || w.winner !== 0 || w.seed !== exports.legs[s.index].seed)
        throw Error('Passage incomplete.');
    const recovered = new Map();
    for (const body of w.ships)
        if (body.team === 0 && body.root === root)
            for (const p of armor(body))
                recovered.set(p.id, p.hp / p.maxHp);
    const plates = armor((0, ships_1.makeShip)(flagship(s), 'preview', 0, 0, 0)).map(p => Math.max(.4, Math.min(1, recovered.get(p.id) ?? 0)));
    return { index: s.index + 1, choices: [...s.choices, s.choice], times: [...s.times, w.time], plates };
}

},
"core/permissions":function(module,exports,require){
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
    const c = raw.type === 'power' ? 'power' : (raw.type === 'target' || raw.type === 'flight' || raw.type === 'ability' && raw.ability !== 'boost') ? 'targeting' : raw.type === 'doctrine' ? 'doctrine' : 'movement';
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
                ? 'Higher priority order' : (0, abilities_1.activateAbility)(w, s, raw.ability);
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

},
"core/power-allocation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allocatePower = allocatePower;
const channels = ['engines', 'weapons', 'shields'];
function allocatePower(available, demand, weights) {
    const out = { engines: 0, weapons: 0, shields: 0 };
    let spare = Math.max(0, available);
    // Water-fill at most three saturated categories; determinism is independent of object order.
    for (let pass = 0; pass < 3 && spare > 1e-8; pass++) {
        const active = channels.filter(k => weights[k] > 0 && demand[k] - out[k] > 1e-8), sum = active.reduce((n, k) => n + weights[k], 0);
        if (!sum)
            break;
        const budget = spare;
        for (const k of active) {
            const amount = Math.min(demand[k] - out[k], budget * weights[k] / sum);
            out[k] += amount;
            spare -= amount;
        }
    }
    return out;
}

},
"core/regeneration":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeMorphology = initializeMorphology;
exports.repairAndRegrow = repairAndRegrow;
const components_1 = require("./components");
const content_1 = require("./content");
const math_1 = require("./math");
const tiles_1 = require("./tiles");
const material_1 = require("./material");
const geometry_1 = require("./geometry");
const asteroids_1 = require("./asteroids");
const spatial_1 = require("./spatial");
const metabolism_1 = require("./metabolism");
function initializeMorphology(s) {
    for (const p of s.parts)
        p.anatomySlot = p.id;
    s.morphology = { slots: s.parts.map(p => ({ part: { ...p, links: [...p.links], mass: p.dryMass ?? p.mass, charge: 0, deck: undefined }, neighbors: [...(s.structuralGraph?.get(p.id) || [])] })), nextPartId: Math.max(...s.parts.map(p => p.id)) + 1, originalMass: s.originalMass };
}
const priority = (p) => p.controlSource ? 9 : p.kind === 'reactor' ? 8 : p.kind === 'repair' ? 7 : p.kind === 'engine' || p.kind === 'thruster' ? 6 : (0, content_1.isWeapon)(p.kind) ? 5 : p.kind === 'bus' ? 4 : p.kind === 'sensor' ? 3 : 1;
function clearGrowth(w, s, p) {
    const poly = (0, material_1.worldPart)(s, p), center = (0, math_1.rotate)(p.x, p.y, s.angle), r = Math.hypot((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p));
    for (const other of (0, spatial_1.queryBodies)(w, s.x + center.x, s.y + center.y, r)) {
        if (other === s || !other.parts.length)
            continue;
        const local = (0, material_1.localPolygon)(other, poly);
        for (const q of (0, material_1.materialCandidates)(other, (0, material_1.localBounds)(local))) {
            const c = (0, geometry_1.polygonContact)(local, (0, tiles_1.tilePolygon)(q));
            if (c && c.depth > .05)
                return false;
        }
    }
    for (const rock of w.terrain)
        if (rock.kind === 'asteroid' && (rock.hp ?? 1) > 0 && (0, math_1.dist)({ x: s.x + center.x, y: s.y + center.y }, rock) < r + rock.radius) {
            const c = (0, geometry_1.polygonContact)(poly, (0, asteroids_1.rockPolygon)(rock));
            if (c && c.depth > .05)
                return false;
        }
    return true;
}
/** Pay from controlled glands on THIS physical body. New glands have no reserve. */
function payMaterial(glands, mass) {
    if (glands.reduce((n, p) => n + p.charge * (p.biomassDensity || 0), 0) + 1e-7 < mass)
        return false;
    let left = mass;
    for (const g of glands) {
        const density = g.biomassDensity || 0;
        if (density <= 0)
            continue;
        const used = Math.min(left, g.charge * density);
        g.charge -= used / density;
        g.mass -= used;
        left -= used;
        if (left < 1e-7)
            break;
    }
    return true;
}
function effect(w, s, p, growth = false) {
    if (!growth && w.tick % 15 !== 0)
        return;
    const at = (0, math_1.rotate)(p.x, p.y, s.angle);
    w.effects.push({ kind: 'repair', x: s.x + at.x, y: s.y + at.y, vx: s.vx, vy: s.vy, life: growth ? 1.8 : .5, maxLife: growth ? 1.8 : .5, size: growth ? Math.max((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)) * 1.6 : 10, team: s.team });
}
/** Mend surviving material. Organic mending spends work, not new structural mass;
 * mechanical fabricators still expend their finite maintenance inventory one-for-one. */
function mend(w, s, wounds, budget, glands) {
    const initial = budget;
    for (const p of wounds) {
        if (budget <= 1e-8)
            break;
        let amount = Math.min(budget, p.maxHp - p.hp);
        if (glands) {
            let left = amount;
            for (const q of glands) {
                const used = Math.min(left, q.charge);
                q.charge -= used;
                left -= used;
                w.metrics.biomassSpent = (w.metrics.biomassSpent || 0) + used;
            }
            amount -= left;
        }
        if (amount <= 0)
            continue;
        p.hp += amount;
        budget -= amount;
        s.revision++;
        w.metrics.repaired += amount;
        effect(w, s, p);
    }
    return initial - budget;
}
/** Returns whether geometry/inertia must be rebuilt by the structure owner. */
function repairAndRegrow(w, s, dt) {
    if (dt <= 0 || !Number.isFinite(dt))
        return false;
    const organic = !!s.morphology;
    const glands = (s.staticParts?.modules || s.parts).filter(p => p.kind === 'repair' && (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .01 && p.charge > 0);
    const g = s.growth ?? (s.growth = { phase: 'idle', reason: 'Anatomy intact', work: 0, needed: 0, regrown: 0 });
    const alive = s.parts.filter(p => p.hp > 0), present = new Map(alive.map(p => [p.anatomySlot, p]));
    const wounds = alive.filter(p => p.hp < p.maxHp - 1e-6 && (0, components_1.systemEnabled)(p)).sort((a, b) => priority(b) - priority(a) || a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id);
    if (organic) {
        const passive = mend(w, s, wounds, (0, metabolism_1.intrinsicRepairRate)(s) * dt);
        w.metrics.passiveRepaired = (w.metrics.passiveRepaired || 0) + passive;
        (0, metabolism_1.regenerationStatus)(s).passiveRestored += passive;
    }
    const missing = s.morphology?.slots.filter(q => !q.part.controlSource && !present.has(q.part.id) && q.neighbors.some(id => { const p = present.get(id); return p && (0, components_1.systemEnabled)(p); })) || [];
    const stockMass = glands.reduce((n, p) => n + p.charge * (p.biomassDensity || 0), 0);
    s.growthBlocked = (s.growthBlocked || []).filter(b => b.until > w.time);
    const affordable = missing.filter(q => q.part.mass <= stockMass + 1e-7 && !s.growthBlocked.some(b => b.slot === q.part.id)).sort((a, b) => priority(b.part) - priority(a.part) || a.part.id - b.part.id);
    const slot = affordable.find(q => q.part.id === g.slot) || affordable[0];
    const woundWork = wounds.reduce((n, p) => n + p.maxHp - p.hp, 0);
    const metabolic = organic ? (0, metabolism_1.prepareRegeneration)(w, s, dt, woundWork, !!slot) : undefined;
    const rate = glands.reduce((n, p) => n + 7 * (p.repairMultiplier || 1) * Math.sqrt((s.cellSize || 7) / 7) * p.supplied * p.hp / p.maxHp, 0);
    const available = metabolic ? metabolic.available : rate * dt;
    let budget = available, spent = 0, structural = false;
    if (!budget) {
        g.phase = organic && !s.cap.brains ? 'inert' : woundWork > 0 && organic ? 'mending' : 'exhausted';
        g.reason = organic ? s.regeneration.reason : 'No supplied fabricator with maintenance stock';
        if (!woundWork && missing.length && missing.every(q => s.growthBlocked.some(b => b.slot === q.part.id))) {
            g.phase = 'blocked';
            g.reason = 'Adjacent growth sites occupied; retrying after clearance';
        }
        if (!woundWork && !missing.length && s.cap.brains !== 0) {
            g.phase = 'idle';
            g.reason = 'Anatomy intact';
            g.slot = undefined;
            g.work = 0;
        }
        return false;
    }
    const emergency = wounds.some(p => (p.controlSource || p.kind === 'reactor' || p.kind === 'repair') && p.hp / p.maxHp < .45);
    const growthBudget = slot && !emergency ? budget * (woundWork > 0 ? .68 : 1) : 0;
    budget -= growthBudget;
    const healed = mend(w, s, wounds, budget, organic ? undefined : glands);
    budget -= healed;
    spent += healed;
    if (organic) {
        w.metrics.burstRepaired = (w.metrics.burstRepaired || 0) + healed;
        s.regeneration.burstRestored += healed;
    }
    if (slot && growthBudget > 0) {
        if (g.slot !== slot.part.id) {
            g.slot = slot.part.id;
            g.work = 0;
        }
        g.needed = slot.part.maxHp * .20;
        const work = Math.min(Math.max(0, g.needed - g.work), growthBudget + budget);
        g.work += work;
        spent += work;
        g.phase = 'budding';
        g.reason = `Budding ${slot.part.organ || slot.part.kind} · adjacent controlled tissue`;
        if (g.work + 1e-7 >= g.needed) {
            const template = slot.part, p = { ...template, id: s.morphology.nextPartId, anatomySlot: template.id, x: template.x - s.offsetX, y: template.y - s.offsetY, hp: template.maxHp * .4, charge: 0, regenCharge: template.regenCapacity !== undefined ? 0 : undefined, supplied: 0, connected: false, controlled: false, cooldown: 1, links: [], grownAt: w.time, fireWarmup: undefined };
            if (!clearGrowth(w, s, p)) {
                g.phase = 'blocked';
                g.reason = 'Growth site occupied; trying another adjacent section';
                s.growthBlocked.push({ slot: template.id, until: w.time + 2 });
                g.slot = undefined;
                g.work = 0;
                metabolic?.spend(spent);
                return false;
            }
            const before = massState(s), worldCOM = (0, math_1.rotate)(before.x, before.y, s.angle), vx = s.vx - s.omega * worldCOM.y, vy = s.vy + s.omega * worldCOM.x, L = before.inertia * s.omega;
            if (payMaterial(glands, p.mass)) {
                const templates = new Map(s.morphology.slots.map(q => [q.part.id, q]));
                for (const other of alive) {
                    const q = templates.get(other.anatomySlot);
                    if (q && (template.links.includes(q.part.id) || q.part.links.includes(template.id))) {
                        p.links.push(other.id);
                        if (!other.links.includes(p.id))
                            other.links.push(p.id);
                    }
                }
                s.morphology.nextPartId++;
                s.parts.push(p);
                s.revision++;
                s.materialRevision = (s.materialRevision || 0) + 1;
                s.powerGroups = undefined;
                s.staticParts = undefined;
                const after = massState(s), q = (0, math_1.rotate)(after.x, after.y, s.angle);
                s.omega = after.inertia > 0 ? L / after.inertia : 0;
                s.vx = vx + s.omega * q.y;
                s.vy = vy - s.omega * q.x;
                s.x += worldCOM.x - q.x;
                s.y += worldCOM.y - q.y;
                w.metrics.regrownParts = (w.metrics.regrownParts || 0) + 1;
                w.metrics.regrownMass = (w.metrics.regrownMass || 0) + p.mass;
                w.metrics.biomassSpent = (w.metrics.biomassSpent || 0) + p.mass / (glands[0].biomassDensity || 1);
                g.regrown++;
                g.slot = undefined;
                g.work = 0;
                effect(w, s, p, true);
                structural = true;
            }
            else {
                g.phase = 'exhausted';
                g.reason = 'Insufficient biomass to materialize this section';
            }
        }
    }
    else if (woundWork > 0) {
        g.phase = 'mending';
        g.reason = emergency ? 'Stabilizing vital organs' : 'Mending surviving tissue';
    }
    else if (missing.length) {
        const blocked = missing.some(q => q.part.mass <= stockMass && s.growthBlocked.some(b => b.slot === q.part.id));
        g.phase = blocked ? 'blocked' : 'exhausted';
        g.reason = blocked ? 'Adjacent growth sites occupied; retrying after clearance' : 'Remaining frontier exceeds biomass reserve';
    }
    else {
        g.phase = 'idle';
        g.reason = 'Anatomy intact or no controlled growth frontier';
        g.slot = undefined;
        g.work = 0;
    }
    metabolic?.spend(spent);
    return structural;
}
function massState(s) {
    const parts = s.parts.filter(p => p.hp > 0), mass = parts.reduce((n, p) => n + p.mass, 0), x = parts.reduce((n, p) => n + p.x * p.mass, 0) / Math.max(1, mass), y = parts.reduce((n, p) => n + p.y * p.mass, 0) / Math.max(1, mass);
    return { mass, x, y, inertia: parts.reduce((n, p) => n + p.mass * ((p.x - x) ** 2 + (p.y - y) ** 2 + ((0, tiles_1.tileWidth)(p) ** 2 + (0, tiles_1.tileHeight)(p) ** 2) / 12), 0) };
}

},
"core/reporting":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportFacts = reportFacts;
const observation_1 = require("./observation");
const math_1 = require("./math");
function reportFacts(w, actorId, limit = 100) {
    const observation = (0, observation_1.observe)(w, actorId), actor = w.actors.find(a => a.id === actorId);
    const allowed = new Set(observation.ships.map(s => s.id));
    const orders = w.commandLog.filter(entry => w.actors.find(a => a.id === entry.actor)?.team === actor.team && (actor.observe === 'fleet' || entry.actor === actor.id))
        .map(entry => ({ ...entry, order: { ...entry.order, ships: entry.order.ships.filter(id => actor.observe === 'fleet' || allowed.has(id)) } }))
        .filter(entry => entry.order.ships.length > 0);
    const count = Math.max(0, Math.min(20000, Number.isFinite(limit) ? Math.floor(limit) : 100));
    return { observation, metrics: w.ended || w.visibility === 'open' || w.omniscient ? { ...w.metrics } : null,
        commands: (0, math_1.deepClone)(count ? orders.slice(-count) : []),
        commandHistory: { retained: orders.length, exported: Math.min(count, orders.length), boundedLog: w.commandLog.length >= 20000, completeReplay: false },
        note: 'Actor-scoped diagnostic snapshot, not a save or complete replay. Hidden live global counters and opposing orders are withheld. Sandbox edits and asynchronous custom-code timing are not reconstructed.' };
}

},
"core/resources":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dischargeAllowance = dischargeAllowance;
exports.dischargePower = dischargePower;
exports.drawCapacitors = drawCapacitors;
function dischargeAllowance(p, dt) {
    if (!Number.isFinite(dt) || dt <= 0 || p.hp <= 0)
        return 0;
    return Math.max(0, Math.min(p.charge, Math.max(0, p.dischargeRate ?? 45) * dt));
}
function dischargePower(parts, dt) {
    return dt > 0 && Number.isFinite(dt) ? parts.reduce((n, p) => n + dischargeAllowance(p, dt), 0) / dt : 0;
}
/** Returns actual MJ spent; every source obeys its own MW ceiling. */
function drawCapacitors(parts, energy, dt) {
    if (!Number.isFinite(energy) || energy <= 0)
        return 0;
    let remaining = energy;
    for (const p of parts) {
        const use = Math.min(remaining, dischargeAllowance(p, dt));
        p.charge -= use;
        remaining -= use;
        if (remaining <= 1e-9)
            break;
    }
    return energy - remaining;
}

},
"core/salvage":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.availableWreck = availableWreck;
exports.salvageOpportunity = salvageOpportunity;
exports.ballisticEstimate = ballisticEstimate;
exports.planPusher = planPusher;
exports.updateGrapples = updateGrapples;
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const math_1 = require("./math");
const fire_control_1 = require("./fire-control");
const navigation_1 = require("./navigation");
const tiles_1 = require("./tiles");
const ships_1 = require("./ships");
function availableWreck(c) {
    return !c.neutral && c.quality > .55 && c.assessment === 'unarmed' && !!c.snapshot && c.radius > 65 &&
        (c.mobilityEstimate || 0) < .15 && !c.snapshot.tiles.some(t => t.kind === 'anchor');
}
/** An observed ballistic opportunity, not "the closest debris". Farther ammunition earns
 * value from available acceleration distance; already-at-target rubble is a poor investment. */
function salvageOpportunity(s, wreck, enemy, help = 0) {
    const goal = (0, fire_control_1.targetSurface)(wreck, enemy), runway = (0, math_1.dist)(wreck, goal) - wreck.radius - 300;
    if (runway < Math.max(1500, wreck.radius * 1.1) || (0, math_1.dist)(s, wreck) > 60000 || Math.hypot(enemy.vx, enemy.vy) > 100)
        return;
    const force = Math.min(s.cap.grappleForce || 0, s.cap.thrust * 18 * .72) * .62 * (1 + help * .7);
    const mass = Math.max(50, wreck.massEstimate || wreck.radius * wreck.radius * .03), acc = force / mass;
    if (acc < .045)
        return; // An effectively immovable mountain is not good ammunition for this fitting.
    const speed = Math.min(200, s.cap.maxSpeed * .68, Math.sqrt(2 * acc * runway * .60));
    if (speed < 55)
        return;
    const retrieve = (0, math_1.dist)(s, wreck) / Math.max(20, s.cap.maxSpeed * .65), spin = Math.hypot(wreck.vx, wreck.vy) * .15;
    const drive = speed / acc, coast = runway / Math.max(40, speed);
    // Log mass benefits avoid every tug piling onto a body it cannot appreciably accelerate.
    const value = Math.sqrt(mass) * speed / (35 + retrieve + drive * .4 + coast * .12 + spin);
    return { score: value / (1 + help * .4), speed, runway, goal: { x: goal.x, y: goal.y } };
}
function ballisticEstimate(wreck, goal, targetVelocity = { x: 0, y: 0 }) {
    const dir = (0, math_1.normalize)(goal.x - wreck.x, goal.y - wreck.y), vx = wreck.vx - targetVelocity.x, vy = wreck.vy - targetVelocity.y;
    const speed = vx * dir.x + vy * dir.y, flightTime = speed > 1 ? (0, math_1.dist)(wreck, goal) / speed : Infinity;
    return { speed, flightTime, miss: Number.isFinite(flightTime) ? Math.hypot(goal.x - wreck.x - vx * flightTime, goal.y - wreck.y - vy * flightTime) : Infinity };
}
function clearOfShot(s, wreck) {
    const n = (0, math_1.normalize)(s.x - wreck.x, s.y - wreck.y), side = s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1;
    const point = { x: s.x + n.x * 500 - n.y * 450 * side, y: s.y + n.y * 500 + n.x * 450 * side };
    return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(point.y - s.y, point.x - s.x), trace: 'Released wreck · stand clear / acquire next load' };
}
/** Stock policy memory stays on the tug; it can be overridden through the normal movement
 * channel. Only fresh reports select loads/targets, and explicit Push keeps its given goal. */
function planPusher(w, s, reports, mission) {
    if ((s.cap.grappleForce || 0) < 1) {
        s.pushPlan = undefined;
        return;
    }
    const fresh = reports.filter(c => w.time - c.seen < 1 && !c.neutral);
    s.salvageHistory = (s.salvageHistory || []).filter(h => h.until > w.time).slice(-24);
    let plan = s.pushPlan;
    const previous = plan ? fresh.find(c => c.id === plan.wreck) : undefined;
    if (plan?.phase === 'release' && previous && w.time - plan.began < 12)
        return clearOfShot(s, previous);
    if (plan?.phase === 'release') {
        s.pushPlan = undefined;
        plan = undefined;
    }
    let wreck = mission.target ? fresh.find(c => c.id === mission.target) : plan && previous && availableWreck(previous) ? previous : undefined;
    const enemies = fresh.filter(c => c.assessment !== 'unarmed' && c.radius > 150);
    let enemy = plan?.enemy ? enemies.find(c => c.id === plan.enemy) : undefined;
    if (!wreck && !mission.target) {
        if ((s.salvageRetry || 0) > w.time)
            return;
        s.salvageRetry = w.time + 2; // Bounded search, not every gun tick.
        let best = -Infinity;
        for (const c of fresh) {
            if (!availableWreck(c) || s.salvageHistory.some(h => h.root === c.root))
                continue;
            const peers = w.ships.filter(a => a !== s && a.team === s.team && a.pushPlan?.wreck === c.id && a.pushPlan.phase !== 'release');
            // Cooperation makes heavy loads viable, without stacking a fleet on a small scrap.
            if (peers.length >= Math.min(3, Math.max(1, Math.floor(c.radius / 500))))
                continue;
            for (const e of enemies) {
                const opportunity = salvageOpportunity(s, c, e, peers.length);
                if (!opportunity)
                    continue;
                // The same friendly team should not maneuver into another tug's ballistic corridor.
                const blocked = w.ships.some(a => a !== s && a.team === s.team && a.cap.anchored && (0, math_1.pointSegment)(a, c, opportunity.goal) < a.radius + c.radius * .35);
                if (blocked)
                    continue;
                if (opportunity.score > best) {
                    best = opportunity.score;
                    wreck = c;
                    enemy = e;
                }
            }
        }
    }
    if (!wreck) {
        s.pushPlan = undefined;
        return;
    }
    if (!enemy && !mission.point)
        enemy = enemies.filter(c => c.id !== wreck.id).sort((a, b) => {
            const aa = salvageOpportunity(s, wreck, a)?.score || 0, bb = salvageOpportunity(s, wreck, b)?.score || 0;
            return bb - aa || a.id.localeCompare(b.id);
        })[0];
    const opportunity = enemy ? salvageOpportunity(s, wreck, enemy) : undefined;
    const goal = mission.point || opportunity?.goal || plan?.goal;
    if (!goal)
        return;
    if (!plan || plan.wreck !== wreck.id) {
        plan = s.pushPlan = { wreck: wreck.id, enemy: enemy?.id, goal: { ...goal }, phase: 'approach', began: w.time, origin: { x: wreck.x, y: wreck.y },
            runway: opportunity?.runway ?? Math.max(0, (0, math_1.dist)(wreck, goal) - wreck.radius), plannedSpeed: opportunity?.speed ?? Math.min(160, s.cap.maxSpeed * .6), progressAt: w.time };
        (0, ships_1.event)(w, 'system', `${s.name}: acquiring ${wreck.name} · ${Math.round((plan.runway || 0) / 1000)} km acceleration lane`, s.team, s.id);
    }
    if (mission.point)
        plan.goal = { ...mission.point };
    else if (enemy) {
        const face = (0, fire_control_1.targetSurface)(wreck, enemy);
        const lead = Math.min(120, (0, math_1.dist)(wreck, face) / Math.max(60, plan.plannedSpeed || 100));
        plan.goal = { x: face.x + enemy.vx * lead, y: face.y + enemy.vy * lead };
    }
    // The goal already includes the observed lead; release is checked against that fixed point.
    const shot = ballisticEstimate(wreck, plan.goal);
    plan.flightTime = Number.isFinite(shot.flightTime) ? shot.flightTime : undefined;
    plan.miss = Number.isFinite(shot.miss) ? shot.miss : undefined;
    const dir = (0, math_1.normalize)(plan.goal.x - wreck.x, plan.goal.y - wreck.y), gap = (0, math_1.dist)(wreck, plan.goal) - wreck.radius;
    const tolerance = Math.max(100, wreck.radius * .3, (enemy?.radius || 0) * .06);
    // A surface is an area, not a pixel. Accept a ballistic centerline that actually crosses
    // the observed target material; do not keep pushing just to hit one arbitrary aim coordinate.
    const relative = enemy ? { x: wreck.vx - enemy.vx, y: wreck.vy - enemy.vy } : { x: wreck.vx, y: wreck.vy };
    const crosses = !mission.point && enemy && shot.speed > 1 && (0, fire_control_1.contactRayHits)(enemy, wreck, (0, math_1.normalize)(relative.x, relative.y), Math.min(60000, Math.hypot(relative.x, relative.y) * Math.min(260, shot.flightTime + 30)));
    const safeExit = Math.max(650, wreck.radius * .35);
    if ((shot.speed >= (plan.plannedSpeed || 100) * .94 && (shot.miss < tolerance || crosses) && shot.flightTime < 260) || gap < safeExit) {
        plan.phase = 'release';
        plan.began = w.time;
        s.grapple = undefined;
        s.salvageHistory.push({ root: wreck.root || wreck.id, until: w.time + Math.min(450, Math.max(150, (plan.flightTime || 0) + 70)) });
        (0, ships_1.event)(w, 'system', `${s.name}: ballistic release · ${Math.round(shot.speed)} m/s · ${Math.round(plan.flightTime || 0)} s to aim point`, s.team, s.id);
        w.metrics.wreckReleases = (w.metrics.wreckReleases || 0) + 1;
        w.metrics.fastestWreckRelease = Math.max(w.metrics.fastestWreckRelease || 0, shot.speed);
        return clearOfShot(s, wreck);
    }
    const peers = w.ships.filter(a => a.team === s.team && (a === s || a.pushPlan?.wreck === wreck.id && a.pushPlan.phase !== 'release')).sort((a, b) => a.id.localeCompare(b.id));
    const lane = (Math.max(0, peers.indexOf(s)) - (peers.length - 1) / 2) * Math.min(wreck.radius * .65, s.radius * 1.6 + 80);
    const probe = { x: wreck.x - dir.x * (wreck.radius + s.radius + 1500) - dir.y * lane, y: wreck.y - dir.y * (wreck.radius + s.radius + 1500) + dir.x * lane };
    const surface = (0, fire_control_1.targetSurface)(probe, wreck), stand = s.radius * .82 + 45;
    const point = { x: surface.x - dir.x * stand, y: surface.y - dir.y * stand };
    let waypoint = point;
    const localA = (0, math_1.rotate)(s.x - wreck.x, s.y - wreck.y, -wreck.bearing), localB = (0, math_1.rotate)(point.x - wreck.x, point.y - wreck.y, -wreck.bearing);
    const blocked = wreck.snapshot?.tiles.some(t => (0, math_1.pointSegment)(t, localA, localB) < Math.max(t.width, t.height) * .52 + s.radius * .7);
    const distance = (0, math_1.dist)(s, point);
    plan.phase = distance < Math.max(90, s.radius * .50) ? 'drive' : 'approach';
    if (blocked && distance > s.radius * 2) {
        const a = Math.atan2(s.y - wreck.y, s.x - wreck.x), b = Math.atan2(point.y - wreck.y, point.x - wreck.x), delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        const angle = a + Math.sign(delta || 1) * Math.min(.45, Math.abs(delta)), r = wreck.radius + s.radius + 260;
        waypoint = { x: wreck.x + Math.cos(angle) * r, y: wreck.y + Math.sin(angle) * r };
        plan.phase = 'approach';
    }
    if (plan.lastDistance === undefined || distance < plan.lastDistance - 20 || w.time - (plan.lastActive || -100) < 2) {
        plan.lastDistance = distance;
        plan.progressAt = w.time;
    }
    if (!mission.target && w.time - (plan.progressAt || w.time) > 60) {
        s.salvageHistory.push({ root: wreck.root || wreck.id, until: w.time + 40 });
        s.pushPlan = undefined;
        return;
    }
    const v = (0, navigation_1.arrivalVelocity)(s, waypoint);
    return { point: waypoint, velocity: (0, navigation_1.limited)({ x: v.x + wreck.vx, y: v.y + wreck.vy }, s.cap.maxSpeed), heading: plan.phase === 'drive' ? Math.atan2(dir.y, dir.x) : Math.atan2(waypoint.y - s.y, waypoint.x - s.x),
        trace: plan.phase === 'drive' ? `Accelerating ${wreck.name} · ${Math.round(shot.speed)} / ${Math.round(plan.plannedSpeed || 100)} m/s` : `Retrieving ${wreck.name} · ${Math.round(distance)} m to coupling station` };
}
/** Equal/opposite force along the actual module-to-material line conserves linear and angular
 * momentum. A finite electrical-work ceiling and propulsion reaction budget limit each tug. */
function updateGrapples(w, dt) {
    for (const s of w.ships) {
        s.grapple = undefined;
        const plan = s.pushPlan, lease = (0, permissions_1.winningIntent)(w, s, 'movement');
        if (!plan || plan.phase !== 'drive' || (lease && (lease.manual || lease.mission?.kind !== 'push')))
            continue;
        const report = (0, observation_1.contactsForShip)(w, s).find(c => c.id === plan.wreck && w.time - c.seen < .8);
        if (!report || !report.snapshot)
            continue;
        const target = w.ships.find(t => t.id === report.id && t.parts.length > 0);
        if (!target || target.cap.anchored)
            continue;
        const modules = (s.staticParts?.modules || s.parts).filter(p => p.kind === 'grapple' && p.hp > 0 && p.connected && p.supplied > .02);
        let budget = Math.min(s.cap.grappleForce || 0, s.cap.thrust * 18 * .72), applied = 0;
        for (const p of modules) {
            const local = (0, math_1.rotate)(p.x, p.y, s.angle), at = { x: s.x + local.x, y: s.y + local.y }, face = (0, fire_control_1.targetSurface)(at, report), d = (0, math_1.dist)(at, face), range = s.cap.grappleRange || 300;
            if (d > range || d < 1 || !(0, fire_control_1.mountHasLine)(s, p, face))
                continue;
            const hit = (0, tiles_1.raycastTile)(target, at, { x: face.x + (face.x - at.x) * .10, y: face.y + (face.y - at.y) * .10 });
            if (!hit)
                continue;
            const n = (0, math_1.normalize)(hit.point.x - at.x, hit.point.y - at.y), goal = (0, math_1.normalize)(plan.goal.x - report.x, plan.goal.y - report.y);
            if (n.x * goal.x + n.y * goal.y < .78)
                continue;
            if (w.ships.some(o => o !== s && o !== target && o.parts.length && (0, tiles_1.raycastTile)(o, at, hit.point)) || w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.pointSegment)(t, at, hit.point) < t.radius))
                continue;
            const ra = { x: at.x - s.x, y: at.y - s.y }, rb = { x: hit.point.x - target.x, y: hit.point.y - target.y };
            const va = { x: s.vx - s.omega * ra.y, y: s.vy + s.omega * ra.x }, vb = { x: target.vx - target.omega * rb.y, y: target.vy + target.omega * rb.x };
            const relative = (vb.x - va.x) * n.x + (vb.y - va.y) * n.y;
            if (Math.abs(relative) > 80)
                continue; // Cannot catch high-speed wrecks without matching velocity.
            const force = Math.min(budget, p.output * p.supplied, p.demand * p.supplied * 1000 / Math.max(20, Math.abs(relative))) * (0, math_1.clamp)(1 - d / range * .55, .2, 1);
            if (force <= 0)
                continue;
            const impulse = force * dt;
            s.vx -= n.x * impulse / Math.max(1, s.cap.mass);
            s.vy -= n.y * impulse / Math.max(1, s.cap.mass);
            target.vx += n.x * impulse / Math.max(1, target.cap.mass);
            target.vy += n.y * impulse / Math.max(1, target.cap.mass);
            s.omega -= (ra.x * n.y - ra.y * n.x) * impulse / Math.max(1, s.inertia);
            target.omega += (rb.x * n.y - rb.y * n.x) * impulse / Math.max(1, target.inertia);
            budget -= force;
            applied += force;
            s.grapple = { target: target.id, part: p.id, point: hit.point, force };
            plan.lastActive = w.time;
            target.lastPushedBy = { id: s.id, team: s.team, time: w.time };
            if (w.tick % 3 === 0)
                w.effects.push({ kind: 'grapple', x: at.x, y: at.y, vx: s.vx, vy: s.vy, to: { ...hit.point }, life: .16, maxLife: .16, size: 2.5, team: s.team });
        }
        if (applied > 0) {
            w.metrics.grappleSeconds = (w.metrics.grappleSeconds || 0) + dt;
            w.metrics.grappleImpulse = (w.metrics.grappleImpulse || 0) + applied * dt;
        }
    }
}

},
"core/scenarios":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAIN_SCENARIOS = exports.SCENARIOS = void 0;
exports.authoredFleets = authoredFleets;
exports.configureOperation = configureOperation;
exports.updateObjective = updateObjective;
exports.updateReinforcements = updateReinforcements;
const operation_packs_1 = require("./operation-packs");
const operations_1 = require("./operations");
const geometry_1 = require("./geometry");
const station_navigation_1 = require("./station-navigation");
const content_1 = require("./content");
const math_1 = require("./math");
const permissions_1 = require("./permissions");
const ships_1 = require("./ships");
exports.SCENARIOS = {
    ...Object.fromEntries(Object.entries(operation_packs_1.OPERATION_PACKS).map(([key, p]) => [key, p.meta])),
    endless: { number: '26', title: 'UNDER A FALLING SKY', description: 'Finite defenders. A siege without an end.', detail: 'Lastlight fortress, fixed capital escorts, a carrier, and finite fighter bays face recurring mixed waves. Later waves bring wreck drivers to weaponize the battlefield. No scripted station destruction.', count: 'ENDURANCE / ESCALATING WAVES', tactic: 'Hold the aperture, protect finite flight stock and choose which approach to defend. The wave counter reports postponement when the physical-body safety budget is reached.' },
    salvage: { number: '25', title: 'THE WEIGHT OF THE DEAD', description: 'A spent capital is still a weapon.', detail: 'Retrieve a stripped capital several kilometers behind the tugs, then use the 19 km range to accelerate and release it ballistically. The same observed-load planner works with battle-generated wrecks.', count: 'SALVAGE / KINETIC WEAPONS', tactic: 'Use Push automatically, or choose a wreck and then a destination. Engines carry the equal-and-opposite reaction; the grapple needs power and a clear short-range lane.' },
    reactorrun: { number: '24', title: 'THE LAST APERTURE', description: 'A battle moon. One guarded heart.', detail: 'An 11 km fortress with an offset containment collar, inner-defense posts, independent power plants and eight finite fighter magazines. Four bomber waves reinforce the initial strike. Navigate the protected aperture rather than sniping straight down the center.', count: 'REACTOR RUN / FINITE WAVES', tactic: 'Strike run uses observed openings and hardware. Reactor focus prefers the exposed core. Surviving defenders and outer hull are not magically deleted on success. 10× accelerates the wait without changing physics.' },
    tutorial: { number: '01', title: 'FLIGHT ACADEMY', description: 'One ship. Every system matters.', detail: 'Seven lessons. First learn at your own pace with all weapons safed; then choose when to begin live fire.', count: 'GUIDED / 2 SHIPS', tactic: 'Move, divert power, then advance to the live-fire lesson. Space pauses at any time.' },
    duel: { number: '02', title: 'THE FIRST EXCHANGE', description: 'Outmaneuver. Outlast. Outengineer.', detail: 'A matched corvette duel. Compare Engage with Orbit, break away, and watch the cost of diverting power.', count: 'DUEL / 2 SHIPS', tactic: 'Engage holds range; Orbit deliberately circles. R breaks contact on a fixed vector.' },
    damage: { number: '03', title: 'DEAD IN THE WATER', description: 'The drives are gone. The battle is not.', detail: 'Main engines start severed. Your guns, shields, and turning drives are independent. Find a useful power allocation.', count: 'DAMAGE STUDY / 2 SHIPS', tactic: 'Shift engine power into guns and shields. Possess to present the intact side; the ship cannot accelerate.' },
    skirmish: { number: '04', title: 'THE IRON LINE', description: 'Break their formation. Keep yours alive.', detail: 'A mixed fleet: beam fighters, torpedo corvettes, plasma frigates, flak screens, a scanner tender, and a capital anchor.', count: 'FLEET ACTION / 36 SHIPS', tactic: 'Use plasma to open a shield arc, then exploit it with railguns or torpedoes. Keep flak escorts with the fleet.' },
    nebula: { number: '05', title: 'VEIL OF ASH', description: 'What you cannot see can still kill you.', detail: 'Jamming, deep scanners, and two interference clouds. Keep a sensor ship alive and use asteroid shadows.', count: 'ENVIRONMENT / 28 SHIPS', tactic: 'Nominal sensor shading is not guaranteed detection. Dated silhouettes never reveal an unseen ship’s current state.' },
    collision: { number: '06', title: 'WHEN TITANS COLLIDE', description: 'Momentum is not a suggestion.', detail: 'Two drifting heavy patrol hulls. Drives disabled; weapons safed. Isolate the impact, rotation, and local structural loss.', count: 'IMPACT LAB / 2 SHIPS', tactic: 'Pause after impact, inspect systems, then restart the same seed. Shields cannot stop physical hull contact.' },
    convoy: { number: '07', title: 'THE LONG CROSSING', description: 'Bring the cargo home. Not every fight is an extermination.', detail: 'Protect Pilgrim’s physical cargo vault until it reaches the extraction beacon. Raiders try to cut off the convoy.', count: 'EXTRACTION / 12 SHIPS', tactic: 'The convoy has initial movement and escort orders. Override them freely. Losing the cargo vault—not merely the flagship label—fails the mission.' },
    relay: { number: '08', title: 'STATIC CROWN', description: 'Own the space, not the kill count.', detail: 'A neutral relay broadcasts control. Accumulate 25 uncontested seconds inside the ring before the enemy does.', count: 'AREA CONTROL / 12 SHIPS', tactic: 'An operational sensor or weapon system can contest. Empty or contested rings stop both clocks; active control drains the other side’s progress.' },
    siege: { number: '09', title: 'THE NEEDLE AND THE CATHEDRAL', description: 'One heavy hull. Several ways to crack it.', detail: 'Torpedo corvettes and plasma frigates face a shielded capital and its escorts. Coordinate an approach instead of feeding in single attackers.', count: 'ASYMMETRIC SIEGE / 9 SHIPS', tactic: 'Split their defensive coverage. Plasma drains shields; slow torpedoes need a clear route through flak. Stock AI is a baseline, not a solution.' },
    grand: { number: '10', title: 'A HUNDRED BURNING SUNS', description: 'Every light is a ship you could command.', detail: 'The 120-ship stress scenario. It is not the recommended performance or balance benchmark for ordinary play.', count: 'STRESS TEST / 120 SHIPS', tactic: 'Start with The Iron Line. This case deliberately tests scaling limits; lower speed when simulation cannot keep up.' },
    scale: { number: '11', title: 'A MEASURE OF EMPIRES', description: 'A fighter is a spark. A dreadnought is a horizon.', detail: 'Mixed-scale fleets from 90 m interceptors to 7.6 km Sovereigns. Six intermediate scales; armored capital sections and independent power networks.', count: 'MIXED SCALE / 32 SHIPS', tactic: 'Click a ship to center without changing scale. F frames the fleet; use the minimap and zoom to return from an inspection.' },
    station: { number: '12', title: 'THE WAYFARER GATE', description: 'Even this is only a small station.', detail: 'An anchored station with independent batteries faces a battleship, two frigates, and fast torpedo craft. Wide shields protect a perimeter—but not their interior.', count: 'STATION ASSAULT / 12 BODIES', tactic: 'Approach beneath a wide shield or crack an exposed power network. Anchor modules hold the station in place; their loss leaves its mass and inertia intact.' },
    ramming: { number: '13', title: 'THE PRICE OF MOMENTUM', description: 'Twelve collision courses. One fortified station.', detail: 'Fast lightweight Lancers accelerate from a 32 km stand-off before committing to the station. Their guns are safed; the station is armed. Compare with the paired torpedo run using the exact same hulls and reference costs.', count: 'RAMMING LAB / 13 BODIES', tactic: 'No ramming bonus, friendly immunity, or scripted station failure. Judge damage and cost lost—not just whether a large explosion occurs.' },
    bombing: { number: '14', title: 'THE PRICE OF DISTANCE', description: 'Same fleet. Stand-off torpedoes instead of sacrifice.', detail: 'The identical twelve Lancers, 32 km acceleration lane, and station from the ramming lab. This time the bombers fire and hold a stand-off envelope. Compare the two scenes at the same seed.', count: 'CONTROLLED COMPARISON / 13 BODIES', tactic: 'Compare reactor damage, attackers lost, and station offensive capability after equal simulation time. A single run does not establish balance.' },
    metropolis: { number: '15', title: 'THE CITY BETWEEN STARS', description: 'The station is the battlefield.', detail: 'A continuous 34 km civilian habitat surrounds a vast open nave, dock piers and a 6 km gate. Hostile forces occupy the interior. Navigate THROUGH the structure, not merely between detached districts.', count: 'SURVEYED HABITAT / 16 BODIES', tactic: 'Civic sensors share live contacts with both sides. The map remains charted if those transmitters fail, but unseen ships do not. Full-map view is always available in sandbox.' },
    reactors: { number: '16', title: 'SUNS IN THEIR CAGES', description: 'Power is a weapon—and a liability.', detail: 'Two paired cruisers: stable distributed and pulse storage against dense fusion and volatile containment. Ships begin at a useful firing separation; use the damage lab to breach a reactor deliberately.', count: 'POWER LAB / 4 CRUISERS', tactic: 'Inspect stored energy. Charge conservatively, burst for a short attack window, and watch where the energy goes when containment fails.' },
    broadside: { number: '17', title: 'THE LINE OF THUNDER', description: 'Turn the flank. Let the batteries speak.', detail: 'Parallel lines of dreadnoughts and cruisers, firing physical long-range broadside batteries. Bombers and close escorts work beneath the exchange.', count: 'CAPITAL ACTION / 18 SHIPS', tactic: 'Full contact reporting starts on for both fleets. Select a capital and choose Port or Starboard; compare a broadside with an axial fitting in the Foundry.' },
    strike: { number: '18', title: 'BENEATH THE AEGIS', description: 'The shield is a perimeter, not a promise.', detail: 'Eight breach-bomb corvettes and two escorts attack a wide-shield station. Each bomber enters, drops an inertial charge, then clears the hull while it reloads.', count: 'STRIKE RUNS / 11 SHIPS', tactic: 'Watch attack-run phase and bomb reload in the inspector. Direct Strike run orders work through the same captain API. A run can fail if defenses shoot it down.' },
    trench: { number: '19', title: 'THROUGH THE BASILICA', description: 'The station has a front door. Use it.', detail: 'Escort a cargo vessel through a real opening into Orison’s navigable nave. Interior walls block ships and shots; neutral traffic arrays broadcast contacts.', count: 'INTERIOR EXTRACTION / 13 BODIES', tactic: 'The slate outlines are a deployment survey, not live enemy health. Waypoints route through charted clear passages. Reach the marked inner dock with the physical cargo vault.' },
    shapes: { number: '20', title: 'THE SCHOOL OF EMPTY FORMS', description: 'A ship is also the space it leaves empty.', detail: 'Crescent fighters, forked torpedo craft and a hollow lattice frigate face a compact industrial patrol. Learn exposed spars, passing shots and low-mass handling before scaling up.', count: 'SHAPE STUDY / 13 SHIPS', tactic: 'Inspect the Lyra and compare mass, open area and shield coupling with the Atlas. Empty space is not HP. Ion hardware hits drain only the struck capacitor island.' },
    carrier: { number: '21', title: 'TWELVE LITTLE SUNS', description: 'Build the battlefield you brought with you.', detail: 'An interceptor carrier and screening craft face a bomber carrier with torpedo escorts. Both have finite loaded wings, physical deck power, and no replacement economy.', count: 'CARRIER ACTION / 60 IN RESERVE', tactic: 'Select an Eidolon: Auto assembles sorties; Assault and Defend choose wing duties. Hold preserves stock; Recall regroups survivors without repair or refund. Weapon allocation powers launch work. Killing decks destroys their unlaunched stock.' },
    halo: { number: '22', title: 'THE BREACH IN HEAVEN', description: 'Get past the rim. Find the fragile heart.', detail: 'A ring citadel with close-fitting shields, exposed resonators and two narrow gates faces ion support and bombers. A circular silhouette is not a solid disk.', count: 'RING SIEGE / 14 SHIPS', tactic: 'Ion fire opens a sector but is poor against armor. Bombers can release underneath it. The rim, gates and diagonal power bridges are actual material; holes stay empty after fragmentation.' },
    alienfleet: { number: '23', title: 'THE ARCHITECTURE OF WAR', description: 'Steel holds the line. Gold moves around it.', detail: 'A mobile open-frame capital, finite carrier, lattice escorts and crescent fighters face an industrial battle line. Every advantage pays in mass, power, exposed joints or limited reserves.', count: 'COMBINED ARMS / COORDINATED WINGS', tactic: 'The Seraph gives up solid citadel depth for maneuverability. Use ion escorts to open fields, capital railguns to exploit them, and the wing to pressure isolated batteries. Both sides start with full contact reporting.' },
    custom: { number: 'LAB', title: 'DESIGN TRIAL', description: 'Build. Fight. Diagnose. Repeat.', detail: 'Custom opposing fleets and repeatable seeds.', count: 'SANDBOX', tactic: 'Compare one fitting change at a time. Reference cost is shown, but campaign spending is not enforced.' }
};
const fit = (hull, count, patch = {}) => ({ blueprint: (0, content_1.blueprint)(hull, patch), count });
/** Curated operations. Redundant duels, diagnostic fixtures and stress scenes remain loadable
 * by API/replay but live under Laboratories, not another page of near-identical mission cards. */
exports.MAIN_SCENARIOS = ['breakwater', 'narrows', 'ebbandrend', 'carrier', 'tutorial', 'glassandiron', 'counterpoint', 'manyhands', 'oblique', 'secondnature', 'endless', 'salvage'];
function authoredFleets(mode) {
    const pack = (0, operation_packs_1.operationPack)(mode);
    if (pack)
        return { blue: pack.blue, red: pack.red };
    if (mode === 'salvage')
        return { blue: [{ blueprint: (0, operations_1.tugBlueprint)(), count: 2 }], red: [fit('district', 1, { name: 'The Receiver', weapon: 'shard', reactorType: 'fusion', armor: 1.2, armorLayers: 2, doctrine: 'sentry' })] };
    if (mode === 'endless')
        return { blue: [fit('umbra', 1, { name: 'Lastlight Bastion', reactorType: 'fusion', weapon: 'railgun', utility: 'carrier', wing: 'interceptor', armorLayers: 2, shieldRadius: 1.22, doctrine: 'sentry', batteryLayout: 'distributed' }), fit('seraph', 1, { name: 'Evening Star', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 1, { name: 'The Vigil', weapon: 'plasma', reactorType: 'fusion', defense: 'flak', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('eidolon', 1, { name: 'Last Reserve', weapon: 'ion', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', doctrine: 'carrier', batteryLayout: 'distributed' }), fit('lyra', 1, { name: 'Nocturne', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed' }), fit('atlas', 1, { name: 'Gate Watch', weapon: 'beam', defense: 'flak', reactorType: 'fusion' }), fit('crescent', 1, { name: 'Lantern', weapon: 'beam', engine: 1.6, doctrine: 'interceptor' })], red: [fit('regent', 1, { name: 'First Thunder', weapon: 'railgun', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('lyra', 1, { name: 'Dimming Sun', weapon: 'ion', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('atlas', 1, { name: 'Shield Breaker', weapon: 'plasma', reactorType: 'fusion' }), fit('lancer', 4, { name: 'Aperture', weapon: 'bomb', engine: 1.8, reactorType: 'pulse', doctrine: 'bomber' }), fit('crescent', 2, { name: 'Night Knife', weapon: 'shard', engine: 1.7, doctrine: 'interceptor' })] };
    if (mode === 'reactorrun')
        return { blue: [fit('needle', 4, { name: 'Aperture bomber', weapon: 'bomb', engine: 1.8, armor: 1.1, reactor: 1.4, doctrine: 'bomber' }), fit('crescent', 2, { name: 'Trench escort', weapon: 'beam', engine: 1.7, doctrine: 'interceptor' })], red: [fit('umbra', 1, { name: 'Umbra Containment', reactorType: 'volatile', weapon: 'railgun', armorLayers: 2, shieldRadius: 1.18, doctrine: 'sentry', batteryLayout: 'distributed' })] };
    if (mode === 'shapes')
        return { blue: [fit('lyra', 1, { name: 'Velvet Eclipse', weapon: 'ion', reactorType: 'fusion', utility: 'resonator', batteryLayout: 'distributed', armor: .8 }), fit('talon', 2, { name: 'Talon', weapon: 'torpedo', engine: 1.5, tileStyle: 'truss', armor: .7 }), fit('crescent', 3, { name: 'Sickle', weapon: 'shard', engine: 1.6, armor: .7, doctrine: 'interceptor' })], red: [fit('atlas', 1, { name: 'Iron Gate', weapon: 'plasma', reactorType: 'fusion' }), fit('lancer', 2, { name: 'Bolt', weapon: 'torpedo' }), fit('needle', 4, { name: 'Wisp', weapon: 'beam', engine: 1.5 })] };
    if (mode === 'carrier')
        return { blue: [fit('eidolon', 1, { name: 'Twelve Little Suns', weapon: 'ion', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', armor: .8, tileStyle: 'truss', batteryLayout: 'distributed' }), fit('lyra', 1, { name: 'Veil', weapon: 'plasma', utility: 'resonator', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('crescent', 3, { name: 'Knife', weapon: 'shard', engine: 1.5, armor: .7, doctrine: 'interceptor' })], red: [fit('eidolon', 1, { name: 'Carried Thunder', weapon: 'railgun', utility: 'carrier', wing: 'bomber', reactorType: 'fusion', armor: .85, batteryLayout: 'distributed' }), fit('bastion', 2, { name: 'Ward', defense: 'flak', weapon: 'plasma' }), fit('talon', 2, { name: 'Barb', weapon: 'torpedo', engine: 1.4 })] };
    if (mode === 'halo')
        return { blue: [fit('lyra', 2, { name: 'Siphon', weapon: 'ion', reactorType: 'fusion', utility: 'scanner', armor: .8, batteryLayout: 'distributed' }), fit('needle', 6, { name: 'Wraith', weapon: 'bomb', engine: 1.8, armor: .7, reactor: 1.4, doctrine: 'bomber' }), fit('talon', 1, { name: 'Harpoon', weapon: 'torpedo', reactorType: 'fusion' })], red: [fit('aureole', 1, { name: 'Rim of Heaven', reactorType: 'fusion', weapon: 'shard', utility: 'resonator', armorLayers: 2, shieldRadius: 1.03, batteryLayout: 'distributed', doctrine: 'sentry' }), fit('crescent', 4, { name: 'Iris Guard', weapon: 'beam', engine: 1.6, doctrine: 'interceptor' })] };
    if (mode === 'alienfleet')
        return { blue: [fit('seraph', 1, { name: 'Wind Through Gold', reactorType: 'fusion', weapon: 'railgun', armor: .75, armorMaterial: 'ceramic', engine: 1.5, tileStyle: 'truss', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('eidolon', 1, { name: 'Little Suns', utility: 'carrier', wing: 'interceptor', weapon: 'ion', reactorType: 'fusion', armor: .85, batteryLayout: 'distributed' }), fit('lyra', 2, { name: 'Eclipse', weapon: 'ion', utility: 'resonator', reactorType: 'fusion', batteryLayout: 'distributed' }), fit('talon', 2, { name: 'Thorn', weapon: 'torpedo', engine: 1.5 }), fit('crescent', 4, { name: 'Sickle', weapon: 'shard', engine: 1.7, armor: .75, doctrine: 'interceptor' })], red: [fit('dominion', 1, { name: 'Judgement', reactorType: 'fusion', weapon: 'railgun', armorLayers: 2, armorLayout: 'citadel', batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 1, { name: 'Bastion of Steel', reactorType: 'fusion', weapon: 'plasma', defense: 'flak' }), fit('atlas', 2, { name: 'Atlas', weapon: 'railgun', utility: 'repair', reactorType: 'fusion' }), fit('lancer', 3, { name: 'Arrow', weapon: 'torpedo', engine: 1.6 }), fit('needle', 6, { name: 'Wisp', weapon: 'beam', engine: 1.6, armor: .7 })] };
    if (mode === 'scale') {
        const fleet = [fit('needle', 4, { name: 'Wisp', engine: 1.7 }), fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', engine: 1.4 }), fit('atlas', 3, { name: 'Atlas', weapon: 'plasma', armorLayout: 'prow', armorLayers: 2 }), fit('regent', 3, { name: 'Regent', weapon: 'railgun', armorLayout: 'citadel', armorLayers: 2, reactorType: 'fusion' }), fit('dominion', 2, { name: 'Dominion', weapon: 'missile', armorLayout: 'spaced', armorLayers: 2, tileStyle: 'bulkheads' }), fit('sovereign', 1, { name: 'Sovereign', weapon: 'railgun', armorLayout: 'citadel', armorLayers: 3, reactorType: 'fusion', shieldRadius: 1.35, utility: 'repair' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'station')
        return { blue: [fit('dominion', 1, { name: 'Peregrine', armorLayout: 'prow', armorLayers: 3, reactorType: 'fusion', weapon: 'plasma' }), fit('atlas', 2, { name: 'Torch', weapon: 'torpedo', reactorType: 'pulse' }), fit('lancer', 8, { name: 'Moth', weapon: 'torpedo', engine: 1.8 })], red: [fit('wayfarer', 1, { name: 'Wayfarer Gate', armorLayers: 3, armorLayout: 'citadel', reactorType: 'fusion', shieldRadius: 1.6, weapon: 'railgun', defense: 'shield', doctrine: 'sentry' })] };
    if (mode === 'ramming' || mode === 'bombing')
        return { blue: [fit('lancer', 12, { name: 'Comet', armor: .6, engine: 2, reactor: 1.5, reactorType: 'pulse', weapon: 'torpedo', defense: 'pd', doctrine: 'aggressive', tileStyle: 'truss' })], red: [fit('wayfarer', 1, { name: 'Wayfarer Gate', armorLayers: 2, armorLayout: 'spaced', reactorType: 'volatile', shieldRadius: 1.5, weapon: 'railgun', defense: 'flak', doctrine: 'sentry' })] };
    if (mode === 'metropolis' || mode === 'trench')
        return {
            blue: mode === 'trench' ? [fit('tender', 1, { name: 'Pilgrim', utility: 'cargo', engine: 1.6, armor: 1.4 }), fit('atlas', 2, { name: 'Gatekeeper', weapon: 'beam', defense: 'flak' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8 })] : [fit('regent', 1, { name: 'Free Passage', weapon: 'railgun', armorLayers: 2, reactorType: 'fusion', batteryLayout: 'broadside' }), fit('atlas', 2, { name: 'Gatekeeper', weapon: 'plasma', defense: 'flak' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8 }), fit('needle', 3, { name: 'Wisp', weapon: 'beam', engine: 1.6 })],
            red: [fit('atlas', 1, { name: 'Customs', weapon: 'missile' }), fit('lancer', 2, { name: 'Patrol', weapon: 'torpedo' }), fit('needle', 2, { name: 'Toll collector', weapon: 'beam' })]
        };
    if (mode === 'broadside') {
        const fleet = [fit('sovereign', 1, { name: 'Imperator', weapon: 'railgun', reactorType: 'fusion', armorLayout: 'citadel', armorLayers: 3, shieldRadius: 1.2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('regent', 2, { name: 'Tribune', weapon: 'plasma', reactorType: 'fusion', armorLayers: 2, batteryLayout: 'broadside', doctrine: 'broadside' }), fit('lancer', 4, { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse' }), fit('atlas', 2, { name: 'Vigil', weapon: 'beam', defense: 'flak', doctrine: 'escort' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'strike')
        return { blue: [fit('lancer', 8, { name: 'Moth', weapon: 'bomb', engine: 1.8, armor: .8, reactorType: 'pulse', doctrine: 'bomber' }), fit('atlas', 2, { name: 'Ward', weapon: 'plasma', defense: 'flak', doctrine: 'artillery' })], red: [fit('wayfarer', 1, { name: 'Aegis', reactorType: 'fusion', armorLayers: 2, armorLayout: 'citadel', shieldRadius: 1.85, weapon: 'railgun', doctrine: 'sentry' })] };
    if (mode === 'reactors')
        return { blue: [fit('regent', 1, { name: 'Patient Sun', reactorType: 'stable', armorLayers: 2, weapon: 'plasma' }), fit('regent', 1, { name: 'Held Lightning', reactorType: 'pulse', armorLayers: 2, weapon: 'railgun' })], red: [fit('regent', 1, { name: 'Dense Star', reactorType: 'fusion', armorLayers: 2, weapon: 'plasma' }), fit('regent', 1, { name: 'Unquiet Heart', reactorType: 'volatile', armorLayers: 2, weapon: 'railgun' })] };
    if (mode === 'skirmish') {
        const fleet = [fit('needle', 8, { name: 'Wisp', weapon: 'beam', engine: 1.2 }), fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery', armor: .8 }), fit('cormorant', 3, { name: 'Cinder', weapon: 'plasma' }), fit('bulwark', 2, { name: 'Ward', defense: 'flak', doctrine: 'escort', utility: 'repair' }), fit('tender', 1, { name: 'Lantern', utility: 'scanner', weapon: 'missile', doctrine: 'artillery' }), fit('leviathan', 1, { name: 'Cathedral', utility: 'repair' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'nebula') {
        const fleet = [fit('needle', 6, { name: 'Wisp', weapon: 'beam' }), fit('cormorant', 3, { name: 'Veil', weapon: 'plasma', defense: 'jammer' }), fit('bulwark', 2, { name: 'Ward', defense: 'flak' }), fit('lancer', 2, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery' }), fit('tender', 1, { name: 'Lantern', utility: 'scanner', doctrine: 'artillery' })];
        return { blue: fleet, red: fleet };
    }
    if (mode === 'convoy')
        return {
            blue: [fit('tender', 1, { name: 'Pilgrim', utility: 'cargo', defense: 'shield', armor: 1.4, doctrine: 'escort' }), fit('bulwark', 2, { name: 'Gatekeeper', defense: 'flak', utility: 'repair', doctrine: 'escort' }), fit('needle', 3, { name: 'Wisp', weapon: 'beam', engine: 1.35 })],
            red: [fit('lancer', 3, { name: 'Reaver', weapon: 'torpedo', doctrine: 'aggressive', armor: .75 }), fit('needle', 2, { name: 'Ash', weapon: 'beam' }), fit('cormorant', 1, { name: 'Cinder', weapon: 'plasma' })]
        };
    if (mode === 'relay')
        return {
            blue: [fit('tender', 1, { name: 'Lantern', utility: 'scanner', weapon: 'missile' }), fit('cormorant', 2, { name: 'Cinder', weapon: 'plasma' }), fit('needle', 2, { name: 'Wisp', weapon: 'beam' })],
            red: [fit('cormorant', 2, { name: 'Veil', defense: 'jammer' }), fit('lancer', 3, { name: 'Reaver', weapon: 'torpedo' }), fit('needle', 2, { name: 'Ash', weapon: 'beam' })]
        };
    if (mode === 'siege')
        return {
            blue: [fit('lancer', 3, { name: 'Lancer', weapon: 'torpedo', doctrine: 'artillery', armor: .8, engine: 1.3 }), fit('cormorant', 2, { name: 'Cinder', weapon: 'plasma', reactor: 1.3 }), fit('bulwark', 1, { name: 'Ward', defense: 'flak', utility: 'repair' })],
            red: [fit('leviathan', 1, { name: 'Black Cathedral', armor: 1.3, reactor: 1.4, utility: 'repair', doctrine: 'sentry' }), fit('cormorant', 2, { name: 'Vigil', defense: 'flak', weapon: 'beam', doctrine: 'escort' })]
        };
    return undefined;
}
function mission(w, ship, value) {
    (0, permissions_1.issue)(w, ship.team === 0 ? 'player' : 'opponent', { type: 'mission', ships: [ship.id], mission: value, priority: 15, note: 'Scenario starting order; freely overridable' });
}
function place(s, x, y) { s.x = x; s.y = y; s.desired = { x, y }; }
function configureOperation(w) {
    (0, operations_1.configureNewOperations)(w);
    (0, operation_packs_1.configurePack)(w);
    if (w.mode === 'reactorrun') {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        w.terrain = [];
        const fortress = w.ships.find(s => s.team === 1);
        place(fortress, 0, 0);
        fortress.angle = 0;
        mission(w, fortress, { kind: 'hold' });
        const core = fortress.parts.filter(p => p.kind === 'reactor').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
        w.objective = { kind: 'reactor', title: 'BREACH THE EXPOSED CONTAINMENT CORE', point: { x: core.x, y: core.y }, radius: 300, targetRoot: fortress.root, payloadId: core.id, duration: core.maxHp, progress: [0, 0], contested: false, deadline: 360 };
        w.chart = { name: 'UMBRA / PUBLIC APPROACH SURVEY', structures: [(0, station_navigation_1.surveyStation)(fortress)], nodes: [-8500, -6300, -4300, -2300, -850].map(x => ({ x, y: 0 })), labels: [{ text: 'WESTERN TRENCH / CLEAR APPROACH', point: { x: -4600, y: 1050 } }, { text: 'EXPOSED CORE', point: { x: core.x, y: core.y + 750 } }, { text: 'UMBRA · 11 km FORTRESS', point: { x: 0, y: -6600 } }] };
        w.ships.filter(s => s.team === 0).forEach((s, i) => { place(s, -8200 - (i % 2) * 420, (Math.floor(i / 2) - 1) * 240); s.angle = 0; mission(w, s, { kind: 'strike' }); });
        for (const sign of [-1, 1]) {
            const sentry = (0, ships_1.makeShip)((0, content_1.blueprint)('needle', { name: 'Trench sentry', weapon: 'beam', reactor: 1.4, doctrine: 'sentry', defense: 'pd', armor: .8 }), `trench-${sign}`, 1, -2500, sign * 700, -sign * Math.PI / 2);
            // Disable drives through fitting output, not invulnerability. Physical impacts still move it.
            for (const p of sentry.parts)
                if (p.kind === 'engine' || p.kind === 'thruster')
                    p.output = 0;
            (0, ships_1.resolvePower)(sentry, 0);
            w.ships.push(sentry);
            mission(w, sentry, { kind: 'hold' });
        }
        w.reinforcements = { team: 0, remaining: 4, size: 4, interval: 45, next: 45, blueprint: (0, content_1.blueprint)('needle', { name: 'Aperture bomber', weapon: 'bomb', engine: 1.8, armor: 1.1, reactor: 1.4, doctrine: 'bomber' }), point: { x: -8200, y: 0 }, target: fortress.id };
        (0, ships_1.event)(w, 'system', 'Reactor run: four finite reinforcement waves. Find the physical aperture; no scripted hit, reactor failure, or hidden accuracy bonus.', 0);
    }
    if (['shapes', 'carrier', 'halo', 'alienfleet'].includes(w.mode)) {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        w.terrain = [];
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team), capital = fleet[0], sign = team === 0 ? -1 : 1;
            if (w.mode === 'halo' && team === 1) {
                place(capital, 0, 0);
                capital.angle = 0;
                mission(w, capital, { kind: 'hold' });
                fleet.slice(1).forEach((s, i) => { const a = (i + .5) * Math.PI / 2, r = capital.radius + 600; place(s, Math.cos(a) * r, Math.sin(a) * r); mission(w, s, { kind: 'escort', target: capital.id }); });
                continue;
            }
            const stand = w.mode === 'shapes' ? 1350 : w.mode === 'carrier' ? 1900 : w.mode === 'alienfleet' ? 6800 : 6500;
            const largest = Math.max(...fleet.map(s => s.radius));
            let y = -fleet.reduce((v, s) => v + s.radius * 2 + 160, 0) / 2;
            for (const s of fleet) {
                const carrier = (s.cap.hangars || 0) > 0;
                place(s, sign * (stand + s.radius + (carrier ? largest * .5 : 0)), y + s.radius + 80);
                s.angle = team === 0 ? 0 : Math.PI;
                y += s.radius * 2 + 160;
            }
        }
        (0, ships_1.event)(w, 'system', 'Hull geometry, installed hardware, finite stock. No hidden alien class bonuses. See the Foundry for mass, aperture and power tradeoffs.', 0);
    }
    if (w.mode === 'scale') {
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            let y = -11000;
            for (const s of fleet) {
                const half = content_1.HULLS[s.hull].ny * (content_1.HULLS[s.hull].cell || 7) / 2;
                y += half + 180;
                place(s, (team === 0 ? -1 : 1) * (s.radius + 1800), y);
                y += half + 180;
            }
            const middle = (Math.min(...fleet.map(s => s.y - s.radius)) + Math.max(...fleet.map(s => s.y + s.radius))) / 2;
            for (const s of fleet) {
                place(s, s.x, s.y - middle);
            }
        }
    }
    if (['station', 'ramming', 'bombing', 'strike'].includes(w.mode)) {
        const station = w.ships.find(s => s.team === 1);
        place(station, 0, 0);
        station.angle = Math.PI;
        mission(w, station, { kind: 'hold' });
        const attackers = w.ships.filter(s => s.team === 0);
        if (w.mode === 'station') {
            let y = -3800;
            for (const s of attackers) {
                place(s, -station.radius - s.radius - 1200, y);
                y += s.radius * 1.7 + 240;
            }
        }
        else if (w.mode === 'strike') {
            attackers.forEach((s, i) => { const a = Math.PI + (i - 4) * .14, r = station.radius + 3600 + (i >= 8 ? 1800 : 0); place(s, Math.cos(a) * r, Math.sin(a) * r); s.angle = a + Math.PI; if (i < 8)
                mission(w, s, { kind: 'strike' }); });
        }
        else {
            if (!w.initialConfig.visibility)
                w.visibility = 'open';
            attackers.forEach((s, i) => {
                const a = Math.PI + (i - (attackers.length - 1) / 2) * .13, r = station.radius + 32000;
                place(s, Math.cos(a) * r, Math.sin(a) * r);
                s.angle = a + Math.PI;
                if (w.mode === 'ramming') {
                    for (const p of s.parts)
                        if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                            p.cooldown = 86400;
                    (0, permissions_1.issue)(w, 'player', { type: 'power', ships: [s.id], power: { engines: .9, weapons: 0, shields: .1 } });
                }
                else
                    mission(w, s, { kind: 'engage', range: 620 });
            });
            (0, ships_1.event)(w, 'system', `Controlled comparison: identical attack fittings, ${Math.round(attackers.reduce((v, s) => v + (0, content_1.cost)(s.initial), 0)).toLocaleString()} reference credits. Only weapon safing, power allocation and starting doctrine differ.`, 0);
        }
        w.terrain = [];
    }
    if (w.mode === 'metropolis' || w.mode === 'trench') {
        if (!w.initialConfig.visibility)
            w.visibility = 'civic';
        const fortress = (0, ships_1.makeShip)((0, content_1.blueprint)('orison', { name: 'Orison Basilica', reactorType: 'fusion', armorLayers: 2, armorLayout: 'citadel', tileStyle: 'bulkheads', weapon: 'railgun', defense: 'flak', doctrine: 'sentry' }), 'orison', 1, 0, 0, 0);
        fortress.neutral = true;
        fortress.stationGroup = 'Orison';
        for (const p of fortress.parts)
            if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                p.cooldown = 86400;
        w.ships.push(fortress);
        const nodes = [-20800, -17000, -12500, -8000, 0, 10000, 14000].map(x => ({ x, y: 0 }));
        for (const x of [-11000, 0, 10500])
            for (const y of [-7000, 7000])
                nodes.push({ x, y });
        nodes.push({ x: -20500, y: -16500 }, { x: 21000, y: -16500 }, { x: 21000, y: 16500 }, { x: -20500, y: 16500 }, { x: -20500, y: 0 });
        w.chart = { name: 'ORISON CIVIC NAVIGATION / DEPLOYMENT SURVEY', structures: [(0, station_navigation_1.surveyStation)(fortress)], nodes, labels: [{ text: 'WESTERN GATE', point: { x: -17000, y: -3700 } }, { text: 'THE NAVE / CLEAR PASSAGE', point: { x: 0, y: 2200 } }, { text: 'INNER DOCKS', point: { x: 10500, y: -7900 } }, { text: 'ORISON BASILICA · 34 km', point: { x: 0, y: -14500 } }] };
        const approach = w.ships.filter(s => s.team === 0);
        let row = -2000;
        approach.forEach((s, i) => { place(s, -21500 - (i % 2) * 1400, row); s.angle = 0; row += s.radius * .8 + 400; });
        const guards = w.ships.filter(s => s.team === 1 && !s.neutral);
        guards.forEach((s, i) => { place(s, 6500 + (i % 2) * 1800, (Math.floor(i / 2) - 1) * 1200); s.angle = Math.PI; mission(w, s, { kind: 'engage', point: { x: 7000, y: 0 }, leash: 6000 }); });
        w.terrain = [];
        if (w.mode === 'trench') {
            const cargo = approach[0], vault = cargo.parts.find(p => p.kind === 'cargo');
            place(cargo, -20800, 0);
            w.objective = { kind: 'extract', title: 'DELIVER THE CARGO TO THE INNER DOCK', point: { x: 10500, y: -7000 }, radius: 600, targetRoot: cargo.root, payloadId: vault.id, duration: 1, progress: [0, 0], contested: false, deadline: 300 };
            mission(w, cargo, { kind: 'move', point: { ...w.objective.point } });
            approach.slice(1).forEach((s, i) => { place(s, -22200 - (i % 2) * 900, (Math.floor(i / 2) - 1) * 550); mission(w, s, { kind: 'escort', target: cargo.id }); });
        }
        else
            for (const s of approach)
                mission(w, s, { kind: s.initial.weapon === 'bomb' ? 'strike' : s.initial.batteryLayout === 'broadside' ? 'broadside' : 'engage' });
        // City sandbox is an active assault, not a permanent move-and-hold staging order.
        // The public route planner takes those combat intentions through the gate.
        (0, ships_1.event)(w, 'system', 'Civic arrays broadcast to both fleets. Station geometry is surveyed; live vessel tracking still depends on the selected visibility rule.', 0);
    }
    if (w.mode === 'broadside') {
        if (!w.initialConfig.visibility)
            w.visibility = 'open';
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            const capital = fleet[0];
            place(capital, -5000, (team === 0 ? -1 : 1) * 9000);
            capital.angle = 0;
            fleet.slice(1, 3).forEach((s, i) => { place(s, 4500 + i * 3800, (team === 0 ? -1 : 1) * 9000); s.angle = 0; });
            fleet.slice(3, 7).forEach((s, i) => { place(s, -1000 + i * 450, (team === 0 ? -1 : 1) * 6300); s.angle = team === 0 ? Math.PI / 2 : -Math.PI / 2; });
            fleet.slice(7).forEach((s, i) => { place(s, -6200 + i * 1900, (team === 0 ? -1 : 1) * 6500); s.angle = 0; });
        }
        w.terrain = [];
    }
    if (w.mode === 'reactors') {
        for (const team of [0, 1])
            w.ships.filter(s => s.team === team).forEach((s, i) => place(s, (team === 0 ? -1 : 1) * (s.radius + 1000), (i - .5) * 3400));
    }
    if (w.mode === 'tutorial') {
        const enemy = w.ships.find(s => s.team === 1);
        for (const ship of w.ships)
            for (const p of ship.parts)
                if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                    p.cooldown = 86400;
        mission(w, enemy, { kind: 'hold' });
        (0, ships_1.event)(w, 'system', 'Academy: all guns are safed until the live-fire lesson. Practice without a hidden timer.', 0);
    }
    if (w.mode === 'convoy') {
        const friendly = w.ships.filter(s => s.team === 0), enemy = w.ships.filter(s => s.team === 1);
        const transport = friendly[0], cargo = transport.parts.find(p => p.kind === 'cargo');
        place(transport, -1000, 0);
        friendly.slice(1).forEach((s, i) => { place(s, i < 2 ? -780 : -550, i < 2 ? (i === 0 ? -260 : 260) : (i - 3) * 250); mission(w, s, { kind: 'escort', target: transport.id }); });
        enemy.forEach((s, i) => { place(s, 400 + (i % 2) * 230, (Math.floor(i / 2) - 1) * 270); mission(w, s, { kind: 'engage', target: transport.id }); });
        w.objective = { kind: 'extract', title: 'EXTRACT PILGRIM’S CARGO', point: { x: 1300, y: 0 }, radius: 190, targetRoot: transport.root, payloadId: cargo.id, duration: 1, progress: [0, 0], contested: false, deadline: 180 };
        mission(w, transport, { kind: 'move', point: { ...w.objective.point } });
        w.terrain = [{ id: 'convoy-north', kind: 'asteroid', x: 40, y: -540, radius: 95, seed: 91 }, { id: 'convoy-south', kind: 'asteroid', x: 160, y: 520, radius: 115, seed: 37 }];
    }
    if (w.mode === 'relay') {
        w.objective = { kind: 'control', title: 'CONTROL THE RELAY', point: { x: 0, y: 0 }, radius: 300, duration: 25, progress: [0, 0], contested: false, deadline: 180 };
        for (const team of [0, 1]) {
            const fleet = w.ships.filter(s => s.team === team);
            fleet.forEach((s, i) => { place(s, team === 0 ? -650 - (i % 2) * 240 : 650 + (i % 2) * 210, (Math.floor(i / 2) - 1) * 220); mission(w, s, { kind: 'move', point: { x: team === 0 ? -140 : 140, y: (i - (fleet.length - 1) / 2) * 90 } }); });
        }
        w.terrain = [{ id: 'relay-shadow', kind: 'asteroid', x: 20, y: -510, radius: 90, seed: 12 }, { id: 'relay-cloud', kind: 'nebula', x: 480, y: 340, radius: 240, seed: 19 }];
    }
    if (w.mode === 'siege') {
        const enemy = w.ships.filter(s => s.team === 1);
        place(enemy[0], 570, 0);
        mission(w, enemy[0], { kind: 'hold' });
        enemy.slice(1).forEach((s, i) => { place(s, 250, i === 0 ? -290 : 290); mission(w, s, { kind: 'escort', target: enemy[0].id }); });
        w.terrain = [{ id: 'siege-north', kind: 'asteroid', x: 15, y: -420, radius: 100, seed: 29 }, { id: 'siege-south', kind: 'asteroid', x: -55, y: 430, radius: 115, seed: 43 }];
    }
}
function finish(w, winner, message) {
    w.ended = true;
    w.winner = winner;
    if (w.objective)
        w.objective.outcome = winner === 0 ? 'success' : 'failure';
    (0, ships_1.event)(w, 'system', message, 0);
}
function checkRendezvous(w) {
    const o = w.objective;
    // Check simultaneous presence afresh. Sisters from one split hull count once.
    const roots = new Set();
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || s.sortie || !s.parts.length)
            continue;
        if ((s.cap.generation > 1 || s.cap.stored > 1) && (0, math_1.dist)(s, o.point) < o.radius)
            roots.add(s.root);
    }
    o.arrived = roots.size;
    if (o.arrived >= o.required)
        finish(w, 0, 'Rendezvous complete. The escort group is in position.');
    else if (w.time >= o.deadline)
        finish(w, 1, 'Rendezvous missed. The escort group failed to assemble in time.');
}
function updateObjective(w) {
    const o = w.objective;
    if (!o || w.ended)
        return;
    if (o.kind === 'rendezvous')
        return checkRendezvous(w);
    if (o.kind === 'survival') {
        const body = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        o.progress[0] = w.time;
        if (!body) {
            finish(w, 1, 'Lastlight containment breached by physical damage. Surviving defenders and fortress sections remain.');
            return;
        }
        return; // Survival milestones never delete the station or end a still-running siege.
    }
    if (o.kind === 'reactor') {
        const body = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        if (!body) {
            o.progress[0] = o.duration;
            finish(w, 0, 'Containment breached. The exposed reactor was physically destroyed; surviving fortress sections remain.');
            return;
        }
        // The objective's destroyed/not-destroyed beacon is public. Partial core health is not broadcast under fog.
        if (w.visibility === 'open') {
            const part = body.parts.find(p => p.id === o.payloadId);
            o.progress[0] = o.duration - part.hp;
        }
        if (w.time >= o.deadline) {
            finish(w, 1, 'Strike window closed. The containment core survived.');
            return;
        }
    }
    else if (o.kind === 'extract') {
        // The exact physical cargo part must survive, including if its fragment separates.
        const carrier = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        if (!carrier) {
            finish(w, 1, 'Mission failed: the cargo vault was destroyed. Other surviving guns do not replace the payload.');
            return;
        }
        o.progress[0] = (0, math_1.clamp)(1 - (0, math_1.dist)(carrier, o.point) / 2300, 0, 1);
        if ((0, math_1.dist)(carrier, o.point) <= o.radius) {
            o.progress[0] = 1;
            finish(w, 0, 'Cargo extracted. Surviving enemy ships do not invalidate the rescue.');
            return;
        }
    }
    else {
        // Relay presence is a public beacon reading, not an enemy telemetry backdoor.
        const present = [0, 0];
        for (const s of w.ships)
            if ((0, math_1.dist)(s, o.point) < o.radius && (s.cap.sensors > 100 || s.cap.armed > 0) && (s.cap.generation > 1 || s.cap.stored > 1))
                present[s.team]++;
        o.contested = present[0] > 0 && present[1] > 0;
        for (const team of [0, 1]) {
            if (present[team] > 0 && present[1 - team] === 0) {
                o.progress[team] = Math.min(o.duration, o.progress[team] + math_1.DT);
                o.progress[1 - team] = Math.max(0, o.progress[1 - team] - math_1.DT * .5);
            }
            if (o.progress[team] >= o.duration - 1e-8) {
                if (team === 0 && w.afterControl) {
                    const rally = w.afterControl;
                    o.kind = 'rendezvous';
                    o.title = 'ESCORT RENDEZVOUS';
                    o.point = { ...rally.point };
                    o.radius = rally.radius;
                    o.required = rally.required;
                    o.deadline = (w.tick + Math.round(rally.seconds / math_1.DT)) * math_1.DT;
                    (0, ships_1.event)(w, 'system', `Relay secured. Assemble ${rally.required} powered ships at the rendezvous within ${rally.seconds} seconds.`, 0);
                    return checkRendezvous(w);
                }
                finish(w, team, team === 0 ? 'Relay secured: required uncontested control time reached.' : 'Relay lost: the opposing fleet completed its control window.');
                return;
            }
        }
    }
    if (w.time >= o.deadline)
        finish(w, 1, 'Operation timed out. Restart the same seed to try a different plan.');
}
/** Finite scenario reinforcement reserve, distinct from material stored in a carrier. */
function updateReinforcements(w) {
    (0, operations_1.updateSiege)(w);
    const r = w.reinforcements;
    if (!r || r.remaining <= 0 || w.time < r.next || w.ended)
        return;
    const made = [];
    for (let i = 0; i < r.size; i++) {
        const s = (0, ships_1.makeShip)(r.blueprint, `wave-${w.nextId + i + 1}`, r.team, r.point.x - (i % 2) * 420, r.point.y + (Math.floor(i / 2) - .5) * 280);
        s.name = `Aperture ${5 - r.remaining}.${i + 1}`;
        s.initial.name = s.name;
        s.home = { x: s.x, y: s.y };
        // Never instantiate overlapping reinforcements. Wait for an obstructed approach to clear.
        if ([...w.ships, ...made].some(o => o.parts.length && (0, math_1.dist)(s, o) < s.radius + o.radius + 20 && (0, geometry_1.bodyContact)(s, o)) || w.terrain.some(t => t.kind === 'asteroid' && (0, math_1.dist)(s, t) < s.radius + t.radius)) {
            r.next = w.time + 5;
            return;
        }
        made.push(s);
    }
    if (!made.length) {
        r.next = w.time + 5;
        return;
    }
    w.nextId += made.length;
    const known = w.contacts[r.team].get(r.target), target = known && w.time - known.seen < 40 ? r.target : undefined;
    for (const s of made) {
        w.ships.push(s);
        mission(w, s, { kind: 'strike', target });
        (0, permissions_1.issue)(w, r.team === 0 ? 'player' : 'opponent', { type: 'target', ships: [s.id], target, focus: 'reactors', priority: 15 });
    }
    r.remaining--;
    r.next = w.time + r.interval;
    w.metrics.waves = (w.metrics.waves || 0) + 1;
    (0, ships_1.event)(w, 'system', `Reinforcement wave ${w.metrics.waves}: ${made.length} strike craft. ${r.remaining} waves in reserve.`, r.team);
}

},
"core/ships":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyCapabilities = void 0;
exports.rebuildGrid = rebuildGrid;
exports.makeShip = makeShip;
exports.resolvePower = resolvePower;
exports.event = event;
exports.damagePart = damagePart;
exports.processBreaches = processBreaches;
exports.splitDisconnected = splitDisconnected;
exports.inScope = inScope;
exports.ownsDescendant = ownsDescendant;
exports.repairSurvivors = repairSurvivors;
const lifecycle_1 = require("./lifecycle");
var lifecycle_2 = require("./lifecycle");
Object.defineProperty(exports, "emptyCapabilities", { enumerable: true, get: function () { return lifecycle_2.emptyCapabilities; } });
const resources_1 = require("./resources");
const metabolism_1 = require("./metabolism");
const spatial_1 = require("./spatial");
const regeneration_1 = require("./regeneration");
const power_allocation_1 = require("./power-allocation");
const components_1 = require("./components");
const spatial_2 = require("./spatial");
const asteroids_1 = require("./asteroids");
const alien_hulls_1 = require("./alien-hulls");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const content_2 = require("./content");
function rebuildGrid(s) { (0, tiles_1.populateGrid)(s); s.radius = Math.max(5, ...s.parts.filter(p => p.hp > 0).map(p => Math.hypot(p.x, p.y) + Math.hypot((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)) * .5)); (0, geometry_1.rebuildHull)(s); s.powerGroups = undefined; s.staticParts = undefined; }
// Starter wings have immutable blueprints. Caching only their dry physical mass avoids
// reconstructing the same fighter once per magazine in every fitting/scenario permutation.
const carriedMassCache = new Map();
function carriedMass(wing) {
    let mass = carriedMassCache.get(wing);
    if (mass === undefined) {
        mass = makeShip((0, content_1.wingBlueprint)(wing), 'stored', 0, 0, 0).cap.mass;
        carriedMassCache.set(wing, mass);
    }
    return mass;
}
function makeShip(input, id, team, x, y, angle = 0) {
    const bp = (0, content_2.blueprint)(input.hull, input), h = content_2.HULLS[bp.hull], unit = h.cell ?? math_1.CELL, scale = unit / math_1.CELL;
    const hx = (h.nx - 1) / 2, hy = (h.ny - 1) / 2, layers = bp.armorLayers ?? 1, layout = bp.armorLayout ?? 'uniform', style = bp.tileStyle ?? 'plates';
    const material = content_2.ARMORS[bp.armorMaterial ?? 'steel'], plant = content_2.REACTORS[bp.reactorType ?? 'stable'];
    let n = 0;
    let parts = [];
    const occupied = new Set();
    for (let gx = -hx; gx <= hx; gx++) {
        const q = (gx + hx) / (2 * hx);
        let width = Math.max(1, Math.floor(hy * (q < .16 ? .54 + q * 2.5 : q > .68 ? 1 - (q - .68) * 2.55 : .96)));
        if (bp.hull === 'needle' || bp.hull === 'lancer')
            width = Math.max(1, Math.floor(hy * (1 - q * .86)));
        if (bp.hull === 'bulwark')
            width = Math.max(2, Math.floor(hy * (.70 + .28 * q)));
        if (bp.hull === 'tender')
            width = Math.max(2, Math.floor(hy * (q < .15 || q > .85 ? .58 : .94)));
        if (h.station)
            width = Math.max(2, Math.floor(hy * Math.min(1, 1.35 - Math.abs(gx / hx) * .5)));
        if (bp.hull === 'orison' || h.shape)
            width = hy;
        for (let gy = -width; gy <= width; gy++) {
            if (h.shape) {
                if ((0, alien_hulls_1.shapeContains)(h.shape, gx, gy, hx, hy))
                    occupied.add((0, math_1.key)(gx, gy));
            }
            else if (bp.hull === 'orison') {
                // A single C-shaped structural graph. The western mouth leads into a 22 km nave.
                const shell = Math.abs(gx) >= hx - 5 || Math.abs(gy) >= hy - 5;
                const gate = gx < -hx + 8 && Math.abs(gy) < 11;
                const piers = (Math.abs(gx + 18) < 3 || Math.abs(gx - 23) < 3) && Math.abs(gy) >= 17;
                if ((shell || piers) && !gate)
                    occupied.add((0, math_1.key)(gx, gy));
            }
            else
                occupied.add((0, math_1.key)(gx, gy));
        }
    }
    const depth = new Map(), queue = [];
    for (const k of occupied) {
        const [gx, gy] = k.split(',').map(Number);
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !occupied.has((0, math_1.key)(gx + dx, gy + dy)))) {
            depth.set(k, 0);
            queue.push(k);
        }
    }
    for (let i = 0; i < queue.length; i++) {
        const k = queue[i], d = depth.get(k);
        if (d > 6)
            continue;
        const [gx, gy] = k.split(',').map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = (0, math_1.key)(gx + dx, gy + dy);
            if (occupied.has(a) && !depth.has(a)) {
                depth.set(a, d + 1);
                queue.push(a);
            }
        }
    }
    for (const cell of occupied) {
        const [gx, gy] = cell.split(',').map(Number), d = depth.get(cell) ?? 99;
        if (!h.shape && layout === 'spaced' && d === 1 && Math.abs(gx) % 6 !== 0 && Math.abs(gy) % 6 !== 0)
            continue;
        let armored = d < layers;
        if (layout === 'prow')
            armored = d < (gx > hx * .5 ? layers + 2 : gx < -hx * .55 ? 1 : layers);
        if (layout === 'spaced')
            armored = d === 0 || d >= 2 && d < 2 + layers;
        if (layout === 'citadel' && Math.abs(gx) < hx * .69 && Math.abs(gy) <= hy * .4 && (Math.abs(gy) >= Math.floor(hy * .4) - 1 || Math.abs(gx) > hx * .62))
            armored = true;
        const kind = armored ? 'armor' : 'structure', v = content_2.PARTS[kind];
        const structuralMass = style === 'truss' ? .56 : style === 'bulkheads' ? 1.18 : 1, structuralHp = style === 'truss' ? .48 : style === 'bulkheads' ? 1.25 : 1;
        const wedge = scale > 1 && armored && d === 0 && gx > hx * .72 && gy !== 0 && !h.station && !h.shape;
        const hp = v.hp * Math.pow(scale, 1.35) * (armored ? bp.armor * material.hp : structuralHp) * (wedge ? .6 : 1);
        const mass = v.mass * scale * scale * (armored ? bp.armor * material.mass : structuralMass) * (wedge ? .5 : 1);
        parts.push({ id: ++n, gx, gy, x: gx * unit, y: gy * unit, width: unit, height: unit, spanX: 1, spanY: 1, shape: wedge ? 'wedge' : 'rect', wedgeSide: gy > 0 ? 1 : -1, material: armored ? bp.armorMaterial : undefined, layer: armored ? d : undefined, kind, hp, maxHp: hp, mass, demand: 0, output: 0, charge: 0, maxCharge: 0, supplied: 0, cooldown: (n % 13) / 20, sector: 0, links: [], bus: -1, connected: false });
    }
    const place = (kind, gx, gy, surface = false) => {
        const choices = parts.filter(p => p.kind === 'armor' || p.kind === 'structure');
        let p = choices[0], best = Infinity;
        for (const q of choices) {
            const score = Math.hypot(q.gx - gx, q.gy - gy) + (!surface && scale > 1 && q.kind === 'armor' && kind !== 'engine' && kind !== 'hangar' && !(0, content_2.isWeapon)(kind) ? 2 : 0);
            if (score < best) {
                best = score;
                p = q;
            }
        }
        if (!p)
            throw Error('Hull has no remaining hardware sockets');
        const v = content_2.PARTS[kind];
        p.kind = kind;
        p.shape = 'rect';
        p.layer = undefined;
        p.material = undefined;
        p.hp = p.maxHp = v.hp * Math.pow(scale, 1.35);
        p.mass = v.mass * scale * scale;
        const outputScale = Math.pow(scale, 1.25);
        p.demand = v.demand * outputScale;
        p.output = v.output * outputScale;
        p.sector = Math.abs(gy) > Math.abs(gx) * .65 ? (gy > 0 ? 1 : 3) : (gx > 0 ? 0 : 2);
        if (kind === 'reactor') {
            p.output *= bp.reactor * plant.output;
            p.mass *= plant.mass * (.7 + .3 * bp.reactor);
            p.hp = p.maxHp = p.maxHp * plant.hp;
            p.breachEnergy = 65 * plant.breach * Math.pow(scale, 1.8);
            p.breachRadius = unit * 3.8 * plant.radius;
        }
        if (kind === 'engine') {
            p.output = 550 * bp.engine * Math.sqrt(scale);
            p.mass *= bp.engine;
            p.demand *= bp.engine;
        }
        if (kind === 'thruster') {
            p.output = 140 * bp.engine * Math.sqrt(scale);
            p.demand *= bp.engine;
        }
        if (h.drive && (kind === 'engine' || kind === 'thruster')) {
            p.output *= kind === 'engine' ? h.drive.thrust : h.drive.turn;
            p.demand *= h.drive.demand;
            p.mass *= h.drive.mass;
        }
        if (kind === 'capacitor') {
            p.charge = p.maxCharge = 180 * outputScale * plant.storage;
            p.dischargeRate = 45 * outputScale * plant.discharge;
            p.mass *= plant.mass * .7 + .3;
            p.breachRadius = unit * 2.8;
            p.breachEnergy = 0;
        }
        if (kind === 'repair')
            p.charge = p.maxCharge = 220 * Math.pow(scale, 1.4);
        if (kind === 'nanoforge') {
            p.charge = p.maxCharge = 2400 * Math.pow(scale, 1.4);
            p.serviceRate = 55 * Math.sqrt(scale);
            p.serviceRange = 850 + unit * 12;
        }
        if (kind === 'shield') {
            p.mass *= 1.35;
            p.demand *= 1.3 * Math.pow((bp.shieldRadius ?? 1.08) / 1.08, 2);
            p.output = 285 * (1 + Math.hypot(hx, hy) * unit / 160) * Math.pow(scale, .65);
        }
        if (kind === 'hangar') {
            const wing = bp.wing || 'interceptor', spec = (0, content_1.deckSpecification)(bp), mass = carriedMass(wing);
            p.deck = { stock: spec.stock, capacity: spec.stock, activeLimit: spec.active, progress: 0, cycle: spec.cycle, wing, dryMass: p.mass, craftMass: mass, serial: 0 };
            p.mass += mass * spec.stock;
            p.output = 1;
        }
        if (kind === 'resonator') {
            p.demand *= 1.3;
            p.output = 1;
        }
        if ((0, content_2.isWeapon)(kind)) {
            p.weaponScale = bp.hull === 'orison' ? 8 : Math.pow(scale, 1.12);
            p.mountHeading = h.station ? Math.atan2(gy, gx) : undefined;
            p.primary = true;
        }
        return p;
    };
    // Surface sockets expose one actual face in the requested firing direction. Moving a
    // mount is a construction decision; damaged guns never teleport to a new location.
    const surface = (kind, gx, gy, heading) => {
        const dx = Math.cos(heading), dy = Math.sin(heading);
        let best, score = Infinity;
        for (const q of parts) {
            if (q.kind !== 'armor' && q.kind !== 'structure')
                continue;
            let free = true;
            for (const t of [1.2, 2.2, 3.2]) {
                if (occupied.has((0, math_1.key)(Math.round(q.gx + dx * t), Math.round(q.gy + dy * t)))) {
                    free = false;
                    break;
                }
            }
            if (!free)
                continue;
            const d = Math.hypot(q.gx - gx, q.gy - gy);
            if (d < score) {
                score = d;
                best = q;
            }
        }
        return place(kind, best?.gx ?? gx, best?.gy ?? gy, true);
    };
    const buses = [], bx = [];
    if (bp.hull === 'umbra') {
        const core = place('reactor', -3, 0, true);
        core.hp = core.maxHp = Math.max(650, core.maxHp);
        core.output *= 4;
        core.breachEnergy *= 3;
        core.breachRadius = unit * 22;
        place('capacitor', 2, 0);
        place('anchor', hx * .32, 0);
        // Independent service plants keep local perimeter guns/decks useful after a trunk cut.
        // These are ordinary reactors with the fitting's real mass and breach consequences.
        for (const side of [-1, 1])
            for (const gy of [-.32, .32]) {
                place('reactor', side * hx * .82, hy * gy);
                place('capacitor', side * hx * .82, hy * (gy + .06));
            }
        // Breachable near-core intercept posts, deliberately offset from the maintenance gate.
        for (const gy of [-.15, .15]) {
            const p = surface('flak', hx * .045, hy * gy, gy > 0 ? Math.PI / 2 : -Math.PI / 2);
            p.weaponScale = 1.6;
            p.primary = false;
            p.mountHeading = gy > 0 ? Math.PI / 2 : -Math.PI / 2;
            p.mountArc = 1.6;
        }
        for (let i = 0; i < 12; i++) {
            const a = (i + .5) / 12 * Math.PI * 2, gx = Math.cos(a) * hx * .86, gy = Math.sin(a) * hy * .86;
            buses.push(place('bus', gx, gy));
            const gun = surface(bp.weapon, gx * 1.1, gy * 1.1, a);
            gun.mountHeading = a;
            gun.mountArc = 1.12;
            const shield = place('shield', gx, gy);
            shield.sector = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
            if (i % 3 === 0) {
                place('capacitor', gx * .94, gy * .94);
                const pd = surface('flak', gx * .80, gy * .80, a + Math.PI);
                pd.weaponScale = 2.6;
                pd.primary = false;
                pd.mountArc = 1.65;
                pd.mountHeading = a + Math.PI;
            }
        }
        // Inward/outward dual-purpose batteries: exposed hardware with real arcs and power cost.
        for (let i = 0; i < 16; i++) {
            const a = (i + .5) / 16 * Math.PI * 2, inside = i % 2 === 0, heading = a + (inside ? Math.PI : 0);
            const p = surface(i % 3 === 0 ? 'flak' : 'beam', Math.cos(a) * hx * (inside ? .72 : .98), Math.sin(a) * hy * (inside ? .72 : .98), heading);
            p.weaponScale = 3.3;
            p.primary = false;
            p.mountHeading = heading;
            p.mountArc = 1.55;
            p.demand = content_2.PARTS[p.kind].demand * 3.0;
        }
        // The exposed eastern backbone has real point-defense posts covering the nave.
        for (const gx of [8, 22, 34])
            for (const side of [-1, 1]) {
                const p = surface(gx === 22 ? 'flak' : 'beam', gx, side * 2, side * Math.PI / 2);
                p.weaponScale = 2.8;
                p.primary = false;
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = 1.7;
                p.demand = content_2.PARTS[p.kind].demand * 2.8;
            }
        for (const gy of [-9, 9]) {
            const h = gy > 0 ? -Math.PI / 2 : Math.PI / 2, p = surface('beam', -hx * .72, gy, h);
            p.weaponScale = 3.2;
            p.primary = false;
            p.mountHeading = h;
            p.mountArc = 1.55;
            p.demand = content_2.PARTS.beam.demand * 3.0;
        }
        // Forward-canted plasma towers suppress the actual approach to the aperture.
        // They stand on exposed lips, cannot fire through the moon, and consume ordinary power.
        for (const gy of [-18, -11, 11, 18]) {
            const p = surface('plasma', -hx * .97, gy, Math.PI);
            p.weaponScale = 4;
            p.primary = true;
            p.mountHeading = Math.PI;
            p.mountArc = 1.7;
            p.demand = content_2.PARTS.plasma.demand * 5;
        }
    }
    else if (bp.hull === 'orison') {
        // The power trunk follows solid ring material, never an invisible wire through the nave.
        const positions = [];
        for (let i = 0; i < 5; i++)
            positions.push({ x: -hx + 10 + i * (hx * 2 - 20) / 4, y: -hy + 2 });
        positions.push({ x: hx - 2, y: -hy / 2 }, { x: hx - 2, y: 0 }, { x: hx - 2, y: hy / 2 });
        for (let i = 4; i >= 0; i--)
            positions.push({ x: -hx + 10 + i * (hx * 2 - 20) / 4, y: hy - 2 });
        const link = (a, b) => { a.links.push(b.id); b.links.push(a.id); };
        for (let i = 0; i < positions.length; i++) {
            const pos = positions[i], b = place('bus', pos.x, pos.y);
            buses.push(b);
            if (i)
                link(buses[i - 1], b);
            place('reactor', pos.x + 2, pos.y);
            place('capacitor', pos.x - 2, pos.y);
            if (i % 3 === 0)
                place('anchor', pos.x, pos.y + 1);
        }
        for (const side of [-1, 1])
            for (let i = 0; i < 9; i++) {
                const gx = -hx + 9 + i * (hx * 2 - 18) / 8;
                const outer = place(bp.weapon, gx, side * (hy - 1));
                outer.mountHeading = side * Math.PI / 2;
                outer.mountArc = .95;
                const inner = place(i % 3 === 0 ? 'flak' : bp.weapon, gx, side * (hy - 6));
                inner.mountHeading = -side * Math.PI / 2;
                inner.mountArc = 1.05;
                inner.weaponScale = i % 3 === 0 ? 2.2 : 5;
            }
        for (const side of [-1, 1])
            for (const gy of [-22, 0, 22]) {
                if (side === -1 && gy === 0)
                    continue;
                const p = place(bp.weapon, side * (hx - 1), gy);
                p.mountHeading = side === 1 ? 0 : Math.PI;
                p.mountArc = 1.1;
            }
        for (const side of [-1, 1])
            for (const gx of [-18, 23]) {
                const p = place('beam', gx, side * 17);
                p.mountHeading = -side * Math.PI / 2;
                p.weaponScale = 2;
                p.primary = false;
            }
        // Point-defense and navigation sensors are actual replaceable bays in the perimeter.
        for (let i = 0; i < positions.length; i++) {
            const q = positions[i];
            const p = place(bp.defense === 'shield' ? 'shield' : bp.defense === 'jammer' ? 'jammer' : 'flak', q.x + 4, q.y);
            if ((0, content_2.isWeapon)(p.kind)) {
                p.weaponScale = 2;
                p.primary = false;
            }
            if (i % 3 === 0) {
                place('sensor', q.x - 4, q.y);
                place('comms', q.x - 5, q.y);
            }
        }
    }
    else {
        for (let i = 0; i < h.bays; i++)
            bx.push(Math.round(-hx * .58 + i * (hx * 1.12) / Math.max(1, h.bays - 1)));
        for (let i = 0; i < bx.length; i++) {
            const px = bx[i];
            if (h.shape === 'ring') {
                const a = (i + .5) / bx.length * Math.PI * 2;
                buses.push(place('bus', Math.cos(a) * hx * .86, Math.sin(a) * hy * .86));
                place('reactor', Math.cos(a) * hx * .88, Math.sin(a) * hy * .88);
                place('capacitor', Math.cos(a + .075) * hx * .84, Math.sin(a + .075) * hy * .84);
            }
            else {
                buses.push(place('bus', px, 0));
                if (bp.redundancy && h.bays > 1)
                    buses.push(place('bus', px, 2));
                place('reactor', px, scale > 1 ? -Math.max(2, Math.floor(hy * .22)) : -1);
                place('capacitor', px, scale > 1 ? Math.max(3, Math.floor(hy * .3)) : 1);
            }
        }
        const link = (a, b) => { if (!a.links.includes(b.id))
            a.links.push(b.id); if (!b.links.includes(a.id))
            b.links.push(a.id); };
        for (let i = 0; i < buses.length; i++)
            for (let j = i + 1; j < buses.length; j++) {
                const a = buses[i], b = buses[j];
                if (a.gx === b.gx || a.gy === b.gy && Math.abs(bx.indexOf(a.gx) - bx.indexOf(b.gx)) === 1)
                    link(a, b);
            }
        for (let i = 0; i < h.engine; i++)
            place('engine', -hx + 1, Math.round((i - (h.engine - 1) / 2) * Math.max(1, hy * .9 / h.engine)));
        if (h.engine) {
            place('thruster', hx * .25, -hy * .6);
            place('thruster', hx * .25, hy * .6);
            if (h.bays > 2) {
                place('thruster', -hx * .6, -hy * .6);
                place('thruster', -hx * .6, hy * .6);
            }
        }
        else
            place('anchor', -hx * .35, 0);
        const broadside = bp.batteryLayout === 'broadside' && !h.station;
        const guns = Math.round((h.guns ?? (bp.hull === 'needle' ? 2 : h.bays * 2)) * (broadside ? 1.5 : 1) * (bp.utility === 'carrier' ? .55 : 1));
        for (let i = 0; i < guns; i++) {
            const side = i % 2 ? 1 : -1;
            if (h.shape && bp.batteryLayout === 'distributed') {
                const a = i / guns * Math.PI * 2, p = surface(bp.weapon, Math.cos(a) * hx * .9, Math.sin(a) * hy * .9, a);
                p.mountHeading = a;
                p.mountArc = 1.1;
            }
            else if (h.station) {
                const a = i / guns * Math.PI * 2;
                const p = surface(bp.weapon, Math.cos(a) * hx * .95, Math.sin(a) * hy * .95, a);
                p.mountHeading = a;
                p.mountArc = 1.1;
            }
            else if (broadside) {
                const p = surface(bp.weapon, hx * .56 - Math.floor(i / 2) * hx * 1.25 / Math.max(1, Math.ceil(guns / 2) - 1), side * hy * .78, side * Math.PI / 2);
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = .92;
            }
            else {
                const p = (h.shape || bp.weapon === 'claw') ? surface(bp.weapon, hx * .99, side * hy * .62, 0) : place(bp.weapon, hx * .68 - Math.floor(i / 2) * Math.max(3, hx * .9 / Math.max(1, guns / 2)), side * Math.max(1, hy * .38));
                if (bp.batteryLayout === 'distributed')
                    p.mountHeading = (i % 4) * Math.PI / 2;
            }
        }
        if (bp.defense === 'shield' && h.shape) {
            for (let i = 0; i < (scale > 1 ? 8 : 4); i++) {
                const a = i / (scale > 1 ? 8 : 4) * Math.PI * 2;
                const p = place('shield', Math.cos(a) * hx * .92, Math.sin(a) * hy * .92);
                p.sector = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
            }
        }
        else if (bp.defense === 'shield') {
            place('shield', hx * .43, 0);
            place('shield', -hx * .65, 0);
            if (h.bays > 1) {
                place('shield', 0, hy * .65);
                place('shield', 0, -hy * .65);
            }
        }
        else if (bp.defense !== 'none')
            for (let i = 0; i < (bp.defense === 'pd' || bp.defense === 'flak' ? Math.max(2, h.bays * 2) : Math.max(1, h.bays)); i++)
                place(bp.defense, -hx * .55 + Math.floor(i / 2) * hx / Math.max(1, h.bays), (i % 2 ? 1 : -1) * hy * .68);
        if (h.bays > 2 && bp.defense !== 'pd' && bp.defense !== 'flak') {
            place('pd', -hx * .3, hy * .6);
            place('pd', -hx * .3, -hy * .6);
        }
        if (scale > 1)
            for (let i = 0; i < Math.min(16, h.bays * 2); i++) {
                const heading = (i % 2 ? 1 : -1) * Math.PI / 2;
                const p = surface(i % 3 === 0 ? 'flak' : 'beam', -hx * .6 + Math.floor(i / 2) * hx * 1.3 / Math.max(1, h.bays - 1), (i % 2 ? 1 : -1) * hy * .92, heading);
                p.weaponScale = Math.min(3.2, Math.pow(scale, .5));
                p.demand = content_2.PARTS[p.kind].demand * Math.pow(scale, .65);
                p.mountHeading = (i % 2 ? 1 : -1) * Math.PI / 2;
                p.primary = false;
            }
    }
    if (h.shape && h.shape !== 'core' && scale > 1) {
        const count = Math.min(10, Math.max(4, h.bays));
        for (let i = 0; i < count; i++) {
            const a = (i + .5) / count * Math.PI * 2, heading = a + Math.PI;
            const p = surface(i % 3 === 0 ? 'beam' : 'flak', Math.cos(a) * hx * .64, Math.sin(a) * hy * .64, heading);
            p.primary = false;
            p.weaponScale = 1.6;
            p.mountHeading = heading;
            p.mountArc = 1.45;
            p.demand = content_2.PARTS[p.kind].demand * 1.8;
        }
    }
    // Deck ships retain a modest surface-mounted dual-purpose battery. These are ordinary
    // destructible, powered guns with modest caliber, not a carrier-class damage multiplier.
    if (bp.utility === 'carrier' && !h.station) {
        for (const side of [-1, 1])
            for (const t of [.25]) {
                const p = surface('beam', hx * t, side * hy * .90, side * Math.PI / 2);
                p.primary = true;
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = 1.75;
                p.weaponScale = Math.min(3.4, Math.sqrt(scale) * 1.25);
                p.demand = content_2.PARTS.beam.demand * Math.pow(scale, .8);
            }
    }
    // Inner and outer close-defense mounts share bounded pulse/heat behavior. Increasing hull
    // size buys coverage sites, not map-wide hitscan fighter deletion. Lost posts stay lost.
    for (const p of parts)
        if (p.kind === 'pd' || (0, content_2.isWeapon)(p.kind) && !p.primary) {
            p.closeDefense = true;
            p.defenseHeat = 0;
        }
    if (bp.utility === 'carrier') {
        for (let i = 0; i < (0, content_1.carrierBayCount)(bp); i++) {
            if (h.shape === 'carrier' || h.shape === 'core') {
                const sign = i % 2 ? 1 : -1, along = (i - .5 * ((0, content_1.carrierBayCount)(bp) - 1)) * .18;
                const p = h.shape === 'carrier' ? surface('hangar', hx * (.18 + Math.abs(along) * .3), sign * hy * .62, -sign * Math.PI / 2) : surface('hangar', hx * .45, sign * hy * .63, -sign * Math.PI / 2);
                const lane = (i - ((0, content_1.carrierBayCount)(bp) - 1) / 2) * Math.max(170, unit * 3.8);
                const spawn = h.shape === 'carrier' ? { x: hx * unit * .30, y: lane } : { x: unit * hx * (.20 + Math.floor(i / 2) * .10), y: sign * unit * hy * .30 };
                const exit = h.shape === 'carrier' ? { x: hx * unit + 250, y: lane } : { x: -unit * hx - 400, y: sign * (250 + Math.floor(i / 2) * 90) };
                p.deck.protected = true;
                p.deck.launchOffset = { x: spawn.x - p.x, y: spawn.y - p.y };
                p.deck.exitOffset = { x: exit.x - p.x, y: exit.y - p.y };
                if (h.shape === 'core')
                    p.deck.exitPath = [{ x: -unit * hx * .45, y: sign * unit * hy * .30 }, { x: -unit * hx * .60, y: sign * unit * hy * .085 }, exit].map(q => ({ x: q.x - p.x, y: q.y - p.y }));
            }
            else {
                const a = Math.PI + (i - ((0, content_1.carrierBayCount)(bp) - 1) / 2) * .65;
                place('hangar', Math.cos(a) * hx * 1.045, Math.sin(a) * hy * 1.045);
            }
        }
    }
    else if (bp.utility === 'nanoforge') {
        for (const side of [-1, 1])
            surface('nanoforge', hx * .05, side * hy * .98, side * Math.PI / 2);
    }
    else if (bp.utility === 'grapple') {
        for (const sign of [-1, 1]) {
            const p = surface('grapple', hx * .96, sign * hy * .65, 0);
            p.output = content_2.PARTS.grapple.output * Math.pow(scale, 1.5);
        }
    }
    else if (bp.utility === 'resonator') {
        for (let i = 0; i < Math.max(2, Math.min(4, h.bays)); i++) {
            const a = (i + .5) / Math.max(2, Math.min(4, h.bays)) * Math.PI * 2;
            place('resonator', Math.cos(a) * hx * .83, Math.sin(a) * hy * .83);
        }
    }
    else if (bp.utility && (0, content_1.isModulePackage)(bp.utility)) {
        // Opposite sockets make each member independently vulnerable. Use ordinary
        // placement so stores, mass, power links and neural eligibility follow the part.
        const [port, starboard] = content_1.MODULE_PACKAGES[bp.utility].modules;
        place(port, -hx * .27, -hy * .48);
        place(starboard, -hx * .27, hy * .48);
    }
    else if (bp.utility && bp.utility !== 'standard')
        for (let i = 0; i < (bp.utility === 'cargo' ? 1 : Math.max(1, Math.ceil(h.bays / 2))); i++)
            place(bp.utility, -hx * .27 + i * 3, hy * .48);
    place('sensor', hx * .25, -hy * .35);
    place('comms', -hx * .18, -hy * .5);
    if (scale > 1) {
        place('sensor', -hx * .5, hy * .35);
        place('comms', hx * .4, hy * .4);
    }
    if (h.anatomy) {
        const brain = place('brain', hx * h.anatomy.brain.x, hy * h.anatomy.brain.y);
        brain.controlSource = true;
        // Tissue conducts a separate control graph. Power still follows real routed buses.
        // Metabolic reserves and healing biomass are finite module state, not faction auras.
        const repairs = parts.filter(p => p.kind === 'repair');
        for (const p of parts) {
            p.controlConductor = true;
            p.controlRequired = !p.controlSource;
            if (p.kind === 'reactor') {
                p.breachEnergy = (p.breachEnergy || 0) * .035;
                p.breachRadius = unit * 2;
                p.organ = 'Metabolic heart';
            }
            if (p.kind === 'capacitor')
                p.organ = 'Nutrient capacitor';
            if (p.kind === 'engine' || p.kind === 'thruster')
                p.organ = 'Contractile drive';
            if (p.kind === 'sensor' || p.kind === 'scanner')
                p.organ = 'Sensory crown';
            if (p.kind === 'repair') {
                p.charge = p.maxCharge = h.anatomy.biomass / Math.max(1, repairs.length);
                p.repairMultiplier = h.anatomy.repairMultiplier;
                p.organ = 'Mending gland';
                p.dryMass = p.mass;
                p.biomassDensity = .12;
                p.mass += p.charge * p.biomassDensity;
            }
            if ((0, content_2.isWeapon)(p.kind) && !p.primary) {
                p.kind = 'spore';
                p.weaponScale = Math.min(1.8, p.weaponScale || 1);
                p.closeDefense = false;
            }
            if (p.kind === 'brain')
                p.organ = 'Ganglion brain';
        }
    }
    const link = (a, b) => { if (!a.links.includes(b.id))
        a.links.push(b.id); if (!b.links.includes(a.id))
        b.links.push(a.id); };
    for (const p of parts) {
        if (p.kind === 'armor' || p.kind === 'structure' || p.kind === 'bus')
            continue;
        const b = buses.reduce((a, b) => Math.hypot(p.gx - a.gx, p.gy - a.gy) < Math.hypot(p.gx - b.gx, p.gy - b.gy) ? a : b);
        p.bus = b.id;
        link(p, b);
    }
    if (h.shape)
        (0, alien_hulls_1.routeMaterialPower)(parts, unit, bp.redundancy);
    parts = (0, tiles_1.mergeMundane)(parts, unit, style);
    const mass = parts.reduce((v, p) => v + p.mass, 0);
    const s = { id, root: id, compound: bp.hull === 'orison' || !!h.shape, name: bp.name, hull: bp.hull, team, x, y, vx: 0, vy: 0, angle, omega: 0, parts, grid: new Map(), cellSize: unit, offsetX: 0, offsetY: 0, radius: 0, collisionHull: [], inertia: 1, collisionGraceUntil: 0, navigation: { phase: 'Standing by', brakingDistance: 0 }, originalMass: mass, originalParts: parts.length, cap: (0, lifecycle_1.emptyCapabilities)(), shields: [0, 0, 0, 0], flash: [0, 0, 0, 0], power: { ...content_2.DEFAULT_POWER }, doctrine: bp.doctrine, intents: [], currentMission: { kind: 'engage' }, activeBy: { movement: 'captain', power: 'captain', targeting: 'captain', doctrine: 'captain' }, trace: 'Awaiting contact', desired: { x, y }, desiredAngle: angle, throttle: 0, dirty: false, revision: 0, hitFlash: 0, initial: bp, damageDealt: 0, damageTaken: 0, captainMemory: null, home: { x, y } };
    if (h.anatomy) {
        for (const p of s.parts) {
            p.passiveRepair = p.maxHp * metabolism_1.REGENERATION.passiveFraction;
            if (p.kind === 'repair') {
                const rate = 7 * (p.repairMultiplier || 1) * Math.sqrt(scale) * metabolism_1.REGENERATION.workMultiplier;
                p.regenCapacity = rate * metabolism_1.REGENERATION.reserveSeconds;
                p.regenCharge = p.regenCapacity;
                p.regenRecharge = p.regenCapacity / metabolism_1.REGENERATION.rechargeSeconds;
            }
        }
    }
    rebuildGrid(s);
    if (h.anatomy)
        (0, regeneration_1.initializeMorphology)(s);
    resolvePower(s, 0);
    s.shields = s.cap.shieldMax.slice();
    return s;
}
/** Power topology is cached until a module/link changes. Storage obeys finite energy and discharge rate. */
function resolvePower(s, dt) {
    if (!Number.isFinite(dt) || dt < 0)
        throw Error('Power interval must be finite and nonnegative');
    let cache = s.staticParts;
    if (!cache || cache.revision !== s.revision || cache.alive.length !== s.parts.length || cache.modules.some(p => p.hp <= 0)) {
        const alive = s.parts.filter(p => p.hp > 0), modules = alive.filter(p => p.kind !== 'armor' && p.kind !== 'structure');
        let mass = 0, integrity = 0;
        for (const p of alive) {
            mass += p.mass;
            integrity += p.mass * p.hp / p.maxHp;
        }
        let envelopeArea = 0;
        for (let i = 0; i < s.collisionHull.length; i++) {
            const a = s.collisionHull[i], b = s.collisionHull[(i + 1) % s.collisionHull.length];
            envelopeArea += a.x * b.y - a.y * b.x;
        }
        const openness = (0, math_1.clamp)(1 - alive.reduce((v, p) => v + (0, tiles_1.tileWidth)(p) * (0, tiles_1.tileHeight)(p) * (p.shape === 'wedge' ? .5 : 1), 0) / Math.max(1, Math.abs(envelopeArea) / 2), 0, 1);
        cache = s.staticParts = { revision: s.revision, alive, modules, mass, integrity: integrity / Math.max(1, s.originalMass), openness };
    }
    const { alive, modules } = cache, cap = (0, lifecycle_1.emptyCapabilities)(), scale = (s.cellSize ?? math_1.CELL) / math_1.CELL;
    cap.mass = cache.mass;
    cap.integrity = cache.integrity;
    cap.sections = alive.length;
    cap.discharge = 0;
    cap.hangars = 0;
    cap.reserveCraft = 0;
    cap.launchReady = 0;
    cap.shieldCoupling = 0;
    cap.openness = cache.openness;
    if (!s.powerGroups || s.powerGroups.some(g => g.some(p => p.hp <= 0))) {
        const nodes = new Map(modules.map(p => [p.id, p])), seen = new Set();
        s.powerGroups = [];
        for (const start of modules) {
            if (seen.has(start.id))
                continue;
            const group = [], stack = [start];
            seen.add(start.id);
            while (stack.length) {
                const p = stack.pop();
                group.push(p);
                for (const id of p.links) {
                    const q = nodes.get(id);
                    if (q && !seen.has(id)) {
                        seen.add(id);
                        stack.push(q);
                    }
                }
            }
            s.powerGroups.push(group);
        }
    }
    (0, components_1.resolveControl)(s, dt);
    for (const p of modules) {
        p.supplied = 0;
        p.connected = false;
    }
    const shares = s.power, denom = Math.max(.001, shares.engines + shares.weapons + shares.shields), chargeMode = shares.mode === 'charge', burst = shares.mode === 'burst' ? 1.65 : 1;
    for (const group of s.powerGroups) {
        const generation = group.reduce((v, p) => v + (p.kind === 'reactor' && (0, components_1.systemEnabled)(p) ? p.output * (0, math_1.clamp)(p.hp / p.maxHp, .15, 1) : 0), 0), caps = group.filter(p => p.kind === 'capacitor');
        const activeLoad = (p) => p.kind !== 'hangar' || (p.deck?.stock || 0) > 0;
        const charge = caps.reduce((v, p) => v + p.charge, 0), demand = group.reduce((v, p) => v + (activeLoad(p) ? p.demand * burst : 0), 0);
        const discharge = dt > 0 && !chargeMode ? Math.min(Math.max(0, demand - generation), (0, resources_1.dischargePower)(caps, dt)) : 0;
        const supply = chargeMode ? generation * .32 : generation + discharge;
        if (supply > 0) {
            cap.networks++;
            for (const p of group)
                p.connected = (0, components_1.systemEnabled)(p);
        }
        const operational = group.filter(components_1.systemEnabled);
        const groups = { engines: operational.filter(p => p.kind === 'engine' || p.kind === 'thruster'), weapons: operational.filter(p => ((0, content_2.isWeapon)(p.kind) || p.kind === 'pd' || p.kind === 'hangar' || p.kind === 'grapple') && activeLoad(p)), shields: operational.filter(p => p.kind === 'shield') };
        // Brains are life-support loads, paid before discretionary buses. A nominal
        // power path without actual energy cannot keep the control graph operational.
        const brains = operational.filter(p => p.controlSource), brainDemand = brains.reduce((v, p) => v + p.demand, 0), brainBudget = Math.min(supply, brainDemand);
        for (const p of brains)
            p.supplied = brainDemand ? brainBudget / brainDemand : 0;
        const afterBrain = Math.max(0, supply - brainBudget);
        const utility = operational.filter(p => !p.controlSource && ['sensor', 'comms', 'jammer', 'scanner', 'repair', 'resonator', 'nanoforge', 'firecontrol', 'heatsink', 'relay'].includes(p.kind)), utilityDemand = utility.reduce((v, p) => v + p.demand, 0);
        const utilityBudget = Math.min(afterBrain * .20, utilityDemand);
        let used = brainBudget + utilityBudget;
        for (const p of utility)
            p.supplied = utilityDemand ? utilityBudget / utilityDemand : 0;
        const available = Math.max(0, afterBrain - utilityBudget);
        const delivered = (0, power_allocation_1.allocatePower)(available, { engines: groups.engines.reduce((n, p) => n + p.demand * burst, 0), weapons: groups.weapons.reduce((n, p) => n + p.demand * burst, 0), shields: groups.shields.reduce((n, p) => n + p.demand * burst, 0) }, shares);
        for (const category of ['engines', 'weapons', 'shields']) {
            const list = groups[category], requested = list.reduce((v, p) => v + p.demand, 0), provided = delivered[category];
            used += provided;
            for (const p of list)
                p.supplied = requested ? provided / requested : 0;
        }
        const resonance = Math.min(1, group.filter(p => p.kind === 'resonator').reduce((v, p) => v + p.supplied * (p.hp / p.maxHp), 0));
        for (const p of group)
            if (p.kind === 'shield')
                p.shieldBoost = 1 + .5 * resonance;
        const control = Math.min(.75, group.filter(p => p.kind === 'firecontrol').reduce((n, p) => n + p.supplied * (p.hp / p.maxHp) * content_2.PARTS.firecontrol.output, 0));
        const cooling = Math.min(1.2, group.filter(p => p.kind === 'heatsink').reduce((n, p) => n + p.supplied * (p.hp / p.maxHp) * content_2.PARTS.heatsink.output, 0));
        for (const p of group) {
            p.fireControl = 1 + control;
            p.coolingMultiplier = 1 + cooling;
        }
        cap.fireControl = Math.max(cap.fireControl || 1, 1 + control);
        cap.cooling = Math.max(cap.cooling || 1, 1 + cooling);
        const net = generation - used;
        if (dt > 0) {
            if (net >= 0) {
                let spare = net * dt;
                for (const p of caps) {
                    const n = Math.min(spare, p.maxCharge - p.charge);
                    p.charge += n;
                    spare -= n;
                }
            }
            else {
                (0, resources_1.drawCapacitors)(caps, -net * dt, dt);
            }
        }
        cap.generation += generation;
        cap.powerUse += used;
        cap.stored += caps.reduce((v, p) => v + p.charge, 0);
        cap.discharge += Math.max(0, used - generation);
    }
    cap.anchored = modules.some(p => p.kind === 'anchor');
    cap.tracking = 0;
    if (alive.some(p => p.controlRequired)) {
        cap.brains = modules.filter(p => p.controlSource && p.connected && p.supplied >= .999).length;
        cap.controlledFraction = alive.filter(p => p.controlRequired && p.controlled).length / Math.max(1, alive.filter(p => p.controlRequired).length);
    }
    for (const p of modules) {
        const health = (0, math_1.clamp)(p.hp / p.maxHp, .1, 1), f = p.supplied * health;
        if ((0, content_2.isWeapon)(p.kind)) {
            cap.weapons++;
            if (p.connected)
                cap.armed++;
            cap.firepower += f * (p.weaponScale ?? 1);
            cap.sensors = Math.max(cap.sensors, (650 + s.radius) * Math.sqrt(Math.min(1, f)));
            cap.tracking = Math.max(cap.tracking, .25 * Math.min(f, 1));
            continue;
        }
        switch (p.kind) {
            case 'nanoforge':
                if (p.connected) {
                    cap.serviceRate = (cap.serviceRate || 0) + (p.charge > 0 ? (p.serviceRate || 0) * f : 0);
                    cap.serviceStock = (cap.serviceStock || 0) + p.charge;
                    cap.serviceRange = Math.max(cap.serviceRange || 0, p.serviceRange || 0);
                }
                break;
            case 'relay':
                cap.relay = Math.max(cap.relay || 0, f);
                cap.comms = Math.max(cap.comms, (14000 + s.radius * 18) * f);
                break;
            case 'grapple':
                cap.grappleForce = (cap.grappleForce || 0) + p.output * f;
                cap.grappleRange = Math.max(cap.grappleRange || 0, (s.cellSize || 7) * 8 + 200);
                break;
            case 'engine':
                cap.thrust += p.output * f;
                cap.engines++;
                break;
            case 'thruster':
                cap.turn += p.output * f / Math.max(1, cap.mass) * .22 / Math.sqrt(scale);
                break;
            case 'sensor':
                cap.sensors = Math.max(cap.sensors, (1900 + s.radius * 6.5) * Math.sqrt(f));
                cap.tracking = Math.max(cap.tracking, Math.min(1, f));
                break;
            case 'comms':
                cap.comms = Math.max(cap.comms, (6000 + s.radius * 12) * f);
                break;
            case 'jammer':
                cap.jammer += f;
                break;
            case 'scanner':
                cap.scanBoost = Math.max(cap.scanBoost, f);
                cap.sensors = Math.max(cap.sensors, (3000 + s.radius * 8.5) * Math.sqrt(f));
                cap.tracking = Math.max(cap.tracking, Math.min(1, f) * 1.2);
                break;
            case 'repair': {
                const living = p.regenCapacity !== undefined, rate = 7 * f * Math.sqrt(scale) * (p.repairMultiplier || 1);
                cap.repairRate += living ? rate * metabolism_1.REGENERATION.workMultiplier : p.charge > 0 ? rate : 0;
                cap.repairStock += p.charge;
                if (living && p.connected) {
                    cap.burstRepairRate = (cap.burstRepairRate || 0) + rate * metabolism_1.REGENERATION.workMultiplier;
                    cap.regenCharge = (cap.regenCharge || 0) + (p.regenCharge || 0);
                    cap.regenCapacity = (cap.regenCapacity || 0) + (p.regenCapacity || 0);
                    cap.regenRecharge = (cap.regenRecharge || 0) + (p.regenRecharge || 0) * f;
                }
                break;
            }
            case 'hangar':
                cap.hangars++;
                cap.reserveCraft += p.deck?.stock || 0;
                if (p.connected && p.supplied > .05 && p.deck?.stock)
                    cap.launchReady++;
                break;
            case 'shield':
                if (p.connected && p.supplied > .01) {
                    const expansion = (s.initial.shieldRadius ?? 1.08) / 1.08;
                    const coupling = (0, math_1.clamp)(.50 + 1.15 * Math.pow(Math.hypot(p.x, p.y) / Math.max(1, s.radius * (s.initial.shieldRadius || 1.08)), 1.5), .50, 1.50), boost = p.shieldBoost || 1;
                    cap.shieldMax[p.sector] += (p.output || 95 * (1 + s.radius / 160) * Math.pow(scale, .65)) * health * Math.pow(expansion, 1.2) * coupling * boost;
                    cap.shieldRegen[p.sector] += 25 * f * Math.pow(scale, .8) * coupling * boost / Math.pow(expansion, 1.2);
                    cap.shieldCoupling = Math.max(cap.shieldCoupling || 0, coupling);
                }
                break;
        }
    }
    if (s.morphology) {
        cap.passiveRepairRate = cap.brains ? alive.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) ? (p.passiveRepair || 0) * Math.sqrt(p.hp / p.maxHp) : 0), 0) : 0;
        cap.repairRate += cap.passiveRepairRate;
        const present = new Set(alive.map(p => p.anatomySlot));
        cap.missingTissue = s.morphology.slots.filter(q => !q.part.controlSource && !present.has(q.part.id)).length;
        cap.regrowthMass = modules.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) && p.connected && p.supplied > .01 ? (p.biomassDensity || 0) * p.charge : 0), 0);
    }
    cap.acceleration = cap.anchored ? 0 : cap.thrust / Math.max(1, cap.mass) * 18;
    cap.maxSpeed = cap.anchored ? 0 : (0, math_1.clamp)((65 + Math.sqrt(Math.max(0, cap.acceleration)) * 58) / Math.pow(scale, .65), 8, 1500);
    if (cap.anchored)
        cap.turn = 0;
    cap.shieldRadius = s.radius * (s.initial.shieldRadius ?? 1.08);
    s.cap = cap;
    if (s.regeneration && cap.brains === 0) {
        s.regeneration.active = false;
        s.regeneration.phase = 'inert';
        s.regeneration.reason = 'No powered brain; living systems are inert';
        s.regeneration.passiveRate = 0;
        s.regeneration.burstRate = 0;
        s.regeneration.rechargeRate = 0;
    }
    for (let i = 0; i < 4; i++) {
        if (s.shieldDisruption) {
            s.shieldDisruption[i] = Math.max(0, s.shieldDisruption[i] - dt);
            if (s.shieldDisruption[i] > 0)
                cap.shieldRegen[i] *= .25;
        }
        s.shields[i] = Math.min(cap.shieldMax[i], s.shields[i] + cap.shieldRegen[i] * dt);
        s.flash[i] = Math.max(0, s.flash[i] - dt * 2.5);
    }
}
function event(w, kind, text, team, ship, actor) {
    w.events.push({ seq: ++w.eventSeq, tick: w.tick, time: w.time, kind, text, team, ship, actor });
    if (w.events.length > 500)
        w.events.splice(0, w.events.length - 500);
}
function damagePart(w, s, p, amount, source) {
    if (p.hp <= 0 || amount <= 0 || !Number.isFinite(amount))
        return;
    const dealt = Math.min(p.hp, amount);
    p.hp = Math.max(0, p.hp - amount);
    s.damageTaken += dealt;
    if (dealt > 0)
        s.lastHullDamage = w.time;
    if (source) {
        source.damageDealt += dealt;
        const stats = source.combat ?? (source.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
        stats.hullDamage += dealt;
    }
    s.hitFlash = .35;
    s.revision++;
    if (p.hp > 0)
        return;
    s.dirty = true;
    s.powerGroups = undefined;
    w.metrics.partsLost++;
    if (p.deck) {
        w.metrics.reserveLost = (w.metrics.reserveLost || 0) + p.deck.stock;
        p.deck.stock = 0;
        p.mass = p.deck.dryMass;
    }
    if (!['armor', 'structure'].includes(p.kind))
        event(w, 'damage', `${s.name}: ${content_2.PARTS[p.kind].label} lost`, s.team, s.id);
    const v = (0, math_1.rotate)(p.x, p.y, s.angle), pos = { x: s.x + v.x, y: s.y + v.y };
    w.effects.push({ kind: p.controlConductor ? 'blood' : 'spark', ...pos, vx: s.vx, vy: s.vy, life: .45, maxLife: .45, size: Math.max(9, (s.cellSize ?? math_1.CELL) * 1.3), team: s.team });
    if (p.kind === 'reactor' || p.kind === 'capacitor' && p.charge > 1) {
        const energy = p.kind === 'reactor' ? (p.breachEnergy ?? 65) * 7 : p.charge * .45;
        (w.breachQueue ?? (w.breachQueue = [])).push({ owner: s.id, source: source?.id, ...pos, energy, radius: p.breachRadius ?? math_1.CELL * 3.8 });
        p.charge = 0;
    }
}
/** Explicit queue prevents recursive explosions or duplicate stored-energy detonation.
 * The budget is shared across impacted pieces, never multiplied by the number of nearby ships. */
function processBreaches(w, limit = 32) {
    const queue = w.breachQueue ?? (w.breachQueue = []);
    for (let count = 0; queue.length && count < limit; count++) {
        const blast = queue.shift(), source = w.ships.find(s => s.id === blast.source), owner = w.ships.find(s => s.id === blast.owner);
        const candidates = [];
        for (const ship of (0, spatial_2.queryBodies)(w, blast.x, blast.y, blast.radius)) {
            if (Math.hypot(ship.x - blast.x, ship.y - blast.y) > ship.radius + blast.radius)
                continue;
            const local = (0, math_1.rotate)(blast.x - ship.x, blast.y - ship.y, -ship.angle);
            for (const part of ship.parts) {
                if (part.hp <= 0)
                    continue;
                const d = Math.max(0, Math.hypot(part.x - local.x, part.y - local.y) - Math.min((0, tiles_1.tileWidth)(part), (0, tiles_1.tileHeight)(part)) * .35);
                if (d < blast.radius)
                    candidates.push({ ship, part, distance: d, weight: (1 - d / blast.radius) ** 2 * Math.sqrt((0, tiles_1.tileWidth)(part) * (0, tiles_1.tileHeight)(part)) / math_1.CELL });
            }
        }
        const rocks = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && Math.hypot(t.x - blast.x, t.y - blast.y) < t.radius + blast.radius);
        for (const t of rocks) {
            const ship = (0, asteroids_1.rockBody)(w, t), d = Math.max(0, Math.hypot(t.x - blast.x, t.y - blast.y) - t.radius * .75);
            if (d < blast.radius)
                candidates.push({ ship, part: ship.parts[0], distance: d, weight: (1 - d / blast.radius) ** 2 * t.radius * 2 / math_1.CELL });
        }
        const total = candidates.reduce((n, c) => n + c.weight, 0);
        let remaining = blast.energy;
        // Surface-to-interior ordering makes destruction reproducible. Surplus is dissipated, not teleported.
        candidates.sort((a, b) => a.distance - b.distance || a.ship.id.localeCompare(b.ship.id) || a.part.id - b.part.id);
        for (const c of candidates) {
            const share = Math.min(remaining, blast.energy * c.weight / Math.max(.001, total));
            remaining -= share;
            damagePart(w, c.ship, c.part, share, source);
        }
        for (const t of rocks) {
            const c = candidates.find(c => c.ship.id === t.id);
            if (c) {
                w.metrics.rockDamage = (w.metrics.rockDamage || 0) + Math.max(0, (t.hp ?? 0) - c.part.hp);
                (0, asteroids_1.saveRock)(t, c.ship);
            }
        }
        w.effects.push({ kind: 'breach', x: blast.x, y: blast.y, vx: 0, vy: 0, life: 2.6, maxLife: 2.6, size: blast.radius, team: owner?.team ?? 0, strength: Math.min(1, blast.energy / 8000) });
        if (owner)
            event(w, 'damage', `${owner.name}: containment breach`, owner.team, owner.id);
    }
}
function splitDisconnected(w, s) {
    if (!s.dirty)
        return;
    s.dirty = false;
    s.parts = s.parts.filter(p => p.hp > 0);
    rebuildGrid(s);
    const partMap = new Map(s.parts.map(p => [p.id, p]));
    const seen = new Set();
    const components = [];
    for (const start of s.parts) {
        if (seen.has(start.id))
            continue;
        const group = [], stack = [start];
        seen.add(start.id);
        while (stack.length) {
            const p = stack.pop();
            group.push(p);
            for (const neighbor of s.structuralGraph?.get(p.id) || []) {
                const n = partMap.get(neighbor);
                if (n && !seen.has(n.id)) {
                    seen.add(n.id);
                    stack.push(n);
                }
            }
        }
        components.push(group);
    }
    if (components.length < 2)
        return;
    components.sort((a, b) => b.reduce((v, p) => v + p.mass, 0) - a.reduce((v, p) => v + p.mass, 0));
    const shieldBefore = s.shields.slice();
    const pieces = [s];
    const all = components.slice();
    s.parts = components[0];
    rebuildGrid(s);
    s.revision++;
    for (const group of all.slice(1)) {
        if (group.length < 3 && group.every(p => ['armor', 'structure'].includes(p.kind)) && group.reduce((m, p) => m + p.mass, 0) < 1000) {
            for (const p of group) {
                const v = (0, math_1.rotate)(p.x, p.y, s.angle);
                w.effects.push({ kind: 'debris', x: s.x + v.x, y: s.y + v.y, vx: s.vx + v.x * .15, vy: s.vy + v.y * .15, life: 12, maxLife: 12, size: math_1.CELL * .5, team: s.team, angle: s.angle });
            }
            continue;
        }
        const mass = group.reduce((v, p) => v + p.mass, 0);
        const cx = group.reduce((v, p) => v + p.x * p.mass, 0) / mass, cy = group.reduce((v, p) => v + p.y * p.mass, 0) / mass;
        const v = (0, math_1.rotate)(cx, cy, s.angle);
        const id = `${s.root}-f${++w.nextId}`;
        const fragment = (0, lifecycle_1.fragmentBody)(s, group, { id, x: s.x + v.x, y: s.y + v.y, vx: s.vx - s.omega * v.y, vy: s.vy + s.omega * v.x, offsetX: s.offsetX + cx, offsetY: s.offsetY + cy, mass, time: w.time });
        for (const p of group) {
            p.x -= cx;
            p.y -= cy;
        }
        if (fragment.morphology && group.some(p => p.controlSource))
            fragment.originalMass = fragment.morphology.originalMass;
        fragment.collisionGraceUntil = w.time + .8;
        fragment.desiredVelocity = undefined;
        fragment.navigation = { phase: 'Reassessing separated section', brakingDistance: 0 };
        s.collisionGraceUntil = w.time + .8;
        rebuildGrid(fragment);
        resolvePower(fragment, 0);
        w.ships.push(fragment);
        pieces.push(fragment);
        for (const a of w.actors)
            if (Array.isArray(a.scope) && a.scope.includes(s.id))
                a.scope.push(id);
        w.metrics.splits++;
        event(w, 'split', `${s.name}: ${group.length}-section fragment separated`, s.team, s.id);
    }
    resolvePower(s, 0);
    for (let i = 0; i < 4; i++) {
        const capacity = pieces.reduce((sum, piece) => sum + piece.cap.shieldMax[i], 0);
        const available = Math.min(shieldBefore[i], capacity);
        for (const piece of pieces)
            piece.shields[i] = capacity ? available * piece.cap.shieldMax[i] / capacity : 0;
    }
}
function inScope(a, s) { return !s.neutral && a.team === s.team && (a.scope === 'all' || a.scope.includes(s.id) || a.scope.includes(s.root)); }
function ownsDescendant(w, actor) {
    let a = actor;
    const seen = new Set();
    while (a) {
        if (!a.enabled || a.expires <= w.time || seen.has(a.id))
            return false;
        seen.add(a.id);
        if (!a.parent)
            return true;
        a = w.actors.find(x => x.id === a.parent);
        if (!a)
            return false;
    }
    return false;
}
/** Passive mending, rechargeable catalytic work, and finite fabrication substrate are distinct. */
/** Mechanical fabricators mend only; morphology-equipped glands can also build new material. */
function repairSurvivors(w, s, dt) {
    if (s.dirty)
        resolvePower(s, 0);
    const structural = (0, regeneration_1.repairAndRegrow)(w, s, dt);
    if (structural) {
        rebuildGrid(s);
        resolvePower(s, 0);
        (0, spatial_1.endIndexPhase)(w);
    }
}

},
"core/simulation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SIMULATION_PHASES = void 0;
exports.createWorld = createWorld;
exports.weaponRange = weaponRange;
exports.planCaptain = planCaptain;
exports.traceShot = traceShot;
exports.fireWeapons = fireWeapons;
exports.moveProjectiles = moveProjectiles;
exports.combatPower = combatPower;
exports.step = step;
exports.disableSubsystem = disableSubsystem;
exports.cutShip = cutShip;
exports.exciseTissue = exciseTissue;
const validation_1 = require("./validation");
const fire_control_1 = require("./fire-control");
const fleet_support_1 = require("./fleet-support");
const specialist_behaviors_1 = require("./specialist-behaviors");
const weapon_primitives_1 = require("./weapon-primitives");
const ai_capabilities_1 = require("./ai-capabilities");
const tactical_planner_1 = require("./tactical-planner");
const engagement_motion_1 = require("./engagement-motion");
const behaviors_1 = require("./behaviors");
const traffic_1 = require("./traffic");
const fire_control_2 = require("./fire-control");
const components_1 = require("./components");
const spatial_1 = require("./spatial");
const close_defense_1 = require("./close-defense");
const salvage_1 = require("./salvage");
const carriers_1 = require("./carriers");
const fire_control_3 = require("./fire-control");
const navigation_1 = require("./navigation");
const assault_navigation_1 = require("./assault-navigation");
const drift_1 = require("./drift");
const asteroids_1 = require("./asteroids");
const carriers_2 = require("./carriers");
const station_navigation_1 = require("./station-navigation");
const strike_runs_1 = require("./strike-runs");
const fire_control_4 = require("./fire-control");
const tiles_1 = require("./tiles");
const scenarios_1 = require("./scenarios");
const navigation_2 = require("./navigation");
const collisions_1 = require("./collisions");
const math_1 = require("./math");
const content_1 = require("./content");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const math_2 = require("./math");
const permissions_2 = require("./permissions");
function createWorld(config) {
    config = (0, validation_1.validateScenario)(config);
    const w = { version: 1, seed: config.seed, rng: config.seed >>> 0, tick: 0, time: 0, nextId: 1, ships: [], projectiles: [], effects: [], terrain: [], actors: [{ id: 'player', name: 'Fleet command', team: 0, scope: 'all', observe: 'fleet', channels: ['movement', 'targeting', 'power', 'doctrine'], priority: 100, canDelegate: true, expires: 86400, enabled: true, kind: 'player', canInstallCode: true }, { id: 'opponent', name: 'Opposing command', team: 1, scope: 'all', observe: 'fleet', channels: ['movement', 'targeting', 'power', 'doctrine'], priority: 100, canDelegate: true, expires: 86400, enabled: true, kind: 'player', canInstallCode: true }], events: [], eventSeq: 0, contacts: [new Map(), new Map()], localContacts: new Map(), mode: config.mode, width: 5200, height: 3800, paused: true, speed: 1, visibility: config.visibility || 'sensors', omniscient: false, commandLog: [], initialConfig: JSON.parse(JSON.stringify(config)), winner: null, ended: false, metrics: { shots: 0, hits: 0, splits: 0, partsLost: 0, rejected: 0, collisions: 0, collisionDamage: 0, intercepted: 0, repaired: 0 }, impactPairs: new Map(), contactCache: new Map(), cachedSpatial: new Map() };
    let counts;
    switch (config.mode) {
        case 'tutorial':
        case 'duel':
        case 'damage':
            counts = [0, 1, 0, 0];
            break;
        case 'collision':
            counts = [0, 0, 0, 1];
            break;
        case 'grand':
            counts = [34, 17, 7, 2];
            break;
        case 'nebula':
            counts = [7, 4, 2, 1];
            break;
        default: counts = [9, 5, 3, 1];
    }
    const hulls = ['needle', 'cormorant', 'bastion', 'leviathan'];
    for (const team of [0, 1]) {
        const authored = (0, scenarios_1.authoredFleets)(config.mode);
        const custom = (team === 0 ? config.blue : config.red) || (team === 0 ? authored?.blue : authored?.red);
        const fleet = custom || hulls.map((h, i) => ({ blueprint: (0, content_1.blueprint)(h, { weapon: h === 'needle' ? 'beam' : h === 'bastion' && team === 1 ? 'missile' : 'railgun', defense: h === 'cormorant' && team === 0 && !['duel', 'damage', 'tutorial'].includes(config.mode) ? 'pd' : 'shield' }), count: counts[i] }));
        let index = 0;
        let depth = 360;
        let previousHalfLength = 0;
        const total = fleet.reduce((v, f) => v + f.count, 0);
        for (const f of fleet) {
            if (f.count <= 0)
                continue;
            const halfLength = content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) / 2;
            if (previousHalfLength)
                depth += previousHalfLength + halfLength + 80;
            const columns = Math.max(1, Math.ceil(f.count / 7));
            for (let i = 0; i < (0, math_1.clamp)(f.count, 0, 70); i++) {
                if (index >= 120)
                    break;
                const rank = Math.max(0, hulls.indexOf(f.blueprint.hull));
                const spread = Math.max(total > 40 ? 145 : total > 8 ? 170 : 200, content_1.HULLS[f.blueprint.hull].ny * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42);
                const column = i % Math.max(1, Math.ceil(f.count / 7));
                const row = Math.floor(i / Math.max(1, Math.ceil(f.count / 7)));
                const rows = Math.ceil(f.count / Math.max(1, Math.ceil(f.count / 7)));
                const x = (team === 0 ? -1 : 1) * (total === 1 ? 470 + halfLength : depth + halfLength + column * (content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42));
                const y = (row - (rows - 1) / 2) * spread + (team === 0 ? -1 : 1) * (rank % 2) * 35;
                const name = custom ? (total === 1 ? f.blueprint.name : `${f.blueprint.name} ${i + 1}`) : total === 1 ? (team === 0 ? 'Resolute' : 'Vesper') : (rank === 3 ? (team === 0 ? 'UNS Cathedral' : 'ISS Black Sun') : `${team === 0 ? 'UNS' : 'ISS'} ${['Wisp', 'Kestrel', 'Bastion', 'Leviathan'][rank]} ${i + 1}`);
                const bp = { ...f.blueprint, name };
                const s = (0, ships_1.makeShip)(bp, `${team === 0 ? 'b' : 'r'}${++index}`, team, x, y, team === 0 ? 0 : Math.PI);
                w.ships.push(s);
            }
            depth += (columns - 1) * (content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42);
            previousHalfLength = halfLength;
        }
    }
    if (config.mode === 'collision') {
        for (const s of w.ships) {
            s.x = s.team === 0 ? -350 : 350;
            s.y = s.team === 0 ? -20 : 20;
            disableSubsystem(w, s.id, 'engine');
            disableSubsystem(w, s.id, 'thruster');
            s.vx = s.team === 0 ? 95 : -95;
            s.vy = 0;
            s.doctrine = s.initial.doctrine = 'sentry';
            for (const p of s.parts)
                if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                    p.cooldown = 86400;
        }
        w.events = [];
        w.eventSeq = 0;
        (0, ships_1.event)(w, 'system', 'Impact range: two drifting dreadnoughts. Drives disabled and weapons safed; shields do not stop hull contact. Restart to repeat.', 0);
    }
    if (config.mode === 'damage') {
        const s = w.ships.find(s => s.team === 0);
        for (const p of s.parts.filter(p => p.kind === 'engine'))
            (0, ships_1.damagePart)(w, s, p, 999);
        (0, ships_1.splitDisconnected)(w, s);
        (0, ships_1.resolvePower)(s, 0);
        s.doctrine = s.initial.doctrine = 'sentry';
        (0, ships_1.event)(w, 'system', 'Damage lab: main drives severed. Rotation and weapons remain independent.', 0, s.id);
    }
    if (config.mode === 'nebula' || config.terrain) {
        w.terrain.push({ id: 'n1', kind: 'nebula', x: 80, y: -330, radius: 490, seed: 4 }, { id: 'n2', kind: 'nebula', x: -120, y: 530, radius: 320, seed: 13 });
        for (let i = 0; i < 9; i++)
            w.terrain.push({ id: `a${i}`, kind: 'asteroid', x: ((0, math_1.random)(w) - .5) * 1100, y: ((0, math_1.random)(w) - .5) * 2100, radius: 35 + (0, math_1.random)(w) * 55, seed: i * 17 + 23 });
    }
    else if (config.mode === 'skirmish' || config.mode === 'grand') {
        w.terrain.push({ id: 'a1', kind: 'asteroid', x: 0, y: -660, radius: 88, seed: 90 }, { id: 'a2', kind: 'asteroid', x: 90, y: 730, radius: 110, seed: 22 });
    }
    (0, scenarios_1.configureOperation)(w);
    const extent = Math.max(2000, ...w.ships.map(s => Math.hypot(s.x, s.y) + s.radius));
    w.width = Math.max(5200, extent * 2.6);
    w.height = w.width * .85;
    w.bounds = { center: { x: 0, y: 0 }, radius: extent + Math.max(1200, extent * .3), band: Math.max(700, extent * .15) };
    (0, asteroids_1.seedOutskirts)(w, extent);
    (0, drift_1.chartStorm)(w);
    for (const s of w.ships)
        s.home = { x: s.x, y: s.y };
    (0, observation_1.refreshSensors)(w);
    // The comparison lab must earn its initial target through the same reports as a player.
    if (w.mode === 'ramming') {
        const station = Array.from(w.contacts[0].values()).find(c => !c.neutral && c.team !== 0);
        if (station)
            (0, permissions_2.issue)(w, 'player', { type: 'mission', ships: w.ships.filter(s => s.team === 0).map(s => s.id),
                mission: { kind: 'ram', target: station.id }, priority: 15, note: 'Scenario starting order; freely overridable' });
    }
    if (w.mode === 'reactorrun') {
        const station = w.ships.find(s => s.team === 1 && s.hull === 'umbra');
        if (station)
            for (const s of w.ships.filter(s => s.team === 0))
                (0, permissions_2.issue)(w, 'player', { type: 'target', ships: [s.id], target: station.id, focus: 'reactors', priority: 15 });
    }
    (0, ships_1.event)(w, 'system', `${w.ships.length} vessels deployed. Captains standing by.`, 0);
    return w;
}
function weaponRange(s) { return Math.max(280, ...s.parts.filter(p => p.hp > 0 && (0, content_1.isWeapon)(p.kind)).map(p => (0, fire_control_4.mountStats)(p).range)); }
function planCaptain(w, s) {
    const dIntent = (0, permissions_1.winningIntent)(w, s, 'doctrine');
    s.doctrine = dIntent?.doctrine || s.initial.doctrine;
    const doctrine = content_1.DOCTRINES[s.doctrine];
    const nav = (0, permissions_1.winningIntent)(w, s, 'movement'), targetOrder = (0, permissions_1.winningIntent)(w, s, 'targeting'), power = (0, permissions_1.winningIntent)(w, s, 'power');
    for (const c of ['movement', 'targeting', 'power', 'doctrine'])
        s.activeBy[c] = (0, permissions_1.winningIntent)(w, s, c)?.actor || 'captain';
    if (s.neutral) {
        s.desired = { x: s.x, y: s.y };
        s.desiredVelocity = { x: 0, y: 0 };
        s.trace = 'Civic infrastructure · broadcasting navigation';
        return;
    }
    const reports = (0, observation_1.contactsForShip)(w, s);
    const contacts = reports.filter(c => !c.neutral && w.time - c.seen < 3);
    const home = (0, carriers_2.sortieHome)(w, s);
    if (s.sortie && home)
        s.sortie.home = home.id;
    let mission = nav?.mission || (home ? (0, carriers_2.wingMission)(w, s, home) : undefined) || { kind: doctrine.id === 'pusher' ? 'push' : doctrine.id === 'sentry' ? 'hold' : doctrine.id === 'broadside' ? 'broadside' : doctrine.id === 'bomber' ? 'strike' : 'engage' };
    s.currentMission = { ...mission };
    if (mission.kind !== 'hold')
        s.holdAt = undefined;
    let target = (0, fire_control_3.chooseTacticalTarget)(w, s, contacts, targetOrder?.targetPolicy || s.initial.targetPolicy || 'threat', targetOrder?.target || (mission.kind === 'push' || mission.kind === 'ram' ? undefined : mission.target));
    if (nav)
        (0, tactical_planner_1.orderedTactic)(w, s, nav);
    else if ((!home || (0, ai_capabilities_1.assessShip)(s).installedWeapons === 0) && dIntent?.doctrine !== 'sentry' && s.doctrine !== 'sentry' && s.doctrine !== 'pusher') {
        const old = s.tactical, plan = (0, tactical_planner_1.selectTactic)(w, s, contacts, doctrine, target, targetOrder?.target);
        if (old?.role !== plan.role || old?.target !== plan.target)
            s.avoidance = undefined;
        if (plan.role === 'ram') {
            target = contacts.find(c => c.id === plan.target);
            mission = { kind: 'ram', target: target?.id };
        }
        s.currentMission = { ...mission };
    }
    else
        s.tactical = undefined;
    s.aim = target?.id;
    // A movement lease cannot redirect fire. Lock steering to this report only,
    // even when an independent targeting lease or the guns select another hull.
    if (nav?.mission?.kind === 'ram')
        target = contacts.find(c => c.id === mission.target && c.team !== s.team);
    const d = target ? (0, math_1.dist)(s, target) : Infinity;
    const surface = target ? (0, fire_control_4.targetSurface)(s, target) : undefined;
    // A long-range auxiliary or disconnected mount must not strand the working
    // main battery outside its envelope. Explicit range orders remain authoritative.
    const fittedRange = mission.kind === 'engage' && mission.range === undefined
        ? (0, ai_capabilities_1.usefulWeaponRange)(s, true) || (0, ai_capabilities_1.usefulWeaponRange)(s) || 280 : weaponRange(s);
    const reach = mission.range ?? (s.doctrine === 'carrier' && (s.cap.launchReady || 0) > 0 ? 4000 : fittedRange) * doctrine.range * .88;
    const offset = target && surface ? Math.max(0, d - (0, math_1.dist)(s, surface)) + s.radius * .45 : 0;
    let range = reach + offset;
    // A close pass sweeps the bearing faster. Leave turning room around the
    // reported hull, and keep an operator's explicit range in the usual units.
    if (target && nav?.mission?.kind === 'orbit' && mission.range === undefined)
        range = Math.max(reach * .58 + offset, target.radius + s.radius + 80);
    const bank = target && mission.kind === 'broadside' ? (0, fire_control_4.broadsideBearing)(s, target, mission.side) : undefined;
    if (target && bank && mission.range === undefined)
        range = (0, fire_control_3.batteryEnvelope)(s, target, bank.heading, doctrine.range * .96).range;
    let desired = { x: s.x, y: s.y };
    let face = mission.facing ?? s.angle;
    let retreating = false;
    s.desiredVelocity = undefined;
    const departure = !nav?.mission && home ? (0, carriers_1.departureMotion)(w, s, home) : undefined;
    const allowPolicy = (!nav?.mission || nav.mission.kind === 'engage' && nav.mission.range === undefined) && !nav?.manual;
    let policy = allowPolicy && (doctrine.behavior === 'melee' || doctrine.behavior === 'guard') ? (0, behaviors_1.behaviorMotion)(w, s, doctrine, target) : undefined;
    if (allowPolicy && target && !doctrine.behavior && mission.kind === 'engage' &&
        (s.tactical?.role === 'melee' || nav && (0, ai_capabilities_1.assessShip)(s).contactBattery))
        policy = (0, engagement_motion_1.meleeMotion)(w, s, target);
    if (!nav && s.tactical && target) {
        if (!['melee', 'guard'].includes(s.tactical.role))
            policy = undefined;
        if (s.tactical?.role === 'recover')
            policy = (0, engagement_motion_1.recoveryMotion)(w, s, target);
        if (s.tactical?.role === 'screen') {
            const ally = w.ships.find(a => a.team === s.team && a.id === s.tactical?.ally);
            if (ally)
                policy = (0, engagement_motion_1.screeningMotion)(w, s, target, ally);
        }
        if (s.tactical?.role === 'fire-support')
            policy = (0, engagement_motion_1.supportBatteryMotion)(w, s, target);
        if (s.tactical?.role === 'withdraw') {
            const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), point = { x: target.x + n.x * (target.radius + s.radius + Math.max(600, weaponRange(s) * .9)), y: target.y + n.y * (target.radius + s.radius + Math.max(600, weaponRange(s) * .9)) };
            policy = { point, velocity: (0, navigation_2.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: 'Damaged · opening a bounded firing gap' };
        }
    }
    if (!nav) {
        const specialist = (0, specialist_behaviors_1.specialistMotion)(w, s, target);
        if (specialist)
            policy = specialist;
    }
    if (departure) {
        desired = departure.point;
        s.desiredVelocity = departure.velocity;
        face = departure.heading;
        s.trace = 'Protected flight gallery · clearing launch aperture';
    }
    else if (policy) {
        desired = policy.point;
        s.desiredVelocity = policy.velocity;
        face = policy.heading;
        s.trace = policy.trace;
    }
    else if (mission.kind === 'push') {
        const push = (0, salvage_1.planPusher)(w, s, reports, mission);
        if (push) {
            desired = push.point;
            s.desiredVelocity = push.velocity;
            face = push.heading;
            s.trace = push.trace;
        }
        else {
            s.pushPlan = undefined;
            s.trace = 'Following assault · seeking observed wreck ammunition';
            if (target) {
                const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), stand = Math.max(target.radius + 2600, Math.min(9000, range * 1.5));
                desired = { x: target.x + n.x * stand, y: target.y + n.y * stand };
                face = Math.atan2(target.y - s.y, target.x - s.x);
            }
        }
    }
    else if (s.tactical?.role === 'launch-support' && !nav) {
        const station = (0, carriers_2.carrierStation)(w, s, target);
        desired = station.point;
        face = station.heading;
        s.trace = `Carrier station · ${s.wingPlan?.phase || 'preparing wing'}`;
    }
    else if (mission.kind === 'move' && mission.point) {
        desired = { ...mission.point };
        face = Math.atan2(desired.y - s.y, desired.x - s.x);
        s.trace = (0, math_1.dist)(s, desired) < 20 ? 'Waypoint reached; holding' : 'Transiting to assigned waypoint';
    }
    else if (mission.kind === 'hold') {
        desired = mission.point || (s.holdAt ?? (s.holdAt = { x: s.x, y: s.y }));
        face = mission.facing ?? (target ? Math.atan2(target.y - s.y, target.x - s.x) : s.angle);
        s.trace = 'Holding position; weapons autonomous';
    }
    else if (mission.kind === 'retreat') {
        retreating = true;
        desired = mission.point || { x: (s.team === 0 ? -1 : 1) * 2200, y: s.y };
        face = Math.atan2(desired.y - s.y, desired.x - s.x);
        s.trace = 'Withdrawing under available thrust';
    }
    else if (mission.kind === 'escort' && mission.target) {
        const anchor = w.ships.find(x => x.id === mission.target && x.team === s.team);
        if (anchor) {
            const toThreat = target ? (0, math_1.normalize)(target.x - anchor.x, target.y - anchor.y) : { x: s.team === 0 ? 1 : -1, y: 0 };
            const slot = (0, traffic_1.trafficSlot)(w, s, `escort:${anchor.root}`);
            const spacing = Math.max(160, s.radius * 2.8 + 48);
            const lane = (0, traffic_1.signedLane)(slot) * spacing;
            const stand = Math.max(280, anchor.radius + s.radius + 80);
            desired = { x: anchor.x + toThreat.x * stand - toThreat.y * lane, y: anchor.y + toThreat.y * stand + toThreat.x * lane };
            // Escorting a hollow capital is not an instruction to cut through its spars.
            // Route around its public friendly envelope only while the actual segment hits material.
            if (anchor.compound && castPart(anchor, s, desired)) {
                const a = Math.atan2(s.y - anchor.y, s.x - anchor.x), b = Math.atan2(desired.y - anchor.y, desired.x - anchor.x);
                const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a)), next = a + Math.sign(delta || 1) * Math.min(Math.abs(delta), .42);
                const clearance = anchor.radius + s.radius + Math.max(180, s.radius * 2);
                desired = { x: anchor.x + Math.cos(next) * clearance, y: anchor.y + Math.sin(next) * clearance };
            }
            const follow = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: follow.x + anchor.vx, y: follow.y + anchor.vy }, s.cap.maxSpeed);
            face = target ? Math.atan2(target.y - s.y, target.x - s.x) : anchor.angle;
            s.trace = `Screening ${anchor.name}`;
        }
        else
            s.trace = 'Escort reference unavailable; holding';
    }
    else if (mission.kind === 'ram' && !target) {
        s.desiredVelocity = { x: 0, y: 0 };
        s.trace = 'Ram contact lost · braking until reacquired';
    }
    else if (target && mission.kind === 'ram') {
        const point = (0, fire_control_4.interceptPoint)(s, (0, fire_control_4.targetSurface)(s, target), Math.max(30, s.cap.maxSpeed), 150);
        desired = { x: point.x, y: point.y };
        const direction = (0, math_1.normalize)(point.x - s.x, point.y - s.y);
        s.desiredVelocity = { x: direction.x * s.cap.maxSpeed, y: direction.y * s.cap.maxSpeed };
        face = Math.atan2(direction.y, direction.x);
        s.trace = 'Committed collision course · no special impact bonus';
    }
    else if (target && (mission.kind === 'strike' || mission.kind === 'engage' && mission.range === undefined && target.radius > s.radius * 7 && fittedRange < target.radius * .8)) {
        const run = (0, assault_navigation_1.gapRun)(w, s, target, targetOrder?.focus === 'reactors') || (0, strike_runs_1.strikeRun)(w, s, target, mission.side ?? (s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1));
        desired = run.point;
        s.desiredVelocity = run.velocity;
        face = run.heading;
        s.trace = run.trace;
        s.navigation = { phase: run.trace, range: d, desiredRange: range, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else if (target) {
        const toward = (0, math_1.normalize)(target.x - s.x, target.y - s.y);
        // An explicit Engage is face-and-track. Orbit is intentional, never a side effect of range keeping.
        const orbit = mission.kind === 'orbit' ? 1 : !nav?.mission && doctrine.orbit >= .5 ? doctrine.orbit : 0;
        const side = mission.side ?? (s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1);
        desired = { x: target.x - toward.x * range, y: target.y - toward.y * range };
        // A high-speed pursuer can cross its entire battery reach in one second.
        // Keep stand-off fits on the conservative approach curve in fleet traffic.
        const pursue = fittedRange < s.cap.maxSpeed && !nav && mission.kind === 'engage' && s.tactical?.role === 'engage' &&
            surface && (0, math_1.dist)(s, surface) > fittedRange && w.time - target.seen < .8;
        s.desiredVelocity = (0, navigation_2.combatVelocity)(s, target, range, orbit, side, !!pursue);
        if (mission.kind === 'flank') {
            const key = `${nav?.id ?? 0}:${target.id}:${side}`;
            if (s.flankAnchor?.key !== key)
                s.flankAnchor = { key, axis: (0, math_1.rotate)(-toward.x, -toward.y, side * Math.PI * .52) };
            desired = { x: target.x + s.flankAnchor.axis.x * range, y: target.y + s.flankAnchor.axis.y * range };
            const v = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: v.x + target.vx, y: v.y + target.vy }, s.cap.maxSpeed);
        }
        face = Math.atan2(target.y - s.y, target.x - s.x);
        let beam;
        if (bank) {
            s.broadside = { target: target.id, side: bank.side };
            if (nav?.mission || d < range * 1.4 || s.cap.anchored) {
                face = bank.heading;
                const turning = Math.abs((0, math_1.normAngle)(face - s.angle)) > .15;
                beam = `${turning ? 'Turning to' : 'Holding'} ${bank.side === -1 ? 'port' : 'starboard'} broadside`;
            }
            else
                beam = 'Closing for broadside';
        }
        if (!nav && mission.kind === 'engage' && s.tactical?.role === 'engage' && d < range * 1.6) {
            const heading = (0, ai_capabilities_1.survivingBatteryHeading)(s, face);
            if (heading !== undefined) {
                face = heading;
                beam = 'Tracking with surviving battery';
            }
        }
        if (mission.point && mission.leash) {
            const le = (0, math_1.dist)(desired, mission.point);
            if (le > mission.leash) {
                const v = (0, math_1.normalize)(desired.x - mission.point.x, desired.y - mission.point.y);
                desired = { x: mission.point.x + v.x * mission.leash, y: mission.point.y + v.y * mission.leash };
                s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            }
        }
        const closing = (s.vx - target.vx) * toward.x + (s.vy - target.vy) * toward.y;
        s.trace = `${beam || (mission.kind === 'flank' ? 'Taking assigned attack bearing' : orbit ? 'Controlled orbit' : d > range * 1.1 ? 'Closing to firing envelope' : d < range * .9 ? 'Opening range' : 'Matching velocity / holding range')} · ${Math.round(range)} m`;
        s.navigation = { phase: s.trace.split(' · ')[0], range: d, desiredRange: range, closingSpeed: closing, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else {
        const last = reports.filter(c => !c.neutral).sort((a, b) => b.seen - a.seen)[0];
        if (last) {
            const age = w.time - last.seen, advance = Math.min(age, 8), sweep = Math.max(0, age - 5) * 30;
            const phase = w.time * .15 + (0, math_2.hash)(s.id.length + s.id.charCodeAt(s.id.length - 1)) * 6.28;
            desired = { x: last.x + last.vx * advance + Math.cos(phase) * Math.min(650, sweep), y: last.y + last.vy * advance + Math.sin(phase) * Math.min(650, sweep) };
            s.trace = 'Searching last report · bounded local sweep';
        }
        else {
            const phase = w.time * .08 + (0, math_2.hash)(s.id.charCodeAt(s.id.length - 1)) * 6.28;
            const reach = Math.min(1000, (w.bounds?.radius || 2400) * .25);
            desired = { x: Math.cos(phase) * reach, y: Math.sin(phase) * reach };
            s.trace = 'Sweeping operation center for contact';
        }
        face = (0, math_1.dist)(desired, s) > 12 ? Math.atan2(desired.y - s.y, desired.x - s.x) : s.angle;
    }
    if (s.sortie && home && !nav?.mission && mission.kind === 'move')
        s.trace = `Wing ${home.wingPlan?.phase || 'muster'} · regrouping with ${home.name}`;
    // A departing wing must go around its carrier, not accelerate through its rear shell.
    // This is ordinary friendly-material routing; it does not grant collision immunity or use foes' hidden state.
    if (!s.departure && !['hold', 'ram', 'push'].includes(mission.kind))
        for (const ally of w.ships) {
            if (ally === s || ally.team !== s.team || ally.radius < s.radius * 1.7 || (0, math_1.dist)(s, ally) > ally.radius + s.radius + 1400)
                continue;
            if (!castPart(ally, s, desired))
                continue;
            const a = Math.atan2(s.y - ally.y, s.x - ally.x), b = Math.atan2(desired.y - ally.y, desired.x - ally.x);
            const clearance = ally.radius + s.radius + Math.max(220, s.radius * 3), delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
            const next = (0, math_1.dist)(s, ally) < clearance * .97 ? a : a + Math.sign(delta || 1) * Math.min(Math.abs(delta), .38);
            desired = { x: ally.x + Math.cos(next) * clearance, y: ally.y + Math.sin(next) * clearance };
            const v = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: v.x + ally.vx, y: v.y + ally.vy }, s.cap.maxSpeed);
            face = Math.atan2(desired.y - s.y, desired.x - s.x);
            s.trace = 'Clearing friendly hull · exterior departure lane';
            break;
        }
    // Doctrine pursuit stays within the public operation envelope. Direct player waypoints remain
    // possible outside it, at the cost of traversing the debris belt, not invisible teleport walls.
    if (w.bounds && !['move', 'retreat', 'hold'].includes(mission.kind)) {
        const r = Math.hypot(desired.x - w.bounds.center.x, desired.y - w.bounds.center.y), limit = Math.max(w.bounds.radius * .88, (w.bounds.stormRadius ?? w.bounds.radius) - w.bounds.band * .6 - s.radius);
        if (r > limit) {
            desired = { x: w.bounds.center.x + (desired.x - w.bounds.center.x) / r * limit, y: w.bounds.center.y + (desired.y - w.bounds.center.y) / r * limit };
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            s.trace = 'Returning to operation envelope';
        }
    }
    // A moving firing station can carry two opponents out of the arena together.
    // Check the projected stop as well as the destination. Allow for the velocity
    // controller's settling time. No force is added and direct helm orders still win.
    if (!nav && !departure && w.bounds?.stormRadius && s.cap.acceleration > 0 && mission.kind !== 'hold' && s.desiredVelocity) {
        const b = w.bounds, speed = Math.hypot(s.vx, s.vy);
        const span = ((0, navigation_2.reportedStoppingDistance)(s) ?? 0) / Math.max(1, speed) + .8;
        const stop = { x: s.x + s.vx * span, y: s.y + s.vy * span };
        const outward = (s.x - b.center.x) * s.desiredVelocity.x + (s.y - b.center.y) * s.desiredVelocity.y;
        if (outward > 0 && (0, math_1.dist)(stop, b.center) + s.radius > w.bounds.stormRadius && (0, math_1.dist)(stop, b.center) > (0, math_1.dist)(s, b.center)) {
            desired = { ...b.center };
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            s.trace = 'Braking before the ion drift';
        }
    }
    if (!nav?.manual && w.chart && !s.assault) {
        const route = (0, station_navigation_1.routeWaypoint)(w, s, desired);
        if (route.routed) {
            desired = route.point;
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            face = Math.atan2(desired.y - s.y, desired.x - s.x);
            s.trace = route.blocked ? 'Charted passage too narrow / destination in material' : 'Transiting charted station passage';
        }
    }
    if (policy || !target || ['move', 'hold', 'retreat', 'escort', 'ram'].includes(mission.kind))
        s.navigation = { phase: s.trace, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    s.navigation.reason = (0, components_1.capabilityReason)(s);
    if (s.cap.acceleration < .02 && (0, math_1.dist)(desired, s) > 40) {
        s.navigation.reason = s.navigation.reason || 'No surviving powered propulsion';
        s.trace = s.navigation.reason + ' · remaining weapon orders continue';
    }
    if (!nav?.manual) {
        s.desired = desired;
        s.desiredAngle = face;
    }
    if (power?.power)
        s.power = { ...power.power };
    else
        s.power = (0, tactical_planner_1.tacticalPower)(s, doctrine, mission, nav, d, range);
    (0, tactical_planner_1.recordProgress)(w, s);
}
function moveShip(w, s, dt) {
    if (!s.parts.length)
        return;
    if (s.cap.anchored) {
        s.vx = 0;
        s.vy = 0;
        s.omega = 0;
        s.controlForce = { x: 0, y: 0 };
        s.throttle = 0;
        return;
    }
    if (s.cap.acceleration <= 0 && s.cap.turn <= 0) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.angle = (0, math_1.normAngle)(s.angle + s.omega * dt);
        s.throttle = 0;
        s.controlForce = { x: 0, y: 0 };
        s.hitFlash = Math.max(0, s.hitFlash - dt);
        return;
    }
    const owner = (0, permissions_1.winningIntent)(w, s, 'movement');
    const manual = owner?.manual;
    const yaw = manual?.turn;
    const direct = yaw !== undefined;
    let desired, face = s.desiredAngle;
    if (manual) {
        face = direct ? s.angle : manual.heading;
        desired = direct ? { x: s.vx, y: s.vy } : (0, math_1.rotate)(manual.throttle * s.cap.maxSpeed, manual.strafe * s.cap.maxSpeed * .4, face);
        s.trace = 'Manual helm · persistent mission resumes on release';
        s.activeBy.movement = owner.actor;
        s.navigation = { phase: 'Manual helm', brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else {
        // Stationary intentions refresh arrival continuously instead of holding a stale full-speed setpoint.
        desired = s.desiredVelocity ? { ...s.desiredVelocity } : (0, navigation_2.arrivalVelocity)(s, s.desired);
        if (!s.avoidance || w.tick - s.avoidance.tick >= 3) {
            const spread = s.currentMission.kind === 'ram' || s.currentMission.kind === 'push' || s.departure ? desired : (0, navigation_1.spreadVelocity)(w, s, desired);
            const avoid = (0, navigation_2.avoidTraffic)(w, s, spread, nearby(w, s.x, s.y, s.radius + Math.max(950, ((0, navigation_2.reportedStoppingDistance)(s) ?? 5000) * 2 + 300)));
            s.avoidance = { tick: w.tick, ...avoid };
        }
        desired = s.avoidance.velocity;
        s.navigation.avoiding = s.avoidance.turnBlocked ? 'turn held for friendly clearance' : s.avoidance.obstacle;
    }
    // Brake angular velocity before the required bearing, with no turn authority invented for damage.
    const error = (0, math_1.normAngle)(face - s.angle);
    // Direct turn requests a rate, never a future bearing. Key-up arrests rotation
    // with available torque, so holding a turn cannot queue revolutions on a carrier.
    const omega = direct ? yaw * Math.min(1.35, Math.sqrt(.8 * s.cap.turn)) :
        (!owner?.manual && s.avoidance?.turnBlocked) ? 0 : Math.sign(error) * Math.min(1.35, Math.abs(error) * 2, Math.sqrt(2 * s.cap.turn * Math.abs(error)) * .86);
    s.omega += (0, math_1.clamp)(omega - s.omega, -s.cap.turn * dt, s.cap.turn * dt);
    s.angle = (0, math_1.normAngle)(s.angle + s.omega * dt);
    let dv;
    if (direct && manual) {
        // Apply thrust in the current hull frame. Unpowered axes coast in world space.
        const local = (0, math_1.rotate)(s.vx, s.vy, -s.angle);
        if (manual.brake) {
            // A deliberate brake cuts the burn. The spent charge still has to recover.
            s.boostUntil = undefined;
            dv = { x: -local.x / dt, y: -local.y / dt };
        }
        else {
            const force = (0, navigation_2.limited)({ x: manual.throttle, y: manual.strafe }, 1);
            dv = { x: force.x * s.cap.acceleration * (force.x < 0 ? .78 : 1), y: force.y * s.cap.acceleration * .4 };
            // Project the next velocity onto the speed limit. Keep the sideways
            // impulse at cruise and allow a faster drifting hull to redirect.
            const ceiling = Math.max(s.cap.maxSpeed, Math.hypot(local.x, local.y));
            const next = { x: local.x + dv.x * dt, y: local.y + dv.y * dt };
            if (Math.hypot(next.x, next.y) > ceiling && s.cap.acceleration > 0) {
                const goal = (0, navigation_2.limited)(next, ceiling);
                const x = (goal.x - local.x) / dt, y = (goal.y - local.y) / dt;
                // Scale the complete correction to fit the weaker jet, preserving
                // its direction so component clipping cannot add excess speed.
                const load = Math.max(1, Math.abs(x) / (s.cap.acceleration * (x < 0 ? .78 : 1)), Math.abs(y) / (s.cap.acceleration * .4));
                dv = { x: x / load, y: y / load };
            }
        }
    }
    else
        dv = (0, math_1.rotate)((desired.x - s.vx) * 1.6, (desired.y - s.vy) * 1.6, -s.angle);
    // A burst commits the longitudinal drive for one second. The pilot can still turn.
    // Recompute from live acceleration every substep so damage and power loss cut thrust.
    const boosting = s.boostUntil !== undefined && w.tick <= s.boostUntil;
    const ax = boosting ? (0, math_1.clamp)((s.cap.maxSpeed * 1.45 - (s.vx * Math.cos(s.angle) + s.vy * Math.sin(s.angle))) / dt, 0, s.cap.acceleration * 5)
        : (0, math_1.clamp)(dv.x, -s.cap.acceleration * .78, s.cap.acceleration);
    const ay = (0, math_1.clamp)(dv.y, -s.cap.acceleration * .4, s.cap.acceleration * .4);
    const acc = (0, math_1.rotate)(ax, ay, s.angle);
    s.controlForce = { x: Math.min(1, ax / Math.max(.01, s.cap.acceleration)), y: ay / Math.max(.01, s.cap.acceleration * .4) };
    s.vx += acc.x * dt;
    s.vy += acc.y * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.throttle = (0, math_1.clamp)(ax / Math.max(.01, s.cap.acceleration), 0, 1);
    s.hitFlash = Math.max(0, s.hitFlash - dt);
    s.navigation.brakingDistance = (0, navigation_2.reportedStoppingDistance)(s);
}
function rebuildSpatial(w, sweepSeconds = 0) { (0, spatial_1.indexPhase)(w, sweepSeconds); }
function nearby(w, x, y, r) { return (0, spatial_1.queryBodies)(w, x, y, r); }
const castPart = tiles_1.raycastTile;
function shieldSector(s, point) { const p = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle); return ((Math.round(Math.atan2(p.y, p.x) / (Math.PI / 2)) % 4) + 4) % 4; }
function traceShot(w, p, a, b) {
    let hit;
    const rockHit = (0, asteroids_1.firstRockHit)(w, a, b);
    let terrainHit = rockHit?.t ?? Infinity, hitRock = rockHit?.rock;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const candidates = nearby(w, mid.x, mid.y, (0, math_1.dist)(a, b) / 2 + 230);
    for (const s of candidates) {
        if (s.id === p.source || !s.parts.length)
            continue;
        if (!s.neutral && s.team === p.team) {
            // Contact tools cannot reach THROUGH a friendly hull. Preserve the game's
            // no-friendly-weapon-damage rule while stopping at actual allied material.
            if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
                const blocker = castPart(s, a, b);
                if (blocker && blocker.t < terrainHit) {
                    terrainHit = blocker.t;
                    hitRock = undefined;
                }
            }
            continue;
        }
        const circle = (0, math_1.segmentCircle)(a, b, s, (s.cap.shieldRadius || s.radius * 1.08));
        if (circle === null)
            continue;
        const cp = { x: a.x + (b.x - a.x) * circle, y: a.y + (b.y - a.y) * circle };
        const sector = shieldSector(s, cp);
        if (s.shields[sector] > .1 && (0, math_1.dist)(a, s) > (s.cap.shieldRadius || s.radius * 1.08) + .01) {
            if (!hit || circle < hit.t)
                hit = { s, t: circle, point: cp, sector };
            continue;
        }
        const part = castPart(s, a, b);
        if (part && (!hit || part.t < hit.t))
            hit = { s, t: part.t, point: part.point, part: part.part };
    }
    if (terrainHit <= (hit?.t ?? Infinity) && terrainHit !== Infinity) {
        p.x = a.x + (b.x - a.x) * terrainHit;
        p.y = a.y + (b.y - a.y) * terrainHit;
        if (hitRock)
            (0, asteroids_1.strikeRock)(w, hitRock, p.damage, undefined, { x: p.vx, y: p.vy });
        w.effects.push({ kind: 'spark', x: p.x, y: p.y, vx: 0, vy: 0, life: .35, maxLife: .35, size: 15, team: p.team });
        return true;
    }
    if (!hit)
        return false;
    p.x = hit.point.x;
    p.y = hit.point.y;
    const s = hit.s, source = w.ships.find(s => s.id === p.source);
    w.metrics.hits++;
    if (hit.sector !== undefined) {
        const factor = content_1.WEAPONS[p.kind].shieldFactor;
        const i = hit.sector, absorbed = Math.min(s.shields[i], p.damage * factor);
        s.shields[i] -= absorbed;
        if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
            w.metrics.meleeShieldDamage = (w.metrics.meleeShieldDamage || 0) + absorbed;
            if (source?.combat)
                source.combat.contactShieldDamage = (source.combat.contactShieldDamage || 0) + absorbed;
        }
        s.flash[i] = 1;
        p.damage = Math.max(0, p.damage - absorbed / factor);
        if (source) {
            source.damageDealt += absorbed;
            const stats = source.combat ?? (source.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
            stats.shieldDamage += absorbed;
        }
        if (content_1.WEAPONS[p.kind].shieldDisruption && absorbed > 0) {
            s.shieldDisruption ?? (s.shieldDisruption = [0, 0, 0, 0]);
            s.shieldDisruption[hit.sector] = Math.max(s.shieldDisruption[hit.sector], content_1.WEAPONS[p.kind].shieldDisruption || 0);
            w.metrics.shieldSuppressed = (w.metrics.shieldSuppressed || 0) + 1;
        }
        s.damageTaken += absorbed;
        if (s.tactical?.role === 'screen' && absorbed > 0)
            w.metrics.screenAbsorbed = (w.metrics.screenAbsorbed || 0) + absorbed;
        if (p.damage > 1) {
            // A nearly empty shield must not erase the rest of a heavy shell just because
            // the hull lies beyond THIS tick's segment. Residual energy keeps travelling.
            const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y), inside = { x: hit.point.x + dir.x * .03, y: hit.point.y + dir.y * .03 };
            p.x = inside.x;
            p.y = inside.y;
            return (0, math_1.dist)(inside, b) > .03 ? traceShot(w, p, inside, b) : false;
        }
        return true;
    }
    if (hit.part) {
        if ((0, math_1.dist)(a, s) < (s.cap.shieldRadius || s.radius) && s.shields.some(v => v > .1))
            w.metrics.underShieldHits = (w.metrics.underShieldHits || 0) + 1;
        let damage = p.damage;
        if (content_1.WEAPONS[p.kind].drainFactor) {
            const drained = (0, carriers_2.drainLocalEnergy)(w, s, hit.part, p.damage * (content_1.WEAPONS[p.kind].drainFactor || 0));
            if (source?.combat)
                source.combat.ionDrain += drained;
            if (drained > 0)
                w.effects.push({ kind: 'ion', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: .5, maxLife: .5, size: Math.max(30, (s.cellSize || 7) * 2), team: s.team });
        }
        const material = content_1.ARMORS[hit.part.material || 'steel'];
        const resistance = (hit.part.kind === 'armor' || hit.part.armored) ? content_1.WEAPONS[p.kind].armorFactor * (content_1.WEAPONS[p.kind].damageType === 'energy' ? material.energy : material.kinetic) : 1;
        const hpBefore = hit.part.hp;
        const burst = (0, weapon_primitives_1.splitImpact)(p.kind, s.parts, hit.part, damage, p.splashScale || 1);
        (0, ships_1.damagePart)(w, s, hit.part, (burst?.direct ?? damage) * resistance, source);
        if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
            const dealt = hpBefore - hit.part.hp;
            w.metrics.meleeHits = (w.metrics.meleeHits || 0) + 1;
            w.metrics.meleeHullDamage = (w.metrics.meleeHullDamage || 0) + dealt;
            if (source?.combat) {
                source.combat.contactHits = (source.combat.contactHits || 0) + 1;
                source.combat.contactDamage = (source.combat.contactDamage || 0) + dealt;
            }
            const residual = Math.max(0, damage - dealt / Math.max(.0001, resistance));
            if (hit.part.hp <= 0 && p.penetration > 0 && residual > 1e-7) {
                const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y), next = { x: hit.point.x + dir.x * .05, y: hit.point.y + dir.y * .05 };
                if ((b.x - next.x) * dir.x + (b.y - next.y) * dir.y > 0) {
                    p.damage = residual;
                    p.penetration--;
                    traceShot(w, p, next, b);
                }
            }
            w.effects.push({ kind: s.cap.brains !== undefined ? 'blood' : 'spark', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: .4, maxLife: .4, size: 12 * Math.sqrt(p.caliber || 1), team: s.team });
            return true;
        }
        if (burst) {
            const profile = content_1.WEAPONS[p.kind];
            for (const [part, amount] of burst.neighbors) {
                const armor = content_1.ARMORS[part.material || 'steel'];
                const factor = part.kind === 'armor' || part.armored ? profile.armorFactor * (profile.damageType === 'energy' ? armor.energy : armor.kinetic) : 1;
                (0, ships_1.damagePart)(w, s, part, amount * factor, source);
            }
        }
        else if (content_1.WEAPONS[p.kind].splash > 0) {
            for (const part of s.parts) {
                if (part === hit.part || part.hp <= 0)
                    continue;
                const d = Math.hypot(part.x - hit.part.x, part.y - hit.part.y);
                if (d < content_1.WEAPONS[p.kind].splash * (p.splashScale || 1))
                    (0, ships_1.damagePart)(w, s, part, damage * .5 * (1 - d / (content_1.WEAPONS[p.kind].splash * (p.splashScale || 1))) * (part.kind === 'armor' || part.armored ? content_1.WEAPONS[p.kind].armorFactor : 1), source);
            }
        }
        else if (p.penetration > 0 && hit.part.hp <= 0) {
            const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y);
            let start = { x: hit.point.x + dir.x * (s.cellSize || math_1.CELL) * .1, y: hit.point.y + dir.y * (s.cellSize || math_1.CELL) * .1 };
            for (let i = 0; i < p.penetration; i++) {
                damage *= .67;
                if ((0, content_1.weaponDelivery)(p.kind) === 'contact' && (b.x - start.x) * dir.x + (b.y - start.y) * dir.y <= 0)
                    break;
                const extra = castPart(s, start, (0, content_1.weaponDelivery)(p.kind) === 'contact' ? b : { x: start.x + dir.x * (s.cellSize || math_1.CELL) * 8, y: start.y + dir.y * (s.cellSize || math_1.CELL) * 8 });
                if (!extra || damage < 4)
                    break;
                (0, ships_1.damagePart)(w, s, extra.part, damage, source);
                start = { x: extra.point.x + dir.x * (s.cellSize || math_1.CELL) * .1, y: extra.point.y + dir.y * (s.cellSize || math_1.CELL) * .1 };
                if (extra.part.hp > 0)
                    break;
            }
        }
        w.effects.push({ kind: (0, content_1.isInterceptable)(p.kind) || (p.caliber || 1) > 4 ? 'blast' : 'spark', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: (0, content_1.isGuided)(p.kind) ? .8 : .32, maxLife: (0, content_1.isGuided)(p.kind) ? .8 : .32, size: ((0, content_1.isInterceptable)(p.kind) ? 45 : 12) * Math.sqrt(p.caliber || 1), team: s.team });
    }
    return true;
}
function fireWeapons(w, s) {
    // An earlier instantaneous volley may have severed this ship in this same phase.
    if (s.dirty)
        (0, ships_1.resolvePower)(s, 0);
    if (s.neutral || s.cap.firepower <= 0 && !(s.staticParts?.modules || s.parts).some(p => p.kind === 'pd' && p.supplied > .03))
        return;
    const telemetry = s.combat ?? (s.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
    telemetry.coolingMounts = 0;
    telemetry.acquiringMounts = 0;
    const reports = (0, observation_1.contactsForShip)(w, s).map(c => (0, fire_control_1.predictedContact)(c, w.time));
    const pref = (0, permissions_1.winningIntent)(w, s, 'targeting'), focused = pref?.target;
    const orderedRock = (0, asteroids_1.liveRock)(w, focused);
    // A salvage captain preserves its ammunition. Explicit firing commands remain possible.
    const contacts = reports.filter(c => focused === c.id || s.doctrine !== 'pusher' || c.assessment !== 'unarmed');
    const primeTarget = contacts.find(c => c.id === s.aim);
    const focus = pref?.focus || content_1.DOCTRINES[s.doctrine].focus;
    // Rank the same observation set once, lazily. Sorting every candidate for every gun
    // made large mixed fleets quadratic in mounts × contacts × structural parts.
    // Stable sort preserves report-order ties; this does not decimate AI or alter physics.
    let rankedContacts;
    const heavyBank = (0, fire_control_2.hasHeavyBank)(s);
    const intruders = contacts.filter(c => !c.neutral && c.assessment !== 'unarmed' && w.time - c.seen < 1 && c.radius < s.radius * .25 && (0, math_1.dist)(s, c) < (s.cap.shieldRadius || s.radius) + 500);
    const candidates = () => rankedContacts ?? (rankedContacts = contacts.map(c => ({ c, score: (0, fire_control_4.targetScore)(s, c, pref?.targetPolicy || s.initial.targetPolicy, heavyBank) }))
        .sort((a, b) => a.score - b.score).map(v => v.c));
    for (const part of s.staticParts?.modules || s.parts) {
        if (part.hp <= 0)
            continue;
        part.cooldown = Math.max(0, part.cooldown - math_1.DT);
        (0, close_defense_1.coolDefense)(part, math_1.DT);
        if (part.defenseCooling) {
            telemetry.coolingMounts++;
            continue;
        }
        if (part.supplied < .03) {
            (0, weapon_primitives_1.resetCharge)(part);
            continue;
        }
        const offset = (0, math_1.rotate)(part.x, part.y, s.angle), pos = { x: s.x + offset.x, y: s.y + offset.y };
        if (part.kind === 'pd' || part.kind === 'flak') {
            const flak = part.kind === 'flak', tracking = s.cap.tracking || .25, reach = (flak ? 270 : 200) * (1 + Math.log2(Math.max(1, part.weaponScale || 1)) * .4) * (.55 + tracking * .65);
            const missile = part.cooldown <= 0 ? w.projectiles.find((p) => (0, content_1.isInterceptable)(p.kind) && p.team !== s.team && p.life > 0 && (0, math_1.dist)(p, pos) < reach && !(0, observation_1.obscured)(w, pos, p) && (0, fire_control_3.mountHasLine)(s, part, p)) : undefined;
            if (missile && part.cooldown <= 0) {
                const intercept = flak ? w.projectiles.filter((p) => p.team !== s.team && (0, content_1.isInterceptable)(p.kind) && p.life > 0 && (0, math_1.dist)(p, missile) < 58 && (0, math_1.dist)(p, pos) < reach && !(0, observation_1.obscured)(w, pos, p) && (0, fire_control_3.mountHasLine)(s, part, p)) : [missile];
                for (const p of intercept)
                    if ((0, math_1.random)(w) < (flak ? .65 : .7) * (.45 + (s.cap.tracking || .25) * .65)) {
                        p.life = 0;
                        w.metrics.intercepted++;
                    }
                (0, close_defense_1.heatDefense)(part);
                part.cooldown = (flak ? 1.8 : .6) / Math.max(.1, part.supplied);
                w.effects.push({ kind: flak ? 'flak' : 'beam', x: flak ? missile.x : pos.x, y: flak ? missile.y : pos.y, vx: 0, vy: 0, life: flak ? .35 : .1, maxLife: flak ? .35 : .1, size: flak ? 58 : 1, team: s.team, to: { x: missile.x, y: missile.y } });
                continue;
            }
            if (part.kind === 'pd')
                continue;
        }
        if (!(0, content_1.isWeapon)(part.kind))
            continue;
        const weapon = (0, fire_control_4.mountStats)(part);
        const solutions = new Map();
        const faceFor = (c) => { let face = solutions.get(c.id); if (!face) {
            face = (0, content_1.weaponDelivery)(part.kind) === 'contact' ? (0, fire_control_1.contactSurface)(pos, c) : (0, assault_navigation_1.weakpointAim)(s, c) || (0, fire_control_4.targetSurface)(pos, c, focus);
            solutions.set(c.id, face);
        } return face; };
        // Prefer clear lanes. A fresh, otherwise trainable report can justify opening
        // a blocked one. Only charted terrain is used for the temporary mount track.
        let obstruction, lane;
        const canTrain = (c) => {
            if (c.neutral || w.time - c.seen > 1)
                return false;
            if ((0, math_1.dist)(pos, c) - c.radius > weapon.range && (c !== primeTarget || (0, content_1.weaponDelivery)(part.kind) !== 'contact'))
                return false;
            const face = faceFor(c), d = (0, math_1.dist)(pos, face);
            if (!(0, fire_control_4.inMountArc)(s, part, Math.atan2(face.y - pos.y, face.x - pos.x)))
                return false;
            const hit = (0, asteroids_1.firstRockHit)(w, pos, face);
            if (!hit)
                return d <= weapon.range && (0, fire_control_3.mountHasLine)(s, part, face);
            if (!obstruction && hit.t * d <= weapon.range) {
                obstruction = hit;
                lane = face;
            }
            return false;
        };
        // An explicit focus binds the primary bank. Close defenses can still protect the hull.
        let target = !part.primary ? intruders.slice().sort((a, b) => (0, math_1.dist)(pos, a) - (0, math_1.dist)(pos, b) || a.id.localeCompare(b.id)).find(canTrain) : undefined;
        if (!target && orderedRock) {
            if ((orderedRock.hp ?? 1) > 0) {
                obstruction = (0, asteroids_1.firstRockHit)(w, pos, orderedRock);
                lane = orderedRock;
            }
        }
        else if (!target) {
            target = primeTarget && canTrain(primeTarget) ? primeTarget : pref?.target && part.primary ? undefined : candidates().find(canTrain);
        }
        if (!target && obstruction && lane) {
            const { rock, t } = obstruction;
            const face = { x: pos.x + (lane.x - pos.x) * t, y: pos.y + (lane.y - pos.y) * t, vx: rock.vx ?? 0, vy: rock.vy ?? 0 };
            if ((0, math_1.dist)(pos, face) <= weapon.range && (0, fire_control_4.inMountArc)(s, part, Math.atan2(face.y - pos.y, face.x - pos.x)) && (0, fire_control_3.mountHasLine)(s, part, face)) {
                target = { id: rock.id, name: 'Drifting rock', neutral: true, team: s.team, hull: 'unknown', seen: w.time,
                    x: rock.x, y: rock.y, vx: face.vx, vy: face.vy, bearing: rock.angle ?? 0, radius: rock.radius, confidence: 1, quality: 1 };
                solutions.set(rock.id, face);
            }
        }
        // A terrain order reserves only mounts with a real firing solution.
        // Other banks remain available to fight observed contacts as we move.
        if (!target && orderedRock)
            target = primeTarget && canTrain(primeTarget) ? primeTarget : candidates().find(canTrain);
        if (!target) {
            (0, weapon_primitives_1.resetCharge)(part);
            telemetry.blocked = 'No observed contact in an unobstructed mount arc';
            continue;
        }
        if (!(0, close_defense_1.defenseReady)(s, part, target, math_1.DT)) {
            telemetry.acquiringMounts++;
            continue;
        }
        const surface = faceFor(target), d = (0, math_1.dist)(pos, surface);
        if (part.kind === 'bomb' && (s.assault ? s.assault.phase !== 'release' : s.attackRun && s.attackRun.phase !== 'release'))
            continue;
        if (d > weapon.range || d < 2)
            continue;
        const relative = part.kind === 'bomb' ? { ...surface, vx: surface.vx - s.vx, vy: surface.vy - s.vy } : surface;
        const solution = (0, fire_control_4.interceptPoint)(pos, relative, (0, content_1.isGuided)(part.kind) ? 0 : weapon.speed, weapon.range / Math.max(1, weapon.speed) + 1);
        // Good sensors improve the solution continuously rather than switching weapons off.
        const tracking = Math.min(target.quality, s.cap.tracking || .25);
        const spread = (0, content_1.weaponDelivery)(part.kind) === 'contact' ? 0 : (1 - tracking) * Math.min(120, target.radius) * .35 + (part.kind === 'railgun' ? 3 : 1.5);
        const tx = solution.x + ((0, math_1.random)(w) - .5) * spread, ty = solution.y + ((0, math_1.random)(w) - .5) * spread;
        let angle = Math.atan2(ty - pos.y, tx - pos.x);
        if (!(0, fire_control_4.inMountArc)(s, part, angle))
            continue;
        if ((part.weaponScale || 1) > 2) {
            const local = (0, math_1.normAngle)(angle - s.angle), current = part.aimHeading ?? part.mountHeading ?? 0;
            part.aimHeading = current + (0, math_1.clamp)((0, math_1.normAngle)(local - current), -weapon.turretRate * (part.fireControl || 1) * math_1.DT, weapon.turretRate * (part.fireControl || 1) * math_1.DT);
            const tolerance = Math.min(part.primary ? .14 : .28, .025 + target.radius * .65 / Math.max(30, d));
            if (Math.abs((0, math_1.normAngle)(local - part.aimHeading)) > tolerance) {
                telemetry.blocked = 'Battery traversing to observed firing solution';
                continue;
            }
            angle = s.angle + part.aimHeading;
        }
        else
            part.aimHeading = (0, math_1.normAngle)(angle - s.angle);
        if (part.cooldown > 0)
            continue;
        if (!(0, fire_control_3.mountHasLine)(s, part, { x: pos.x + Math.cos(angle) * Math.max(d, part.width || 7), y: pos.y + Math.sin(angle) * Math.max(d, part.height || 7) })) {
            telemetry.blocked = 'Own structure blocks the firing lane';
            continue;
        }
        if (!(0, weapon_primitives_1.chargeReady)(part, target.id, w.time, math_1.DT)) {
            telemetry.blocked = weapon.label + ' winding up on a continuous powered track';
            continue;
        }
        s.aimQuality = tracking;
        s.lastFired = w.time;
        part.lastShot = w.time;
        if (part.kind === 'bomb')
            s.lastBombRelease = w.time;
        (0, close_defense_1.heatDefense)(part);
        if (part.closeDefense) {
            telemetry.defenseShots = (telemetry.defenseShots || 0) + 1;
            w.metrics.defenseShots = (w.metrics.defenseShots || 0) + 1;
        }
        part.cooldown = weapon.cooldown / Math.max(.15, part.supplied * (0, math_1.clamp)(part.hp / part.maxHp, .2, 1));
        w.metrics.shots++;
        telemetry.shots++;
        if (part.primary)
            telemetry.primaryShots++;
        else
            telemetry.secondaryShots++;
        telemetry.lastVolley = w.time;
        telemetry.blocked = undefined;
        const p = { id: ++w.nextId, kind: part.kind, team: s.team, source: s.id, x: pos.x, y: pos.y, px: pos.x, py: pos.y, vx: Math.cos(angle) * weapon.speed + (part.kind === 'bomb' ? s.vx : 0), vy: Math.sin(angle) * weapon.speed + (part.kind === 'bomb' ? s.vy : 0), damage: weapon.damage, life: weapon.range / Math.max(1, weapon.speed) + 1, target: target.id, penetration: weapon.penetration, splashScale: Math.sqrt(part.weaponScale || 1), caliber: part.weaponScale || 1, guidanceAim: (0, content_1.isGuided)(part.kind) ? (0, math_1.rotate)(surface.x - target.x, surface.y - target.y, -target.bearing) : undefined, guidanceTurn: weapon.turnRate, trail: [] };
        if ((part.weaponScale || 1) > 2)
            w.effects.push({ kind: 'muzzle', x: pos.x, y: pos.y, vx: s.vx, vy: s.vy, life: .3, maxLife: .3, size: Math.max(15, (s.cellSize || 7) * 3), team: s.team, angle });
        if ((0, content_1.weaponDelivery)(part.kind) === 'beam' || (0, content_1.weaponDelivery)(part.kind) === 'contact') {
            const sweep = weapon.contactSweep, rays = sweep?.rays || 1;
            for (let i = 0; i < rays; i++) {
                const theta = angle + (rays > 1 ? (i / (rays - 1) - .5) * (sweep?.arc || 0) : 0);
                const end = { x: pos.x + Math.cos(theta) * weapon.range, y: pos.y + Math.sin(theta) * weapon.range };
                const ray = { ...p, damage: p.damage / rays }, hit = traceShot(w, ray, pos, end);
                w.effects.push({ kind: (0, content_1.weaponDelivery)(part.kind) === 'contact' ? 'bite' : 'beam', weapon: part.kind, x: pos.x, y: pos.y, vx: 0, vy: 0, life: .26, maxLife: .26, size: Math.max(2.5, Math.sqrt(part.weaponScale || 1) * 2), team: s.team, to: hit ? { x: ray.x, y: ray.y } : end });
            }
        }
        else if (weapon.pattern) {
            const pattern = weapon.pattern;
            for (let i = 0; i < pattern.count; i++) {
                const a = angle + (i - (pattern.count - 1) / 2) * pattern.spacing + ((0, math_1.random)(w) - .5) * pattern.jitter;
                w.projectiles.push({ ...p, id: i === 0 ? p.id : ++w.nextId, vx: Math.cos(a) * weapon.speed, vy: Math.sin(a) * weapon.speed, trail: [] });
            }
            const extra = pattern.count - 1;
            w.metrics.shots += extra;
            telemetry.shots += extra;
            if (part.primary)
                telemetry.primaryShots += extra;
            else
                telemetry.secondaryShots += extra;
        }
        else
            w.projectiles.push(p);
    }
}
function moveProjectiles(w) {
    for (const p of w.projectiles) {
        if (p.life <= 0)
            continue;
        p.life -= math_1.DT;
        if ((0, content_1.isGuided)(p.kind) && p.target) {
            const source = w.ships.find(s => s.id === p.source);
            const target = source && source.cap.comms > 100 ? (0, observation_1.contactsForShip)(w, source).find(c => c.id === p.target) : undefined;
            if (target && w.time - target.seen < 2) {
                (0, fire_control_4.guideProjectile)(p, target, math_1.DT);
            }
        }
        const old = { x: p.x, y: p.y };
        p.px = p.x;
        p.py = p.y;
        p.x += p.vx * math_1.DT;
        p.y += p.vy * math_1.DT;
        if (traceShot(w, p, old, { x: p.x, y: p.y }))
            p.life = 0;
        if ((0, content_1.isGuided)(p.kind) && w.tick % 2 === 0) {
            p.trail.push(old);
            if (p.trail.length > 12)
                p.trail.shift();
        }
    }
    w.projectiles = w.projectiles.filter(p => p.life > 0);
}
function combatPower(s) {
    const gunThreat = s.cap.armed > 0 && (s.cap.generation > 1 || s.cap.stored > 1);
    const kineticThreat = s.currentMission.kind === 'ram' && s.cap.mass > 25 && (s.cap.acceleration > .1 || Math.hypot(s.vx, s.vy) > 30);
    const pushThreat = (s.cap.grappleForce || 0) > 0 && s.cap.acceleration > .1;
    const launchThreat = (s.cap.launchReady || 0) > 0 && (s.cap.reserveCraft || 0) > 0;
    return !s.neutral && (gunThreat || kineticThreat || launchThreat || pushThreat || (0, ai_capabilities_1.canRecoverOffense)(s)) ? s.cap.mass : 0;
}
/** Public phase order is both a diagnostic and a contract for extension systems. */
exports.SIMULATION_PHASES = ['arrivals', 'sensors-intent', 'resources', 'motion-contact', 'weapons', 'structure', 'telemetry'];
function commitStructure(w) {
    for (const s of w.ships.slice())
        if (s.dirty) {
            (0, ships_1.splitDisconnected)(w, s);
            (0, ships_1.resolvePower)(s, 0);
        }
}
function step(w, steps = 1) {
    if (!Number.isSafeInteger(steps) || steps < 0)
        throw Error('Step count must be a nonnegative safe integer');
    for (let n = 0; n < steps; n++) {
        w.tick++;
        w.time = w.tick * math_1.DT;
        w.diagnostics = { phase: 'arrivals', phases: [], activeBodies: 0, passiveBodies: 0, spatialQueries: 0, spatialCandidates: 0, bruteCandidates: 0 };
        const phase = (value) => { w.diagnostics.phase = value; w.diagnostics.phases.push(value); };
        try {
            phase('arrivals');
            (0, scenarios_1.updateReinforcements)(w);
            rebuildSpatial(w);
            phase('sensors-intent');
            if (w.tick % 6 === 1) {
                (0, observation_1.refreshSensors)(w);
                for (const s of w.ships)
                    if (s.parts.length) {
                        if ((0, components_1.canAct)(s))
                            planCaptain(w, s);
                        else {
                            s.trace = (0, components_1.capabilityReason)(s) || 'No motion or weapon capability';
                            s.navigation.reason = s.trace;
                        }
                    }
            }
            phase('resources');
            for (const s of w.ships) {
                if ((0, components_1.needsControlRecovery)(s))
                    s.power = { ...((0, permissions_1.winningIntent)(w, s, 'power')?.power || content_1.DOCTRINES[s.initial.doctrine].approach) };
                if ((0, components_1.hasActiveSystems)(s) || (0, components_1.needsControlRecovery)(s) || s.dirty || !s.staticParts) {
                    (0, ships_1.resolvePower)(s, math_1.DT);
                    if (s.cap.repairRate > 0)
                        (0, ships_1.repairSurvivors)(w, s, math_1.DT);
                }
                if ((0, components_1.hasActiveSystems)(s))
                    w.diagnostics.activeBodies++;
                else
                    w.diagnostics.passiveBodies++;
            }
            (0, fleet_support_1.updateFleetSupport)(w, math_1.DT);
            (0, carriers_2.updateCarriers)(w, math_1.DT);
            (0, salvage_1.updateGrapples)(w, math_1.DT);
            phase('motion-contact');
            // A fast fragment can close on a stationary hull. Include rock travel in the
            // same bounded motion budget even when every ship is holding still.
            let rockSteps = 2;
            for (const t of w.terrain)
                if (t.kind === 'asteroid' && (t.hp ?? 1) > 0)
                    rockSteps = Math.max(rockSteps, Math.ceil(Math.hypot(t.vx ?? 0, t.vy ?? 0) * math_1.DT / Math.max(1, t.radius * .5)));
            const substeps = Math.min(12, Math.max(rockSteps, ...w.ships.filter(s => !s.cap.anchored).map(s => Math.ceil(Math.hypot(s.vx, s.vy) * math_1.DT / Math.max(10, Math.min(s.radius * .25, (s.cellSize || 7) * 3))))));
            for (let sub = 0; sub < substeps; sub++) {
                (0, asteroids_1.advanceRocks)(w, math_1.DT / substeps);
                // A common pre-integration index is conservative for the bounded substep movement.
                rebuildSpatial(w, math_1.DT / substeps);
                for (const s of w.ships)
                    moveShip(w, s, math_1.DT / substeps);
                (0, collisions_1.collideHulls)(w);
                commitStructure(w);
            }
            phase('weapons');
            rebuildSpatial(w);
            for (const s of w.ships)
                if (s.parts.length && (0, components_1.hasActiveSystems)(s))
                    fireWeapons(w, s);
            moveProjectiles(w);
            phase('structure');
            (0, drift_1.erodeOutskirts)(w);
            (0, ships_1.processBreaches)(w);
            (0, asteroids_1.fractureRocks)(w);
            commitStructure(w);
            phase('telemetry');
            for (const e of w.effects) {
                e.life -= math_1.DT;
                e.x += e.vx * math_1.DT;
                e.y += e.vy * math_1.DT;
            }
            w.effects = w.effects.filter(e => e.life > 0).slice(-1200);
            (0, scenarios_1.updateObjective)(w);
            if (!w.objective && w.tick % 30 === 0) {
                const powers = [0, 0];
                for (const s of w.ships)
                    powers[s.team] += combatPower(s);
                if (w.time > 4 && !w.ended && (powers[0] === 0 || powers[1] === 0)) {
                    w.ended = true;
                    w.winner = powers[0] === powers[1] ? null : powers[0] > powers[1] ? 0 : 1;
                    (0, ships_1.event)(w, 'system', w.winner === 0 ? 'Battle won: opposing offensive capability neutralized.' : w.winner === 1 ? 'Battle lost: fleet offensive capability neutralized.' : 'Battle ended: no offensive capability remains.', 0);
                }
            }
        }
        finally {
            (0, spatial_1.endIndexPhase)(w);
        }
    }
}
function disableSubsystem(w, shipId, kind) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s)
        return;
    for (const p of s.parts.filter(p => (kind === 'weapons' ? (0, content_1.isWeapon)(p.kind) : p.kind === kind) && p.hp > 0))
        (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    for (const body of w.ships.slice()) {
        if (body.dirty)
            (0, ships_1.splitDisconnected)(w, body);
        (0, ships_1.resolvePower)(body, 0);
    }
    (0, ships_1.event)(w, 'system', `Sandbox intervention: ${kind} modules removed from ${s.name}`, s.team, s.id);
}
function cutShip(w, shipId) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s)
        return;
    for (const p of s.parts.filter(p => p.hp > 0 && p.x - (0, tiles_1.tileWidth)(p) / 2 <= 0 && p.x + (0, tiles_1.tileWidth)(p) / 2 >= 0))
        (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    (0, ships_1.splitDisconnected)(w, s);
    (0, ships_1.resolvePower)(s, 0);
    (0, ships_1.event)(w, 'system', `Sandbox intervention: transverse structural cut in ${s.name}`, s.team, s.id);
}
/** Explicit sandbox wound: remove a visible distal patch, leaving a real growth frontier. */
function exciseTissue(w, shipId) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s?.morphology)
        return;
    const candidates = s.parts.filter(p => p.hp > 0 && !p.controlSource);
    if (!candidates.length)
        return;
    const front = Math.max(...candidates.map(p => p.x));
    const u = s.cellSize || 7, center = { x: front - u * 1.5, y: Math.min(...candidates.filter(p => p.x > front - u * 5).map(p => p.y)) + u * 2 };
    for (const p of candidates)
        if (Math.abs(p.x - center.x) < u * 4 && Math.abs(p.y - center.y) < u * 4)
            (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    (0, ships_1.splitDisconnected)(w, s);
    (0, ships_1.resolvePower)(s, 0);
    (0, ships_1.event)(w, 'system', `Sandbox intervention: distal tissue excised from ${s.name}. Resume to observe finite regrowth.`, s.team, s.id);
}

},
"core/spatial":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BodyIndex = exports.overlaps = exports.bodyBounds = void 0;
exports.indexPhase = indexPhase;
exports.endIndexPhase = endIndexPhase;
exports.queryBodies = queryBodies;
const bodyBounds = (s) => { const r = Math.max(s.radius, s.cap.shieldRadius || 0); return { minX: s.x - r, minY: s.y - r, maxX: s.x + r, maxY: s.y + r }; };
exports.bodyBounds = bodyBounds;
const overlaps = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
exports.overlaps = overlaps;
class BodyIndex {
    constructor(bodies, sweepSeconds = 0) {
        this.levels = new Map();
        for (let order = 0; order < bodies.length; order++) {
            const body = bodies[order];
            if (!body.parts.length)
                continue;
            const bounds = (0, exports.bodyBounds)(body);
            const pad = sweepSeconds * (Math.hypot(body.vx, body.vy) + Math.max(0, body.cap.acceleration) * sweepSeconds) + .01;
            if (sweepSeconds > 0) {
                bounds.minX -= pad;
                bounds.minY -= pad;
                bounds.maxX += pad;
                bounds.maxY += pad;
            }
            const diameter = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
            const size = 256 * 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(1, diameter / 256))));
            let level = this.levels.get(size);
            if (!level) {
                level = { size, cells: new Map(), entries: [] };
                this.levels.set(size, level);
            }
            const entry = { body, bounds, order };
            level.entries.push(entry);
            for (let x = Math.floor(bounds.minX / size); x <= Math.floor(bounds.maxX / size); x++)
                for (let y = Math.floor(bounds.minY / size); y <= Math.floor(bounds.maxY / size); y++) {
                    const key = `${x},${y}`, cell = level.cells.get(key);
                    if (cell)
                        cell.push(entry);
                    else
                        level.cells.set(key, [entry]);
                }
        }
    }
    query(bounds) {
        const found = new Map();
        for (const level of this.levels.values()) {
            const x0 = Math.floor(bounds.minX / level.size), x1 = Math.floor(bounds.maxX / level.size), y0 = Math.floor(bounds.minY / level.size), y1 = Math.floor(bounds.maxY / level.size);
            const add = (e) => { if (!found.has(e.order) && (0, exports.overlaps)(e.bounds, bounds))
                found.set(e.order, e); };
            // A system-wide scan is cheaper than visiting millions of absent cells in a huge query.
            if ((x1 - x0 + 1) * (y1 - y0 + 1) > level.cells.size * 2 + 8)
                for (const e of level.entries)
                    add(e);
            else
                for (let x = x0; x <= x1; x++)
                    for (let y = y0; y <= y1; y++)
                        for (const e of level.cells.get(`${x},${y}`) || [])
                            add(e);
        }
        return [...found.values()].sort((a, b) => a.order - b.order).map(e => e.body);
    }
    circle(x, y, r) { return this.query({ minX: x - r, minY: y - r, maxX: x + r, maxY: y + r }); }
}
exports.BodyIndex = BodyIndex;
// An index is valid only inside an explicitly bracketed simulation phase. Outside a
// phase (editor, test, bridge, manual damage) fall back to current truth, never stale data.
const active = new WeakMap();
function indexPhase(w, sweepSeconds = 0) { active.set(w, new BodyIndex(w.ships, sweepSeconds)); }
function endIndexPhase(w) { active.delete(w); }
function queryBodies(w, x, y, r) {
    const bounds = { minX: x - r, minY: y - r, maxX: x + r, maxY: y + r }, index = active.get(w);
    const result = index ? index.query(bounds) : w.ships.filter(s => s.parts.length && (0, exports.overlaps)((0, exports.bodyBounds)(s), bounds));
    if (w.diagnostics) {
        w.diagnostics.spatialQueries++;
        w.diagnostics.spatialCandidates += result.length;
        w.diagnostics.bruteCandidates += w.ships.length;
    }
    return result;
}

},
"core/specialist-behaviors":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.picketAlly = picketAlly;
exports.specialistStation = specialistStation;
exports.specialistMotion = specialistMotion;
const navigation_1 = require("./navigation");
const fire_control_1 = require("./fire-control");
const traffic_1 = require("./traffic");
const math_1 = require("./math");
function following(s, point, ward, heading, trace) {
    const v = (0, navigation_1.arrivalVelocity)(s, point);
    return { point, velocity: (0, navigation_1.limited)({ x: v.x + ward.vx, y: v.y + ward.vy }, s.cap.maxSpeed), heading, trace };
}
function picketAlly(w, s) {
    return w.ships.filter(a => a !== s && a.team === s.team && !a.neutral && a.cap.mass > s.cap.mass * 1.2 && (a.cap.armed > 0 || (a.cap.launchReady || 0) > 0))
        .map(a => ({ a, value: Math.sqrt(a.cap.mass) / (1 + (0, math_1.dist)(s, a) / 2200) / (1 + w.ships.filter(q => q !== s && q.team === s.team && q.tactical?.role === 'picket' && q.tactical.ally === a.id).length * .6) }))
        .sort((a, b) => b.value - a.value || a.a.id.localeCompare(b.a.id))[0]?.a;
}
/** A material-clear exterior station. Slots persist across losses; role selects placement,
 * not a damage bonus. Tenders stay aft; pickets cover near forward flanks. */
function specialistStation(w, s, ally, target, service) {
    const n = target ? (0, math_1.normalize)(target.x - ally.x, target.y - ally.y) : { x: Math.cos(ally.angle), y: Math.sin(ally.angle) };
    const slot = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `${service ? 'service' : 'picket'}:${ally.root}`));
    // A service station must fit within real beam reach, even when a large ward has a huge radius.
    const r = ally.radius + s.radius + (service ? Math.min(200, (s.cap.serviceRange || 800) * .22) : 190);
    const spacing = 2 * Math.asin((0, math_1.clamp)((s.radius * 2 + 130) / (2 * r), .12, .75));
    const ordinal = slot < 0 ? -slot - 1 : slot, contactWard = ally.tactical?.role === 'melee' || ally.currentMission.kind === 'ram';
    const angle = service ? Math.PI + slot * spacing : (slot < 0 ? -1 : 1) * ((contactWard ? Math.PI / 2 : .62) + ordinal * spacing);
    const axis = Math.atan2(n.y, n.x) + angle;
    const point = { x: ally.x + Math.cos(axis) * r, y: ally.y + Math.sin(axis) * r };
    return following(s, point, ally, target ? Math.atan2(target.y - s.y, target.x - s.x) : ally.angle, `${service ? 'Triage service station' : 'Electronic / interception picket'} · ${ally.name}`);
}
function specialistMotion(w, s, target) {
    // An autonomous muster point travels with the deck. Matching its velocity
    // leaves the exit clear for the next wave as the carrier moves ahead.
    if (s.sortie && s.currentMission.kind === 'move' && s.currentMission.point) {
        const home = w.ships.find(a => a.id === s.sortie.home && a.team === s.team && a.root === s.sortie.carrierRoot);
        if (home) {
            const point = s.currentMission.point;
            return following(s, point, home, Math.atan2(point.y - s.y, point.x - s.x), 'Wing · matching carrier station');
        }
    }
    const role = s.tactical?.role;
    if (role === 'triage' || role === 'picket') {
        const ally = w.ships.find(a => a.team === s.team && a.id === s.tactical?.ally);
        if (ally)
            return specialistStation(w, s, ally, target, role === 'triage');
    }
    if (!target || role !== 'crossfire' && role !== 'siege')
        return;
    const shots = s.combat?.primaryShots || 0;
    let memory = s.maneuver;
    if (!memory || memory.target !== target.id) {
        const lane = (0, traffic_1.signedLane)((0, traffic_1.trafficSlot)(w, s, `crossfire:${target.id}`)), side = lane < 0 ? -1 : 1;
        let bearing = Math.atan2(s.y - target.y, s.x - target.x) + (role === 'crossfire' ? side * (0, math_1.clamp)(.58 + Math.abs(lane) * .22, .58, 1.2) : 0);
        // Weak sectors may influence a nearby flank, never an orbit to the far side of a giant.
        if (role === 'crossfire' && target.quality > .7 && target.snapshot) {
            const shields = target.snapshot.shields, choices = shields.map((v, i) => ({ v, a: target.bearing + i * Math.PI / 2 })).filter(v => Math.abs((0, math_1.normAngle)(v.a - bearing)) < 1);
            const weak = choices.sort((a, b) => a.v - b.v)[0];
            if (weak && weak.v < .35)
                bearing += (0, math_1.clamp)((0, math_1.normAngle)(weak.a - bearing), -.4, .4);
        }
        memory = s.maneuver = { target: target.id, phase: 'approach', since: w.time, side, bearing, shots, cycles: 0 };
    }
    const heading = Math.atan2(target.y - s.y, target.x - s.x), fraction = role === 'siege' ? .78 : .62;
    const range = (0, fire_control_1.batteryEnvelope)(s, target, heading, fraction).range;
    let point = { x: target.x + Math.cos(memory.bearing) * range, y: target.y + Math.sin(memory.bearing) * range };
    // Two captains tracking offset stations on one another can amplify their
    // shared drift. Match retreat along the line of sight, but damp sideways
    // motion so the station error still has to justify sliding across the arena.
    const n = (0, math_1.normalize)(target.x - s.x, target.y - s.y), radial = target.vx * n.x + target.vy * n.y;
    const track = { vx: (target.vx + n.x * radial) * .5, vy: (target.vy + n.y * radial) * .5 };
    if (role === 'crossfire')
        return following(s, point, track, heading, 'Crossfire · holding a committed observed bearing');
    const error = (0, math_1.dist)(s, point), arrived = error < Math.max(70, s.radius * .25);
    if (memory.phase === 'approach' && (arrived || shots > memory.shots)) {
        memory.phase = 'brace';
        memory.since = w.time;
        memory.shots = shots;
    }
    if (memory.phase === 'brace' && (shots > memory.shots && w.time - memory.since > 2 || w.time - memory.since > 12)) {
        memory.phase = 'relocate';
        memory.since = w.time;
        memory.bearing += memory.side * Math.min(.32, Math.max(.06, s.cap.maxSpeed * 5 / Math.max(1, range)));
        memory.side *= -1;
        memory.cycles++;
        w.metrics.siegeCycles = (w.metrics.siegeCycles || 0) + 1;
    }
    if (memory.phase === 'relocate' && (arrived && w.time - memory.since > 1 || w.time - memory.since > 9)) {
        memory.phase = 'approach';
        memory.since = w.time;
        memory.shots = shots;
    }
    point = { x: target.x + Math.cos(memory.bearing) * range, y: target.y + Math.sin(memory.bearing) * range };
    return following(s, point, track, heading, `Siege cycle · ${memory.phase === 'brace' ? 'brace and track' : memory.phase === 'relocate' ? 'bounded displacement' : 'acquire firing station'} · ${memory.cycles} completed`);
}

},
"core/station-navigation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.surveyStation = surveyStation;
exports.chartSegmentBlocked = chartSegmentBlocked;
exports.chartPath = chartPath;
exports.routeWaypoint = routeWaypoint;
exports.nearbyChartWalls = nearbyChartWalls;
const math_1 = require("./math");
const tiles_1 = require("./tiles");
function surveyStation(s) {
    return { id: s.root, name: s.name, x: s.x, y: s.y, angle: s.angle, radius: s.radius,
        walls: s.parts.filter(p => p.hp > 0).map(p => ({ x: p.x, y: p.y, width: (0, tiles_1.tileWidth)(p), height: (0, tiles_1.tileHeight)(p) })) };
}
function rayBox(a, b, x, y, hw, hh) {
    let lo = 0, hi = 1;
    for (const [p, v, min, max] of [[a.x, b.x - a.x, x - hw, x + hw], [a.y, b.y - a.y, y - hh, y + hh]]) {
        if (Math.abs(v) < 1e-8) {
            if (p < min || p > max)
                return false;
            continue;
        }
        let t1 = (min - p) / v, t2 = (max - p) / v;
        if (t1 > t2)
            [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
        if (lo > hi)
            return false;
    }
    return true;
}
function chartSegmentBlocked(w, a, b, clearance = 0) {
    for (const s of w.chart?.structures || []) {
        const p = (0, math_1.rotate)(a.x - s.x, a.y - s.y, -s.angle), q = (0, math_1.rotate)(b.x - s.x, b.y - s.y, -s.angle);
        for (const wall of s.walls) {
            if (rayBox(p, q, wall.x, wall.y, wall.width / 2 + clearance, wall.height / 2 + clearance))
                return true;
        }
    }
    return false;
}
/** Small visibility-graph route search. Graph edges must have real hull clearance. */
function chartPath(w, start, goal, clearance) {
    if (!chartSegmentBlocked(w, start, goal, clearance))
        return [goal];
    const nodes = [start, goal, ...(w.chart?.nodes || [])], costs = nodes.map(() => Infinity), prev = nodes.map(() => -1), closed = new Set();
    costs[0] = 0;
    for (let k = 0; k < nodes.length; k++) {
        let u = -1;
        for (let i = 0; i < nodes.length; i++)
            if (!closed.has(i) && (u < 0 || costs[i] < costs[u]))
                u = i;
        if (u < 0 || !Number.isFinite(costs[u]))
            break;
        if (u === 1) {
            const path = [];
            for (let j = 1; j > 0; j = prev[j])
                path.unshift({ ...nodes[j] });
            return path;
        }
        closed.add(u);
        for (let v = 1; v < nodes.length; v++) {
            if (closed.has(v))
                continue;
            const distance = (0, math_1.dist)(nodes[u], nodes[v]);
            if (costs[u] + distance >= costs[v])
                continue;
            if (chartSegmentBlocked(w, nodes[u], nodes[v], clearance))
                continue;
            costs[v] = costs[u] + distance;
            prev[v] = u;
        }
    }
    return undefined;
}
function routeWaypoint(w, s, goal) {
    if (!w.chart?.structures.length || s.compound || s.cap.anchored)
        return { point: goal, routed: false, blocked: false };
    const clearance = Math.max(30, s.radius * .92), r = s.chartRoute;
    if (!r || (0, math_1.dist)(r.goal, goal) > Math.max(200, s.radius * .4) || w.time - r.checked > 4) {
        const path = chartPath(w, s, goal, clearance);
        s.chartRoute = { goal: { ...goal }, points: path || [], checked: w.time, blocked: !path };
    }
    const route = s.chartRoute;
    while (route.points.length > 1 && (0, math_1.dist)(s, route.points[0]) < Math.max(100, s.radius * .6))
        route.points.shift();
    if (route.blocked)
        return { point: { x: s.x, y: s.y }, routed: true, blocked: true };
    return { point: route.points[0] || goal, routed: route.points.length > 1, blocked: false };
}
/** Local chart material for collision avoidance inside a station's convex envelope. */
function nearbyChartWalls(w, s, distance) {
    const out = [];
    for (const st of w.chart?.structures || []) {
        const local = (0, math_1.rotate)(s.x - st.x, s.y - st.y, -st.angle);
        // A single closest point per wall prevents the outer bounding circle from filling the nave.
        for (let i = 0; i < st.walls.length; i++) {
            const wall = st.walls[i];
            const p = { x: (0, math_1.clamp)(local.x, wall.x - wall.width / 2, wall.x + wall.width / 2), y: (0, math_1.clamp)(local.y, wall.y - wall.height / 2, wall.y + wall.height / 2) };
            if ((0, math_1.dist)(local, p) > distance)
                continue;
            const v = (0, math_1.rotate)(p.x, p.y, st.angle);
            out.push({ x: st.x + v.x, y: st.y + v.y, radius: 5, id: st.id + ':' + i });
        }
    }
    return out;
}

},
"core/strike-runs":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.strikeRun = strikeRun;
const fire_control_1 = require("./fire-control");
const math_1 = require("./math");
const content_1 = require("./content");
const navigation_1 = require("./navigation");
function strikeRun(w, s, target, side = 1) {
    // Coarse radar bounds are not a hull face. Acquire a silhouette before planning a close pass.
    // Otherwise a point guessed inside a station's bounding circle becomes an accidental ram order.
    if (!target.snapshot) {
        s.attackRun = undefined;
        const out = (0, math_1.normalize)(s.x - target.x, s.y - target.y), stand = target.radius + Math.max(240, s.radius * 3);
        const point = { x: target.x + out.x * stand, y: target.y + out.y * stand };
        return { point, velocity: (0, navigation_1.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: 'Strike run · acquiring a close hull solution' };
    }
    let run = s.attackRun;
    const surface = (0, fire_control_1.targetSurface)(s, target), normal = (0, math_1.normalize)(s.x - surface.x, s.y - surface.y);
    const tangent = { x: -normal.y * side, y: normal.x * side };
    const clearance = Math.max(90, s.radius * 1.8), span = Math.max(500, s.cap.maxSpeed * 1.25);
    const bomb = s.parts.some(p => p.hp > 0 && p.kind === 'bomb');
    const range = bomb ? clearance : Math.max(clearance, 210);
    if (!run || run.target !== target.id || w.time - run.began > 70) {
        const release = { x: surface.x + normal.x * range, y: surface.y + normal.y * range };
        run = s.attackRun = { target: target.id, phase: 'approach', side, surface: { x: surface.x, y: surface.y }, normal, tangent,
            start: { x: release.x - tangent.x * span * .7, y: release.y - tangent.y * span * .7 }, release,
            exit: { x: release.x + tangent.x * span + normal.x * Math.max(1100, s.cap.maxSpeed * 2.8), y: release.y + tangent.y * span + normal.y * Math.max(1100, s.cap.maxSpeed * 2.8) },
            began: w.time, firedAtStart: s.lastBombRelease ?? -1 };
    }
    const ready = s.parts.some(p => p.hp > 0 && p.connected && (bomb ? p.kind === 'bomb' : (0, content_1.isWeapon)(p.kind)) && p.cooldown < .3);
    if (run.phase === 'approach' && (0, math_1.dist)(s, run.start) < Math.max(120, s.cap.maxSpeed * .32)) {
        run.phase = 'release';
        run.began = w.time;
    }
    if (run.phase === 'release' && ((bomb && (s.lastBombRelease ?? -1) > run.firedAtStart) || !bomb && w.time - run.began > 6 && (0, math_1.dist)(s, run.release) < 500 || w.time - run.began > 20))
        run.phase = 'egress';
    if (run.phase === 'egress' && (0, math_1.dist)(s, run.exit) < Math.max(220, s.cap.maxSpeed)) {
        run.phase = 'rearm';
        run.began = w.time;
    }
    if (run.phase === 'rearm' && ready && w.time - run.began >= .3) {
        s.attackRun = undefined;
        return strikeRun(w, s, target, -side);
    }
    const point = run.phase === 'approach' ? run.start : run.phase === 'release' ? { x: run.release.x + run.tangent.x * span * .55, y: run.release.y + run.tangent.y * span * .55 } : run.exit;
    let velocity = (0, navigation_1.arrivalVelocity)(s, point);
    if (run.phase === 'release') {
        // Keep passing the face, not braking to zero against the armor. Inertial bombs inherit this motion.
        const n = (0, math_1.normalize)(point.x - s.x, point.y - s.y), speed = Math.min(s.cap.maxSpeed * .55, Math.max(120, span * .28));
        velocity = (0, navigation_1.limited)({ x: n.x * speed + target.vx, y: n.y * speed + target.vy }, s.cap.maxSpeed);
    }
    const heading = Math.atan2(velocity.y, velocity.x);
    const traces = { approach: 'Strike run · entering shield perimeter', release: bomb ? 'Strike run · bomb release window' : 'Strike run · strafing the exposed face', egress: 'Strike run · weapons away / breaking clear', rearm: 'Strike run · rearming beyond the hull' };
    return { point, velocity, heading, trace: traces[run.phase] };
}

},
"core/tactical-planner":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.impactTarget = impactTarget;
exports.selectTactic = selectTactic;
exports.orderedTactic = orderedTactic;
exports.tacticalPower = tacticalPower;
exports.recordProgress = recordProgress;
const fleet_support_1 = require("./fleet-support");
const specialist_behaviors_1 = require("./specialist-behaviors");
const ai_capabilities_1 = require("./ai-capabilities");
const math_1 = require("./math");
const MIN_COMMIT = 6, SWITCH_MARGIN = 12;
function value(c) { return 1 + Math.sqrt(Math.max(0, c.massEstimate || c.radius * c.radius * .025)) / 35 + (c.carrierEstimate || 0) * 2 + (c.threat || 0) * .7; }
function impactTarget(s, reports, explicit) {
    const usable = reports.filter(c => !c.neutral && c.assessment !== 'unarmed');
    if (explicit)
        return usable.find(c => c.id === explicit);
    return usable.map(c => {
        const d = Math.max(1, (0, math_1.dist)(s, c)), closing = ((c.vx - s.vx) * (c.x - s.x) + (c.vy - s.vy) * (c.y - s.y)) / d;
        const reachable = closing < Math.max(30, s.cap.maxSpeed) * .85;
        return { c, score: reachable ? value(c) / (1 + Math.max(0, d - c.radius - s.radius) / 1200) : 0 };
    })
        .sort((a, b) => b.score - a.score || a.c.id.localeCompare(b.c.id)).find(r => r.score > 0)?.c;
}
function screenAlly(w, s, target) {
    if (!target)
        return;
    return w.ships.filter(a => a !== s && a.team === s.team && !a.neutral && a.root !== s.root && (a.cap.armed > 0 || (a.cap.launchReady || 0) > 0) && a.cap.mass > s.cap.mass * .7 && (0, math_1.dist)(s, a) < s.radius + a.radius + 4500)
        .map(a => {
        const count = w.ships.filter(q => q !== s && q.team === s.team && q.tactical?.role === 'screen' && q.tactical.ally === a.id).length;
        return { a, score: (Math.sqrt(a.cap.mass) * (1 + (a.cap.reserveCraft || 0) / 20)) / (1 + (0, math_1.dist)(s, a) / 2000) / (1 + count * 3) };
    })
        .sort((a, b) => b.score - a.score || a.a.id.localeCompare(b.a.id))[0]?.a;
}
function selectTactic(w, s, reports, d, target, explicitTarget) {
    const a = (0, ai_capabilities_1.assessShip)(s), disarmed = a.usableWeapons === 0, options = [], add = (role, score, eligible, reason, extra = {}) => options.push({ role, score, eligible, reason, target: target?.id, ...extra });
    const live = reports.filter(c => w.time - c.seen < 1.2 && !c.neutral), enemy = live.find(c => c.id === target?.id), threat = enemy && enemy.assessment !== 'unarmed';
    const last = s.tactical, wasRecovering = last?.role === 'recover';
    const recoveryPolicy = d.recovery ?? { enter: .72, exit: .92, reserveLow: .2, reserveReady: .65, min: 4, max: 16, cooldown: 14 };
    const cooldown = !!s.behaviorMemory && !s.behaviorMemory.resting && w.time - s.behaviorMemory.since < recoveryPolicy.cooldown;
    const reserve = (s.cap.regenCapacity || 0) > 0 ? (s.cap.regenCharge || 0) / s.cap.regenCapacity : 0;
    const needsRepair = a.repairWork > Math.max(10, a.repairRate * .4) || a.canRegrow;
    const recoverable = a.repairRate > 0 && (needsRepair || !!s.cap.regenCapacity && reserve < recoveryPolicy.reserveReady);
    const elapsed = wasRecovering ? w.time - last.since : 0;
    const ready = s.cap.integrity >= recoveryPolicy.exit && reserve >= recoveryPolicy.reserveReady && !a.canRegrow;
    const spentRecovery = wasRecovering && (elapsed >= recoveryPolicy.max || elapsed >= recoveryPolicy.min && ready);
    const trigger = disarmed && a.canRegrow || s.cap.integrity < recoveryPolicy.enter && (d.behavior === 'regenerate' || !!d.recovery && reserve <= recoveryPolicy.reserveLow);
    const recovery = !!enemy && recoverable && !cooldown && !spentRecovery && (wasRecovering || trigger);
    const committedWing = (s.flight?.active || 0) >= Math.max(1, s.parts.filter(p => p.hp > 0 && p.deck).reduce((n, p) => n + (p.deck?.activeLimit || 0), 0) * .75) || s.wingPlan?.phase === 'attack';
    const supporting = a.decks > 0 && (a.stock === 0 || committedWing) && !disarmed;
    const ally = a.mobile && a.shielding > 80 ? screenAlly(w, s, enemy) : undefined;
    const service = (s.cap.serviceRate || 0) > 0 && d.behavior === 'triage' ? (0, fleet_support_1.supportAlly)(w, s) : undefined;
    const ward = d.behavior === 'picket' && a.mobile ? (0, specialist_behaviors_1.picketAlly)(w, s) : undefined;
    const ram = !service && !ward && a.mobile && disarmed && a.decks === 0 && (s.cap.grappleForce || 0) <= 0 ? impactTarget(s, live, explicitTarget) : undefined;
    add('triage', 88, !!service, 'Maintain a finite-stock service station; prioritize useful casualties', { ally: service?.id });
    add('picket', 70, !!ward, 'Reserve an exterior defensive / communications station', { ally: ward?.id });
    add('crossfire', 66, a.mobile && !disarmed && d.behavior === 'crossfire' && !!enemy, 'Commit an oblique bearing from observed geometry, not an endless orbit');
    add('siege', 66, !disarmed && d.behavior === 'siege' && !!enemy, 'Acquire a battery station, track a volley, then make a bounded displacement');
    add('engage', 40, !disarmed, 'Use surviving fitted weapons');
    // Ordinary line captains fitted for contact must close even with long-range
    // secondaries. Specialist stations and explicit movement keep their own policies.
    const fittedContact = a.contactBattery && !d.behavior && s.currentMission.kind === 'engage';
    add('melee', 64, a.melee > 0 && (d.behavior === 'melee' || fittedContact), 'Commit an actual mandible to observed material');
    add('guard', 60, !disarmed && d.behavior === 'guard', 'Maintain a useful exterior guard station');
    add('launch-support', 76, a.decks > 0 && a.stock > 0 && !supporting, 'Protect the flight lane and coordinate finite sorties');
    add('fire-support', 67, supporting, a.stock === 0 ? 'Deck empty: advance to a real supporting battery envelope' : 'Wing committed: advance in support while retaining finite replacements');
    add('recover', 90, recovery, `Recharge and mend; return at ${Math.round(recoveryPolicy.reserveReady * 100)}% reserve / ${Math.round(recoveryPolicy.exit * 100)}% integrity, or ${recoveryPolicy.max}s deadline`);
    add('screen', 94, !!ally && disarmed, 'Guns lost: interpose a real shield sector ahead of an armed ally', { ally: ally?.id });
    add('ram', 79 + d.aggression * 10, !!ram, 'Guns lost: commit mass and surviving drives against observed value', { target: ram?.id });
    add('withdraw', a.installedWeapons ? 73 : 15, !!threat && s.cap.integrity < d.retreat && !wasRecovering, 'Survival threshold; keep facing and firing while opening a bounded gap');
    add('withdraw', 5, true, 'No useful offensive or support option; hold outside immediate contact');
    const ranked = options.filter(o => o.eligible).sort((a, b) => b.score - a.score || a.role.localeCompare(b.role));
    let choice = ranked[0], current = ranked.find(o => o.role === last?.role && o.target === last.target && o.ally === last.ally);
    if (current && last && w.time < last.committedUntil && choice.score < current.score + SWITCH_MARGIN)
        choice = current;
    // Revoke a role immediately when hardware/observations fail its gate; never wait out a lease.
    const changed = !last || choice.role !== last.role || choice.target !== last.target || choice.ally !== last.ally;
    if (changed) {
        w.metrics.tacticalSwitches = (w.metrics.tacticalSwitches || 0) + 1;
        if (wasRecovering && choice.role !== 'recover') {
            s.behaviorMemory = { resting: false, since: w.time };
        }
        if (choice.role === 'recover' && !wasRecovering)
            s.behaviorMemory = { resting: true, since: w.time };
    }
    const result = { ...choice, since: choice.role === 'recover' && wasRecovering ? last.since : changed ? w.time : last.since, committedUntil: changed ? w.time + MIN_COMMIT : last.committedUntil, alternatives: options, progress: changed ? undefined : last.progress };
    s.tactical = result;
    return result;
}
function orderedTactic(w, s, nav) {
    s.tactical = { role: 'ordered', score: 100, eligible: true, reason: `${nav.actor} owns movement · ${nav.manual ? 'manual helm' : nav.mission?.kind || 'mission'}`, since: nav.issued, committedUntil: nav.until, alternatives: [] };
}
/** Tactical intent determines allocation, not the ship's class. Explicit power remains upstream. */
function tacticalPower(s, d, mission, nav, distance, range) {
    if (nav?.manual || mission.kind === 'move' || mission.kind === 'retreat')
        return { engines: .76, weapons: .14, shields: .10 };
    if (mission.kind === 'ram')
        return { engines: .94, weapons: 0, shields: .06 };
    // Circling needs sustained lateral thrust. A broadside can return that
    // power to the battery once beam-on. Explicit power leases still win.
    if (s.aim && nav?.mission?.kind === 'orbit')
        return { engines: .48, weapons: .34, shields: .18 };
    if (s.aim && nav?.mission?.kind === 'broadside' && Math.abs((0, math_1.normAngle)(s.desiredAngle - s.angle)) > .15)
        return { engines: .60, weapons: .22, shields: .18 };
    if (s.tactical?.role === 'screen')
        return { engines: .22, weapons: 0, shields: .78 };
    if (s.tactical?.role === 'triage')
        return { engines: .48, weapons: .15, shields: .37 };
    if (s.tactical?.role === 'picket')
        return { engines: .44, weapons: .42, shields: .14 };
    if (s.tactical?.role === 'siege')
        return { ...(s.maneuver?.phase === 'brace' ? d.attack : d.approach) };
    if (s.tactical?.role === 'crossfire')
        return { ...d.approach };
    if (s.tactical?.role === 'recover')
        return { engines: .60, weapons: .25, shields: .15 };
    if (s.tactical?.role === 'withdraw')
        return { ...d.withdraw };
    const travelling = (0, math_1.dist)(s, s.desired) > Math.max(100, s.radius * .15);
    if (s.tactical?.role === 'launch-support')
        return travelling ? { engines: .45, weapons: .40, shields: .15 } : { engines: .12, weapons: .58, shields: .30 };
    if (s.tactical?.role === 'fire-support')
        return travelling ? { engines: .54, weapons: .26, shields: .20 } : { engines: .16, weapons: .47, shields: .37 };
    if (s.tactical?.role === 'melee' || d.behavior === 'melee')
        return { ...(travelling ? d.approach : d.attack) };
    return { ...(s.assault?.phase === 'release' ? d.attack : s.assault?.phase === 'egress' || s.attackRun?.phase === 'egress' ? d.withdraw : s.attackRun?.phase === 'approach' || distance > range * 1.12 ? d.approach : d.attack) };
}
/** Detect stalled work using position OR actual fire. Expose it; don't invent a success. */
function recordProgress(w, s) {
    const plan = s.tactical;
    if (!plan || plan.role === 'ordered')
        return;
    const distance = (0, math_1.dist)(s, s.desired), shots = (plan.role === 'melee' ? s.combat?.primaryShots : s.combat?.shots) || 0, old = plan.progress;
    // A missed mandible swing is effort, not progress. Contact work comes from real
    // material/shield receipts, so obstructed swipes cannot hide an ineffective pose.
    const work = plan.role === 'melee' ? (s.combat?.contactDamage || 0) + (s.combat?.contactShieldDamage || 0) : shots;
    if (!old) {
        plan.progress = { distance, since: w.time, shots, work, stalled: false, attempts: 0 };
        return;
    }
    const arrivedIsWork = ['screen', 'guard', 'recover', 'launch-support', 'withdraw', 'triage', 'picket'].includes(plan.role);
    const improved = distance < old.distance - Math.max(4, s.radius * .015) || work > (old.work ?? old.shots) || arrivedIsWork && distance < Math.max(30, s.radius * .06);
    if (improved) {
        plan.progress = { distance, since: w.time, shots, work, stalled: false, attempts: old.attempts };
        return;
    }
    const turnTime = Math.sqrt(2 * Math.abs((0, math_1.normAngle)(s.desiredAngle - s.angle)) / Math.max(.0001, s.cap.turn));
    if (w.time - old.since > (0, math_1.clamp)(8 + turnTime, 12, 35)) {
        old.stalled = true;
        old.attempts++;
        old.since = w.time;
        old.distance = distance;
        old.shots = shots;
        old.work = work;
        // Re-solve the mount / lane, not a teleport or forced target-health change.
        if (plan.role === 'melee') {
            const last = s.engagement;
            s.engagement = last ? { target: last.target, mount: -1, since: w.time, failedMount: last.mount } : undefined;
            plan.committedUntil = w.time;
        }
    }
}

},
"core/tiles":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tileHeight = exports.tileWidth = void 0;
exports.tilePolygon = tilePolygon;
exports.populateGrid = populateGrid;
exports.mergeMundane = mergeMundane;
exports.segmentPolygon = segmentPolygon;
exports.raycastTile = raycastTile;
const math_1 = require("./math");
const tileWidth = (p) => p.width ?? math_1.CELL;
exports.tileWidth = tileWidth;
const tileHeight = (p) => p.height ?? math_1.CELL;
exports.tileHeight = tileHeight;
function tilePolygon(p) {
    const a = (p.width ?? math_1.CELL) / 2, b = (p.height ?? math_1.CELL) / 2;
    const local = p.shape === 'wedge' ? (p.wedgeSide === -1 ? [[-a, -b], [a, b], [-a, b]] : [[-a, -b], [a, -b], [-a, b]]) : [[-a, -b], [a, -b], [a, b], [-a, b]];
    return local.map(([x, y]) => ({ x: p.x + x, y: p.y + y }));
}
function populateGrid(s) {
    s.grid = new Map();
    for (const p of s.parts)
        if (p.hp > 0)
            for (let x = 0; x < (p.spanX ?? 1); x++)
                for (let y = 0; y < (p.spanY ?? 1); y++)
                    s.grid.set((0, math_1.key)(p.gx + x, p.gy + y), p);
    const neighbors = new Map();
    const connect = (p, q) => { if (!q || p === q)
        return; let set = neighbors.get(p.id); if (!set) {
        set = new Set();
        neighbors.set(p.id, set);
    } set.add(q.id); };
    for (const p of s.parts) {
        if (p.hp <= 0)
            continue;
        const sx = p.spanX ?? 1, sy = p.spanY ?? 1;
        for (let x = 0; x < sx; x++) {
            connect(p, s.grid.get((0, math_1.key)(p.gx + x, p.gy - 1)));
            connect(p, s.grid.get((0, math_1.key)(p.gx + x, p.gy + sy)));
        }
        for (let y = 0; y < sy; y++) {
            connect(p, s.grid.get((0, math_1.key)(p.gx - 1, p.gy + y)));
            connect(p, s.grid.get((0, math_1.key)(p.gx + sx, p.gy + y)));
        }
    }
    s.structuralGraph = new Map([...neighbors].map(([id, ns]) => [id, [...ns]]));
}
/** Greedy rectangular packing: hardware never merges, gaps stay gaps, mass and HP are conserved.
 * Truss/bulkhead material factors are applied during generation, not silently by the optimizer. */
function mergeMundane(parts, unit, style) {
    if (unit === math_1.CELL && style === 'plates')
        return parts;
    const map = new Map(parts.map(p => [(0, math_1.key)(p.gx, p.gy), p])), used = new Set(), out = [];
    for (const p of parts) {
        if (used.has(p.id))
            continue;
        if (!['armor', 'structure'].includes(p.kind) || p.shape === 'wedge') {
            out.push(p);
            used.add(p.id);
            continue;
        }
        const limits = p.kind === 'armor' ? [3, 1] : style === 'bulkheads' ? (Math.abs(p.gx) % 5 === 0 ? [1, 6] : [4, 1]) : style === 'truss' ? [4, 2] : [2, 2];
        const same = (q) => q && !used.has(q.id) && q.kind === p.kind && q.layer === p.layer && q.material === p.material && q.shape !== 'wedge' && Math.abs(q.maxHp - p.maxHp) < .001;
        let sx = 1, sy = 1;
        while (sx < limits[0] && same(map.get((0, math_1.key)(p.gx + sx, p.gy))))
            sx++;
        while (sy < limits[1] && Array.from({ length: sx }, (_, dx) => same(map.get((0, math_1.key)(p.gx + dx, p.gy + sy)))).every(Boolean))
            sy++;
        let mass = 0, hp = 0;
        for (let dx = 0; dx < sx; dx++)
            for (let dy = 0; dy < sy; dy++) {
                const q = map.get((0, math_1.key)(p.gx + dx, p.gy + dy));
                used.add(q.id);
                mass += q.mass;
                hp += q.maxHp;
            }
        out.push({ ...p, x: (p.gx + (sx - 1) / 2) * unit, y: (p.gy + (sy - 1) / 2) * unit, width: sx * unit, height: sy * unit, spanX: sx, spanY: sy, mass, hp, maxHp: hp, shape: p.kind === 'structure' && style === 'truss' ? 'truss' : 'rect' });
    }
    return out;
}
/** Convex clipping returns the entering fraction, including exact triangular wedge boundaries. */
function segmentPolygon(a, b, poly) {
    let lo = 0, hi = 1;
    const vx = b.x - a.x, vy = b.y - a.y;
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], ex = q.x - p.x, ey = q.y - p.y;
        const c = ex * (a.y - p.y) - ey * (a.x - p.x), v = ex * vy - ey * vx;
        if (Math.abs(v) < 1e-12) {
            if (c < -.00001)
                return;
            continue;
        }
        const t = -c / v;
        if (v > 0)
            lo = Math.max(lo, t);
        else
            hi = Math.min(hi, t);
        if (lo > hi + 1e-8)
            return;
    }
    return lo >= 0 && lo <= 1 ? lo : undefined;
}
function raycastTile(s, a, b, ignorePart) {
    const p = (0, math_1.rotate)(a.x - s.x, a.y - s.y, -s.angle), q = (0, math_1.rotate)(b.x - s.x, b.y - s.y, -s.angle), u = s.cellSize ?? math_1.CELL;
    if (!s.collisionHull.length)
        return;
    const xs = s.collisionHull.map(v => v.x), ys = s.collisionHull.map(v => v.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    let lo = 0, hi = 1;
    for (const [x, d, min, max] of [[p.x, q.x - p.x, minX, maxX], [p.y, q.y - p.y, minY, maxY]]) {
        if (Math.abs(d) < 1e-9) {
            if (x < min || x > max)
                return;
        }
        else {
            let t1 = (min - x) / d, t2 = (max - x) / d;
            if (t1 > t2)
                [t1, t2] = [t2, t1];
            lo = Math.max(lo, t1);
            hi = Math.min(hi, t2);
            if (lo > hi)
                return;
        }
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) * (hi - lo) / (u * .42))), seen = new Set();
    let best;
    for (let i = 0; i <= steps; i++) {
        const t = lo + (hi - lo) * i / steps, lx = p.x + (q.x - p.x) * t, ly = p.y + (q.y - p.y) * t;
        const gx = Math.floor((lx + s.offsetX) / u + .5), gy = Math.floor((ly + s.offsetY) / u + .5), part = s.grid.get((0, math_1.key)(gx, gy));
        if (!part || part.id === ignorePart || part.hp <= 0 || seen.has(part.id))
            continue;
        seen.add(part.id);
        const hit = segmentPolygon(p, q, tilePolygon(part));
        if (hit !== undefined && (!best || hit < best.t))
            best = { part, t: hit, point: { x: a.x + (b.x - a.x) * hit, y: a.y + (b.y - a.y) * hit } };
        if (best && t > best.t + .01)
            break;
    }
    return best;
}

},
"core/traffic":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signedLane = void 0;
exports.trafficSlot = trafficSlot;
exports.inLaunchLane = inLaunchLane;
const permissions_1 = require("./permissions");
const reservations = new WeakMap();
function trafficSlot(w, s, anchor) {
    let anchors = reservations.get(w);
    if (!anchors) {
        anchors = new Map();
        reservations.set(w, anchors);
    }
    let slots = anchors.get(anchor);
    if (!slots) {
        slots = new Map();
        anchors.set(anchor, slots);
    }
    let index = slots.get(s.root);
    if (index === undefined) {
        // Reuse vacated reservations without ever renumbering a surviving root.
        const live = new Set(w.ships.filter(s => s.parts.length).map(s => s.root));
        for (const root of slots.keys())
            if (!live.has(root))
                slots.delete(root);
        const used = new Set(slots.values());
        index = 0;
        while (used.has(index))
            index++;
        slots.set(s.root, index);
    }
    s.trafficSlot = { anchor, index };
    return index;
}
/** 0, -1, +1, -2, +2... Fixed spacing avoids roster-size-dependent lane changes. */
const signedLane = (slot) => slot === 0 ? 0 : (slot % 2 ? -1 : 1) * Math.ceil(slot / 2);
exports.signedLane = signedLane;
/** Only a pilot actively following the surviving bay's local route can coordinate
 * with its parent. A player-directed ship or drifting wreck is ordinary traffic. */
function inLaunchLane(w, home, craft) {
    const route = craft.departure;
    return !!route && route.carrierRoot === home.root && craft.team === home.team && craft.cap.acceleration > .1
        && !(0, permissions_1.winningIntent)(w, craft, 'movement')
        && (home.staticParts?.modules || home.parts).some(p => p.id === route.bayId && p.hp > 0 && p.deck);
}

},
"core/types":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

},
"core/validation":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBlueprint = validateBlueprint;
exports.validateScenario = validateScenario;
const scenarios_1 = require("./scenarios");
const content_1 = require("./content");
const math_1 = require("./math");
function validateBlueprint(value) {
    const x = value;
    if (!x || typeof x !== 'object' || Array.isArray(x) || !Object.prototype.hasOwnProperty.call(content_1.HULLS, x.hull))
        throw Error('Unknown hull');
    if (typeof x.name !== 'string' || x.name.length < 1 || x.name.length > 64)
        throw Error('Name must be 1–64 characters');
    if (x.wing !== undefined && !['interceptor', 'bomber'].includes(x.wing))
        throw Error('Invalid carried wing');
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
    if (x.armorLayers !== undefined && (!Number.isInteger(x.armorLayers) || x.armorLayers < 1 || x.armorLayers > 4))
        throw Error('Armor layers must be 1–4');
    if (x.shieldRadius !== undefined && (!(0, math_1.finite)(x.shieldRadius) || x.shieldRadius < 1.02 || x.shieldRadius > 1.85))
        throw Error('Shield radius must be 1.02–1.85');
    if (x.targetPolicy !== undefined && !['threat', 'nearest', 'finish'].includes(x.targetPolicy))
        throw Error('Invalid target policy');
    return (0, content_1.blueprint)(x.hull, { wing: x.wing || 'interceptor', flightMode: x.flightMode || 'auto', batteryLayout: x.batteryLayout || (0, content_1.blueprint)(x.hull).batteryLayout, hull: x.hull, name: x.name, armor: x.armor, reactor: x.reactor, engine: x.engine, weapon: x.weapon, utility: x.utility || 'standard', defense: x.defense, redundancy: x.redundancy, doctrine: x.doctrine, reactorType: x.reactorType || 'stable', armorMaterial: x.armorMaterial || 'steel', armorLayout: x.armorLayout || 'uniform', tileStyle: x.tileStyle || 'plates', armorLayers: x.armorLayers || 1, shieldRadius: x.shieldRadius || 1.08, targetPolicy: x.targetPolicy || 'threat' });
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

},
"core/weapon-primitives":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetCharge = resetCharge;
exports.chargeReady = chargeReady;
exports.splitImpact = splitImpact;
const content_1 = require("./content");
function resetCharge(p) { p.fireWarmup = undefined; }
function chargeReady(p, target, time, dt) {
    const duration = (0, content_1.isWeapon)(p.kind) ? content_1.WEAPONS[p.kind].windup : undefined;
    if (!duration)
        return true;
    if (p.hp <= 0 || !p.connected || p.controlled === false || p.supplied < .03 || p.cooldown > 0) {
        resetCharge(p);
        return false;
    }
    let warm = p.fireWarmup;
    if (!warm || warm.target !== target || time - warm.lastValid > dt * 1.6)
        warm = p.fireWarmup = { target, progress: 0, lastValid: time };
    warm.lastValid = time;
    warm.progress += dt * Math.min(1, p.supplied) * Math.max(.2, p.hp / p.maxHp);
    if (warm.progress + 1e-8 < duration)
        return false;
    resetCharge(p);
    return true;
}
/** Divide the post-shield budget before armor. Sparse hits can waste splash.
 * Existing profiles without a share retain their original area falloff. */
function splitImpact(kind, parts, hit, damage, scale) {
    const weapon = content_1.WEAPONS[kind], share = weapon.splashShare;
    if (share === undefined)
        return;
    const radius = weapon.splash * scale, neighbors = [];
    let weight = 0;
    for (const part of parts) {
        if (part === hit || part.hp <= 0)
            continue;
        const distance = Math.hypot(part.x - hit.x, part.y - hit.y);
        if (distance >= radius)
            continue;
        const falloff = 1 - distance / radius;
        neighbors.push([part, falloff]);
        weight += falloff;
    }
    const unit = damage * share / Math.max(1, weight);
    for (const entry of neighbors)
        entry[1] *= unit;
    return { direct: damage * (1 - share), neighbors };
}

},
"web/aftermath":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Aftermath = void 0;
exports.vaultPosition = vaultPosition;
const math_1 = require("../core/math");
const dom_1 = require("./dom");
// Capture the last known location on friendly hardware. A lost payload need not destroy its carrier.
function vaultPosition(w) {
    const o = w.objective;
    if (o?.kind !== 'extract')
        return;
    for (const ship of w.ships) {
        if (ship.team !== 0 || ship.root !== o.targetRoot)
            continue;
        const vault = ship.parts.find(p => p.id === o.payloadId && p.hp > 0);
        if (!vault)
            continue;
        const offset = (0, math_1.rotate)(vault.x, vault.y, ship.angle);
        return { x: ship.x + offset.x, y: ship.y + offset.y };
    }
}
// Keep the committed World intact. Only copies of the effects have a post-battle clock.
class Aftermath {
    constructor(app, w, headline, lastVault) {
        this.app = app;
        this.first = true;
        this.scene = { ...w, effects: w.effects.map(e => ({ ...e })) };
        if (w.objective?.kind === 'extract' && lastVault && !vaultPosition(w)) {
            this.marker = lastVault;
            const p = app.renderer.toScreen(lastVault.x, lastVault.y);
            if (p.x < 100 || p.x > app.renderer.width - 100 || p.y < 80 || p.y > app.renderer.height - 140) {
                app.view.x = lastVault.x;
                app.view.y = lastVault.y;
            }
        }
        if (app.view.hero)
            app.pilot.exit(false);
        app.view.pending = undefined;
        (0, dom_1.$)('outcome-title').textContent = headline;
        (0, dom_1.$)('outcome-time').textContent = `${w.time.toFixed(1)} s · ${w.winner === 0 ? 'Victory' : w.winner === 1 ? 'Defeat' : 'Draw'}`;
        (0, dom_1.$)('aftermath').classList.toggle('won', w.winner === 0);
        this.position();
    }
    position() {
        const el = (0, dom_1.$)('outcome-marker');
        el.classList.toggle('hidden', !this.marker);
        if (this.marker) {
            const p = this.app.renderer.toScreen(this.marker.x, this.marker.y);
            el.style.left = p.x + 'px';
            el.style.top = p.y + 'px';
        }
    }
    frame(dt) {
        this.position();
        if (!this.first && !this.app.modalOpen && !document.hidden && this.scene.effects.length) {
            // Ease short-lived impacts through the final frames even after a 10× battle.
            const delta = Math.min(.06, Math.max(0, dt)) * .38;
            for (const e of this.scene.effects) {
                e.life -= delta;
                e.x += e.vx * delta;
                e.y += e.vy * delta;
            }
            this.scene.effects = this.scene.effects.filter(e => e.life > 0);
        }
        this.first = false;
        return this.scene;
    }
}
exports.Aftermath = Aftermath;

},
"web/bridge":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Bridge = void 0;
const observation_1 = require("../core/observation");
const permissions_1 = require("../core/permissions");
class Bridge {
    constructor(getWorld, install) {
        this.getWorld = getWorld;
        this.install = install;
        this.session = '';
        this.token = '';
        this.active = false;
        this.status = 'LOCAL SIMULATION';
        this.pendingReceipts = [];
        this.busy = false;
        this.endpoint = '';
        if (location.protocol === 'http:' || location.protocol === 'https:') {
            const token = new URLSearchParams(location.hash.slice(1)).get('control');
            if (token) {
                this.token = token;
                this.endpoint = location.origin;
                history.replaceState(null, '', location.pathname + location.search);
            }
        }
    }
    async connect(token) { this.token = token; this.endpoint = location.origin; await this.sync(); }
    async request(path, data) {
        const r = await fetch(`${this.endpoint}${path}`, { method: data ? 'POST' : 'GET', headers: { Authorization: `Bearer ${this.token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data ? JSON.stringify(data) : undefined });
        const body = await r.json();
        if (!r.ok)
            throw Error(body.error || `Bridge error ${r.status}`);
        return body;
    }
    async sync() {
        if (!this.token || this.busy)
            return;
        this.busy = true;
        const w = this.getWorld();
        if (this.lastWorld !== w) {
            this.lastWorld = w;
            this.session = crypto.randomUUID();
        }
        try {
            const observations = {};
            for (const a of w.actors.filter(a => a.team === 0 && a.enabled)) {
                try {
                    observations[a.id] = (0, observation_1.observe)(w, a.id);
                }
                catch { }
            }
            const receipts = this.pendingReceipts.splice(0);
            let result;
            try {
                result = await this.request('/host/sync', { tick: w.tick, time: w.time, paused: w.paused, session: this.session, actors: w.actors.filter(a => a.team === 0), observations, receipts });
            }
            catch (e) {
                this.pendingReceipts.unshift(...receipts);
                throw e;
            }
            if (w !== this.getWorld())
                return;
            for (const req of result.commands || []) {
                let response;
                try {
                    if (req.kind === 'install') {
                        this.install(req.actor, req.ships, req.code, req.name);
                        response = { ok: true, message: 'Captain installed' };
                    }
                    else if (req.kind === 'delegate') {
                        const a = (0, permissions_1.createActor)(w, req.actor, req.grant);
                        response = { ok: true, actor: a.id };
                    }
                    else
                        response = (0, permissions_1.issue)(w, req.actor, req.order);
                }
                catch (e) {
                    response = { ok: false, message: String(e.message) };
                }
                this.pendingReceipts.push({ id: req.id, result: response });
            }
            this.active = true;
            this.status = 'AGENT BRIDGE CONNECTED';
        }
        catch (e) {
            this.active = false;
            this.status = 'BRIDGE DISCONNECTED';
        }
        finally {
            this.busy = false;
        }
    }
    async pair(actor) {
        if (!this.active)
            throw Error('Start the local server and open its printed URL first.');
        return this.request('/host/pair', { actor });
    }
    async compile(source) {
        if (!this.active)
            throw Error('TypeScript compilation needs the included local server. Or import a precompiled .captain.json file.');
        return this.request('/host/compile', { source });
    }
}
exports.Bridge = Bridge;

},
"web/campaign":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Campaign = exports.blackwake = void 0;
const blackwake_1 = require("../core/blackwake");
const dom_1 = require("./dom");
exports.blackwake = {
    title: 'Blackwake', objective: `Hold the relay for ${blackwake_1.blackwakeRules.duration} uncontested seconds.`,
    hint: 'Only powered ships with sensors or weapons count. Both fleets inside stop the clock. Each second held alone erases half a second of rival progress.'
};
const planName = (p) => p === 'line' ? 'Western line' : 'Split approach';
const recordKey = 'iron-choir.blackwake.v1';
function readRecord() {
    try {
        const r = JSON.parse(localStorage.getItem(recordKey) || 'null');
        if (r && ['line', 'flank'].includes(r.plan) && Number.isFinite(r.time) && r.time > 0 &&
            r.time <= blackwake_1.blackwakeRules.deadline + blackwake_1.blackwakeRules.rendezvous.seconds + 1 && typeof r.intact === 'boolean')
            return r;
    }
    catch { /* Storage is optional when playing a local file. */ }
}
// The briefing plots only friendly launch positions and public objectives.
function chart(plan) {
    const scale = .158, x0 = 267, y0 = 111;
    const ships = (0, blackwake_1.blackwakePositions)(plan).map(({ name, x, y }) => {
        const a = Math.atan2(-y, -x) * 180 / Math.PI;
        return `<g transform="translate(${x0 + x * scale} ${y0 + y * scale})">
            <path d="M-7-5 9 0 -7 5 -4 0Z" fill="#85eced" transform="rotate(${a})"/>
            <text x="-13" y="4" text-anchor="end" fill="#c8f4ef">${(0, dom_1.esc)(name)}</text></g>`;
    }).join('');
    return `<svg class="bw-map" viewBox="0 0 430 285" role="img" aria-label="${planName(plan)} deployment at Blackwake relay">
      <defs><pattern id="bw-grid" width="31.6" height="31.6" patternUnits="userSpaceOnUse" x="${x0}" y="${y0}">
      <path d="M31.6 0H0V31.6" fill="none" stroke="#76bdd8" stroke-opacity=".16"/></pattern>
      <radialGradient id="bw-glow"><stop stop-color="#ffc273" stop-opacity=".23"/><stop offset="1" stop-color="#ffc273" stop-opacity="0"/></radialGradient></defs>
      <rect width="430" height="285" fill="url(#bw-grid)"/>
      <g transform="translate(${x0 + blackwake_1.blackwakeRules.rendezvous.point.x * scale} ${y0 + blackwake_1.blackwakeRules.rendezvous.point.y * scale})" stroke="#92c9dd" fill="none">
        <circle r="${blackwake_1.blackwakeRules.rendezvous.radius * scale}" stroke-dasharray="4 5" opacity=".45"/>
        <path d="M-6 0H6M0-6V6M0 57V82" opacity=".7"/>
        <text y="98" stroke="none" fill="#a3d3e6" text-anchor="middle" letter-spacing="2">CONVOY</text>
      </g>
      <g transform="translate(${x0} ${y0})" stroke="#ebc584" fill="none">
        <circle r="98" stroke="none" fill="url(#bw-glow)"/><circle r="${scale * blackwake_1.blackwakeRules.radius}" stroke-width="1.5"/>
        <circle r="${scale * blackwake_1.blackwakeRules.radius + 6}" opacity=".45" stroke-dasharray="2 5"/>
        <path d="M0-15V15M-15 0H15" opacity=".5"/><path d="M0-7 7 0 0 7 -7 0Z" fill="#ebc584"/>
        <text y="30" fill="#ffdfaa" stroke="none" text-anchor="middle" letter-spacing="2">RELAY</text>
      </g>
      <path d="M419 82h-44l8-5m-8 5 8 5m36 24h-44l8-5m-8 5 8 5m36 24h-44l8-5m-8 5 8 5" stroke="#e58e74" stroke-width="1.4" fill="none"/>
      <text x="416" y="164" text-anchor="end" fill="#f4ab90">PICKETS</text>
      <path d="M18 252v5h79v-5" stroke="#86a4b7" fill="none"/><text x="18" y="272" fill="#86a4b7">500 m</text>${ships}</svg>`;
}
class Campaign {
    constructor(app) {
        this.app = app;
        this.best = readRecord();
        this.plan = 'line';
    }
    panel(content) {
        this.app.panels.open('blackwake', `<div class="fc bw"><div class="fc-mast"><span class="eyebrow">IRON CHOIR &nbsp; / &nbsp; 0.18</span><strong>The Evacuation</strong></div>${content}</div>`);
    }
    brief(plan = this.plan) {
        const best = this.best;
        const restarting = this.app.tour.active && !this.app.tour.active.report;
        this.panel(`<div class="fc-columns" id="bw-brief">
         <section class="fc-brief"><div class="eyebrow">CAMPAIGN &nbsp; / &nbsp; 01</div>
          <h2>Blackwake</h2>
          <p class="fc-goal">Open a corridor for the last civilian convoy.</p>
          <p>The eastern pickets are closing on the relay. Get a powered ship inside the gold ring and hold it for ${blackwake_1.blackwakeRules.duration} uncontested seconds. Beat the enemy to full control within ${blackwake_1.blackwakeRules.deadline} seconds.</p><p>Then bring two powered ships to the western beacon together. You have ${blackwake_1.blackwakeRules.rendezvous.seconds} seconds once the relay opens.</p>
          <div class="fc-hint"><b>Secondary objective</b>Keep Resolute mobile and armed for the return trip.</div>
          <p class="fc-small">${best ? `Best victory · ${planName(best.plan)} · ${best.time.toFixed(1)} s · ${best.intact ? 'Both objectives' : 'Convoy escorted'}` : 'Resolute and Ember carry the heavy guns. Kestrel delivers torpedoes. Wisp scouts with a beam battery.'}</p>
         </section>
         <section class="fc-dock"><div class="fc-id"><b>DEPLOYMENT</b><span>4 SHIPS &nbsp; / &nbsp; SEED ${blackwake_1.blackwakeRules.seed}</span></div>
          <div id="bw-chart"></div>
          <div class="bw-plans">${['line', 'flank'].map(p => `<button id="bw-${p}" class="secondary">${planName(p)}</button>`).join('')}</div>
          <p class="fc-small" id="bw-choice" aria-live="polite"></p></section>
          </div><footer class="fc-footer"><button id="bw-back" class="secondary">← First Command</button>
          <span class="fc-small">${restarting ? 'Deploying replaces the current battle.' : 'Starts paused · Right-click to move or attack'}</span>
          <button class="primary" id="bw-deploy">${restarting ? 'Redeploy' : 'Deploy fleet'} &nbsp; ↗</button></footer>`);
        const choose = (p) => {
            plan = p;
            (0, dom_1.$)('bw-line').setAttribute('aria-pressed', String(p === 'line'));
            (0, dom_1.$)('bw-flank').setAttribute('aria-pressed', String(p === 'flank'));
            (0, dom_1.$)('bw-chart').innerHTML = chart(p);
            (0, dom_1.$)('bw-choice').textContent = p === 'line' ? 'Keep all four ships together for mutual support. The enemy has a shorter run to the relay.' :
                'Bring Ember and Wisp in from the south. They can contest early, beyond the cover of your main line.';
        };
        choose(plan);
        (0, dom_1.$)('bw-line').onclick = () => choose('line');
        (0, dom_1.$)('bw-flank').onclick = () => choose('flank');
        (0, dom_1.$)('bw-back').onclick = () => this.app.tour.brief();
        (0, dom_1.$)('bw-deploy').onclick = () => { this.plan = plan; this.app.tour.launch(plan); };
    }
    record(w, plan) {
        if (w.winner !== 0)
            return;
        const intact = (0, blackwake_1.flagshipOperational)(w), best = this.best;
        if (best && (best.intact && !intact || best.intact === intact && best.time <= w.time))
            return;
        this.best = { plan, time: w.time, intact };
        try {
            localStorage.setItem(recordKey, JSON.stringify(this.best));
        }
        catch { /* session only */ }
    }
    results(w, plan, r) {
        const won = w.winner === 0, o = w.objective, intact = (0, blackwake_1.flagshipOperational)(w);
        this.panel(`<div class="fc-columns" id="bw-result"><section class="fc-brief">
        <div class="eyebrow">BLACKWAKE &nbsp; / &nbsp; ${won ? 'VICTORY' : 'DEFEAT'}</div>
        <h2>${won ? 'Convoy escorted' : o.kind === 'rendezvous' ? 'Convoy stranded' : o.progress[1] >= o.duration - 1e-8 ? 'Relay lost' : 'Time ran out'}</h2>
        <p class="fc-goal">${won ? 'The convoy has a clear route through Blackwake.' : 'The civilians are stranded beyond the relay.'}</p>
        <p>${planName(plan)} · ${w.time.toFixed(1)} s elapsed<br>${o.kind === 'rendezvous' ? 'At the convoy · ' + o.arrived + ' of ' + o.required + ' required<br>' : ''}Relay control &nbsp; ${o.progress[0].toFixed(1)} s friendly / ${o.progress[1].toFixed(1)} s enemy</p>
        <div class="fc-hint"><b>${intact ? 'Resolute ready' : 'Resolute disabled'}</b>${intact ? 'The flagship can still maneuver and fire.' : 'The flagship needs both drive and weapon capability on the same hull.'}</div>
        <p class="fc-small">${r.surviving} of ${r.deployed} starting ships active · ${won && intact ? 'Both objectives met' : won ? 'Primary objective met' : 'Primary objective failed'}</p></section>
        <section class="fc-dock"><div class="fc-id"><b>FLIGHT RECORD</b><span>SEED ${w.seed}</span></div>
        ${r.moments.map(m => `<div class="fc-event"><time>${(0, dom_1.clock)(m.time)}</time>${(0, dom_1.esc)(m.text)}</div>`).join('')}
        <p class="fc-small">${won ? (0, dom_1.esc)(r.summary) : o.kind === 'rendezvous' ? 'Bring two powered ships to the western beacon at the same time. Leave a reserve near the escape route.' : o.progress[0] === 0 ? 'Move a ship into the ring. Orbiting a contact can carry you outside the boundary.' : 'A contested relay stops scoring. Use a second ship to draw defenders off the ring.'}</p>
        <button id="bw-analysis" class="secondary">Full telemetry</button></section></div>
        <footer class="fc-footer"><button id="bw-home" class="secondary">First Command</button><button id="bw-retry" class="primary">Plan another attempt →</button></footer>`);
        (0, dom_1.$)('bw-retry').onclick = () => this.brief(plan);
        (0, dom_1.$)('bw-home').onclick = () => this.app.tour.brief();
        (0, dom_1.$)('bw-analysis').onclick = () => this.app.panels.analysis();
    }
}
exports.Campaign = Campaign;

},
"web/command-deck":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandDeck = exports.orders = void 0;
const dom_1 = require("./dom");
const permissions_1 = require("../core/permissions");
exports.orders = {
    move: { name: 'Move', key: 'M', hint: 'Click a waypoint. Groups spread into formation on arrival.' },
    engage: { name: 'Engage', hint: 'Use the current contact and fight at fitted range. Right-click an enemy to choose one.' },
    ram: { name: 'Ram', hint: 'Click a hostile to intercept at full thrust. Both hulls risk damage. Guns lose power unless you override it.' },
    hold: { name: 'Hold', key: 'H', hint: 'Brake here and track enemies without pursuing them.' },
    break: { name: 'Break away', key: 'R', hint: 'Make one escape run away from the current threat. Keep your targeting orders.' },
    escort: { name: 'Escort', extra: true, hint: 'Click a friendly. Screen the approach between it and an attacker.' },
    orbit: { name: 'Orbit', extra: true, hint: 'Circle the contact at close range with the bow pointed inward.' },
    broadside: { name: 'Broadside', extra: true, hint: 'Turn side-on and hold the range of your side battery.' },
    flank: { name: 'Flank', extra: true, hint: 'Take a single approach around one side. Hold that angle instead of circling.' },
    strike: { name: 'Strike run', extra: true, hint: 'Make a close pass, pull clear and come back after rearming.' },
    retreat: { name: 'Fall back', extra: true, hint: 'Return each ship to its own starting station.' },
    push: { name: 'Push wreck', extra: true, hint: 'Select a wreck, then its destination. Requires a powered grapple.' },
    release: { name: 'Captain', hint: 'Return movement to the captain. Keep targeting and power orders.' }
};
function actionOf(i) {
    return i?.mission?.kind === 'retreat' && i.note?.startsWith('Break contact') ? 'break' : i?.mission?.kind;
}
class CommandDeck {
    constructor(app) {
        this.app = app;
        this.expanded = false;
        this.homes = new Map();
        this.tray = (0, dom_1.$)('tactic-menu');
        this.toggle = (0, dom_1.$)('tactic-toggle');
        const bar = (0, dom_1.$)('deck-actions');
        for (const [key, entry] of Object.entries(exports.orders)) {
            const b = document.createElement('button');
            b.type = 'button';
            b.title = entry.hint;
            if (key === 'break')
                b.id = 'break-away';
            else if (key === 'release')
                b.id = 'resume-captain';
            else
                b.dataset.order = key;
            b.dataset.action = key;
            b.innerHTML = entry.name + (entry.key ? ' <kbd>' + entry.key + '</kbd>' : '') + '<small>' + entry.hint + '</small>';
            b.addEventListener('mouseenter', () => this.hint(entry.hint));
            b.addEventListener('focus', () => this.hint(entry.hint));
            b.addEventListener('mouseleave', () => this.hint(''));
            b.addEventListener('blur', () => this.hint(''));
            b.addEventListener('click', () => { this.hint(''); this.hide(); });
            bar.insertBefore(b, this.toggle);
        }
        (0, dom_1.$)('layout-switch').onclick = () => this.layout(!this.expanded);
        (0, dom_1.$)('resume-captain').onclick = () => this.release();
        document.addEventListener('pointerdown', e => {
            const node = e.target;
            if (!this.tray.contains(node) && !this.toggle.contains(node))
                this.hide();
        });
        this.layout(false);
    }
    reset(w) {
        this.hide();
        this.hint('');
        this.homes.clear();
        for (const s of w.ships)
            if (s.team === 0 && !s.neutral)
                this.homes.set(s.root, { x: s.x, y: s.y });
    }
    home(id) { return this.homes.get(id); }
    layout(full) {
        this.hide();
        this.expanded = full;
        document.body.classList.toggle('all-actions', full);
        const bar = (0, dom_1.$)('deck-actions');
        for (const key of Object.keys(exports.orders)) {
            if (!exports.orders[key].extra)
                continue;
            const b = document.querySelector('[data-action="' + key + '"]');
            if (full)
                bar.insertBefore(b, this.toggle);
            else
                (0, dom_1.$)('tactic-list').append(b);
        }
        this.toggle.textContent = full ? 'Compact ↙' : 'Tactics ▴';
        this.toggle.title = full ? 'Group specialist orders under Tactics' : 'More maneuvers and command layout';
        if (full)
            this.toggle.onclick = () => this.layout(false);
        else
            this.toggle.onclick = () => this.tray.classList.contains('hidden') ? this.show() : this.hide();
    }
    hint(text) {
        const el = (0, dom_1.$)('deck-hint');
        el.textContent = text;
        el.classList.toggle('hidden', !text || !this.tray.classList.contains('hidden') || this.app.modalOpen);
    }
    show() { this.hint(''); this.tray.classList.remove('hidden'); this.toggle.setAttribute('aria-expanded', 'true'); }
    hide() {
        if (this.tray.classList.contains('hidden'))
            return false;
        this.tray.classList.add('hidden');
        this.toggle.setAttribute('aria-expanded', 'false');
        return true;
    }
    release() {
        this.app.view.pending = undefined;
        this.app.pushTarget = undefined;
        if (this.app.view.hero)
            this.app.hero();
        const ships = this.app.selected().map(s => s.id);
        if (!ships.length) {
            (0, dom_1.toast)('Select ships to release.');
            return;
        }
        this.app.order({ type: 'release', ships, channels: ['movement'] });
    }
    render() {
        const a = this.app, w = a.world;
        if (a.modalOpen || w.ended) {
            this.hide();
            this.hint('');
        }
        const armed = a.view.pending === 'ram';
        const picked = a.selected(), helm = picked.map(s => (0, permissions_1.winningIntent)(w, s, 'movement'));
        const assigned = helm.filter(i => i?.actor === 'player' && i.mission);
        const kind = actionOf(assigned[0]);
        const current = assigned.length === picked.length && assigned.every(i => actionOf(i) === kind) ? kind : undefined;
        for (const b of Array.from(document.querySelectorAll('[data-action]'))) {
            const action = b.dataset.action;
            const live = (a.view.pending || current) === action;
            b.classList.toggle('planned', live);
            b.setAttribute('aria-pressed', String(live));
            b.disabled = !picked.length || w.ended || (action === 'release' && !assigned.length && !a.view.hero);
        }
        this.toggle.classList.toggle('planned', !this.expanded && !!current && !!exports.orders[current].extra);
        const prompt = (0, dom_1.$)('ram-prompt');
        prompt.classList.toggle('hidden', !armed || a.modalOpen || w.ended);
        if (armed)
            prompt.textContent = 'RAM  /  Click a hostile ship   ·   Esc cancels';
    }
}
exports.CommandDeck = CommandDeck;

},
"web/command-tour":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandTour = void 0;
const passage_1 = require("./passage");
const dom_1 = require("./dom");
const content_1 = require("../core/content");
const ships_1 = require("../core/ships");
const action_review_1 = require("../core/action-review");
const first_command_1 = require("../core/first-command");
const expedition_1 = require("../core/expedition");
const simulation_1 = require("../core/simulation");
const blackwake_1 = require("../core/blackwake");
const campaign_1 = require("./campaign");
const aftermath_1 = require("./aftermath");
const storageKey = 'iron-choir.first-command.v1';
const number = (i) => String(i + 1).padStart(2, '0');
const time = (seconds) => seconds.toFixed(1) + ' s';
// Draw the actual fitting, including worn plating, using only friendly construction data.
function schematic(s) {
    const ship = (0, ships_1.makeShip)((0, expedition_1.fitted)(s), 'preview', 0, 0, 0);
    const plates = ship.parts.filter(p => p.kind === 'armor').sort((a, b) => a.id - b.id);
    const tiles = ship.parts.map(p => {
        const worn = !s.repair && (s.plates[plates.indexOf(p)] ?? 1) < .99;
        const fill = worn ? '#e17f66' : p.kind === 'armor' ? '#9aafbd' : (0, content_1.isWeapon)(p.kind) ? '#ffcd83' :
            p.kind === 'reactor' ? '#fcf2cd' : p.kind === 'engine' ? '#88f5ff' : p.kind === 'structure' ? '#3f596d' : '#62879a';
        const w = (p.width || 7) - .5, h = (p.height || 7) - .5;
        const plume = p.kind === 'engine' ? `<path d="M ${p.x} ${p.y - 2.5} l -58 2.5 58 2.5 Z" fill="url(#fc-exhaust)"/>` : '';
        return plume + `<rect x="${p.x - w / 2}" y="${p.y - h / 2}" width="${w}" height="${h}" fill="${fill}" rx=".6"/>`;
    }).join('');
    return `<svg class="fc-ship" viewBox="0 0 420 212" role="img" aria-label="Resolute, top down. Gold marks weapons and coral marks worn armor.">
      <defs><linearGradient id="fc-exhaust"><stop stop-color="#5ae1f8" stop-opacity="0"/><stop offset="1" stop-color="#63e9ff"/></linearGradient></defs>
      <g transform="translate(222 109)" fill="none" stroke="#98cfe2" stroke-opacity=".22">
        <circle r="92" stroke-dasharray="1 5"/><circle r="82"/><circle r="63" stroke-dasharray="17 6 2 6"/>
        <path d="M-207 0h402 M0 -102v204 M-192 -88h16m-16 0v14 M174 88h-16m16 0v-14"/>
        <g transform="rotate(-15) scale(1.27)" stroke="none">${tiles}</g>
      </g></svg>`;
}
class CommandTour {
    constructor(app) {
        this.app = app;
        this.state = (0, expedition_1.newExpedition)();
        this.persistent = true;
        this.campaign = new campaign_1.Campaign(app);
        this.passage = new passage_1.Passage(app);
        try {
            this.state = (0, expedition_1.restoreExpedition)(localStorage.getItem(storageKey));
        }
        catch {
            this.persistent = false;
        }
    }
    save() {
        if (this.unlocked && this.state.index < this.unlocked.index)
            return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(this.state));
        }
        catch {
            this.persistent = false;
        }
    }
    get mission() { return this.active?.passage ? this.passage.mission : this.active?.plan ? campaign_1.blackwake : this.active && first_command_1.missions[this.active.start.index]; }
    replan() { if (this.active?.passage) {
        this.passage.replan();
        return;
    } if (this.active?.plan)
        this.campaign.brief(this.active.plan);
    else
        this.brief(); }
    route(index) {
        return `<ol id="fc-route" data-index="${index}">${first_command_1.missions.map((m, i) => `<li class="${i < index ? 'done' : i === index ? 'here' : ''}" ${i === index ? 'aria-current="step"' : ''}>
            <span>${i < index ? '✓' : number(i)}</span>${(0, dom_1.esc)(m.title)}</li>`).join('')}</ol>`;
    }
    show(content) {
        this.app.panels.open('command', `<div class="fc">
            <div class="fc-mast"><span class="eyebrow">IRON CHOIR &nbsp; / &nbsp; 0.18</span><strong>The First Command</strong>
            <button id="fc-trials">Playtest &nbsp; / &nbsp; Command Deck →</button><button class="secondary" id="bw-open">Campaign &nbsp; / &nbsp; Blackwake →</button></div>
            ${content}</div>`);
        (0, dom_1.$)('fc-trials').onclick = () => this.app.trials.open();
        (0, dom_1.$)('bw-open').onclick = () => this.campaign.brief();
        (0, dom_1.$)('fc-sandbox').onclick = () => this.app.panels.scenarios();
    }
    footer(actions) {
        return `<footer class="fc-footer"><button class="secondary" id="fc-sandbox">Sandbox</button>${actions}</footer>`;
    }
    change(s) {
        const focus = document.activeElement?.id;
        const scroll = (0, dom_1.$)('modal').scrollTop;
        if (s === this.state)
            this.save();
        this.brief(s);
        if (focus)
            document.getElementById(focus)?.focus({ preventScroll: true });
        (0, dom_1.$)('modal').scrollTop = scroll;
    }
    brief(draft) {
        // During a sortie, the panel is a preview. Closing it resumes the original deployment.
        const planning = this.active && !this.active.plan && !this.active.report;
        const s = draft ?? (planning ? structuredClone(this.state) : this.state);
        const m = first_command_1.missions[s.index];
        if (!m) {
            this.completed();
            return;
        }
        const final = s.index === expedition_1.finalStage, total = (0, expedition_1.fleetCost)(s), over = final && total > m.budget;
        const canRepair = s.kits > 0 && s.plates.some(n => n < 1);
        const select = (id, label, opts) => `<label>${label}<select id="fc-${id}">${opts}</select></label>`;
        const fit = select('fit', 'Main battery', expedition_1.fits.map((f, i) => `<option value="${i}" ${s.fit === i ? 'selected' : ''}>${f.name}</option>`).join(''));
        const doctrine = select('doctrine', 'Captain', expedition_1.captains.map(d => `<option value="${d}" ${s.doctrine === d ? 'selected' : ''}>${content_1.DOCTRINES[d].name}</option>`).join(''));
        const kits = s.kits - Number(s.repair);
        const torpedo = first_command_1.escortOptions.findIndex(e => e.weapon === 'torpedo');
        const hint = final && torpedo >= 0 && !s.escorts.includes(torpedo) && total + (0, content_1.cost)(first_command_1.escortOptions[torpedo]) <= m.budget
            ? 'You have room for a torpedo boat. Give it a clear lane while your other ships engage the vanguard.' : m.hint;
        this.show(`${this.route(s.index)}
        <div class="fc-columns">
          <section class="fc-brief"><div class="eyebrow">MISSION ${number(s.index)} &nbsp; / &nbsp; BRIEFING</div>
            <h2>${(0, dom_1.esc)(m.title)}</h2><p class="fc-goal">${(0, dom_1.esc)(m.objective)}</p>
            <p>${(0, dom_1.esc)(m.briefing)}</p>
            <div class="fc-hint"><b>Orders</b>${(0, dom_1.esc)(hint)}</div>
            ${s.index === 0 ? '<p class="fc-small"><kbd>Space</kbd> Start or pause · Right-click to move or attack · <kbd>F</kbd> Focus</p>' : ''}
            ${s.previous ? `<p class="fc-small">Last attempt &nbsp; ${s.previous.outcome} · ${time(s.previous.time)}</p>` : ''}
          </section>
          <section class="fc-dock"><div class="fc-id"><b>RESOLUTE</b> <span>CORMORANT &nbsp; / &nbsp; ${(0, content_1.cost)((0, expedition_1.fitted)(s))} PT</span></div>
            ${final ? '' : schematic(s)}
            <div class="fc-pair">${fit}${doctrine}</div>
            <p class="fc-small">${expedition_1.fits[s.fit].help}</p>
            ${s.index ? `<div class="fc-service"><span>Armor ${s.repair ? '100' : (0, expedition_1.readiness)(s)}% · ${kits} kit${kits === 1 ? '' : 's'} left</span>
            <button class="secondary" id="fc-repair" aria-pressed="${s.repair}" ${canRepair ? '' : 'disabled'}>${s.repair ? 'Undo repair' : 'Use repair kit'}</button></div>
            <p class="fc-small">Systems rebuilt. Worn plates carry over at 40% strength or better. One kit restores all armor.</p>` : ''}
          </section>
        </div>
        ${final ? `<section class="fc-fleet"><div class="fc-id"><b>CHOOSE ESCORTS</b><strong id="fc-cost" class="${over ? 'fc-over' : ''}" aria-live="polite">${total} / ${m.budget}</strong></div>
          <div class="fc-options">${first_command_1.escortOptions.map((e, i) => `<button data-escort="${i}" id="fc-e${i}" aria-pressed="${s.escorts.includes(i)}">
          <b>${s.escorts.includes(i) ? '✓' : '+'} ${(0, dom_1.esc)(e.name)}</b><span>${(0, content_1.cost)(e)} pt</span><small>${(0, dom_1.esc)(e.hull)} · ${(0, dom_1.esc)(e.weapon)} · ${(0, dom_1.esc)(e.defense)}</small></button>`).join('')}</div></section>` : ''}
        ${this.footer(`<span class="fc-small">${over ? 'Remove an escort to deploy.' : planning ? 'Restart to apply changes · Close to discard' : this.persistent ? 'Progress saves between missions · Start paused' : 'Session only · Keep this tab open'}</span><button class="primary" id="fc-deploy" ${over ? 'disabled' : ''}>${planning ? 'Restart with fleet' : 'Deploy fleet'} &nbsp; ↗</button>`)}`);
        (0, dom_1.$)('fc-fit').onchange = () => { s.fit = Number((0, dom_1.$)('fc-fit').value); this.change(s); };
        (0, dom_1.$)('fc-doctrine').onchange = () => { s.doctrine = expedition_1.captains[(0, dom_1.$)('fc-doctrine').selectedIndex]; this.change(s); };
        if (s.index)
            (0, dom_1.$)('fc-repair').onclick = () => { if (canRepair) {
                s.repair = !s.repair;
                this.change(s);
            } };
        if (final)
            first_command_1.escortOptions.forEach((_, i) => (0, dom_1.$)('fc-e' + i).onclick = () => {
                s.escorts = s.escorts.includes(i) ? s.escorts.filter(n => n !== i) : [...s.escorts, i].sort((a, b) => a - b);
                this.change(s);
            });
        (0, dom_1.$)('fc-deploy').onclick = () => { this.state = s; this.save(); this.launch(); };
    }
    launch(plan) {
        const w = plan ? (0, blackwake_1.buildBlackwake)(plan) : (0, expedition_1.deploy)(this.state), ship = (0, first_command_1.findFlagship)(w);
        this.app.panels.close(false);
        const battle = { world: w, root: ship.root, review: new action_review_1.ActionReview(w, ship), vault: (0, aftermath_1.vaultPosition)(w) };
        this.active = plan ? { ...battle, plan } : { ...battle, start: structuredClone(this.state) };
        this.app.loadWorld(w, false);
        this.app.view.selected = new Set([ship.id]);
        document.body.classList.remove('clean-view');
        this.app.renderUI(true);
        if (plan)
            this.app.frameRelay();
    }
    restart() {
        if (!this.active)
            return;
        if (this.active.passage) {
            this.passage.restart();
            return;
        }
        if (this.active.plan) {
            this.launch(this.active.plan);
            return;
        }
        this.state = structuredClone(this.active.start);
        this.launch();
    }
    step(n) {
        const a = this.active;
        if (!a || !Number.isSafeInteger(n) || n < 0) {
            (0, simulation_1.step)(this.app.world, n);
            return;
        }
        for (let i = 0; i < n && !a.world.ended; i++) {
            if (a.world.objective?.kind === 'extract')
                a.vault = (0, aftermath_1.vaultPosition)(a.world) ?? a.vault;
            const before = a.world.objective?.kind;
            (0, simulation_1.step)(a.world);
            a.review.sample(a.world);
            if (before === 'control' && a.world.objective?.kind === 'rendezvous') {
                a.world.paused = true;
                if (this.app.view.hero)
                    this.app.pilot.exit(false);
                this.app.view.pending = undefined;
                this.app.frameRelay();
                break;
            }
        }
        if (a.world.ended)
            a.world.paused = true;
    }
    finishIfNeeded() {
        const a = this.active;
        if (!a || a.report || !a.world.ended)
            return;
        a.world.paused = true;
        a.report = a.review.finish(a.world);
        a.aftermath = new aftermath_1.Aftermath(this.app, a.world, a.report.headline, a.vault);
        if (a.passage) {
            this.passage.finish(a.world);
            return;
        }
        if (a.plan) {
            this.campaign.record(a.world, a.plan);
            return;
        }
        this.state = a.world.winner === 0 ? (0, expedition_1.advance)(a.start, a.world, a.root) : { ...a.start, previous: (0, expedition_1.outcome)(a.world) };
        if (a.world.winner === 0)
            this.unlocked = structuredClone(this.state);
        this.save();
    }
    results() {
        const a = this.active;
        if (!a?.report)
            return;
        if (a.passage) {
            this.passage.results();
            return;
        }
        if (a.plan) {
            this.campaign.results(a.world, a.plan, a.report);
            return;
        }
        const w = a.world, r = a.report, won = w.winner === 0, done = won && a.start.index === expedition_1.finalStage;
        const prev = a.start.previous;
        const resume = !won && this.unlocked && this.unlocked.index > a.start.index;
        const spare = first_command_1.missions[expedition_1.finalStage].budget - (0, expedition_1.fleetCost)(a.start);
        const addEscort = a.start.index === expedition_1.finalStage && !won && first_command_1.escortOptions.some((e, i) => !a.start.escorts.includes(i) && (0, content_1.cost)(e) <= spare);
        this.show(`${this.route(a.start.index)}
        <section id="fc-result" class="fc-columns">
          <div class="fc-brief"><div class="eyebrow">${(0, dom_1.esc)(first_command_1.missions[a.start.index].title.toUpperCase())} &nbsp; / &nbsp; ${(0, expedition_1.outcome)(w).outcome.toUpperCase()}</div>
          <h2 ${done ? 'id="fc-end"' : ''}>${done ? 'Tour complete' : (0, dom_1.esc)(r.headline)}</h2><p class="fc-goal">${(0, dom_1.esc)(r.summary)}</p>
          <p>${time(w.time)} elapsed · ${r.surviving} of ${r.deployed} starting ship${r.deployed === 1 ? '' : 's'} active</p>
          ${prev ? `<p class="fc-small">Previous attempt · ${prev.outcome} in ${time(prev.time)}</p>` : ''}
          <div class="fc-hint"><b>Captain’s note</b>${(0, dom_1.esc)(addEscort ? 'You left ' + spare + ' points unspent. Try adding another escort before the next sortie.' : r.tip)}</div></div>
          <div class="fc-dock"><div class="fc-id"><b>FLIGHT RECORD</b><span>SEED ${w.seed}</span></div>
          ${r.moments.map(t => `<div class="fc-event"><time>${(0, dom_1.clock)(t.time)}</time><span>${(0, dom_1.esc)(t.text)}</span></div>`).join('')}
          <button id="fc-analysis" class="secondary">Full telemetry</button></div>
        </section>
        ${this.footer(`${resume ? '<button class="secondary" id="fc-resume">Continue from last win</button>' : ''}<button id="fc-retry" class="secondary">Retry same seed</button>${won ? `<button class="primary" id="fc-next">${done ? 'Tour record' : 'Next mission'} &nbsp; →</button>` : '<button class="primary" id="fc-plan">Refit &amp; retry &nbsp; →</button>'}`)}`);
        if (resume)
            (0, dom_1.$)('fc-resume').onclick = () => { this.state = structuredClone(this.unlocked); this.brief(); };
        (0, dom_1.$)('fc-retry').onclick = () => { this.state = { ...a.start, previous: (0, expedition_1.outcome)(w) }; this.launch(); };
        (0, dom_1.$)(won ? 'fc-next' : 'fc-plan').onclick = () => this.brief();
        (0, dom_1.$)('fc-analysis').onclick = () => this.app.panels.analysis();
    }
    completed() {
        this.show(`${this.route(first_command_1.missions.length)}<div class="fc-columns">
          <section class="fc-brief"><div class="eyebrow">ALL FIVE MISSIONS COMPLETE</div><h2>The fleet holds.</h2>
          <p>Resolute is ready for Blackwake. Open the campaign above to command the evacuation, or fly the tour again.</p>
          <p class="fc-goal">${time(this.state.times.reduce((a, b) => a + b, 0))} across five victories</p></section>
          <section class="fc-dock">${first_command_1.missions.map((m, i) => `<div class="fc-event"><time>${time(this.state.times[i])}</time>${(0, dom_1.esc)(m.title)}</div>`).join('')}</section></div>
          ${this.footer('<button class="primary" id="fc-new">Start new tour</button>')}`);
        (0, dom_1.$)('fc-new').onclick = () => { this.unlocked = undefined; this.state = (0, expedition_1.newExpedition)(); this.active = undefined; this.app.loadScenario({ mode: 'skirmish', seed: 42 }, false); this.save(); this.brief(); };
    }
}
exports.CommandTour = CommandTour;

},
"web/contact-model":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTACT_TTL = void 0;
exports.smooth = smooth;
exports.contactDisplay = contactDisplay;
const math_1 = require("../core/math");
exports.CONTACT_TTL = 40;
function smooth(a, b, x) { const v = (0, math_1.clamp)((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
function contactDisplay(c, now) {
    const age = Math.max(0, now - c.seen);
    const stale = smooth(.24, 1.25, age);
    const expiry = 1 - smooth(9, exports.CONTACT_TTL, age);
    return {
        age, stale, expiry,
        body: smooth(.34, .65, c.quality),
        uncertainty: Math.max(14, (1 - c.quality) * 55) + age * (40 + Math.hypot(c.vx, c.vy) * .15),
        confidence: c.confidence * (0, math_1.clamp)(1 - age / exports.CONTACT_TTL, 0, 1),
        label: age > .5 ? `LAST SEEN ${age.toFixed(1)}s` : c.quality < .5 ? 'UNRESOLVED TRACK' : 'SENSOR TRACK',
        // Forecast is an explicitly uncertain VECTOR, never a falsely live ship icon.
        forecast: { x: c.x + c.vx * Math.min(age, 3), y: c.y + c.vy * Math.min(age, 3) }
    };
}

},
"web/dom":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clock = exports.esc = exports.$ = void 0;
exports.download = download;
exports.toast = toast;
const $ = (id) => {
    const e = document.getElementById(id);
    if (!e)
        throw Error(`Missing UI element #${id}`);
    return e;
};
exports.$ = $;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
exports.esc = esc;
const clock = (time) => `${Math.floor(time / 60).toString().padStart(2, '0')}:${Math.floor(time % 60).toString().padStart(2, '0')}`;
exports.clock = clock;
function download(name, data) { const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: name.endsWith('.json') ? 'application/json' : 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function toast(message) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = message; (0, exports.$)('toasts').appendChild(el); setTimeout(() => el.remove(), 4700); }

},
"web/foundry":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.foundryForm = foundryForm;
exports.fittingMetrics = fittingMetrics;
exports.renderComparison = renderComparison;
const content_1 = require("../core/content");
const fire_control_1 = require("../core/fire-control");
const dom_1 = require("./dom");
const driftHulls = new Set(content_1.DRIFT_FITTINGS.map(f => f.blueprint.hull));
const named = (catalog) => Object.entries(catalog).map(([id, item]) => [id, item.label]);
const titled = (catalog) => Object.keys(catalog).map(id => [id, id[0].toUpperCase() + id.slice(1)]);
function select(id, label, value, choices, featured) {
    const options = (items) => items.map(([key, name]) => `<option value="${(0, dom_1.esc)(key)}" ${key === value ? 'selected' : ''}>${(0, dom_1.esc)(name)}</option>`).join('');
    const list = featured
        ? `<optgroup label="Drift · new">${options(choices.filter(([key]) => featured.has(key)))}</optgroup>
           <optgroup label="Fleet archive">${options(choices.filter(([key]) => !featured.has(key)))}</optgroup>`
        : options(choices);
    return `<div class="field"><label for="design-${id}">${label}</label><select id="design-${id}">${list}</select></div>`;
}
function foundryForm(bp, count, preset) {
    const featured = content_1.DRIFT_FITTINGS.map(f => {
        const hull = content_1.HULLS[f.blueprint.hull];
        return `<button data-design-hull="${f.blueprint.hull}" title="${(0, dom_1.esc)(f.hint)}">
            <b>${(0, dom_1.esc)(hull.name)}</b><span>${(0, dom_1.esc)(hull.tag.toLowerCase())}</span></button>`;
    }).join('');
    const presets = content_1.FITTINGS.map((f, i) => [String(i), `${f.name} / ${content_1.WEAPONS[f.blueprint.weapon].label}`]);
    const scales = ['armor', 'reactor', 'engine'].map(k => `<div class="field">
        <div class="range-label"><label for="design-${k}">${k === 'armor' ? 'Armor thickness' : k === 'reactor' ? 'Reactor density' : 'Engine sizing'}</label>
        <span id="design-${k}-value" class="subtle"></span></div>
        <input id="design-${k}" type="range" min="0.5" max="2" step="0.05" value="${bp[k]}"></div>`).join('');
    return `<div class="modal-body foundry">
        <div class="foundry-head"><h2>Foundry</h2><span class="eyebrow">SANDBOX / SHIP DESIGN</span>
            <button class="mini-button" id="save-design">Export blueprint</button>
            <button class="mini-button" id="load-design">Import blueprint</button>
            <input type="file" id="design-file" accept=".json" hidden></div>
        <div class="foundry-grid">
          <div class="foundry-fields">
            <h3>Drift <span>New fittings · load a complete design</span></h3>
            <div class="design-picks">${featured}</div>
            <p id="design-hint" class="note"></p>
            ${select('preset', 'Starting fitting', preset < 0 ? '' : String(preset), [['', 'Current selection'], ...presets])}
            <div class="field-inline">
              <div class="field"><label for="design-name">Vessel name</label>
                <input id="design-name" maxlength="64" value="${(0, dom_1.esc)(bp.name)}"></div>
              ${select('doctrine', 'Captain doctrine', bp.doctrine, Object.values(content_1.DOCTRINES).map(d => [d.id, d.name]))}
            </div>
            ${select('hull', 'Hull template · keep fitted systems', bp.hull, Object.entries(content_1.HULLS).map(([id, h]) => [id, h.name + ' / ' + h.tag.toLowerCase()]), driftHulls)}
            <div class="field-inline">
              ${select('weapon', 'Weapon family', bp.weapon, named(content_1.WEAPONS), new Set(Object.keys(content_1.DRIFT_WEAPONS)))}
              ${select('defense', 'Defensive fitting', bp.defense, [['none', 'Unshielded'], ['shield', 'Directional shields'], ['pd', 'Point defense'], ['jammer', 'Sensor jammer'], ['flak', 'Flak screen']])}
            </div>
            <p class="note" id="weapon-description"></p>
            ${select('utility', 'Utility package', bp.utility || 'standard', named(content_1.UTILITIES), new Set(Object.keys(content_1.MODULE_PACKAGES)))}
            <p class="note" id="utility-description"></p>
            <div id="wing-fitting">${select('wing', 'Loaded flight wing', bp.wing || 'interceptor', named(content_1.WINGS))}
              <p class="note" id="wing-description"></p></div>
            ${select('battery', 'Main-battery layout', bp.batteryLayout || (0, content_1.blueprint)(bp.hull).batteryLayout, named(content_1.BATTERY_LAYOUTS))}
            <p class="note" id="battery-description"></p>
            <h3>Structure &amp; power</h3>
            <p class="note" id="hull-description"></p>
            ${select('plant', 'Reactor architecture', bp.reactorType || 'stable', named(content_1.REACTORS))}
            <p class="note" id="plant-description"></p>
            <div class="field-inline">
              ${select('layout', 'Armor layout', bp.armorLayout || 'uniform', titled(content_1.ARMOR_LAYOUTS))}
              ${select('material', 'Armor material', bp.armorMaterial || 'steel', named(content_1.ARMORS))}
              ${select('layers', 'Armor layers', String(bp.armorLayers || 1), [1, 2, 3, 4].map(n => [String(n), n + ' where space allows']))}
              ${select('tiles', 'Construction pieces', bp.tileStyle || 'plates', titled(content_1.TILE_STYLES))}
            </div>
            <p class="note" id="armor-description"></p>
            <div class="field"><label for="design-shield-size">Shield expansion / radius multiplier</label>
              <input id="design-shield-size" type="range" min="1.02" max="1.85" step=".01" value="${bp.shieldRadius || 1.08}">
              <p class="note" id="shield-description"></p></div>
            ${scales}
            <div class="field"><label><input id="design-redundancy" type="checkbox" ${bp.redundancy ? 'checked' : ''}> Redundant power backbone</label></div>
            <p class="note">Gold lines show bus connections. A broken bus can isolate healthy modules. Reference costs are for comparison only.</p>
          </div>
          <div class="design-sheet">
            <div class="preview-box">
              <canvas id="design-preview" aria-label="Fitted hull and internal systems"></canvas>
              <div id="design-legend" class="module-legend"></div>
              <div class="design-baseline"><span id="design-compare"></span>
                <button class="mini-button" id="pin-design" title="Keep this fitting as the opponent when changing designs">Pin current</button>
                <button class="mini-button" id="stock-design">Use stock</button></div>
              <div class="stat-grid" id="design-stats"></div>
            </div>
            <div id="design-fleet"></div>
            <div class="fitting-actions">
              <button class="primary" id="test-design">Test in a duel →</button>
              <button class="secondary" id="apply-design" ${count ? '' : 'disabled'}>Refit selected${count ? ' · ' + count : ''}</button>
              <button class="secondary" id="deploy-design">Add to fleet</button>
            </div>
          </div>
        </div></div>`;
}
const num = (value, digits = 0) => value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
function delta(value, base, digits = 0) {
    const change = Math.round(value * 10 ** digits) - Math.round(base * 10 ** digits);
    return change ? (change > 0 ? '+' : '−') + num(Math.abs(change) / 10 ** digits, digits) : '';
}
// Compare actual constructed ships at the same pre-launch power allocation.
function fittingMetrics(ship) {
    const c = ship.cap;
    const reach = Math.max(0, ...ship.parts.filter(p => p.primary && p.kind === ship.initial.weapon).map(p => (0, fire_control_1.mountStats)(p).range));
    return {
        'Acceleration': [c.acceleration, 'm/s²', 1],
        'Primary reach': [reach, 'm', 0],
        'Sensor range': [c.sensors, 'm', 0],
        'Mass': [c.mass, 't', 0],
        'Armor HP': [ship.parts.reduce((n, p) => n + (p.kind === 'armor' ? p.maxHp : 0), 0), '', 0],
        'Shield capacity': [c.shieldMax.reduce((n, v) => n + v, 0), '', 0],
        'Generation': [c.generation, 'MW', 0],
        'Stored energy': [c.stored, 'MJ', 0],
        'Reference cost': [(0, content_1.cost)(ship.initial), '', 0],
    };
}
function renderComparison(ship, rival, pinned, selected) {
    const bp = ship.initial, c = ship.cap, hull = content_1.HULLS[bp.hull];
    const base = fittingMetrics(rival), current = fittingMetrics(ship);
    const primary = ship.parts.filter(p => p.primary && p.kind === bp.weapon);
    const demand = primary.reduce((n, p) => n + p.demand, 0);
    const power = primary.reduce((n, p) => n + p.demand * p.supplied, 0);
    const supply = primary.length
        ? `${primary.length} fitted · ${num(power)} of ${num(demand)} MW supplied at launch.`
        : 'No primary mount of this family on this hull.';
    (0, dom_1.$)('weapon-description').textContent = `${supply} ${content_1.WEAPONS[bp.weapon].description}`;
    (0, dom_1.$)('design-compare').textContent = `Duel vs ${pinned ? 'pinned' : 'stock'} ${rival.name}`;
    (0, dom_1.$)('design-compare').title = `${(0, dom_1.$)('design-compare').textContent}. Signed values compare your design to this opponent.`;
    (0, dom_1.$)('stock-design').disabled = !pinned;
    (0, dom_1.$)('design-legend').innerHTML = ['armor', 'reactor', 'engine', bp.weapon, 'shield', 'bus']
        .filter(kind => ship.parts.some(p => p.kind === kind))
        .map(k => `<span class="legend-item"><i style="background:${content_1.PARTS[k].color}"></i>${(0, dom_1.esc)(content_1.PARTS[k].label)}</span>`).join('');
    const cells = Object.keys(current).map(label => {
        const [v, unit, digits] = current[label], prior = base[label][0], change = delta(v, prior, digits);
        return `<div title="Opponent · ${num(prior, digits)} ${unit}"><span>${label.toUpperCase()}</span>
            <b>${num(v, digits)} ${unit}</b> ${change ? `<em>${change}</em>` : ''}</div>`;
    });
    const details = [
        ['OPEN PLANFORM', num((c.openness || 0) * 100) + '%'], ['SHIELD COUPLING', num((c.shieldCoupling || 0) * 100) + '%'],
        ['GUNS LINKED / FITTED', c.armed + ' / ' + c.weapons], ['PHYSICAL PIECES', ship.parts.length],
        ['HULL LENGTH', num(hull.nx * (hull.cell || 7)) + ' m'], ['CRAFT / READY DECKS', (c.reserveCraft || 0) + ' / ' + (c.launchReady || 0)]
    ];
    (0, dom_1.$)('design-stats').innerHTML = cells.join('') + details.map(([k, v]) => `<div class="design-detail"><span>${k}</span><b>${v}</b></div>`).join('');
    const n = selected.length;
    const massChange = delta(n * c.mass, selected.reduce((sum, s) => sum + s.cap.mass, 0));
    const total = n * (0, content_1.cost)(bp);
    (0, dom_1.$)('design-fleet').textContent = n
        ? `Refit restores ${n} selected ${n === 1 ? 'ship' : 'ships'} · ${num(total)} reference cost · ${num(c.mass * n)} t${massChange ? ' (' + massChange + ' t)' : ''}`
        : 'Select ships before opening Foundry to refit them together. Add to fleet deploys one ship.';
}

},
"web/main":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameApp = void 0;
const command_deck_1 = require("./command-deck");
const trials_1 = require("./trials");
const pilot_1 = require("./pilot");
const asteroids_1 = require("../core/asteroids");
const outskirts_1 = require("./outskirts");
const tactical_hud_1 = require("./tactical-hud");
const command_tour_1 = require("./command-tour");
const reporting_1 = require("../core/reporting");
const components_1 = require("../core/components");
const tiles_1 = require("../core/tiles");
const permissions_1 = require("../core/permissions");
const math_1 = require("../core/math");
const content_1 = require("../core/content");
const simulation_1 = require("../core/simulation");
const ships_1 = require("../core/ships");
const permissions_2 = require("../core/permissions");
const observation_1 = require("../core/observation");
const runtime_1 = require("../agents/runtime");
const renderer_1 = require("./renderer");
const bridge_1 = require("./bridge");
const panels_1 = require("./panels");
const dom_1 = require("./dom");
class GameApp {
    constructor() {
        this.runtimeErrors = [];
        this.world = (0, simulation_1.createWorld)({ mode: 'skirmish', seed: 42 });
        this.view = { x: 0, y: 0, zoom: .5, selected: new Set(), internals: false, traces: false, sensorWash: true, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
        this.last = 0;
        this.accumulator = 0;
        this.lastUI = 0;
        this.fps = 60;
        this.stepMs = 0;
        this.effectiveSpeed = 1;
        this.lastSimTime = 0;
        this.keys = new Set();
        this.pilot = new pilot_1.Pilot(this);
        this.selectionKey = '';
        this.lastFleetTick = -1;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastSoundShots = 0;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.noticeTimer = 0;
        this.captains = new Map();
        this.tutorialStep = 0;
        this.tutorialActive = false;
        this.observed = new Set();
        this.sound = false;
        this.modalOpen = false;
        this.lastWon = false;
        this.world = (0, simulation_1.createWorld)({ mode: 'skirmish', seed: 42 });
        this.view = { x: 0, y: 0, zoom: .5, selected: new Set(), internals: false, traces: false, sensorWash: true, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
        this.last = 0;
        this.accumulator = 0;
        this.lastUI = 0;
        this.fps = 60;
        this.stepMs = 0;
        this.effectiveSpeed = 1;
        this.keys = new Set();
        this.selectionKey = '';
        this.lastFleetTick = -1;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastSoundShots = 0;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.noticeTimer = 0;
        this.captains = new Map();
        this.tutorialStep = 0;
        this.tutorialActive = false;
        this.observed = new Set();
        this.sound = false;
        this.modalOpen = false;
        this.lastWon = false;
        this.runtimeErrors = [];
        this.renderer = new renderer_1.Renderer((0, dom_1.$)('space'), this.view);
        this.panels = new panels_1.Panels(this);
        this.deck = new command_deck_1.CommandDeck(this);
        this.trials = new trials_1.Trials(this);
        this.tour = new command_tour_1.CommandTour(this);
        this.bridge = new bridge_1.Bridge(() => this.world, (a, s, c, n) => this.installCaptain(a, s, c, n));
        this.bind();
        this.loadScenario({ mode: 'skirmish', seed: 42 }, false);
        const params = new URLSearchParams(location.search);
        const scenario = params.get('scenario');
        if (scenario && Object.prototype.hasOwnProperty.call(panels_1.SCENARIOS, scenario)) {
            this.loadScenario({ mode: scenario, seed: params.has('seed') && /^\d+$/.test(params.get('seed')) && Number(params.get('seed')) <= 4294967295 ? Number(params.get('seed')) : 42 }, params.get('autoplay') === '1');
        }
        else if (params.has('trials') || location.hash === '#trials')
            this.trials.open();
        else
            this.tour.brief();
        this.renderer.canvas.addEventListener('contextlost', () => this.fail('graphics', 'The graphics context was lost. Recover rendering, then resume when the battlefield is visible.'));
        window.addEventListener('error', e => this.fail('runtime', e.error || e.message));
        window.addEventListener('unhandledrejection', e => this.fail('async', e.reason));
        (0, dom_1.$)('recover-render').onclick = () => this.recover();
        (0, dom_1.$)('download-diagnostics').onclick = () => this.exportDiagnostics();
        (0, dom_1.$)('btn-report').onclick = () => this.exportDiagnostics();
        setInterval(() => void this.bridge.sync(), 400);
        requestAnimationFrame(t => this.frame(t));
        window.ironChoir = { version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development', get world() { return app.world; }, visibility: (mode) => this.setVision(mode), observe: (actor = 'player') => (0, observation_1.observe)(this.world, actor), issue: (actor, order) => { const receipt = (0, permissions_2.issue)(this.world, actor, order); if (this.world.paused && receipt.ok)
                this.renderUI(); return receipt; }, scenario: (mode, seed = 42) => { this.panels.close(false); this.loadScenario({ mode, seed }, false); }, step: (n = 1) => { this.tour.step(n); this.trials.sample(); this.renderUI(true); }, select: (ids) => { this.select(ids); }, app: this };
    }
    selected() { return this.world.ships.filter(s => this.view.selected.has(s.id) && s.team === 0 && !s.neutral && s.parts.length > 0); }
    select(ids) {
        this.view.selected = new Set(ids);
        this.selectionKey = '';
        this.observed.add('select');
        if (ids.length === 1) {
            const ship = this.world.ships.find(s => s.id === ids[0]);
            if (ship) {
                this.view.x = ship.x;
                this.view.y = ship.y;
            }
        }
        this.renderUI(true);
    }
    loadScenario(config, play = true) {
        const w = (0, simulation_1.createWorld)(config);
        this.tour.active = undefined;
        this.loadWorld(w, play);
    }
    loadWorld(w, play) {
        for (const c of this.captains.values())
            c.runner.dispose();
        this.captains.clear();
        if (this.view.hero)
            this.pilot.exit(false);
        this.world = w;
        this.deck.reset(w);
        this.trials.reset();
        const touring = !!this.tour.active;
        document.body.classList.toggle('tour-active', touring);
        (0, dom_1.$)('btn-foundry').innerHTML = touring ? 'Mission <kbd>B</kbd>' : 'Foundry <kbd>B</kbd>';
        for (const id of ['visibility-mode', 'toggle-fog', 'inspect-damage']) {
            const control = document.getElementById(id);
            if (control) {
                control.disabled = touring;
                control.title = touring ? 'Available in the sandbox' : '';
            }
        }
        this.lastFleetTick = -1;
        this.world.paused = !play;
        this.view.hero = undefined;
        this.view.pending = undefined;
        this.pushTarget = undefined;
        this.view.selected.clear();
        this.renderer.recover();
        this.fault = undefined;
        (0, dom_1.$)('runtime-fault').classList.add('hidden');
        clearTimeout(this.noticeTimer);
        (0, dom_1.$)('notice').classList.remove('visible');
        (0, dom_1.$)('toasts').replaceChildren();
        this.renderer.frame(this.world.ships);
        this.selectionKey = '';
        this.accumulator = 0;
        this.lastSimTime = this.world.time;
        this.effectiveSpeed = 0;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastWon = false;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.observed.clear();
        this.tutorialActive = w.mode === 'tutorial';
        this.tutorialStep = 0;
        const first = this.world.ships.filter(s => s.team === 0 && !s.neutral).sort((a, b) => b.cap.mass - a.cap.mass)[0];
        if (first)
            this.view.selected.add(first.id);
        this.renderUI(true);
        this.renderTutorial();
        this.bridge.pendingReceipts = [];
    }
    order(order, actor = 'player', refresh = true) {
        if (this.tour.active?.report)
            return { ok: false, applied: [], rejected: [], status: 'rejected', tick: this.world.tick, message: 'Battle complete' };
        const result = (0, permissions_2.issue)(this.world, actor, order);
        if (!result.ok)
            (0, dom_1.toast)(result.message + ' ' + result.rejected.map(r => r.reason).join('; '));
        else {
            if (actor === 'player')
                this.observed.add(order.type === 'mission' ? order.mission.kind : order.type);
            if (refresh)
                this.renderUI();
        }
        return result;
    }
    issueMission(kind, target, point) {
        const ships = this.selected();
        if (!ships.length) {
            (0, dom_1.toast)('Select at least one friendly ship.');
            return;
        }
        if (this.tour.active?.report)
            return;
        const mission = { kind, target, point };
        this.pushTarget = undefined;
        if (kind === 'flank')
            mission.side = -1;
        if (kind === 'escort' && target)
            mission.leash = 600;
        let count = 0;
        if (kind === 'retreat' && !point) {
            for (const ship of ships) {
                const home = this.deck.home(ship.root);
                const goal = home ?? { x: (this.world.bounds?.center.x ?? 0) - (this.world.bounds?.radius ?? 2500) * .55, y: this.world.bounds?.center.y ?? 0 };
                count += this.order({ type: 'mission', ships: [ship.id], mission: { kind, point: goal }, note: 'Fall back to formation' }, 'player', false).applied.length;
            }
        }
        else if (!target && (kind === 'orbit' || kind === 'broadside' || kind === 'flank' || kind === 'strike')) {
            for (const ship of ships) {
                const contact = (0, tactical_hud_1.combatTarget)(this.world, ship);
                count += this.order({ type: 'mission', ships: [ship.id], mission: { ...mission, target: contact } }, 'player', false).applied.length;
            }
        }
        else if (kind === 'move' && point && ships.length > 1) {
            const cols = Math.ceil(Math.sqrt(ships.length)), rows = Math.ceil(ships.length / cols);
            // Use one spacing for the entire group. Per-ship scaling made mixed-size slots overlap.
            // Bounding diameter leaves turning clearance, not only static hull clearance.
            const spacing = Math.max(85, ...ships.map(s => s.radius * 2 + 32));
            ships.forEach((s, i) => { count += this.order({ type: 'mission', ships: [s.id], mission: { kind, point: { x: point.x + (i % cols - (cols - 1) / 2) * spacing, y: point.y + (Math.floor(i / cols) - (rows - 1) / 2) * spacing } } }, 'player', false).applied.length; });
        }
        else
            count = this.order({ type: 'mission', ships: ships.map(s => s.id), mission }, 'player', false).applied.length;
        // An accepted attack supersedes a break-rock order on either mouse button.
        // Let the mission select the contact, without pinning a stale ID over later orders.
        if (count && target && ['engage', 'orbit', 'broadside', 'flank', 'strike'].includes(kind)) {
            const switching = ships.filter(ship => (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission?.target === target &&
                (0, asteroids_1.liveRock)(this.world, (0, permissions_1.winningIntent)(this.world, ship, 'targeting')?.target));
            if (switching.length)
                this.order({ type: 'target', ships: switching.map(ship => ship.id), focus: 'center' }, 'player', false);
        }
        if (count && kind === 'ram' && this.view.hero)
            this.pilot.exit();
        if (count || kind !== 'ram')
            this.view.pending = undefined;
        this.renderUI();
        if (count && !this.world.paused)
            this.notice(`${kind.toUpperCase()} · ${count} ${count === 1 ? 'VESSEL' : 'VESSELS'}`);
    }
    breakAway() {
        if (!this.selected().length) {
            (0, dom_1.toast)('Select ships to break away.');
            return;
        }
        this.view.pending = undefined;
        const contacts = (0, observation_1.observe)(this.world, 'player').contacts.filter(c => !c.neutral && this.world.time - c.seen < 3);
        for (const ship of this.selected()) {
            const target = contacts.find(c => c.id === ship.aim) || contacts.slice().sort((a, b) => (0, math_1.dist)(ship, a) - (0, math_1.dist)(ship, b))[0];
            const away = target ? (0, math_1.normalize)(ship.x - target.x, ship.y - target.y) : (0, math_1.rotate)(-1, 0, ship.angle);
            const motion = (0, math_1.normalize)(ship.vx, ship.vy);
            const direction = (0, math_1.normalize)(away.x + motion.x * .4, away.y + motion.y * .4);
            this.order({ type: 'mission', ships: [ship.id], mission: { kind: 'retreat', point: { x: (0, math_1.clamp)(ship.x + direction.x * Math.max(1000, ship.radius * 2, Math.hypot(ship.vx, ship.vy) * 12), -250000, 250000), y: (0, math_1.clamp)(ship.y + direction.y * Math.max(1000, ship.radius * 2, Math.hypot(ship.vx, ship.vy) * 12), -250000, 250000) } }, note: 'Break contact on a fixed escape vector; preserve other control channels' });
        }
        if (this.view.hero)
            this.hero();
        this.notice('BREAK AWAY · HELM OVERRIDE · WEAPONS REMAIN AUTOMATIC');
    }
    setCombatRange(factor) {
        for (const ship of this.selected()) {
            const previous = (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission ?? { kind: 'engage' };
            const kind = previous.kind === 'orbit' || previous.kind === 'flank' || previous.kind === 'broadside' ? previous.kind : 'engage';
            this.order({ type: 'mission', ships: [ship.id], mission: { kind, target: (0, tactical_hud_1.combatTarget)(this.world, ship), range: Math.round((0, simulation_1.weaponRange)(ship) * factor), side: previous.side }, note: 'Change preferred combat range' });
        }
        this.notice(factor < .7 ? 'CLOSE ENGAGEMENT RANGE' : 'STAND-OFF ENGAGEMENT RANGE');
    }
    reverseOrbit() {
        for (const ship of this.selected()) {
            const previous = (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission;
            const side = (previous?.kind === 'orbit' ? previous.side : undefined) ?? (ship.id.charCodeAt(ship.id.length - 1) % 2 ? 1 : -1);
            this.order({ type: 'mission', ships: [ship.id], mission: { kind: 'orbit', target: (0, tactical_hud_1.combatTarget)(this.world, ship), range: previous?.range, side: -side }, note: 'Reverse orbit direction' });
        }
        this.notice('REVERSING ORBIT · THRUST AND TURN LIMITS APPLY');
    }
    setVision(mode) { if (this.tour.active)
        return; (0, observation_1.setVisibility)(this.world, mode); this.renderer.reset(); this.renderUI(true); (0, ships_1.event)(this.world, 'system', `Sandbox visibility changed to ${mode}; applies equally to both sides`, 0); (0, dom_1.toast)(mode === 'open' ? 'Full live contact reporting for BOTH fleets and their agents. Physical cover and weapon tracking remain active.' : mode === 'civic' ? 'Civic vision: powered neutral arrays broadcast contacts. Their destruction removes coverage.' : 'Sensor-limited play restored. Omniscient contact memory cleared.'); }
    frameRelay() {
        const o = this.world.objective;
        if (!o)
            return;
        // A fixed chart extent avoids deriving the camera from unseen enemy positions.
        const exit = o.kind === 'rendezvous';
        this.view.x = exit ? o.point.x * .55 : 0;
        this.view.y = this.tour.active?.plan === 'flank' ? 180 : 0;
        const width = this.renderer.width || innerWidth, height = this.renderer.height || innerHeight - 58;
        const free = width - (width >= 1450 ? 595 : 75);
        this.view.zoom = Math.max(.05, Math.min(free / 2800, Math.max(140, height - 350) / 2000));
    }
    frameMap() {
        const w = this.world, points = [...w.ships.filter(s => s.team === 0 && !s.neutral).map(s => ({ x: s.x, y: s.y, r: s.radius })), ...Array.from(w.contacts[0].values()).map(c => ({ x: c.x, y: c.y, r: c.radius })), ...(w.chart?.structures || []).map(c => ({ x: c.x, y: c.y, r: c.radius }))];
        if (!points.length)
            return;
        const minX = Math.min(...points.map(p => p.x - p.r)), maxX = Math.max(...points.map(p => p.x + p.r)), minY = Math.min(...points.map(p => p.y - p.r)), maxY = Math.max(...points.map(p => p.y + p.r));
        this.view.x = (minX + maxX) / 2;
        this.view.y = (minY + maxY) / 2;
        this.view.zoom = (0, math_1.clamp)(Math.min(this.renderer.width * .8 / Math.max(1, maxX - minX), this.renderer.height * .74 / Math.max(1, maxY - minY)), .002, 1.3);
    }
    broadside(side, target) { for (const s of this.selected())
        this.order({ type: 'mission', ships: [s.id], mission: { kind: 'broadside', target: target ?? (0, tactical_hud_1.combatTarget)(this.world, s), side, range: (0, permissions_1.winningIntent)(this.world, s, 'movement')?.mission?.range }, note: side === -1 ? 'Present port battery' : side === 1 ? 'Present starboard battery' : 'Select strongest usable broadside' }); }
    notice(text) { clearTimeout(this.noticeTimer); const e = (0, dom_1.$)('notice'); e.textContent = text; e.classList.add('visible'); this.noticeTimer = window.setTimeout(() => e.classList.remove('visible'), 2200); }
    togglePause() { if (this.tour.active && this.world.ended) {
        this.tour.results();
        return;
    } this.world.paused = !this.world.paused; this.accumulator = 0; this.renderUI(); }
    hero(style) {
        if (this.view.hero) {
            if (style)
                this.pilot.switchStyle(style);
            else {
                this.pilot.exit();
                this.notice('RETURNED TO FLEET COMMAND');
            }
        }
        else {
            if (this.tour.active?.report || this.world.ended)
                return;
            const s = this.selected()[0];
            if (!s) {
                (0, dom_1.toast)('Select a ship first.');
                return;
            }
            this.pilot.enter(s, style ?? this.pilot.style);
            this.observed.add('hero');
        }
        this.renderUI();
    }
    focus() { const list = this.selected(); if (list.length === 1) {
        const s = list[0];
        this.view.x = s.x;
        this.view.y = s.y;
        this.view.zoom = (0, math_1.clamp)(Math.min(this.renderer.width * .55, this.renderer.height * .62) / Math.max(120, s.radius * 2.6), .004, 3);
    }
    else
        this.renderer.frame(list.length ? list : this.world.ships.filter(s => s.team === 0 && !s.neutral)); }
    bind() {
        const body = document.body;
        if (window.innerWidth < 1450)
            for (const name of ['fleet', 'inspector', 'intel', 'events'])
                body.classList.add(`hide-${name}`);
        if (window.innerWidth < 850)
            body.classList.add('hide-minimap');
        document.querySelectorAll('[data-panel]').forEach(b => {
            const update = () => { const open = !body.classList.contains(`hide-${b.dataset.panel}`); b.classList.toggle('active', open); b.setAttribute('aria-pressed', String(open)); };
            b.onclick = () => { body.classList.remove('clean-view'); body.classList.toggle(`hide-${b.dataset.panel}`); update(); };
            update();
        });
        const clean = () => { body.classList.toggle('clean-view'); (0, dom_1.$)('clean-hud').textContent = body.classList.contains('clean-view') ? 'Restore UI' : 'Clear view'; };
        (0, dom_1.$)('clean-hud').onclick = clean;
        (0, dom_1.$)('strip-inspect').onclick = () => { body.classList.remove('hide-inspector', 'clean-view'); };
        (0, dom_1.$)('strip-focus').onclick = () => this.focus();
        (0, dom_1.$)('btn-trials').onclick = () => this.trials.open();
        (0, dom_1.$)('pause').onclick = () => this.togglePause();
        (0, dom_1.$)('see-debrief').onclick = () => this.tour.results();
        (0, dom_1.$)('clear-plan').onclick = () => {
            this.view.pending = undefined;
            this.order({ type: 'release', ships: this.selected().map(s => s.id), channels: ['movement'] });
        };
        (0, dom_1.$)('bw-contest').onclick = () => {
            const o = this.world.objective;
            if (o && this.tour.active?.plan && !this.world.ended)
                this.issueMission('move', undefined, { ...o.point });
        };
        (0, dom_1.$)('brand').onclick = (0, dom_1.$)('scenario-button').onclick = () => this.panels.scenarios();
        (0, dom_1.$)('restart').onclick = () => { if (this.tour.active)
            this.tour.restart();
        else if (this.trials.current)
            this.trials.start(this.trials.current);
        else
            this.loadScenario(this.world.initialConfig, false); this.notice('SAME SEED · RESET'); };
        (0, dom_1.$)('btn-foundry').onclick = () => this.panels.foundry();
        (0, dom_1.$)('btn-agents').onclick = () => this.panels.agents();
        (0, dom_1.$)('btn-analysis').onclick = () => this.tour.active?.report ? this.tour.results() : this.panels.analysis();
        (0, dom_1.$)('btn-help').onclick = () => this.panels.help();
        (0, dom_1.$)('hero-button').onclick = () => this.hero();
        (0, dom_1.$)('select-all').onclick = () => this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
        (0, dom_1.$)('fleet-home').onclick = () => this.renderer.frame(this.world.ships.filter(s => s.team === 0 && !s.neutral));
        (0, dom_1.$)('clear-selection').onclick = () => document.body.classList.add('hide-inspector');
        (0, dom_1.$)('zoom-in').onclick = () => this.renderer.zoomAt(1.4);
        (0, dom_1.$)('zoom-out').onclick = () => this.renderer.zoomAt(1 / 1.4);
        (0, dom_1.$)('toggle-internals').onclick = () => { this.view.internals = !this.view.internals; this.renderUI(); };
        (0, dom_1.$)('toggle-sensors').onclick = () => { this.view.sensorWash = !this.view.sensorWash; this.renderUI(); };
        (0, dom_1.$)('toggle-motion').onclick = () => { this.view.reducedMotion = !this.view.reducedMotion; this.renderUI(); };
        (0, dom_1.$)('break-away').onclick = () => this.breakAway();
        (0, dom_1.$)('toggle-traces').onclick = () => { this.view.traces = !this.view.traces; this.renderUI(); };
        (0, dom_1.$)('toggle-fog').onclick = () => this.setVision(this.world.visibility === 'open' ? 'sensors' : 'open');
        (0, dom_1.$)('visibility-mode').onchange = () => this.setVision((0, dom_1.$)('visibility-mode').value);
        (0, dom_1.$)('frame-map').onclick = () => this.frameMap();
        (0, dom_1.$)('toggle-sound').onclick = () => {
            this.sound = !this.sound;
            if (this.sound && !this.audio) {
                this.audio = new AudioContext();
            }
            if (this.sound)
                void this.audio?.resume();
            (0, dom_1.$)('toggle-sound').textContent = `Sound: ${this.sound ? 'on' : 'off'}`;
        };
        document.querySelectorAll('.speed').forEach(b => b.onclick = () => { this.world.speed = Number(b.dataset.speed); this.renderUI(); });
        document.querySelectorAll('[data-order]').forEach(b => b.onclick = () => {
            const k = b.dataset.order;
            if (k === 'move' || k === 'escort' || k === 'push' || k === 'ram') {
                if (!this.selected().length) {
                    (0, dom_1.toast)('Select your ships first.');
                    return;
                }
                if (this.view.pending === k) {
                    this.view.pending = undefined;
                    this.renderUI();
                    return;
                }
                this.view.pending = k;
                this.pushTarget = undefined;
                if (k === 'ram') {
                    this.renderUI();
                    return;
                }
                this.notice(k === 'push' ? 'CLICK OBSERVED WRECK, THEN DESTINATION' : k === 'escort' ? 'CLICK THE SHIP TO PROTECT' : 'CLICK A WAYPOINT');
            }
            else
                this.issueMission(k);
            this.renderUI();
        });
        (0, dom_1.$)('send-command').onclick = () => this.commandText();
        (0, dom_1.$)('command-input').addEventListener('keydown', e => {
            if (e.key === 'Enter')
                this.commandText();
        });
        window.addEventListener('resize', () => this.renderer.resize());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.world.paused = true;
                this.keys.clear();
                this.renderUI();
            }
        });
        window.addEventListener('keydown', e => {
            if (e.target?.matches('input,textarea,select'))
                return;
            if (this.modalOpen) {
                if (e.key === 'Escape')
                    this.panels.close();
                return;
            }
            this.keys.add(e.key.toLowerCase());
            if (e.repeat)
                return;
            if (this.view.hero && !e.metaKey && !e.ctrlKey && !e.altKey) {
                if (e.key === '1' || e.key === '2') {
                    e.preventDefault();
                    this.pilot.activate(e.key);
                    return;
                }
                if (e.key.toLowerCase() === 'c') {
                    this.pilot.switchStyle();
                    return;
                }
                if (e.key.toLowerCase() === 't') {
                    this.pilot.target();
                    return;
                }
            }
            if (e.code === 'Tab') {
                e.preventDefault();
                clean();
                return;
            }
            if (e.code === 'Space') {
                e.preventDefault();
                this.togglePause();
            }
            else if (e.key.toLowerCase() === 'p')
                this.hero();
            else if (e.key.toLowerCase() === 'r')
                this.breakAway();
            else if (e.key.toLowerCase() === 'g') {
                this.view.sensorWash = !this.view.sensorWash;
                this.renderUI();
            }
            else if (e.key.toLowerCase() === 'v')
                this.frameMap();
            else if (e.key.toLowerCase() === 'f')
                this.renderer.frame(this.world.ships.filter(s => s.team === 0 && !s.neutral));
            else if (e.key.toLowerCase() === 'b')
                this.panels.foundry();
            else if (e.key.toLowerCase() === 'm')
                this.view.pending = 'move';
            else if (e.key.toLowerCase() === 'h')
                this.issueMission('hold');
            else if (e.key.toLowerCase() === 'x') {
                this.view.internals = !this.view.internals;
                this.renderUI();
            }
            else if (e.key === 'Escape') {
                if (this.deck.hide())
                    return;
                if (this.view.pending) {
                    this.view.pending = undefined;
                    this.pushTarget = undefined;
                    this.renderUI();
                    return;
                }
                if (this.view.hero)
                    this.hero();
                else
                    this.select([]);
            }
            else if (e.key === '1')
                this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
            else if (['2', '3', '4', '5'].includes(e.key)) {
                const hull = ['needle', 'cormorant', 'bastion', 'leviathan'][Number(e.key) - 2];
                this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === hull && s.parts.length > 0).map(s => s.id));
            }
        });
        window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
        window.addEventListener('blur', () => this.keys.clear());
        const canvas = this.renderer.canvas;
        const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
        let start = null;
        const touches = new Map();
        let pinch = null;
        let pinched = false;
        canvas.addEventListener('contextmenu', e => e.preventDefault());
        canvas.addEventListener('wheel', e => { e.preventDefault(); if (this.view.hero) {
            this.pilot.zoom(Math.exp(-e.deltaY * .0012));
            return;
        } const r = canvas.getBoundingClientRect(); this.renderer.zoomAt(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        canvas.addEventListener('pointerdown', e => {
            canvas.focus();
            canvas.setPointerCapture(e.pointerId);
            const p = pos(e);
            if (e.pointerType === 'touch') {
                touches.set(e.pointerId, p);
                if (touches.size === 2) {
                    const [a, b] = Array.from(touches.values());
                    pinch = { d: (0, math_1.dist)(a, b), zoom: this.view.zoom, center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, x: this.view.x, y: this.view.y };
                    pinched = true;
                    start = null;
                    return;
                }
            }
            start = { ...p, button: e.button, shift: e.shiftKey, cx: this.view.x, cy: this.view.y };
        });
        canvas.addEventListener('pointermove', e => {
            const p = pos(e);
            if (touches.has(e.pointerId))
                touches.set(e.pointerId, p);
            if (pinch && touches.size === 2) {
                const [a, b] = Array.from(touches.values());
                this.view.zoom = (0, math_1.clamp)(pinch.zoom * (0, math_1.dist)(a, b) / Math.max(1, pinch.d), .004, 8);
                this.view.x = pinch.x - ((a.x + b.x) / 2 - pinch.center.x) / this.view.zoom;
                this.view.y = pinch.y - ((a.y + b.y) / 2 - pinch.center.y) / this.view.zoom;
                return;
            }
            if (start && (0, math_1.dist)(start, p) > 7) {
                if (start.button === 1 || start.button === 2 || e.altKey) {
                    this.view.x = start.cx - (p.x - start.x) / this.view.zoom;
                    this.view.y = start.cy - (p.y - start.y) / this.view.zoom;
                }
                else
                    this.view.drag = { a: { x: start.x, y: start.y }, b: p };
            }
            else
                this.view.hover = this.pick(p.x, p.y)?.id;
        });
        canvas.addEventListener('pointerup', e => {
            const p = pos(e);
            touches.delete(e.pointerId);
            if (pinched) {
                if (touches.size === 0) {
                    pinch = null;
                    pinched = false;
                }
                return;
            }
            if (!start)
                return;
            const s = start;
            start = null;
            if ((0, math_1.dist)(s, p) > 8) {
                if (this.view.drag) {
                    const a = this.renderer.toWorld(s.x, s.y), b = this.renderer.toWorld(p.x, p.y);
                    const selected = this.world.ships.filter(x => x.team === 0 && !x.neutral && x.parts.length > 0 && x.x >= Math.min(a.x, b.x) && x.x <= Math.max(a.x, b.x) && x.y >= Math.min(a.y, b.y) && x.y <= Math.max(a.y, b.y)).map(s => s.id);
                    this.select(s.shift ? [...this.view.selected, ...selected] : selected);
                }
                this.view.drag = undefined;
                return;
            }
            const hit = this.pick(p.x, p.y), point = this.renderer.toWorld(p.x, p.y);
            if (this.view.hero && !this.view.pending) {
                if (hit?.team === 1 && !hit.neutral)
                    this.pilot.target(hit.id);
                return;
            }
            if (this.view.pending) {
                const kind = this.view.pending;
                if (kind === 'ram') {
                    if (!hit || hit.team !== 1 || hit.neutral) {
                        (0, dom_1.toast)('Choose a live hostile contact. Esc cancels.');
                        return;
                    }
                    this.issueMission('ram', hit.id);
                }
                else if (kind === 'push') {
                    if (!this.pushTarget) {
                        if (!hit || hit.team === 0 || hit.neutral) {
                            (0, dom_1.toast)('Choose an observed enemy hull or wreck. Grapples require power and close range.');
                            return;
                        }
                        this.pushTarget = hit.id;
                        this.notice('CLICK WHERE TO DRIVE THE WRECK');
                        return;
                    }
                    this.issueMission('push', this.pushTarget, point);
                }
                else if (kind === 'escort') {
                    if (!hit || hit.team !== 0) {
                        (0, dom_1.toast)('Choose a friendly ship to protect.');
                        return;
                    }
                    this.issueMission('escort', hit.id);
                }
                else if (kind === 'move')
                    this.issueMission('move', undefined, point);
                else
                    this.issueMission(kind, hit?.id);
                return;
            }
            const rock = !hit && this.world.terrain.find(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 &&
                (0, math_1.dist)(point, t) <= t.radius && (0, tiles_1.segmentPolygon)(point, point, (0, asteroids_1.rockPolygon)(t)) !== undefined);
            if (s.button === 2) {
                if (hit && hit.team === 1 && !hit.neutral) {
                    this.issueMission('engage', hit.id);
                }
                else if (rock) {
                    const ships = this.selected().map(ship => ship.id);
                    if (!ships.length) {
                        (0, dom_1.toast)('Select ships to fire on this rock.');
                        return;
                    }
                    if (this.order({ type: 'target', ships, target: rock.id, duration: 18, note: 'Break asteroid' }).ok)
                        (0, dom_1.toast)('Break rock · 18 s priority for guns in range and arc. Course unchanged.');
                }
                else
                    this.issueMission('move', undefined, point);
                return;
            }
            if (rock) {
                (0, dom_1.toast)('Asteroid · ' + Math.ceil(100 * (rock.hp ?? 1) / (rock.maxHp ?? 1)) + '% intact · Right-click to fire');
                return;
            }
            if (hit?.neutral) {
                this.view.x = hit.x;
                this.view.y = hit.y;
                (0, dom_1.toast)(`${hit.name} · neutral infrastructure · no command authority`);
            }
            else if (hit?.team === 0) {
                const ids = s.shift ? new Set(this.view.selected) : new Set();
                if (s.shift && ids.has(hit.id))
                    ids.delete(hit.id);
                else
                    ids.add(hit.id);
                this.select([...ids]);
            }
            else if (hit?.team === 1) {
                this.view.x = hit.x;
                this.view.y = hit.y;
                if (this.selected().length && !hit.neutral)
                    this.issueMission('engage', hit.id);
                else {
                    const c = this.world.contacts[0].get(hit.id);
                    (0, dom_1.toast)(c ? `${c.name} · confidence ${Math.round(c.confidence * 100)}%. Select friendlies to issue an attack.` : 'No authorized contact.');
                }
            }
            else
                this.select([]);
        });
        canvas.addEventListener('pointercancel', () => { start = null; pinch = null; pinched = false; touches.clear(); this.view.drag = undefined; });
        canvas.addEventListener('dblclick', e => {
            const r = canvas.getBoundingClientRect(), s = this.pick(e.clientX - r.left, e.clientY - r.top);
            if (s?.team === 0 && !s.neutral) {
                this.select([s.id]);
                this.focus();
            }
        });
        (0, dom_1.$)('minimap').addEventListener('pointerdown', e => { const c = (0, dom_1.$)('minimap'), r = c.getBoundingClientRect(); const scale = (0, outskirts_1.overviewScale)(this.world, c.width, c.height); this.view.x = ((e.clientX - r.left) / r.width * c.width - c.width / 2) / scale; this.view.y = ((e.clientY - r.top) / r.height * c.height - c.height / 2) / scale; });
    }
    pick(x, y) {
        const p = this.renderer.toWorld(x, y);
        const candidates = this.world.ships.filter(s => s.parts.length && (s.team === 0 && !s.neutral || (0, observation_1.fullView)(this.world)));
        if (!(0, observation_1.fullView)(this.world))
            candidates.push(...this.world.contacts[0].values());
        return candidates.map(s => ({ s, d: (0, math_1.dist)(p, s) })).filter(v => {
            const item = v.s;
            if ('parts' in item && item.compound)
                return Boolean((0, tiles_1.raycastTile)(item, p, p));
            if ('snapshot' in item && item.snapshot?.compound) {
                const local = (0, math_1.rotate)(p.x - item.x, p.y - item.y, -item.bearing);
                return item.snapshot.tiles.some(t => (0, tiles_1.segmentPolygon)(local, local, (0, tiles_1.tilePolygon)(t)) !== undefined);
            }
            return v.d < Math.max(item.radius * .85, 13 / this.view.zoom);
        }).sort((a, b) => a.d - b.d)[0]?.s;
    }
    commandText() {
        const input = (0, dom_1.$)('command-input');
        const original = input.value.trim(), text = original.toLowerCase();
        if (!text)
            return;
        input.value = '';
        if (text === 'pause') {
            this.world.paused = true;
            return;
        }
        if (text === 'resume' || text === 'play') {
            if (this.world.paused)
                this.togglePause();
            return;
        }
        if (text === 'help') {
            this.panels.help();
            return;
        }
        if (text === 'foundry') {
            this.panels.foundry();
            return;
        }
        if (text === 'agents') {
            this.panels.agents();
            return;
        }
        if (/\ball\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
        if (/\b(fighters|needles)\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === 'needle').map(s => s.id));
        if (/\b(frigates|cormorants)\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === 'cormorant').map(s => s.id));
        const ids = this.selected().map(s => s.id);
        if (!ids.length) {
            (0, dom_1.toast)('Select ships, or begin with “all” or “fighters”.');
            return;
        }
        if (/\b(power|divert|boost)\b/.test(text)) {
            const p = /engine/.test(text) ? { engines: .72, weapons: .1, shields: .18 } : /weapon/.test(text) ? { engines: .15, weapons: .7, shields: .15 } : /shield/.test(text) ? { engines: .15, weapons: .1, shields: .75 } : { engines: .34, weapons: .4, shields: .26 };
            this.order({ type: 'power', ships: ids, power: p });
            return;
        }
        if (/\b(release|autonomy|automatic)\b/.test(text)) {
            this.order({ type: 'release', ships: ids });
            return;
        }
        if (/\b(launch|hold wing|recall wing)\b/.test(text)) {
            this.order({ type: 'flight', ships: ids, flightMode: /recall/.test(text) ? 'recall' : /hold/.test(text) ? 'hold' : 'auto' });
            return;
        }
        if (/\b(possess|hero)\b/.test(text)) {
            this.hero();
            return;
        }
        const point = text.match(/(?:move|go)\s+(?:to\s+)?(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
        if (point) {
            this.issueMission('move', undefined, { x: Number(point[1]), y: Number(point[2]) });
            return;
        }
        const target = text.match(/\b([br]\d+(?:-f\d+)?)\b/)?.[1];
        if (/\bram\b/.test(text)) {
            if (target)
                this.issueMission('ram', target);
            else {
                this.view.pending = 'ram';
                this.renderUI();
            }
            return;
        }
        if (/\b(target|aim)\b/.test(text) && /\b(engine|engines|weapons|reactors|brain|brains|center)\b/.test(text)) {
            this.order({ type: 'target', ships: ids, target, focus: /brain/.test(text) ? 'brain' : /reactor/.test(text) ? 'reactors' : /engine/.test(text) ? 'engines' : /weapon/.test(text) ? 'weapons' : 'center' });
            return;
        }
        if (/\b(break away|break contact|disengage)\b/.test(text)) {
            this.breakAway();
            return;
        }
        if (/\b(push|salvage|wreck driver)\b/.test(text)) {
            this.issueMission('push', target);
            return;
        }
        if (/\b(retreat|withdraw)\b/.test(text)) {
            this.issueMission('retreat');
            return;
        }
        if (/\b(hold|stop)\b/.test(text)) {
            this.issueMission('hold');
            return;
        }
        if (/\bbroadside\b/.test(text)) {
            this.broadside(/port/.test(text) ? -1 : /starboard/.test(text) ? 1 : undefined, target);
            return;
        }
        if (/\b(strike|bomb run)\b/.test(text)) {
            this.issueMission('strike', target);
            return;
        }
        if (/\borbit\b/.test(text)) {
            this.issueMission('orbit', target);
            return;
        }
        if (/\bflank\b/.test(text)) {
            this.issueMission('flank', target);
            return;
        }
        if (/\b(escort|protect)\b/.test(text) && target) {
            this.issueMission('escort', target);
            return;
        }
        if (/\b(engage|attack|fight|advance)\b/.test(text)) {
            this.issueMission('engage', target);
            return;
        }
        const doctrine = Object.keys(content_1.DOCTRINES).find(k => text.includes(k));
        if (doctrine) {
            this.order({ type: 'doctrine', ships: ids, doctrine });
            return;
        }
        (0, dom_1.toast)('Local parser: “all engage”, “selected retreat”, “power engines”, “move 400, -200”, “orbit r1”. For free-form planning, connect an agent through MCP.');
    }
    runLocalAgents() {
        if (this.world.tick - this.lastAgentTick < 60)
            return;
        this.lastAgentTick = this.world.tick;
        for (const a of this.world.actors) {
            if (a.kind !== 'local' || !a.policy || !(0, ships_1.ownsDescendant)(this.world, a))
                continue;
            const ships = this.world.ships.filter(s => (0, ships_1.inScope)(a, s) && s.parts.length > 0);
            const doc = content_1.DOCTRINES[a.policy];
            for (const s of ships) {
                const obs = (0, observation_1.observe)(this.world, a.id);
                const target = obs.contacts.filter(c => this.world.time - c.seen < 3).sort((x, y) => (0, math_1.dist)(x, s) - (0, math_1.dist)(y, s))[0];
                const low = s.cap.integrity < doc.retreat;
                let mission = low ? { kind: 'retreat' } : { kind: doc.orbit > .5 ? 'orbit' : a.policy === 'sentry' ? 'hold' : 'engage', target: target?.id };
                if (a.policy === 'escort') {
                    const anchor = ships.slice().sort((a, b) => b.cap.mass - a.cap.mass)[0];
                    if (anchor && anchor !== s)
                        mission = { kind: 'escort', target: anchor.id, leash: 600 };
                }
                if (a.channels.includes('movement'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'mission', ships: [s.id], mission, duration: 5, note: 'Local delegated policy' });
                if (a.channels.includes('power'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'power', ships: [s.id], power: low ? doc.withdraw : target ? doc.attack : doc.approach, duration: 5 });
                if (a.channels.includes('targeting'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'target', ships: [s.id], focus: doc.focus, target: target?.id, duration: 5 });
            }
        }
    }
    installCaptain(parentId, ships, code, name) {
        if (typeof code !== 'string' || code.length > 60000)
            throw Error('Captain code must be under 60 KB');
        const parent = this.world.actors.find(a => a.id === parentId);
        if (!parent)
            throw Error('Unknown actor');
        if (!parent.canInstallCode)
            throw Error('Trusted code deployment was not granted');
        const targets = this.world.ships.filter(s => ships.includes(s.id));
        if (!targets.length || targets.length > 30)
            throw Error('Install on 1–30 ships');
        if (!targets.every(s => (0, permissions_2.permitted)(this.world, parent, s, 'doctrine')))
            throw Error('Captain installation requires doctrine permission');
        if (this.world.actors.length >= 256)
            throw Error('Prototype actor limit reached; start a fresh scenario.');
        const childId = `cap_${++this.world.nextId}`;
        const channels = parent.channels.filter(c => c !== 'doctrine');
        const child = { id: childId, name: name.slice(0, 50), team: parent.team, parent: parent.id, scope: targets.map(s => s.id), observe: 'scope', channels, priority: Math.min(12, parent.priority), canDelegate: false, expires: parent.expires, enabled: true, kind: 'local' };
        this.world.actors.push(child);
        for (const s of targets) {
            this.captains.get(s.id)?.runner.dispose();
            const runner = new runtime_1.CaptainRunner(code, message => (0, dom_1.toast)(message));
            this.captains.set(s.id, { runner, actor: childId, ship: s.id, busy: false, name });
            s.customCaptain = name;
            s.captainMemory = null;
        }
        (0, ships_1.event)(this.world, 'agent', `Installed ${name} on ${targets.length} ship(s) in isolated workers`, 0, targets[0].id, parentId);
        this.observed.add('agent');
        this.renderUI(true);
    }
    runCaptains() {
        if (this.world.tick - this.lastCaptainTick < 15)
            return;
        this.lastCaptainTick = this.world.tick;
        for (const entry of this.captains.values()) {
            const w = this.world, s = w.ships.find(s => s.id === entry.ship), a = w.actors.find(a => a.id === entry.actor);
            if (!s || !a || !(0, ships_1.ownsDescendant)(w, a) || entry.busy || !entry.runner.ready)
                continue;
            entry.busy = true;
            const ctx = { tick: w.tick, time: w.time, self: (0, observation_1.ownView)(s), contacts: (0, observation_1.observe)(w, entry.actor).contacts, mission: { ...s.currentMission }, memory: s.captainMemory };
            void entry.runner.decide(ctx).then(decision => {
                if (this.world !== w)
                    return;
                if (decision.mission)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'mission', ships: [s.id], mission: decision.mission, duration: 1.25 });
                if (decision.power)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'power', ships: [s.id], power: decision.power, duration: 1.25 });
                if (decision.flightMode)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'flight', ships: [s.id], flightMode: decision.flightMode, duration: 1.25 });
                if (decision.target || decision.focus || decision.targetPolicy)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'target', ships: [s.id], target: decision.target, focus: decision.focus, targetPolicy: decision.targetPolicy, duration: 1.25 });
                if (decision.memory !== undefined && JSON.stringify(decision.memory).length <= 8192)
                    s.captainMemory = decision.memory;
                if (typeof decision.trace === 'string')
                    (0, ships_1.event)(w, 'agent', `${entry.name}: ${decision.trace.slice(0, 160)}`, s.team, s.id, entry.actor);
            }).catch(e => { (0, dom_1.toast)(e.message); (0, ships_1.event)(w, 'agent', `${entry.name}: fallback after policy failure`, s.team, s.id, entry.actor); entry.runner.dispose(); }).finally(() => entry.busy = false);
        }
    }
    fail(phase, error) {
        const message = error instanceof Error ? error.message : String(error);
        if (this.fault?.phase === phase && this.fault.message === message)
            return;
        this.fault = { phase, message: message.slice(0, 600), tick: this.world.tick };
        this.runtimeErrors.push(this.fault);
        this.runtimeErrors = this.runtimeErrors.slice(-20);
        this.world.paused = true;
        this.accumulator = 0;
        (0, dom_1.$)('runtime-fault-message').textContent = `${phase}: ${message}`;
        (0, dom_1.$)('runtime-fault').classList.remove('hidden');
        (0, dom_1.$)('pause').textContent = '▶';
        console.error('[IRON CHOIR]', phase, message);
    }
    recover() {
        this.fault = undefined;
        this.accumulator = 0;
        this.last = 0;
        this.renderer.recover();
        (0, dom_1.$)('runtime-fault').classList.add('hidden');
        this.renderUI(true); // Stay paused. Recovery never advances the battle blindly.
    }
    diagnostics() {
        const facts = (0, reporting_1.reportFacts)(this.world, 'player');
        return {
            format: 'iron-choir-dogfood/1', version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development',
            sourceHash: document.querySelector('meta[name="iron-choir-source"]')?.getAttribute('content') || 'development',
            userAgent: navigator.userAgent,
            viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
            renderer: { width: this.renderer.width, height: this.renderer.height, status: this.renderer.status,
                frames: this.renderer.renderedFrames, drawnShips: this.renderer.drawnShips },
            passage: this.tour.active?.passage ? this.tour.passage.start : undefined, firstCommand: this.tour.active?.passage ? undefined : this.tour.active?.start, blackwake: this.tour.active?.plan, scenario: this.world.initialConfig, tick: this.world.tick, time: this.world.time, paused: this.world.paused,
            camera: { x: this.view.x, y: this.view.y, zoom: this.view.zoom },
            performance: { fps: this.fps, meanStepMs: this.stepMs, requestedSpeed: this.world.speed, effectiveSpeed: this.effectiveSpeed },
            ...facts, errors: this.runtimeErrors.slice(),
            note: facts.note + ' No bridge tokens, URL, or agent code included.'
        };
    }
    exportDiagnostics() { (0, dom_1.download)(`iron-choir-report-${this.world.mode}-${this.world.seed}-t${this.world.tick}.json`, this.diagnostics()); (0, dom_1.toast)('Local report exported: build, seed, recent orders, observations, and runtime health.'); }
    frame(t) {
        try {
            if (!this.fault)
                this.advanceFrame(t);
        }
        catch (error) {
            this.fail('frame', error);
        }
        finally {
            // A failed draw must not permanently kill the animation lifecycle.
            requestAnimationFrame(n => this.frame(n));
        }
    }
    advanceFrame(t) {
        const dt = Math.min(.1, (t - (this.last || t)) / 1000);
        this.last = t;
        this.fps = this.fps * .93 + (.07 / Math.max(.001, dt));
        if (!this.view.hero && !this.modalOpen) {
            const pan = 650 * dt / this.view.zoom;
            if (this.keys.has('arrowleft'))
                this.view.x -= pan;
            if (this.keys.has('arrowright'))
                this.view.x += pan;
            if (this.keys.has('arrowup'))
                this.view.y -= pan;
            if (this.keys.has('arrowdown'))
                this.view.y += pan;
        }
        if (!this.world.paused && this.renderer.resize()) {
            this.accumulator += dt * this.world.speed;
            this.accumulator = Math.min(this.accumulator, Math.max(.3, this.world.speed * .12));
            let count = 0;
            const begin = performance.now();
            while (this.accumulator >= math_1.DT && count < 36) {
                const before = performance.now();
                this.runLocalAgents();
                if (this.view.hero)
                    this.pilot.tick();
                this.tour.step(1);
                if (this.trials.sample()) {
                    this.accumulator = 0;
                    this.renderUI(true);
                    break;
                }
                if (this.tour.active && (this.world.ended || this.world.paused)) {
                    this.accumulator = 0;
                    this.renderUI(true);
                    break;
                }
                this.runCaptains();
                this.stepMs = this.stepMs * .9 + (performance.now() - before) * .1;
                this.accumulator -= math_1.DT;
                count++;
                if (performance.now() - begin > 20)
                    break;
            }
        }
        this.effectiveSpeed = this.effectiveSpeed * .92 + .08 * (this.world.paused ? 0 : (0, math_1.clamp)((this.world.time - this.lastSimTime) / Math.max(.001, dt), 0, this.world.speed));
        this.lastSimTime = this.world.time;
        if (this.view.hero)
            this.pilot.update(dt);
        this.renderer.render(this.tour.active?.aftermath?.frame(dt) ?? this.world, t / 1000);
        if (t - this.lastUI > 350) {
            this.renderUI();
            this.lastUI = t;
            this.renderer.minimap((0, dom_1.$)('minimap'), this.world);
            if (this.tutorialActive)
                this.renderTutorial();
        }
        if (this.sound && this.audio && this.world.metrics.shots > this.lastSoundShots && t % 1000 < 650) {
            this.beep();
        }
        this.lastSoundShots = this.world.metrics.shots;
        if (this.sound && this.audio) {
            const e = this.world.effects.find(e => e.kind === 'impact' && this.world.time - e.maxLife + e.life > this.lastImpactAudio && e.life > e.maxLife - .12 && (e.ships || []).some(id => this.world.ships.some(s => s.id === id && s.team === 0)));
            if (e) {
                this.lastImpactAudio = this.world.time;
                this.impactSound(e.strength || .3);
            }
        }
        if (this.world.ended && !this.tour.active && !this.lastWon) {
            this.lastWon = true;
            this.notice(this.world.winner === 0 ? 'ENGAGEMENT WON' : 'ENGAGEMENT RESOLVED');
        }
    }
    impactSound(strength) {
        if (!this.audio)
            return;
        const ctx = this.audio, now = ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(95, now);
        o.frequency.exponentialRampToValueAtTime(26, now + .48);
        g.gain.setValueAtTime(.06 + strength * .09, now);
        g.gain.exponentialRampToValueAtTime(.001, now + .65);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(now + .7);
        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .22), ctx.sampleRate), data = buffer.getChannelData(0);
        let seed = 37;
        for (let i = 0; i < data.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
            data[i] = (seed / 2147483648) * (1 - i / data.length);
        }
        const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        noise.buffer = buffer;
        filter.type = 'lowpass';
        filter.frequency.value = 950;
        gain.gain.value = .04 + strength * .05;
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start();
    }
    beep() {
        if (!this.audio)
            return;
        const ctx = this.audio, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(130 + this.world.metrics.shots % 9 * 16, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + .09);
        g.gain.setValueAtTime(.018, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .1);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + .11);
    }
    renderUI(force = false) {
        this.tour.finishIfNeeded();
        const w = this.world, mission = this.tour.mission;
        const meta = mission ? { title: mission.title.toUpperCase(), description: mission.objective, tactic: mission.hint,
            number: this.tour.active?.passage ? '0' + (this.tour.passage.start.index + 1) + ' / 03' : this.tour.active?.plan ? '01 / BLACKWAKE' : '0' + (this.tour.active.start.index + 1) + ' / 05' } : panels_1.SCENARIOS[w.mode] || panels_1.SCENARIOS.skirmish;
        document.title = `IRON CHOIR · ${meta.title}`;
        (0, dom_1.$)('sector-name').textContent = meta.title;
        (0, dom_1.$)('battle-title').textContent = meta.title;
        (0, dom_1.$)('battle-subtitle').textContent = meta.description;
        const objective = w.objective;
        (0, dom_1.$)('operation-tip').textContent = meta.tactic;
        (0, dom_1.$)('objective-status').textContent = objective ? (objective.outcome ? (objective.outcome === 'success' ? 'OBJECTIVE SECURED' : 'OBJECTIVE FAILED') : objective.kind === 'survival' ? `SIEGE ${w.siege?.wave || 1} · HELD ${(0, dom_1.clock)(w.time)} · ${w.siege?.deferred ? 'ENTRY / CAPACITY CHECK · ' : ''}NEXT WAVE ${Math.ceil(Math.max(0, (w.siege?.next || 0) - w.time))}s` : objective.kind === 'reactor' ? `CORE RUN · ${w.reinforcements?.remaining || 0} waves left · ${Math.ceil(Math.max(0, objective.deadline - w.time))}s remaining` : objective.kind === 'extract' ? `CARGO → EXTRACTION · ${Math.round(objective.progress[0] * 100)}% · ${Math.ceil(Math.max(0, objective.deadline - w.time))}s left` : `${objective.contested ? 'CONTESTED' : 'RELAY CONTROL'} · BLUE ${objective.progress[0].toFixed(1)} / ${objective.duration}s · RED ${objective.progress[1].toFixed(1)} / ${objective.duration}s`) : mission ? mission.objective : 'SANDBOX · NEUTRALIZE OPPOSING OFFENSIVE CAPABILITY';
        (0, dom_1.$)('objective-status').classList.toggle('objective-done', !!objective?.outcome);
        (0, dom_1.$)('operation').textContent = meta.number;
        (0, dom_1.$)('clock').textContent = (0, dom_1.clock)(w.time);
        (0, dom_1.$)('pause').textContent = w.paused ? '▶' : 'Ⅱ';
        (0, dom_1.$)('pause').title = w.paused ? 'Resume [Space]' : 'Pause [Space]';
        const blue = w.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0), redVisible = Array.from(w.contacts[0].values()).filter(c => !c.neutral && w.time - c.seen < 2);
        (0, dom_1.$)('blue-score').textContent = `${blue.filter(s => (0, simulation_1.combatPower)(s) > 0).length} COMBAT-CAPABLE`;
        (0, dom_1.$)('red-score').textContent = (0, observation_1.fullView)(w) ? `${w.ships.filter(s => s.team === 1 && (0, simulation_1.combatPower)(s) > 0).length} HOSTILES` : `${redVisible.length} CONTACT${redVisible.length === 1 ? '' : 'S'}`;
        (0, dom_1.$)('balance-blue').style.width = `${blue.length / (blue.length + redVisible.length || 1) * 100}%`;
        document.querySelectorAll('.speed').forEach(e => e.classList.toggle('active', Number(e.dataset.speed) === w.speed));
        (0, dom_1.$)('toggle-internals').classList.toggle('active', this.view.internals);
        (0, dom_1.$)('toggle-traces').classList.toggle('active', this.view.traces);
        (0, dom_1.$)('toggle-sensors').classList.toggle('active', !!this.view.sensorWash);
        (0, dom_1.$)('toggle-motion').textContent = this.view.reducedMotion ? 'Impact flash: off' : 'Impact flash: on';
        (0, dom_1.$)('sensor-legend').classList.toggle('hidden', false);
        const live = Array.from(w.contacts[0].values()).filter(c => w.time - c.seen <= .5).length;
        (0, dom_1.$)('intel-summary').textContent = `${live} LIVE / ${w.contacts[0].size - live} LAST KNOWN`;
        const finished = !!this.tour.active?.report;
        document.body.classList.toggle('mission-over', finished);
        document.body.classList.toggle('campaign-battle', !!this.tour.active?.plan);
        document.body.classList.toggle('planning', w.paused && !finished);
        (0, dom_1.$)('aftermath').classList.toggle('hidden', !finished || this.modalOpen);
        if (!finished)
            (0, dom_1.$)('outcome-marker').classList.add('hidden');
        const warning = (0, outskirts_1.stormWarning)(w, this.view.selected);
        (0, dom_1.$)('storm-warning').textContent = warning;
        (0, dom_1.$)('storm-warning').classList.toggle('hidden', !warning || this.modalOpen || finished);
        (0, tactical_hud_1.drawCampaignStatus)(this);
        (0, tactical_hud_1.drawPausePlan)(this);
        this.deck.render();
        this.trials.render();
        (0, dom_1.$)('break-away').disabled = !this.selected().length;
        (0, dom_1.$)('toggle-fog').textContent = w.visibility === 'open' ? 'Full visibility: on' : 'Reveal all';
        (0, dom_1.$)('toggle-fog').classList.toggle('active', w.visibility === 'open');
        (0, dom_1.$)('visibility-mode').value = w.visibility || 'sensors';
        (0, dom_1.$)('vision-note').textContent = w.visibility === 'open' ? 'Both fleets + agents receive live contacts. Tracking and physical cover still apply.' : w.visibility === 'civic' ? 'Powered civic arrays share reports with both sides. Chart outlines are a static survey.' : 'Ship sensors only. A known map does not reveal hidden moving targets.';
        (0, dom_1.$)('hero-button').classList.toggle('active', !!this.view.hero);
        (0, dom_1.$)('hero-button').textContent = this.view.hero ? 'Return [P]' : 'Pilot [P]';
        (0, dom_1.$)('hero-indicator').classList.toggle('hidden', !this.view.hero);
        (0, dom_1.$)('connection-state').textContent = this.bridge?.status || 'LOCAL SIMULATION';
        (0, dom_1.$)('agent-count').textContent = String(w.actors.filter(a => a.team === 0 && a.kind !== 'player' && (0, ships_1.ownsDescendant)(w, a)).length);
        (0, dom_1.$)('performance').textContent = `${this.world.paused ? 'PAUSED' : this.effectiveSpeed.toFixed(1) + '× ACTUAL'} · ${Math.round(this.fps)} FPS · ${this.stepMs.toFixed(1)} MS / TICK · ${w.ships.length} BODIES · SEED ${w.seed}`;
        if (force || w.tick !== this.lastFleetTick) {
            this.lastFleetTick = w.tick;
            const byHull = Object.keys(content_1.HULLS).sort((a, b) => content_1.HULLS[b].nx * (content_1.HULLS[b].cell || 7) - content_1.HULLS[a].nx * (content_1.HULLS[a].cell || 7)).map(h => {
                const list = blue.filter(s => s.hull === h && !s.sortie);
                if (!list.length)
                    return '';
                return `<div class="fleet-group">${content_1.HULLS[h].tag} / ${list.length}</div>` + list.slice(0, 18).map(s => `<button class="fleet-row ${this.view.selected.has(s.id) ? 'selected' : ''}" data-ship="${(0, dom_1.esc)(s.id)}"><span class="ship-icon">${h === 'leviathan' ? '◈' : h === 'needle' ? '›' : '◇'}</span><span class="ship-info"><strong>${(0, dom_1.esc)(s.name)}</strong><span class="tiny"><span>${Math.round(s.cap.generation)} MW</span><span>${s.cap.acceleration < .02 ? 'NO MAIN THRUST' : s.cap.armed + ' ONLINE'}</span></span><span class="meter"><i style="width:${(0, math_1.clamp)(s.cap.integrity * 100, 0, 100)}%;${s.cap.integrity < .3 ? 'background:var(--red)' : ''}"></i></span></span></button>`).join('') + (list.length > 18 ? `<div class="fleet-group">+ ${list.length - 18} MORE · PRESS ${h === 'needle' ? '2' : h === 'cormorant' ? '3' : h === 'bastion' ? '4' : '5'} TO SELECT</div>` : '');
            }).join('');
            const wingRoots = [...new Set(blue.filter(s => s.sortie).map(s => s.sortie.carrierRoot))];
            const wingRows = wingRoots.map(root => { const craft = blue.filter(s => s.sortie?.carrierRoot === root), parent = w.ships.find(s => s.id === root); return `<button class="fleet-row wing-row" data-wing="${(0, dom_1.esc)(root)}"><span class="ship-icon">⋮</span><span class="ship-info"><strong>${(0, dom_1.esc)(parent?.initial.name || 'Detached')} / wing</strong><span class="tiny">${craft.length} surviving bodies · select wing</span></span></button>`; }).join('');
            (0, dom_1.$)('fleet-list').innerHTML = byHull + (wingRows ? '<div class="fleet-group">DEPLOYED WINGS / FINITE</div>' + wingRows : '');
            document.querySelectorAll('[data-wing]').forEach(e => e.onclick = () => this.select(blue.filter(s => s.sortie?.carrierRoot === e.dataset.wing).map(s => s.id)));
            document.querySelectorAll('[data-ship]').forEach(e => e.onclick = ev => { const id = e.dataset.ship; this.select(ev.shiftKey ? [...this.view.selected, id] : [id]); });
            (0, dom_1.$)('part-count').textContent = `${blue.reduce((v, s) => v + s.cap.sections, 0).toLocaleString()} SECTIONS`;
        }
        const key = [...this.view.selected].sort().join('|');
        if (force || key !== this.selectionKey) {
            // A forced telemetry refresh must not fold the player's open diagnostics.
            // Deliberately reset on a different selection; never retain another ship's UI state.
            const expanded = key === this.selectionKey
                ? new Set(Array.from(document.querySelectorAll('#inspect-content details[open]'), d => d.id || d.className))
                : undefined;
            this.selectionKey = key;
            this.inspector();
            if (expanded)
                document.querySelectorAll('#inspect-content details').forEach(d => {
                    d.open = expanded.has(d.id || d.className);
                });
        }
        this.updateInspector();
        if (force && this.renderer.width > 0)
            this.renderer.minimap((0, dom_1.$)('minimap'), w);
        const compact = this.selected()[0];
        (0, dom_1.$)('selection-strip').classList.toggle('hidden', !compact);
        if (compact) {
            (0, dom_1.$)('strip-name').textContent = compact.name;
            (0, dom_1.$)('strip-stats').textContent = `${content_1.HULLS[compact.hull].tag} · ${Math.round(compact.cap.integrity * 100)}% · ${Math.round(Math.hypot(compact.vx, compact.vy))} m/s`;
        }
        const logs = w.events.filter(e => e.team === 0 && e.kind !== 'order' && !e.text.includes('HULL IMPACT') && w.time - e.time < 12).slice(-2);
        (0, dom_1.$)('event-feed').innerHTML = logs.map(e => `<div class="event-item ${e.kind}"><time>${(0, dom_1.clock)(e.time)}</time>${(0, dom_1.esc)(e.text)}</div>`).join('');
    }
    inspector() {
        const list = this.selected();
        if (!list.length) {
            (0, dom_1.$)('inspect-content').innerHTML = '<div class="empty-inspect"><span>⌖</span><h3>Take command</h3><p>Select a ship to inspect its physical systems, captain, and orders.</p><p style="margin-top:12px">Drag to select a wing. Right-click to command.</p></div>';
            return;
        }
        const s = list[0];
        (0, dom_1.$)('selection-label').textContent = list.length > 1 ? 'TASK GROUP / ' + list.length : 'VESSEL INSPECTOR';
        (0, dom_1.$)('inspect-content').innerHTML = `<div class="inspect-title"><span class="eyebrow">${list.length > 1 ? 'MULTI-VESSEL' : content_1.HULLS[s.hull].tag}</span><h2>${list.length > 1 ? list.length + ' vessels selected' : (0, dom_1.esc)(s.name)}</h2><div class="id-line">${list.length === 1 ? (0, dom_1.esc)(s.id) + ' / ' + (0, dom_1.esc)(s.customCaptain || content_1.DOCTRINES[s.doctrine].name) : 'ORDERS APPLY TO ALL SELECTED SHIPS'}</div></div><canvas class="ship-preview" id="inspect-preview"></canvas><div class="stat-grid"><div><span>INTEGRITY</span><b id="stat-integrity"></b></div><div><span>GENERATION</span><b id="stat-power"></b></div><div><span>ACCELERATION</span><b id="stat-accel"></b></div><div><span id="defense-label">SHIELD CHARGE</span><b id="stat-shield"></b></div><div><span>CONNECTED / MOUNTED</span><b id="stat-guns"></b></div><div><span>POWER ISLANDS</span><b id="stat-networks"></b></div></div><div class="section"><div class="section-heading">POWER ALLOCATION <button id="auto-power">Auto</button></div>${['engines', 'weapons', 'shields'].map(k => `<div class="power-row"><label>${k[0].toUpperCase() + k.slice(1)}</label><input aria-label="${k} power" type="range" min="0" max="100" step="1" id="power-${k}"><output id="power-${k}-value"></output></div>`).join('')}<div class="power-presets"><button data-posture="engines">Thrust</button><button data-posture="weapons">Attack</button><button data-posture="shields">Defend</button></div></div><div class="section"><div class="section-heading">ENERGY RESERVES <span id="power-mode-label"></span></div><div id="energy-readout" class="note"></div><div class="power-presets"><button data-energy="normal">Normal</button><button data-energy="charge">Charge</button><button data-energy="burst">Burst</button></div></div><div class="section hidden" id="regen-section"><div class="section-heading">REGENERATIVE RESERVE <span id="regen-percent"></span></div><progress id="regen-bar" max="1" value="1" aria-label="Regenerative surge reserve"></progress><p class="note" id="regen-readout"></p><div class="power-presets"><button data-regeneration="auto">Auto surge</button><button data-regeneration="hold">Hold reserve</button><button data-regeneration="burst">Mend now</button></div><p class="note">Intrinsic healing never uses biomass. Glands recharge after 4 seconds without hull damage. Missing anatomy still needs finite physical substrate.</p></div><div class="section hidden" id="flight-section"><div class="section-heading">FLIGHT DECKS <span id="flight-count"></span></div><p class="note" id="flight-status"></p><div class="power-presets"><button data-flight="auto">Auto wing</button><button data-flight="assault">Assault</button><button data-flight="defend">Defend</button><button data-flight="hold">Hold stock</button><button data-flight="recall">Recall wing</button></div><button class="mini-button wide-button" id="select-wing">Select deployed wing</button><p class="note">Recall regroups survivors. No free repair, docking or resupply.</p></div><div class="section"><div class="section-heading">CURRENT INTENT</div><div class="intent-text" id="intent-text"></div><div class="intent-by" id="intent-by"></div><div id="helm-readout" class="helm-readout"></div><div class="helm-buttons"><button id="broadside-port">Port battery</button><button id="broadside-starboard">Starboard</button></div><div id="gunnery-status" class="gunnery-status"></div><details class="combat-receipt"><summary>Combat contribution</summary><div id="combat-receipt" class="helm-readout"></div><p id="battery-reason" class="note"></p></details><details class="captain-receipt" id="ai-decisions"><summary>Captain decisions & regeneration</summary><p class="note" id="tactical-status"></p><div class="helm-readout" id="tactical-options"></div><p class="note" id="growth-status"></p><p class="note" id="service-status"></p></details><div id="system-warning" class="system-warning hidden"></div><div class="helm-buttons"><button id="range-close" title="Close to 55% of maximum weapon range">Close range</button><button id="range-far" title="Stand off at 90% of maximum weapon range">Stand off</button><button id="reverse-orbit">Reverse orbit</button><button id="inspect-break">Break away</button></div><button class="mini-button wide-button" id="return-autonomy">Release my overrides</button></div><div class="section"><div class="section-heading">TARGET SELECTION</div><select id="target-policy" style="width:100%;margin-bottom:12px"><option value="threat">Prioritize active threats</option><option value="nearest">Nearest contact</option><option value="finish">Finish vulnerable targets</option></select><div class="power-presets"><button id="focus-reactors">Reactor focus</button><button id="focus-brain" title="Aim toward a brain only when one is visible in a detailed contact report. Armor still blocks the shot.">Ganglion</button><button id="focus-auto">Auto focus</button></div><div class="section-heading">CAPTAIN DOCTRINE</div><select id="doctrine-select" style="width:100%;font-size:11px">${Object.values(content_1.DOCTRINES).map(d => `<option value="${d.id}" ${d.id === s.doctrine ? 'selected' : ''}>${d.name}</option>`).join('')}</select><div class="inspect-actions"><button id="focus-ship">Focus</button><button id="inspect-damage">Systems lab</button><button id="refit-ship">Refit</button></div></div>`;
        for (const k of ['engines', 'weapons', 'shields']) {
            (0, dom_1.$)(`power-${k}`).oninput = e => {
                const value = Number(e.target.value) / 100;
                const before = this.selected()[0]?.power || { engines: .34, weapons: .4, shields: .26 };
                const rest = 1 - before[k];
                const p = { ...before };
                p[k] = value;
                for (const other of ['engines', 'weapons', 'shields'])
                    if (other !== k)
                        p[other] = (1 - value) * (rest > .001 ? before[other] / rest : .5);
                this.order({ type: 'power', ships: this.selected().map(s => s.id), power: p });
                for (const ship of this.selected())
                    ship.power = { ...p };
                this.updateInspector();
            };
        }
        (0, dom_1.$)('auto-power').onclick = () => this.order({ type: 'release', ships: this.selected().map(s => s.id), channels: ['power'] });
        (0, dom_1.$)('return-autonomy').onclick = () => this.order({ type: 'release', ships: this.selected().map(s => s.id) });
        document.querySelectorAll('[data-posture]').forEach(b => b.onclick = () => {
            const p = b.dataset.posture === 'engines' ? { engines: .75, weapons: .08, shields: .17 } : b.dataset.posture === 'weapons' ? { engines: .1, weapons: .75, shields: .15 } : { engines: .12, weapons: .08, shields: .8 };
            this.order({ type: 'power', ships: this.selected().map(s => s.id), power: p });
            for (const ship of this.selected())
                ship.power = { ...p };
            this.updateInspector();
        });
        (0, dom_1.$)('doctrine-select').onchange = e => this.order({ type: 'doctrine', ships: this.selected().map(s => s.id), doctrine: e.target.value });
        (0, dom_1.$)('broadside-port').onclick = () => this.broadside(-1);
        (0, dom_1.$)('broadside-starboard').onclick = () => this.broadside(1);
        (0, dom_1.$)('range-close').onclick = () => this.setCombatRange(.55);
        (0, dom_1.$)('range-far').onclick = () => this.setCombatRange(.9);
        (0, dom_1.$)('reverse-orbit').onclick = () => this.reverseOrbit();
        (0, dom_1.$)('inspect-break').onclick = () => this.breakAway();
        (0, dom_1.$)('focus-reactors').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'reactors' });
        (0, dom_1.$)('focus-brain').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'brain' });
        (0, dom_1.$)('focus-auto').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'center' });
        (0, dom_1.$)('focus-ship').onclick = () => this.focus();
        (0, dom_1.$)('target-policy').value = (0, permissions_1.winningIntent)(this.world, s, 'targeting')?.targetPolicy || s.initial.targetPolicy || 'threat';
        (0, dom_1.$)('target-policy').onchange = e => this.order({ type: 'target', ships: this.selected().map(s => s.id), targetPolicy: e.target.value });
        document.querySelectorAll('[data-energy]').forEach(b => b.onclick = () => { for (const ship of this.selected()) {
            const power = { ...ship.power, mode: b.dataset.energy };
            this.order({ type: 'power', ships: [ship.id], power });
            ship.power = power;
        } this.updateInspector(); });
        document.querySelectorAll('[data-regeneration]').forEach(b => b.onclick = () => { for (const ship of this.selected().filter(s => s.morphology)) {
            const power = { ...ship.power, regeneration: b.dataset.regeneration };
            this.order({ type: 'power', ships: [ship.id], power });
        } this.updateInspector(); });
        document.querySelectorAll('[data-flight]').forEach(b => b.onclick = () => { this.order({ type: 'flight', ships: this.selected().filter(s => (s.cap.hangars || 0) > 0).map(s => s.id), flightMode: b.dataset.flight }); this.updateInspector(); });
        (0, dom_1.$)('select-wing').onclick = () => { const roots = this.selected().map(s => s.root); this.select(this.world.ships.filter(s => s.sortie && roots.includes(s.sortie.carrierRoot) && s.parts.length > 0).map(s => s.id)); };
        (0, dom_1.$)('inspect-damage').onclick = () => this.panels.damage();
        (0, dom_1.$)('refit-ship').onclick = () => this.panels.foundry();
    }
    updateInspector() {
        const ships = this.selected();
        if (!ships.length || !document.getElementById('stat-integrity'))
            return;
        const s = ships[0], avg = (f) => ships.reduce((a, s) => a + f(s), 0) / ships.length, total = (f) => ships.reduce((a, s) => a + f(s), 0);
        (0, dom_1.$)('stat-integrity').textContent = Math.round(avg(s => s.cap.integrity) * 100) + '%';
        (0, dom_1.$)('stat-power').textContent = Math.round(total(s => s.cap.generation)).toLocaleString() + ' MW';
        (0, dom_1.$)('power-mode-label').textContent = (s.power.mode || 'normal').toUpperCase();
        (0, dom_1.$)('energy-readout').textContent = `${content_1.REACTORS[s.initial.reactorType || 'stable'].label} · ${Math.round(s.cap.stored).toLocaleString()} MJ stored · ${Math.round(s.cap.discharge || 0)} MW discharge. Shield perimeter ${Math.round((s.cap.shieldRadius || s.radius) * 2).toLocaleString()} m.`;
        document.querySelectorAll('[data-energy]').forEach(b => b.classList.toggle('active', (s.power.mode || 'normal') === b.dataset.energy));
        (0, dom_1.$)('stat-accel').textContent = avg(s => s.cap.acceleration).toFixed(1) + ' m/s²';
        const organic = s.cap.brains !== undefined;
        (0, dom_1.$)('defense-label').textContent = organic ? 'NEURAL CONTROL' : 'SHIELD CHARGE';
        (0, dom_1.$)('stat-shield').textContent = organic ? `${Math.round((s.cap.controlledFraction || 0) * 100)}% / ${s.cap.brains} brain` : Math.round(total(s => s.shields.reduce((v, x) => v + x, 0))) + ' MJ';
        (0, dom_1.$)('regen-section').classList.toggle('hidden', !organic);
        if (organic) {
            (0, dom_1.$)('energy-readout').textContent = `Metabolic power · ${Math.round(s.cap.stored).toLocaleString()} MJ nutrients. ${Math.round(s.cap.regrowthMass || 0).toLocaleString()} t fabrication substrate · ${s.cap.missingTissue || 0} missing sections. No shields.`;
            const reserve = (s.cap.regenCapacity || 0) > 0 ? (s.cap.regenCharge || 0) / s.cap.regenCapacity : 0, regen = s.regeneration;
            (0, dom_1.$)('regen-percent').textContent = Math.round(reserve * 100) + '%';
            (0, dom_1.$)('regen-bar').value = reserve;
            (0, dom_1.$)('regen-readout').textContent = `${(regen?.phase || 'ready').toUpperCase()} · ${(s.cap.passiveRepairRate || 0).toFixed(1)} HP/s intrinsic + ${(s.cap.burstRepairRate || 0).toFixed(1)} HP/s surge. ${regen?.reason || 'Powered glands ready'}${regen?.delay ? ' · recharge in ' + regen.delay.toFixed(1) + 's' : ''}.`;
            document.querySelectorAll('[data-regeneration]').forEach(b => b.classList.toggle('active', (s.power.regeneration || 'auto') === b.dataset.regeneration));
        }
        (0, dom_1.$)('stat-guns').textContent = total(s => s.cap.armed) + ' / ' + total(s => s.cap.weapons);
        (0, dom_1.$)('stat-networks').textContent = String(total(s => s.cap.networks));
        for (const k of ['engines', 'weapons', 'shields']) {
            const input = (0, dom_1.$)(`power-${k}`);
            if (document.activeElement !== input)
                input.value = String(Math.round(s.power[k] * 100));
            (0, dom_1.$)(`power-${k}-value`).textContent = Math.round(s.power[k] * 100) + '%';
        }
        const helm = (0, permissions_1.winningIntent)(this.world, s, 'movement');
        const pending = this.world.paused && !this.world.ended;
        (0, dom_1.$)('intent-text').textContent = pending ? (helm?.mission ?
            `On resume · ${helm.mission.kind.toUpperCase()}${helm.mission.target ? ' → ' + helm.mission.target : ''}` :
            helm?.manual ? 'Manual control' : 'Captain chooses maneuver') : s.trace;
        const tactic = s.tactical, growth = s.growth;
        (0, dom_1.$)('tactical-status').textContent = tactic ? `${tactic.role.toUpperCase()} · ${tactic.reason}${tactic.progress?.stalled ? ' · Progress stalled: re-solving approach' : ''}` : 'Captain follows the assigned wing or stationary doctrine.';
        (0, dom_1.$)('tactical-options').innerHTML = (tactic?.alternatives || []).map(o => `<span class="wide" title="${(0, dom_1.esc)(o.reason)}">${(0, dom_1.esc)(o.role)} <b>${o.eligible ? o.score.toFixed(0) + ' utility' : 'not feasible'}</b></span>`).join('');
        (0, dom_1.$)('growth-status').textContent = s.morphology ? `${(growth?.phase || 'idle').toUpperCase()} · ${growth?.reason || 'Anatomy intact'} · ${growth?.regrown || 0} sections regrown${growth?.needed ? ' · bud ' + Math.round(growth.work / growth.needed * 100) + '%' : ''}. Destroyed brains never regrow; detached limbs remain separate bodies.` : '';
        (0, dom_1.$)('service-status').textContent = s.support ? `${s.support.phase.toUpperCase()} · ${s.support.reason}. ${Math.round(s.support.restored)} HP restored · ${Math.round(s.support.stock)} maintenance charges left.` : (s.cap.serviceRate || 0) > 0 ? `NANOFORGE · ${Math.round(s.cap.serviceRate || 0)} HP/s maximum supplied work · ${Math.round(s.cap.serviceStock || 0)} charges. Waiting for a useful allied casualty.` : '';
        (0, dom_1.$)('intent-by').textContent = `NAV ${pending ? helm?.actor || 'captain' : s.activeBy.movement} · POWER ${pending ? (0, permissions_1.winningIntent)(this.world, s, 'power')?.actor || 'captain' : s.activeBy.power}`;
        const n = s.navigation, speed = Math.hypot(s.vx, s.vy);
        (0, dom_1.$)('helm-readout').innerHTML = `<span>SPEED <b>${Math.round(speed)} m/s</b></span><span>STOPPING <b>${n.brakingDistance !== null && Number.isFinite(n.brakingDistance) ? Math.round(n.brakingDistance) + ' m' : 'NO BRAKING'}</b></span>${n.range !== undefined ? `<span>OBS. RANGE <b>~${Math.round(n.range)} / ${Math.round(n.desiredRange || 0)} m</b></span><span>CLOSURE <b>${Math.round(n.closingSpeed || 0)} m/s</b></span>` : ''}${n.avoiding ? `<span class="wide">AVOIDING <b>${(0, dom_1.esc)(n.avoiding)}</b></span>` : ''}`;
        const decks = total(s => s.cap.hangars || 0);
        (0, dom_1.$)('flight-section').classList.toggle('hidden', !decks);
        if (decks) {
            (0, dom_1.$)('flight-count').textContent = `${total(s => s.cap.reserveCraft || 0)} reserve / ${total(s => s.flight?.active || 0)} active`;
            (0, dom_1.$)('flight-status').textContent = s.flight ? `${s.flight.phase || 'muster'} · sortie ${s.flight.sorties || 0} · ${s.flight.reason} · ${Math.round(s.flight.progress * 100)}% cycle · ${s.flight.available}/${s.flight.bays} powered decks · ${s.parts.filter(p => p.hp > 0 && p.deck?.protected).length} sheltered ports` : 'Decks ready · resume to begin launch work';
            const mode = (0, permissions_1.winningIntent)(this.world, s, 'targeting')?.flightMode || s.initial.flightMode || 'auto';
            document.querySelectorAll('[data-flight]').forEach(b => b.classList.toggle('active', b.dataset.flight === mode));
        }
        const stats = s.combat;
        (0, dom_1.$)('combat-receipt').innerHTML = `<span>MAIN / DEFENSE SHOTS <b>${stats?.primaryShots || 0} / ${stats?.secondaryShots || 0}</b></span><span>SHIELD WORK <b>${Math.round(stats?.shieldDamage || 0).toLocaleString()} MJ</b></span><span>STRUCTURAL DAMAGE <b>${Math.round(stats?.hullDamage || 0).toLocaleString()}</b></span><span>ION DRAIN <b>${Math.round(stats?.ionDrain || 0)} MJ</b></span><span>DEFENSE COOLING <b>${stats?.coolingMounts || 0} mounts</b></span><span>ACQUIRING TRACK <b>${stats?.acquiringMounts || 0} mounts</b></span>${organic ? `<span>CONTACT HITS <b>${stats?.contactHits || 0}</b></span><span>CONTACT HULL DAMAGE <b>${Math.round(stats?.contactDamage || 0).toLocaleString()}</b></span><span>PASSIVE / SURGE MENDING <b>${Math.round(s.regeneration?.passiveRestored || 0)} / ${Math.round(s.regeneration?.burstRestored || 0)} HP</b></span>` : ''}${(s.cap.grappleForce || 0) > 0 ? `<span class="wide">GRAPPLE <b>${s.grapple ? Math.round(s.grapple.force).toLocaleString() + ' kN → ' + (0, dom_1.esc)(s.pushPlan?.wreck || '') : (0, dom_1.esc)(s.pushPlan?.phase || 'seeking ammunition')}</b></span>${s.pushPlan ? `<span>LAUNCH TARGET <b>${Math.round(s.pushPlan.plannedSpeed || 0)} m/s</b></span><span>INITIAL RUNWAY <b>${((s.pushPlan.runway || 0) / 1000).toFixed(1)} km</b></span><span>COAST ETA <b>${s.pushPlan.flightTime !== undefined ? Math.round(s.pushPlan.flightTime) + ' s' : 'NOT ALIGNED'}</b></span>` : ''}` : ''}`;
        (0, dom_1.$)('battery-reason').textContent = (0, components_1.capabilityReason)(s) || (stats?.lastVolley !== undefined && this.world.time - stats.lastVolley < 3 ? 'Batteries engaging · secondary defense is independently tasked.' : stats?.blocked || 'Awaiting an observed firing solution.');
        const bombs = s.parts.filter(p => p.hp > 0 && p.kind === 'bomb'), guns = s.parts.filter(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind));
        const ready = guns.filter(p => p.cooldown < .1 && p.connected && p.supplied > .03).length;
        (0, dom_1.$)('gunnery-status').innerHTML = `<span>WEAPON REACH <b>${((0, simulation_1.weaponRange)(s) / 1000).toFixed(1)} km</b></span><span>SENSORS <b>${(s.cap.sensors / 1000).toFixed(1)} km</b></span><span>MAIN BATTERY <b>${ready}/${guns.length} ready</b></span><span>TRACKING <b>${Math.round((s.aimQuality ?? s.cap.tracking ?? 0) * 100)}%</b></span>${bombs.length ? `<span class="wide">BOMB BAYS <b>${bombs.filter(p => p.cooldown < .1).length}/${bombs.length} ready · next in ${Math.max(0, Math.min(...bombs.map(p => p.cooldown))).toFixed(1)}s</b></span>` : ''}`;
        const warnings = [];
        const failure = (0, components_1.capabilityReason)(s);
        if (failure)
            warnings.push(failure.toUpperCase());
        if (s.cap.brains !== undefined)
            warnings.push(`NEURAL CONTROL — ${s.cap.brains} powered brain · ${Math.round((s.cap.controlledFraction || 0) * 100)}% tissue connected · ${Math.round(s.cap.repairStock)} biomass.`);
        if (s.cap.acceleration < .02 && !failure)
            warnings.push('DRIVES UNAVAILABLE — drift persists; turning and guns are independent.');
        if (!s.cap.anchored && s.cap.turn <= 1e-8)
            warnings.push('TURN AUTHORITY LOST — angular momentum persists.');
        if (s.cap.armed === 0 && s.cap.weapons > 0)
            warnings.push('WEAPON POWER DISCONNECTED — mounted guns have no live bus.');
        else if (s.cap.armed > 0 && s.cap.firepower < .1)
            warnings.push('WEAPONS POWER-STARVED — check allocation.');
        if (s.cap.repairRate > 0)
            warnings.push(`REPAIR READY — ${s.cap.repairRate.toFixed(1)} HP/s potential; ${Math.round(s.cap.repairStock)} fabrication/maintenance stock remains. ${s.morphology ? 'Missing sections regrow from controlled tissue; no brain resurrection.' : 'Surviving material repair only.'}`);
        (0, dom_1.$)('system-warning').classList.toggle('hidden', !warnings.length);
        (0, dom_1.$)('system-warning').textContent = warnings.join(' ');
        this.renderer.preview((0, dom_1.$)('inspect-preview'), s, this.view.internals);
    }
    renderTutorial() {
        const el = (0, dom_1.$)('tutorial-card');
        el.classList.toggle('hidden', !this.tutorialActive);
        if (!this.tutorialActive)
            return;
        const lessons = [
            ['TAKE THE HELM', 'Enemy weapons are safed. Select Resolute. Right-click open space, or press M and click a waypoint. Space pauses.', 'move'],
            ['POWER IS CAPABILITY', 'Move the Engines power slider or choose the Thrust preset. Watch acceleration and weapon cadence change.', 'power'],
            ['ENTER THE FIGHT', 'Give Engage or Orbit. Click an enemy to focus it. Pause with Space whenever you need to think.', 'engage'],
            ['BECOME THE FIGHTER HERO', 'Press P to possess your selected ship. W/S thrust or reverse, A/D turn, Q/E strafe. Release to coast. Shift brakes. P returns control and resumes the mission.', 'hero'],
            ['READ A PHYSICAL FAILURE', 'Open Systems lab. Cut the main drives, then resume. Your weapons and rotational authority can survive.', 'damage'],
            ['DESIGN THE NEXT ITERATION', 'Open Foundry. Fit a hull, change armor, power, and weapons, then test your design in a duel.', 'foundry'],
            ['DELEGATE, THEN SCALE', 'Open Agents and give a local policy only movement or power authority. Then try The Iron Line or a 120-ship battle.', 'agent']
        ];
        const item = lessons[Math.min(this.tutorialStep, lessons.length - 1)];
        el.innerHTML = `<span class="eyebrow">FLIGHT ACADEMY / ${this.tutorialStep + 1} OF ${lessons.length}</span><h3>${item[0]}</h3><p>${item[1]}</p><button id="tutorial-next">${this.observed.has(item[2]) ? '✓ Complete · Next' : 'Skip this lesson →'}</button>`;
        (0, dom_1.$)('tutorial-next').onclick = () => {
            this.tutorialStep++;
            if (this.tutorialStep === 2) {
                for (const ship of this.world.ships)
                    for (const p of ship.parts)
                        if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                            p.cooldown = .6;
                this.notice('LIVE FIRE ENABLED · SPACE TO PAUSE');
            }
            if (this.tutorialStep >= lessons.length) {
                this.tutorialActive = false;
                (0, dom_1.toast)('Academy complete. Your next operation is available in Scenarios.');
            }
            this.renderTutorial();
        };
    }
}
exports.GameApp = GameApp;
let app;
try {
    app = new GameApp();
}
catch (error) {
    const panel = document.getElementById('runtime-fault');
    if (panel)
        panel.classList.remove('hidden');
    const text = document.getElementById('runtime-fault-message');
    if (text)
        text.textContent = 'Startup failed: ' + (error instanceof Error ? error.message : String(error));
    const retry = document.getElementById('recover-render');
    if (retry)
        retry.onclick = () => location.reload();
    console.error('[IRON CHOIR] startup', error);
}

},
"web/order-preview":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderPreviews = orderPreviews;
exports.drawOrderPreviews = drawOrderPreviews;
const asteroids_1 = require("../core/asteroids");
const permissions_1 = require("../core/permissions");
const contact_model_1 = require("./contact-model");
/** Project leases directly. The captain's aim, desired point and trace can all predate a paused edit. */
function orderPreviews(w) {
    const plans = [];
    const fleet = new Map(w.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length).map(s => [s.id, s]));
    for (const ship of fleet.values()) {
        if (!ship.intents.length)
            continue;
        const helm = (0, permissions_1.winningIntent)(w, ship, 'movement');
        const targeting = (0, permissions_1.winningIntent)(w, ship, 'targeting');
        const rock = targeting?.target && (0, asteroids_1.liveRock)(w, targeting.target);
        const m = helm?.actor === 'player' ? helm.mission : undefined;
        const addTrack = (plan, id) => {
            const ally = id && fleet.get(id);
            const report = id && w.contacts[0].get(id);
            const track = ally || (report && w.time - report.seen < contact_model_1.CONTACT_TTL ? report : undefined);
            if (track) {
                plan.point = { x: track.x, y: track.y };
                plan.radius = track.radius;
                if (!ally && report && w.time - report.seen > .5)
                    plan.label += ' · LAST SEEN';
            }
            else if (id)
                plan.label += ' · LOST';
            else
                plan.label += ' · AUTO';
            plans.push(plan);
        };
        let usedTarget;
        if (m) {
            const plan = { ship, kind: m.kind, label: m.kind.toUpperCase(), side: m.side };
            if (m.kind === 'move' || m.kind === 'hold' || m.kind === 'retreat') {
                plan.point = m.point;
                if (m.kind === 'retreat')
                    plan.label = helm?.note?.startsWith('Break contact') ? 'BREAK AWAY' : 'FALL BACK';
                plans.push(plan);
            }
            else {
                if (m.kind === 'orbit') {
                    plan.side = m.side ?? (ship.id.charCodeAt(ship.id.length - 1) % 2 ? 1 : -1);
                    plan.label += plan.side === 1 ? ' CCW' : ' CW';
                }
                if (m.kind === 'broadside' && m.side)
                    plan.label += m.side === 1 ? ' STBD' : ' PORT';
                if (m.range !== undefined)
                    plan.label += ' · ' + Math.round(m.range) + ' m';
                if (m.kind === 'push')
                    plan.goal = m.point;
                // Escort and salvage references remain independent of the guns' target lock.
                usedTarget = m.kind === 'escort' || m.kind === 'push' || m.kind === 'ram' ? m.target : (rock ? m.target : targeting?.target ?? m.target);
                addTrack(plan, usedTarget);
            }
        }
        if (rock && targeting?.actor === 'player') {
            plans.push({ ship, kind: 'target', label: 'BREAK ROCK', point: { x: rock.x, y: rock.y }, radius: rock.radius });
        }
        else if (targeting?.actor === 'player' && targeting.target && targeting.target !== usedTarget)
            addTrack({ ship, kind: 'target', label: 'TARGET' }, targeting.target);
    }
    return plans;
}
/** Draw in CSS pixels. Arrows indicate orders, not predicted trajectories or computed firing ranges. */
function drawOrderPreviews(c, plans, selected, screen, zoom, width, height) {
    const labels = [];
    const tips = [];
    const marks = new Set();
    const arrow = (p, angle) => {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(angle);
        c.beginPath();
        c.moveTo(-8, -4);
        c.lineTo(0, 0);
        c.lineTo(-8, 4);
        c.stroke();
        c.restore();
    };
    const leg = (a, b, start, end) => {
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        if (Math.hypot(b.x - a.x, b.y - a.y) < start + end + 9)
            return;
        const tip = { x: b.x - Math.cos(angle) * end, y: b.y - Math.sin(angle) * end };
        c.setLineDash([8, 5]);
        c.beginPath();
        c.moveTo(a.x + Math.cos(angle) * start, a.y + Math.sin(angle) * start);
        c.lineTo(tip.x, tip.y);
        c.stroke();
        c.setLineDash([]);
        if (!tips.some(p => Math.hypot(p.x - tip.x, p.y - tip.y) < 12)) {
            arrow(tip, angle);
            tips.push(tip);
        }
    };
    c.save();
    c.font = 'bold 10px ui-monospace, monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = c.lineCap = 'round';
    // Reserve label space for selected vessels first, including when the fleet converges.
    for (const plan of [...plans].sort((a, b) => Number(selected.has(b.ship.id)) - Number(selected.has(a.ship.id)))) {
        const { ship, kind, point, radius, side, label, goal } = plan;
        const active = !selected.size || selected.has(ship.id);
        const from = screen(ship.x, ship.y);
        const r = ship.radius * zoom + 11;
        const color = kind === 'ram' ? '#ff826f' : kind === 'orbit' ? '#92e6ef' : kind === 'broadside' ? '#d0baff'
            : kind === 'target' ? '#ffad93' : '#ffda93';
        c.globalAlpha = active ? 1 : .62;
        c.strokeStyle = color;
        c.lineWidth = active ? 1.8 : 1.2;
        if (point) {
            const to = screen(point.x, point.y);
            const ring = radius === undefined ? 7 : Math.max(18, radius * zoom + 10);
            leg(from, to, r, ring + 3);
            if (goal)
                leg(to, screen(goal.x, goal.y), ring, 4);
            const key = [to.x, to.y, kind, side].join('/');
            if (!marks.has(key)) {
                marks.add(key);
                if (kind === 'ram') {
                    c.save();
                    c.translate(to.x, to.y);
                    for (let i = 0; i < 4; i++) {
                        c.rotate(Math.PI / 2);
                        c.beginPath();
                        c.arc(0, 0, ring, .12, Math.PI / 2 - .12);
                        c.stroke();
                        c.beginPath();
                        c.moveTo(ring + 6, 0);
                        c.lineTo(ring - 8, 0);
                        c.stroke();
                    }
                    c.restore();
                }
                else if (kind === 'orbit') {
                    const start = Math.atan2(from.y - to.y, from.x - to.x);
                    const end = start - (side || 1) * Math.PI * 1.4;
                    c.beginPath();
                    c.arc(to.x, to.y, ring, start, end, side === 1);
                    c.stroke();
                    arrow({ x: to.x + ring * Math.cos(end), y: to.y + ring * Math.sin(end) }, end - (side || 1) * Math.PI / 2);
                }
                else if (kind === 'broadside') {
                    c.save();
                    c.translate(to.x, to.y);
                    c.rotate(Math.atan2(from.y - to.y, from.x - to.x));
                    c.beginPath();
                    for (const offset of [0, 5]) {
                        c.moveTo(ring + offset, -11);
                        c.lineTo(ring + offset, 11);
                    }
                    c.stroke();
                    c.restore();
                }
                else {
                    c.beginPath();
                    c.arc(to.x, to.y, kind === 'hold' ? r + 4 : ring, 0, 2 * Math.PI);
                    c.stroke();
                }
            }
        }
        const half = Math.ceil(c.measureText(label).width / 2) + 7;
        if (from.x < 0 || from.x > width || from.y < 0 || from.y > height)
            continue;
        const x = Math.max(half + 5, Math.min(width - half - 5, Math.round(from.x)));
        for (const y of [Math.round(from.y - r - 14), Math.round(from.y + r + 32)]) {
            if (y < 12 || y > height - 12 || labels.some(l => Math.abs(l.x - x) < half + l.half + 4 && Math.abs(l.y - y) < 21))
                continue;
            labels.push({ x, y, half, color, label, alpha: c.globalAlpha });
            break;
        }
    }
    // Paint text last so that later routes never run across the lettering.
    for (const { x, y, half, color, label, alpha } of labels) {
        c.globalAlpha = alpha;
        c.fillStyle = '#091821f5';
        c.fillRect(x - half, y - 9, half * 2, 18);
        c.fillStyle = color;
        c.fillRect(x - half, y - 8, 2, 16);
        c.fillText(label, x, y + 1);
    }
    c.restore();
}

},
"web/organic-renderer":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tissue = tissue;
exports.pulse = pulse;
exports.living = living;
exports.budding = budding;
const tiles_1 = require("../core/tiles");
const math_1 = require("../core/math");
const health = (p) => 'hp' in p ? p.hp / p.maxHp : p.health;
function outline(c, p) {
    const w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), pad = Math.min(w, h) * .025;
    c.beginPath();
    if (p.shape === 'wedge') {
        (0, tiles_1.tilePolygon)(p).forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y));
        c.closePath();
    }
    else
        c.roundRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2, Math.min(w, h) * .22);
}
function tissue(c, tiles, internals = false) {
    const alpha = c.globalAlpha;
    for (const p of tiles) {
        if (health(p) <= 0)
            continue;
        const w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), u = Math.min(w, h), v = health(p), k = p.kind;
        const chitin = k === 'armor', bone = k === 'claw', brain = k === 'brain', sac = k === 'reactor' || k === 'capacitor' || k === 'repair' || k === 'spore';
        c.globalAlpha = alpha * (.48 + .52 * v);
        c.fillStyle = chitin ? '#708678' : bone ? '#d7d9ad' : brain ? '#e5a9b0' : sac ? '#75896b' : k === 'engine' ? '#687a78' : '#454c64';
        outline(c, p);
        c.fill();
        c.strokeStyle = chitin ? '#a4b79566' : '#b2c4a238';
        c.lineWidth = u * .055;
        c.stroke();
        // Ribbed cuticle and vascular fibers, always contained in surviving tissue.
        c.save();
        c.clip();
        if (chitin) {
            c.strokeStyle = '#c7d1a64b';
            c.lineWidth = u * .065;
            c.beginPath();
            c.moveTo(p.x - w * .39, p.y + h * .3);
            c.quadraticCurveTo(p.x - w * .04, p.y - h * .18, p.x + w * .39, p.y - h * .27);
            c.stroke();
        }
        else {
            c.strokeStyle = brain ? '#682c577e' : '#e5a2a244';
            c.lineWidth = u * .065;
            c.beginPath();
            c.moveTo(p.x - w * .5, p.y);
            c.bezierCurveTo(p.x - w * .16, p.y - h * .2, p.x + w * .12, p.y + h * .22, p.x + w * .5, p.y);
            c.moveTo(p.x, p.y);
            c.lineTo(p.x - u * .16, p.y - h * .5);
            c.stroke();
        }
        if (sac || brain) {
            c.fillStyle = brain ? '#f5dcbd' : '#c6d8a585';
            c.beginPath();
            c.ellipse(p.x, p.y, u * (brain ? .24 : .22), u * .29, 0, 0, math_1.TAU);
            c.fill();
            c.strokeStyle = brain ? '#a54c8588' : '#506446';
            c.lineWidth = u * .05;
            c.stroke();
        }
        if (k === 'claw') {
            c.fillStyle = '#f2e8c5';
            c.beginPath();
            c.moveTo(p.x - w * .38, p.y + h * .3);
            c.quadraticCurveTo(p.x + w * .4, p.y + h * .1, p.x + w * .48, p.y - h * .4);
            c.quadraticCurveTo(p.x, p.y - h * .08, p.x - w * .38, p.y - h * .1);
            c.closePath();
            c.fill();
        }
        if (k === 'engine') {
            c.strokeStyle = '#ccceae9c';
            c.lineWidth = u * .07;
            for (let i = -1; i <= 1; i++) {
                c.beginPath();
                c.ellipse(p.x + i * w * .19, p.y, w * .10, h * .30, 0, -Math.PI / 2, Math.PI / 2);
                c.stroke();
            }
        }
        if (v < .75) {
            c.fillStyle = '#9e577183';
            c.beginPath();
            c.ellipse(p.x - w * .15, p.y + h * .14, u * .2, u * .11, -.4, 0, math_1.TAU);
            c.fill();
        }
        if (internals && 'controlRequired' in p && p.controlRequired && p.controlled === false) {
            c.fillStyle = '#1b1d23ae';
            c.fillRect(p.x - w / 2, p.y - h / 2, w, h);
            c.strokeStyle = '#b38678';
            c.lineWidth = u * .05;
            c.beginPath();
            c.moveTo(p.x - u * .2, p.y - u * .2);
            c.lineTo(p.x + u * .2, p.y + u * .2);
            c.stroke();
        }
        c.restore();
    }
    c.globalAlpha = alpha;
}
/** A traveling peristaltic glow and contracting gills. Bounded O(organs), no sprite rebuild. */
function pulse(c, tiles, time, alive, intensity = 1) {
    if (!alive)
        return;
    const alpha = c.globalAlpha;
    let vein = 0;
    for (const p of tiles) {
        if (health(p) <= 0 || !['brain', 'reactor', 'repair', 'engine', 'spore', 'bus'].includes(p.kind))
            continue;
        if ('controlRequired' in p && p.controlRequired && p.controlled === false)
            continue;
        // Sparse vascular highlights carry the travelling wave; every powered organ
        // still breathes. Do not animate hundreds of microscopic bus dots per body.
        if (p.kind === 'bus' && ++vein % 12 !== 0)
            continue;
        const u = Math.min((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)), phase = time * 2.7 - p.x * .014 + p.y * .009, beat = .5 + .5 * Math.sin(phase);
        c.globalAlpha = alpha * intensity * (.12 + beat * .35);
        c.fillStyle = p.kind === 'brain' ? '#ffe7b7' : p.kind === 'spore' ? '#d1ef9a' : '#e1aece';
        c.beginPath();
        c.ellipse(p.x, p.y, u * (.12 + beat * .06), u * (p.kind === 'engine' ? .30 - .09 * beat : .19 + .05 * beat), 0, 0, math_1.TAU);
        c.fill();
    }
    c.globalAlpha = alpha;
}
function living(s) { return s.cap.brains !== undefined; }
/** A small, translucent bud precedes materialization; collider and mass change only on completion. */
function budding(c, s, time) {
    if (!s.cap.brains || !s.growth || !s.morphology)
        return;
    if (s.regeneration?.active) {
        c.save();
        c.strokeStyle = '#d7efb8';
        c.lineWidth = (s.cellSize || 7) * .07;
        c.globalAlpha *= .22 + .12 * Math.sin(time * 8);
        let drawn = 0;
        for (const p of s.parts)
            if (p.hp > 0 && p.hp < p.maxHp * .97 && (!p.controlRequired || p.controlled) && drawn++ < 60) {
                outline(c, p);
                c.stroke();
            }
        c.restore();
    }
    const g = s.growth, slot = s.morphology.slots.find(q => q.part.id === g.slot);
    if (slot && g.work > 0 && g.phase === 'budding') {
        const p = slot.part, f = .2 + .65 * Math.min(1, g.work / Math.max(1, g.needed)), x = p.x - s.offsetX, y = p.y - s.offsetY;
        c.save();
        c.translate(x, y);
        c.globalAlpha *= .24 + .10 * Math.sin(time * 4);
        c.fillStyle = '#e6b1c1';
        c.strokeStyle = '#c7e4ac';
        c.lineWidth = (s.cellSize || 7) * .045;
        c.beginPath();
        c.ellipse(0, 0, (0, tiles_1.tileWidth)(p) * f * .5, (0, tiles_1.tileHeight)(p) * f * .5, 0, 0, math_1.TAU);
        c.fill();
        c.stroke();
        c.restore();
    }
    for (const p of s.parts)
        if (p.hp > 0 && p.grownAt !== undefined && time - p.grownAt < 3) {
            c.save();
            c.globalAlpha *= Math.max(0, 1 - (time - p.grownAt) / 3) * .6;
            c.strokeStyle = '#ead2bb';
            c.lineWidth = (s.cellSize || 7) * .10;
            outline(c, p);
            c.stroke();
            c.restore();
        }
}

},
"web/outskirts":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.overviewScale = overviewScale;
exports.stormWarning = stormWarning;
exports.drawDrift = drawDrift;
exports.drawFissures = drawFissures;
const math_1 = require("../core/math");
// Both minimap rendering and picking use the same transform, including the navigable belt.
function overviewScale(w, width, height) {
    const radius = w.bounds?.stormRadius;
    return radius ? Math.min(width, height) / (2.18 * radius) : Math.min(width / w.width, height / w.height);
}
function stormWarning(w, selected) {
    const b = w.bounds;
    if (!b?.stormRadius)
        return '';
    let nearest = Infinity, name = '';
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || !s.parts.length || (!selected.has(s.id) && !s.cap.armed && !s.cap.generation))
            continue;
        const gap = b.stormRadius - (0, math_1.dist)(s, b.center) - s.radius;
        if (gap < nearest) {
            nearest = gap;
            name = s.name;
        }
    }
    if (nearest > b.band * .45)
        return '';
    return nearest <= 0 ? `ION DRIFT  ·  ${name}  /  Hull exposed — turn back` :
        `ION DRIFT  ·  ${Math.ceil(nearest)} m to corrosive gas`;
}
function drawDrift(c, w, z, left, top, right, bottom) {
    const b = w.bounds;
    if (!b?.stormRadius)
        return;
    const r = b.stormRadius, { x, y } = b.center;
    const far = Math.hypot(Math.max(Math.abs(left - x), Math.abs(right - x)), Math.max(Math.abs(top - y), Math.abs(bottom - y)));
    if (far < r - .22 * b.band)
        return;
    c.save();
    c.translate(x, y);
    const g = c.createRadialGradient(0, 0, r - b.band * .22, 0, 0, r + b.band * 1.7);
    g.addColorStop(0, '#955dbe00');
    g.addColorStop(.115, '#c588db42');
    g.addColorStop(.4, '#8043a370');
    g.addColorStop(1, '#5424609c');
    c.fillStyle = g;
    c.fillRect(left - x, top - y, right - left, bottom - top);
    // Wisps stay fixed in world space when the camera moves.
    for (let i = 0; i < 96; i++) {
        const a = math_1.TAU * (i + (0, math_1.hash)(i * 11)) / 96, d = r + b.band * (.12 + (0, math_1.hash)(i + 704) * .95);
        const px = d * Math.cos(a), py = d * Math.sin(a), size = b.band * (.25 + (0, math_1.hash)(i + 22) * .62);
        if (px + size < left - x || px - size > right - x || py + size < top - y || py - size > bottom - y)
            continue;
        const mist = c.createRadialGradient(px, py, 0, px, py, size);
        mist.addColorStop(0, i % 2 ? '#fba0cb33' : '#8885f747');
        mist.addColorStop(1, '#9b72df00');
        c.fillStyle = mist;
        c.fillRect(px - size, py - size, 2 * size, 2 * size);
    }
    c.strokeStyle = '#e2a8ec95';
    c.lineWidth = 1.25 / z;
    c.setLineDash([4 / z, 9 / z]);
    c.beginPath();
    c.arc(0, 0, r, 0, math_1.TAU);
    c.stroke();
    c.setLineDash([]);
    if (r * z > 170) {
        const n = Math.min(36, Math.max(4, Math.floor(r * z / 70)));
        c.font = `bold ${10 / z}px ui-monospace,monospace`;
        c.fillStyle = '#f4c5f4';
        c.textAlign = 'center';
        for (let i = 0; i < n; i++) {
            const a = i * math_1.TAU / n;
            c.save();
            c.rotate(a);
            c.translate(0, -r - 14 / z);
            if (Math.cos(a) < 0)
                c.rotate(Math.PI);
            c.fillText('ION DRIFT  /  HULL EROSION', 0, 0);
            c.restore();
        }
    }
    c.restore();
}
function drawFissures(c, t, z) {
    if (!t.maxHp || !t.hp || t.hp >= t.maxHp || t.radius * z < 4)
        return;
    const wear = (0, math_1.clamp)(1 - t.hp / t.maxHp, 0, 1);
    c.save();
    c.lineWidth = Math.min(t.radius * .09, (.8 + wear) / z);
    c.strokeStyle = `rgba(255,186,115,${.42 + wear * .5})`;
    for (let i = 0; i < Math.ceil(wear * 6); i++) {
        c.rotate(1.9 + (0, math_1.hash)(t.seed + i));
        c.beginPath();
        c.moveTo(t.radius * .9, 0);
        c.lineTo(t.radius * .62, t.radius * .1);
        c.lineTo(t.radius * .48, -t.radius * .04);
        c.lineTo(t.radius * (.4 - wear * .4), t.radius * .1);
        c.stroke();
    }
    c.restore();
}

},
"web/panels":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Panels = exports.SCENARIOS = void 0;
const reporting_1 = require("../core/reporting");
const foundry_1 = require("./foundry");
const math_1 = require("../core/math");
const tiles_1 = require("../core/tiles");
const content_1 = require("../core/content");
const ships_1 = require("../core/ships");
const simulation_1 = require("../core/simulation");
const permissions_1 = require("../core/permissions");
const validation_1 = require("../core/validation");
const dom_1 = require("./dom");
const scenarios_1 = require("../core/scenarios");
var scenarios_2 = require("../core/scenarios");
Object.defineProperty(exports, "SCENARIOS", { enumerable: true, get: function () { return scenarios_2.SCENARIOS; } });
const SOURCE = `// TypeScript captain. No imports or external APIs are needed here.\n// Return semantic intents, not raw state mutations.\nexport function decide(ctx: any) {\n  const self = ctx.self;\n  const contacts = ctx.contacts\n    .filter((c: any) => ctx.time - c.seen < 3)\n    .sort((a: any, b: any) =>\n      Math.hypot(a.x-self.x,a.y-self.y) -\n      Math.hypot(b.x-self.x,b.y-self.y));\n  if (self.capabilities.integrity < 0.25) {\n    return {\n      mission: {kind: "retreat"},\n      power: {engines: 0.65, weapons: 0.1, shields: 0.25}\n    };\n  }\n  const target = contacts[0];\n  return {\n    mission: target\n      ? {kind: "orbit", target: target.id, range: 350}\n      : {kind: "engage"},\n    focus: "engines",\n    power: {engines: 0.4, weapons: 0.45, shields: 0.15},\n    memory: {decisions: (ctx.memory?.decisions || 0) + 1}\n  };\n}\n`;
class Panels {
    constructor(app) {
        this.app = app;
        this.wasPaused = true;
        this.current = '';
        this.app = app;
        this.wasPaused = true;
        this.current = '';
        (0, dom_1.$)('modal-close').onclick = () => this.close();
        (0, dom_1.$)('modal-backdrop').addEventListener('click', e => {
            if (e.target === (0, dom_1.$)('modal-backdrop'))
                this.close();
        });
    }
    open(name, html) {
        if (!this.app.modalOpen)
            this.wasPaused = this.app.world.paused;
        this.app.world.paused = true;
        this.app.modalOpen = true;
        this.current = name;
        (0, dom_1.$)('modal-content').innerHTML = html;
        (0, dom_1.$)('modal-backdrop').classList.remove('hidden');
        (0, dom_1.$)('modal').scrollTop = 0;
        this.app.keys.clear();
        this.app.renderUI();
    }
    close(resume = true) {
        (0, dom_1.$)('modal-backdrop').classList.add('hidden');
        this.app.modalOpen = false;
        this.current = '';
        if (resume)
            this.app.world.paused = this.wasPaused;
        this.app.accumulator = 0;
        this.app.renderUI(true);
    }
    scenarios() {
        const card = (key) => { const s = scenarios_1.SCENARIOS[key]; return `<button class="scenario-card ${key === 'breakwater' ? 'featured' : ''}" data-scenario="${key}"><span class="number">${s.number} / ${key === 'breakwater' ? 'NEW / RECOMMENDED' : scenarios_1.MAIN_SCENARIOS.includes(key) ? 'OPERATION' : 'LABORATORY'}</span><span class="card-art">${['shapes', 'halo', 'alienfleet', 'carrier'].includes(key) ? '◇' : key === 'nebula' ? '◌' : '◈'}</span><h3>${s.title}</h3><p>${s.detail}</p><footer>${s.count} →</footer></button>`; };
        this.open('scenarios', `<div class="modal-body"><span class="eyebrow">IRON CHOIR / 0.18</span><h2>Sandbox</h2><button id="fc-home" class="secondary">← The First Command</button> <span class="intro">Right-click an asteroid to fire. Beyond the belt, violet gas eats away at the hull. Your tour progress stays saved.</span><div class="scenario-grid">${scenarios_1.MAIN_SCENARIOS.map(card).join('')}</div><details class="scenario-labs"><summary>Laboratories & earlier operations · ${Object.keys(scenarios_1.SCENARIOS).length - scenarios_1.MAIN_SCENARIOS.length - 1} focused fixtures</summary><p class="note">Retained for replay and comparison. The curated operations above combine the main lessons; these isolate damage, power, ramming and performance limits.</p><div class="scenario-grid">${Object.keys(scenarios_1.SCENARIOS).filter(k => k !== 'custom' && !scenarios_1.MAIN_SCENARIOS.includes(k)).map(card).join('')}</div></details><div class="modal-bottom"><div>No account or model key required.<br><span style="color:var(--gold)">Desktop or a landscape tablet recommended. Carried craft consume finite stock.</span></div><div style="display:flex;align-items:center;gap:8px"><select id="scenario-visibility" aria-label="Scenario visibility"><option value="default">Scenario visibility</option><option value="sensors">Ship sensors only</option><option value="civic">Civic vision</option><option value="open">Full visibility / both sides</option></select><span>Seed</span><input id="scenario-seed" type="number" min="0" max="4294967295" value="${this.app.world.seed}" style="width:88px"><button class="secondary" id="import-scenario">Import</button></div></div><input id="scenario-file" type="file" accept=".json" hidden></div>`);
        (0, dom_1.$)('fc-home').onclick = () => this.app.tour.brief();
        document.querySelectorAll('[data-scenario]').forEach(b => b.onclick = () => { const mode = b.dataset.scenario; const seed = Number((0, dom_1.$)('scenario-seed').value) >>> 0; this.close(false); this.app.loadScenario({ mode, seed, visibility: (0, dom_1.$)('scenario-visibility').value === 'default' ? undefined : (0, dom_1.$)('scenario-visibility').value }, true); });
        (0, dom_1.$)('import-scenario').onclick = () => (0, dom_1.$)('scenario-file').click();
        (0, dom_1.$)('scenario-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 1000000)
                    throw Error('File too large');
                const cfg = (0, validation_1.validateScenario)(JSON.parse(await f.text()));
                this.close(false);
                this.app.loadScenario(cfg, false);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    foundry(preset, pinned) {
        if (this.app.tour.active) {
            this.app.tour.replan();
            return;
        }
        this.app.observed.add('foundry');
        let bp = preset ? { ...preset } : this.app.selected()[0] ? { ...this.app.selected()[0].initial } : (0, content_1.blueprint)('cormorant');
        const selected = this.app.selected();
        const index = content_1.FITTINGS.findIndex(f => f.blueprint === preset);
        let preview;
        let rival = (0, ships_1.makeShip)(pinned || (0, content_1.blueprint)(bp.hull), 'rival', 1, 0, 0);
        this.open('foundry', (0, foundry_1.foundryForm)(bp, selected.length, index));
        let edited = false;
        const update = () => {
            bp = (0, validation_1.validateBlueprint)({ wing: (0, dom_1.$)('design-wing').value, flightMode: bp.flightMode || 'auto', name: (0, dom_1.$)('design-name').value || 'Untitled', hull: (0, dom_1.$)('design-hull').value, doctrine: (0, dom_1.$)('design-doctrine').value, armor: Number((0, dom_1.$)('design-armor').value), reactor: Number((0, dom_1.$)('design-reactor').value), engine: Number((0, dom_1.$)('design-engine').value), weapon: (0, dom_1.$)('design-weapon').value, defense: (0, dom_1.$)('design-defense').value, utility: (0, dom_1.$)('design-utility').value, redundancy: (0, dom_1.$)('design-redundancy').checked, reactorType: (0, dom_1.$)('design-plant').value, armorLayout: (0, dom_1.$)('design-layout').value, armorMaterial: (0, dom_1.$)('design-material').value, armorLayers: Number((0, dom_1.$)('design-layers').value), tileStyle: (0, dom_1.$)('design-tiles').value, shieldRadius: Number((0, dom_1.$)('design-shield-size').value), targetPolicy: bp.targetPolicy, batteryLayout: (0, dom_1.$)('design-battery').value });
            preview = (0, ships_1.makeShip)(bp, 'preview', 0, 0, 0);
            for (const k of ['armor', 'reactor', 'engine'])
                (0, dom_1.$)(`design-${k}-value`).textContent = bp[k].toFixed(2) + '×';
            this.app.renderer.preview((0, dom_1.$)('design-preview'), preview);
            const startingFit = content_1.FITTINGS[index];
            (0, dom_1.$)('design-hint').textContent = !edited && startingFit?.blueprint.hull === bp.hull
                ? 'Original fit · ' + startingFit.hint
                : 'Pin a fitting as your opponent, then edit it or try another hull. Signed values show the difference.';
            document.querySelectorAll('[data-design-hull]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.designHull === bp.hull)));
            (0, dom_1.$)('battery-description').textContent = content_1.BATTERY_LAYOUTS[bp.batteryLayout || 'axial'].description;
            (0, dom_1.$)('plant-description').textContent = content_1.REACTORS[bp.reactorType || 'stable'].description;
            (0, dom_1.$)('armor-description').textContent = (content_1.HULLS[bp.hull].shape && bp.armorLayout === 'spaced' ? 'Native voids remain empty. Between armor belts, thin support ribs are retained so the open frame stays connected.' : content_1.ARMOR_LAYOUTS[bp.armorLayout || 'uniform']) + ' ' + content_1.TILE_STYLES[bp.tileStyle || 'plates'];
            (0, dom_1.$)('shield-description').textContent = `${(bp.shieldRadius || 1.08).toFixed(2)}× hull radius. Larger fields cost more power and leave more interior space. Outboard emitters couple better; resonance vanes help only their powered island. Exposed rim modules and gaps remain vulnerabilities.`;
            (0, dom_1.$)('hull-description').textContent = content_1.HULLS[bp.hull].description ? 'Stock hull · ' + content_1.HULLS[bp.hull].description : 'Compact industrial construction. Armor, mass and bus placement determine behavior.';
            const organic = !!content_1.HULLS[bp.hull].anatomy;
            (0, dom_1.$)('design-defense').value = bp.defense;
            (0, dom_1.$)('design-defense').disabled = organic;
            (0, dom_1.$)('design-shield-size').disabled = organic;
            if (organic)
                (0, dom_1.$)('shield-description').textContent = 'Living tissue cannot carry shields. Organs require both power and a physical nerve path to a powered brain.';
            (0, dom_1.$)('wing-fitting').classList.toggle('hidden', bp.utility !== 'carrier');
            (0, dom_1.$)('wing-description').textContent = content_1.WINGS[bp.wing || 'interceptor'].description + ' Launches draw weapon-bus power. Stock mass and reference cost include the actual craft.';
            (0, dom_1.$)('utility-description').textContent = organic && bp.utility === 'repair' ? `${(preview.cap.passiveRepairRate || 0).toFixed(1)} HP/s intrinsic repair, even without stocked glands. ${(preview.cap.burstRepairRate || 0).toFixed(1)} HP/s rechargeable surge. ${Math.round(preview.cap.regrowthMass || 0)} t finite fabrication biomass for new anatomy. No brain resurrection or remote control of severed limbs.` : content_1.UTILITIES[bp.utility || 'standard'].description;
            if (!pinned && rival.hull !== bp.hull)
                rival = (0, ships_1.makeShip)((0, content_1.blueprint)(bp.hull), 'rival', 1, 0, 0);
            (0, foundry_1.renderComparison)(preview, rival, !!pinned, selected);
        };
        document.querySelectorAll('#modal-content input:not([type=file]),#modal-content select:not(#design-preset)').forEach(e => e.addEventListener('input', () => { edited = true; update(); }));
        (0, dom_1.$)('design-preset').onchange = e => {
            const value = e.target.value;
            this.foundry(value === '' ? undefined : content_1.FITTINGS[Number(value)].blueprint, pinned);
        };
        document.querySelectorAll('[data-design-hull]').forEach(button => {
            button.onclick = () => this.foundry(content_1.DRIFT_FITTINGS.find(f => f.blueprint.hull === button.dataset.designHull).blueprint, pinned);
        });
        (0, dom_1.$)('pin-design').onclick = () => {
            pinned = { ...bp };
            rival = preview;
            (0, foundry_1.renderComparison)(preview, rival, true, selected);
        };
        (0, dom_1.$)('stock-design').onclick = () => {
            pinned = undefined;
            rival = (0, ships_1.makeShip)((0, content_1.blueprint)(bp.hull), 'rival', 1, 0, 0);
            (0, foundry_1.renderComparison)(preview, rival, false, selected);
        };
        update();
        (0, dom_1.$)('test-design').onclick = () => {
            update();
            const opponent = pinned || (0, content_1.blueprint)(bp.hull, { name: 'Baseline adversary' });
            const cfg = { mode: 'custom', seed: this.app.world.seed,
                blue: [{ blueprint: bp, count: 1 }], red: [{ blueprint: opponent, count: 1 }] };
            this.close(false);
            this.app.loadScenario(cfg, true);
            (0, dom_1.toast)(pinned ? 'Design trial against your pinned fitting.' : 'Design trial against the stock version of the same hull.');
        };
        (0, dom_1.$)('apply-design').onclick = () => {
            update();
            const w = this.app.world;
            for (const old of this.app.selected()) {
                const running = this.app.captains.get(old.id);
                if (running) {
                    running.runner.dispose();
                    this.app.captains.delete(old.id);
                    if (!Array.from(this.app.captains.values()).some(c => c.actor === running.actor)) {
                        const actor = w.actors.find(a => a.id === running.actor);
                        if (actor)
                            actor.enabled = false;
                    }
                }
                const next = (0, ships_1.makeShip)(bp, old.id, 0, old.x, old.y, old.angle);
                let safe = false;
                for (let n = 0; n < 200; n++) {
                    if (w.ships.every(v => v === old || (0, math_1.dist)(v, next) > v.radius + next.radius + 40) && w.terrain.every(t => t.kind !== 'asteroid' || (0, math_1.dist)(t, next) > t.radius + next.radius + 35)) {
                        safe = true;
                        break;
                    }
                    const a = n * 2.3999632297, r = (old.radius + next.radius + 100) + Math.sqrt(n) * Math.max(180, next.radius * .7);
                    next.x = old.x + Math.cos(a) * r;
                    next.y = old.y + Math.sin(a) * r;
                }
                if (!safe) {
                    (0, dom_1.toast)('No clear space for this refit. Move other vessels away first.');
                    continue;
                }
                next.desired = { x: next.x, y: next.y };
                next.home = { ...next.desired };
                w.ships[w.ships.indexOf(old)] = next;
                const extent = Math.hypot(next.x, next.y) + next.radius + 3000;
                if (w.bounds && extent > w.bounds.radius) {
                    w.bounds.radius = extent;
                    w.width = w.height = (extent + w.bounds.band) * 2;
                }
                (0, ships_1.event)(w, 'system', `Sandbox refit: ${old.id} → ${bp.name}`, 0, old.id);
            }
            this.app.renderer.cache.clear();
            this.close();
            (0, dom_1.toast)('Selected hulls refitted and restored. Existing agent scopes still reference the same IDs.');
        };
        (0, dom_1.$)('deploy-design').onclick = () => {
            update();
            const w = this.app.world;
            if (w.ships.filter(s => s.team === 0).length >= 120) {
                (0, dom_1.toast)('Prototype limit: 120 vessels per side.');
                return;
            }
            const id = `bnew${++w.nextId}`, s = (0, ships_1.makeShip)(bp, id, 0, -1250, 0, 0);
            // A deployment must never begin inside a hull or terrain obstacle.
            const anchor = this.app.selected()[0] || w.ships.find(v => v.team === 0);
            for (let i = 0; i < 240; i++) {
                const angle = i * 2.399963229728653, radius = (anchor?.radius || 300) + s.radius + 100 + Math.sqrt(i) * Math.max(160, s.radius * .7);
                s.x = (anchor?.x ?? -900) + Math.cos(angle) * radius;
                s.y = (anchor?.y ?? 0) + Math.sin(angle) * radius;
                if (w.ships.every(v => Math.hypot(v.x - s.x, v.y - s.y) > v.radius + s.radius + 45) && w.terrain.every(t => t.kind !== 'asteroid' || Math.hypot(t.x - s.x, t.y - s.y) > t.radius + s.radius + 30))
                    break;
                if (i === 239) {
                    (0, dom_1.toast)('No safe deployment space near this fleet. Move the fleet first.');
                    return;
                }
            }
            s.desired = { x: s.x, y: s.y };
            w.ships.push(s);
            s.home = { x: s.x, y: s.y };
            const extent = Math.hypot(s.x, s.y) + s.radius + 3000;
            if (w.bounds && extent > w.bounds.radius) {
                w.bounds.radius = extent;
                w.width = w.height = (extent + w.bounds.band) * 2;
            }
            w.ended = false;
            w.winner = null;
            (0, ships_1.event)(w, 'system', `Sandbox deployment: ${bp.name}`, 0, id);
            this.close();
            this.app.select([id]);
            this.app.focus();
        };
        (0, dom_1.$)('save-design').onclick = () => { update(); (0, dom_1.download)('iron-choir-blueprint.json', bp); };
        (0, dom_1.$)('load-design').onclick = () => (0, dom_1.$)('design-file').click();
        (0, dom_1.$)('design-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 100000)
                    throw Error('Blueprint too large');
                const loaded = (0, validation_1.validateBlueprint)(JSON.parse(await f.text()));
                bp = loaded;
                this.foundry(bp, pinned);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    damage() {
        if (this.app.tour.active) {
            (0, dom_1.toast)('Systems Lab is available in the sandbox.');
            return;
        }
        const s = this.app.selected()[0];
        if (!s) {
            (0, dom_1.toast)('Select a friendly ship to inspect.');
            return;
        }
        this.app.observed.add('damage');
        this.open('damage', `<div class="modal-body"><span class="eyebrow">SYSTEMS LAB / ${(0, dom_1.esc)(s.id)}</span><h2>${(0, dom_1.esc)(s.name)}: what still works?</h2><p class="intro">The simulation has no “crippled” state. These are physical parts and the capabilities they currently produce. Click a module to inspect it. Shift-click to destroy it.</p><div class="debug-layout"><div><canvas id="damage-canvas" class="debug-canvas"></canvas><p class="note">Gold lines: power topology. Living veins pulse only with brain control. Power and neural continuity are independent requirements.</p><div class="damage-buttons"><button id="damage-engines">Sever main drives</button><button id="damage-reactors">Destroy reactors</button><button id="damage-buses">Sever power buses</button><button id="damage-sensors">Destroy sensor arrays</button><button id="damage-shields">Destroy shield emitters</button><button id="damage-weapons">Destroy all weapons</button><button id="damage-tissue" ${s.morphology ? '' : 'disabled'}>Excise distal tissue</button><button id="damage-brain" ${s.cap.brains === undefined ? 'disabled' : ''}>Destroy brain</button><button id="damage-cut">Cut the hull in half</button></div></div><div><div class="stat-grid" id="damage-stats"></div><div class="section-heading" style="margin-top:20px">MODULE INSPECTION</div><div class="code-block" id="part-info">Click a colored module in the schematic.</div><div class="section-heading" style="margin-top:20px">INSTALLED SYSTEMS</div><div class="module-list" id="module-list"></div><p class="note danger">Damage tools are explicit sandbox interventions, not combat actions. They exist to test failure modes quickly.</p></div></div></div>`);
        let transform = { scale: 1, cx: 0, cy: 0 };
        const update = () => { transform = this.app.renderer.preview((0, dom_1.$)('damage-canvas'), s, true); (0, dom_1.$)('damage-stats').innerHTML = [['ACCELERATION', s.cap.acceleration.toFixed(2) + ' m/s²'], ['ANGULAR AUTHORITY', s.cap.turn.toFixed(3) + ' rad/s²'], ['GENERATION', Math.round(s.cap.generation) + ' MW'], ['STORED ENERGY', Math.round(s.cap.stored) + ' MJ'], ['WEAPONS', s.cap.weapons], ['ISOLATED NETWORKS', s.cap.networks], ...(s.cap.brains !== undefined ? [['POWERED BRAINS', s.cap.brains], ['CONTROLLED TISSUE', Math.round((s.cap.controlledFraction || 0) * 100) + '%'], ['BIOMASS RESERVE', Math.round(s.cap.repairStock)], ['INTRINSIC REPAIR', (s.cap.passiveRepairRate || 0).toFixed(1) + ' HP/s'], ['SURGE REPAIR', (s.cap.burstRepairRate || 0).toFixed(1) + ' HP/s'], ['SURGE RESERVE', Math.round((s.cap.regenCharge || 0) / Math.max(1, s.cap.regenCapacity || 0) * 100) + '%']] : [])].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join(''); (0, dom_1.$)('module-list').innerHTML = s.parts.filter(p => !['armor', 'structure'].includes(p.kind)).map(p => `${(p.organ || content_1.PARTS[p.kind].label).padEnd(18, ' ')} #${p.id} · ${Math.ceil(p.hp)} HP · ${Math.round(p.supplied * 100)}% power`).join('<br>'); this.app.renderUI(true); };
        update();
        const damage = (kind) => { (0, simulation_1.disableSubsystem)(this.app.world, s.id, kind); update(); };
        (0, dom_1.$)('damage-engines').onclick = () => damage('engine');
        (0, dom_1.$)('damage-reactors').onclick = () => damage('reactor');
        (0, dom_1.$)('damage-buses').onclick = () => damage('bus');
        (0, dom_1.$)('damage-sensors').onclick = () => damage('sensor');
        (0, dom_1.$)('damage-shields').onclick = () => damage('shield');
        (0, dom_1.$)('damage-weapons').onclick = () => damage('weapons');
        (0, dom_1.$)('damage-tissue').onclick = () => { (0, simulation_1.exciseTissue)(this.app.world, s.id); update(); (0, dom_1.toast)('Resume: surge work grows connected tissue and spends fabrication biomass.'); };
        (0, dom_1.$)('damage-brain').onclick = () => damage('brain');
        (0, dom_1.$)('damage-cut').onclick = () => { (0, simulation_1.cutShip)(this.app.world, s.id); update(); (0, dom_1.toast)('Disconnected parts are independent bodies. Living tissue also needs a surviving powered brain.'); };
        (0, dom_1.$)('damage-canvas').onclick = e => {
            const r = (0, dom_1.$)('damage-canvas').getBoundingClientRect();
            const x = (e.clientX - r.left - transform.cx) / transform.scale, y = (e.clientY - r.top - transform.cy) / transform.scale;
            const p = s.parts.find(p => Math.abs(p.x - x) < (0, tiles_1.tileWidth)(p) / 2 && Math.abs(p.y - y) < (0, tiles_1.tileHeight)(p) / 2);
            if (!p)
                return;
            if (e.shiftKey) {
                (0, ships_1.damagePart)(this.app.world, s, p, p.maxHp * 2);
                (0, ships_1.processBreaches)(this.app.world);
                (0, ships_1.splitDisconnected)(this.app.world, s);
                (0, ships_1.resolvePower)(s, 0);
                update();
            }
            (0, dom_1.$)('part-info').textContent = `${p.organ || content_1.PARTS[p.kind].label} #${p.id}\nHull section: (${p.gx}, ${p.gy})\nIntegrity: ${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp.toFixed(0)} HP\nMass: ${p.mass.toFixed(1)} t\nPower demand: ${p.demand} MW\nDelivered: ${(p.demand * p.supplied).toFixed(1)} MW\nConnected: ${p.connected ? 'yes' : 'no'}\nNetwork edges: ${p.links.length}\nNeural control: ${p.controlRequired ? (p.controlled ? 'connected to brain' : 'SEVERED / INERT') : p.controlSource ? 'control source' : 'not required'}`;
        };
    }
    agents(tab = 'delegation') {
        const w = this.app.world, agents = w.actors.filter(a => a.team === 0 && a.kind !== 'player');
        this.open('agents', `<div class="modal-body"><span class="eyebrow">COMMAND FABRIC / PERMISSION-SCOPED ACTORS</span><h2>Many minds. One battlefield.</h2><p class="intro">No rigid officer classes. An actor can own movement for a wing, power for your entire fleet, or nothing but observations. Player orders retain higher priority.</p><div class="tabbar"><button data-agent-tab="delegation" class="${tab === 'delegation' ? 'active' : ''}">Delegation</button><button data-agent-tab="captain" class="${tab === 'captain' ? 'active' : ''}">TypeScript captains</button><button data-agent-tab="mcp" class="${tab === 'mcp' ? 'active' : ''}">Connect MCP</button></div><div id="agents-tab"></div></div>`);
        document.querySelectorAll('[data-agent-tab]').forEach(b => b.onclick = () => this.agents(b.dataset.agentTab));
        if (tab === 'mcp') {
            this.mcpTab();
            return;
        }
        if (tab === 'captain') {
            this.captainTab();
            return;
        }
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div class="agent-list">${agents.length ? agents.map(a => `<div class="agent-card"><h3>${(0, dom_1.esc)(a.name)} <span class="eyebrow">${(0, ships_1.ownsDescendant)(w, a) ? 'ACTIVE' : 'REVOKED'}</span></h3><div class="meta">${(0, dom_1.esc)(a.id)} · ${a.kind.toUpperCase()} · PRIORITY ${a.priority}<br>SCOPE: ${a.scope === 'all' ? 'ALL FRIENDLIES' : a.scope.length + ' SHIPS'} / OBSERVE ${a.observe.toUpperCase()}<br>GRANTED BY ${(0, dom_1.esc)(a.parent || 'player')}${a.canDelegate ? ' · CAN DELEGATE' : ''}</div><div class="tags">${a.channels.map(c => `<span class="pill">${c}</span>`).join('') || '<span class="pill">observation only</span>'}</div><div class="trace">${a.policy ? (0, dom_1.esc)(content_1.DOCTRINES[a.policy].name) + ' · deterministic delegated policy' : a.kind === 'external' ? 'Waiting for commands from your external agent.' : 'TypeScript executor · bounded decisions'}</div><button class="mini-button" data-revoke="${(0, dom_1.esc)(a.id)}" ${!a.enabled ? 'disabled' : ''}>Revoke grant</button>${a.kind === 'external' && a.enabled ? ` <button class="mini-button" data-pair="${(0, dom_1.esc)(a.id)}">Get MCP connection</button>` : ''}</div>`).join('') : '<div class="agent-card"><h3>Captains are already flying.</h3><p class="note">Zero external agents is a complete way to play. Stock captains handle maneuvering and automatic fire. Add actors when you want to delegate more specialized intent.</p></div>'}</div><div class="grant-form"><h3>Create a scoped actor</h3><div class="field"><label>Name</label><input id="agent-name" value="${agents.length ? 'Helm ' + (agents.length + 1) : 'Blue Wing'}" maxlength="48"></div><div class="field-inline"><div class="field"><label>Control source</label><select id="agent-kind"><option value="local">Local deterministic policy</option><option value="external">External agent / MCP</option></select></div><div class="field"><label>Policy (local actors)</label><select id="agent-policy">${Object.values(content_1.DOCTRINES).map(d => `<option value="${d.id}">${d.name}</option>`).join('')}</select></div></div><div class="field-inline"><div class="field"><label>Unit scope</label><select id="agent-scope"><option value="selected" ${this.app.selected().length ? '' : 'disabled'}>${this.app.selected().length} selected ships</option><option value="all" ${this.app.selected().length ? '' : 'selected'}>All friendly ships</option></select></div><div class="field"><label>Observation permission</label><select id="agent-observe"><option value="scope">Scoped ships and local sensors</option><option value="fleet">All friendly intelligence</option></select></div></div><div class="section-heading">ALLOWED CONTROL CHANNELS</div><div class="channel-grid">${['movement', 'targeting', 'power', 'doctrine'].map(c => `<label><input type="checkbox" data-channel="${c}" ${c === 'movement' ? 'checked' : ''}>${c[0].toUpperCase() + c.slice(1)}</label>`).join('')}</div><div class="field-inline"><div class="field"><label>Priority (player = 100)</label><input id="agent-priority" type="number" min="1" max="80" value="35"></div><div class="field"><label>Grant authority</label><select id="agent-parent"><option value="player">Fleet command / player</option>${agents.filter(a => a.canDelegate && a.enabled).map(a => `<option value="${(0, dom_1.esc)(a.id)}">${(0, dom_1.esc)(a.name)}</option>`).join('')}</select></div></div><div class="field"><label><input id="agent-delegate" type="checkbox"> May delegate a subset of this grant</label><label><input id="agent-code" type="checkbox"> May deploy trusted TypeScript captains</label></div><button class="primary" id="create-agent" style="width:100%">Create actor</button><p class="note">Exclusive player overrides are never silently replaced. Use “Release my overrides” in the inspector to let delegated commands execute. Unchecking all channels creates an observer.</p></div></div><pre id="pair-result" class="hidden"></pre>`;
        (0, dom_1.$)('create-agent').onclick = () => {
            try {
                const name = (0, dom_1.$)('agent-name').value.trim() || 'Agent';
                const kind = (0, dom_1.$)('agent-kind').value;
                const scope = (0, dom_1.$)('agent-scope').value === 'all' ? 'all' : this.app.selected().map(s => s.id);
                const channels = Array.from(document.querySelectorAll('[data-channel]:checked')).map(c => c.dataset.channel);
                const parent = (0, dom_1.$)('agent-parent').value;
                const a = (0, permissions_1.createActor)(w, parent, { id: `agent_${++w.nextId}`, name, scope, observe: (0, dom_1.$)('agent-observe').value, channels, priority: Number((0, dom_1.$)('agent-priority').value), canDelegate: (0, dom_1.$)('agent-delegate').checked, expires: Math.min(w.actors.find(x => x.id === parent).expires, w.time + 7200), enabled: true, kind, policy: kind === 'local' ? (0, dom_1.$)('agent-policy').value : undefined, canInstallCode: (0, dom_1.$)('agent-code').checked });
                this.app.observed.add('agent');
                this.app.lastAgentTick = -100;
                this.agents();
                (0, dom_1.toast)(`${a.name} created. ${channels.length ? channels.join(', ') : 'Observe-only'} authority.`);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
        document.querySelectorAll('[data-revoke]').forEach(b => b.onclick = () => {
            try {
                (0, permissions_1.revokeActor)(w, 'player', b.dataset.revoke);
                this.agents();
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        });
        document.querySelectorAll('[data-pair]').forEach(b => b.onclick = async () => {
            try {
                await this.app.bridge.sync();
                const pair = await this.app.bridge.pair(b.dataset.pair);
                (0, dom_1.$)('pair-result').classList.remove('hidden');
                (0, dom_1.$)('pair-result').textContent = pair.command + '\n\nPaste into your terminal, then ask the agent to observe the battle. This token grants only this actor’s permissions.';
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        });
    }
    mcpTab() {
        const b = this.app.bridge;
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div><h3 style="font-weight:500">Your browser is the bridge window.</h3><p class="note">The bundled local server connects MCP agents to this live graphical simulation. Commands, permissions, fog, and receipts pass through the same game API used by your mouse.</p><pre>node server/bridge.cjs\n\n# Open the URL printed by the server.\n# In Agents → Delegation, create an external actor.\n# Click “Get MCP connection” for its exact command.</pre><p class="note">Each actor gets an independent bearer token. Connect different Claude Code sessions—or other MCP clients—to different actors. Your agents can share a fleet without sharing authority.</p><div class="agent-banner">Ask your agent: “Observe the battle. You control movement for my selected wing. Flank the hostile artillery while maintaining support distance. Do not change power allocations.”</div></div><div><div class="grant-form"><h3>${b.active ? 'Bridge connected' : 'Standalone/offline session'}</h3><p class="note">${b.active ? 'This window is paired with the local bridge. Resume the battle after configuring actors; the agent tools return observations and execution receipts.' : 'Double-clicking PLAY.html runs the whole game offline. To use live MCP, start the included Node server and open its printed URL instead. No npm install is required.'}</p>${location.protocol.startsWith('http') ? '<div class="network-connect"><input id="bridge-token" type="password" placeholder="Host token from server terminal"><button class="secondary" id="connect-bridge">Connect</button></div>' : ''}<p class="note">This is a local, single-player bridge—not a hosted multiplayer server. Do not expose it to the public internet. Agents cannot spend money, read arbitrary files, or obtain hidden world truth through these tools.</p></div><div class="code-block">MCP tools\n  observe_battle\n  inspect_ship\n  issue_order\n  delegate_actor\n  compile_captain\n  install_captain\n  get_captain_sdk\n  run_design_trial</div></div></div>`;
        if (document.getElementById('connect-bridge'))
            (0, dom_1.$)('connect-bridge').onclick = async () => {
                await b.connect((0, dom_1.$)('bridge-token').value.trim());
                if (!b.active)
                    (0, dom_1.toast)('Connection failed. Check the token and use the server’s own page.');
                this.agents('mcp');
            };
    }
    captainTab() {
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div><h3 style="font-weight:500">Author a captain in TypeScript.</h3><p class="note">Each worker receives a serialized observation and returns a bounded decision. The simulator validates every order. Manual input and higher-priority delegates still win.</p><textarea id="captain-source" class="code" spellcheck="false" style="height:370px">${(0, dom_1.esc)(SOURCE)}</textarea><div class="fitting-actions"><button class="primary" id="compile-captain">Compile and install</button><button class="secondary" id="export-captain-source">Export .ts</button><button class="secondary" id="import-captain">Import package</button><input id="captain-file" type="file" accept=".json" hidden></div></div><div><div class="grant-form"><h3>${this.app.selected().length} selected ship(s)</h3><p class="note">Installation creates a low-priority executor for each selected ship. Existing missions and manual overrides are not erased.</p><div class="field" style="margin-top:16px"><label><input type="checkbox" id="trust-captain"> I trust the code I am installing.</label></div><p class="note danger">Experimental code isolation is not a certification for hostile code. Do not install unknown community packages. Worker timeouts preserve stock-controller fallback.</p></div><p class="note">In standalone mode, compile with the included command-line tool and import the resulting package:</p><pre>node scripts/compile-captain.cjs captains/kite.ts\n\n# Import captains/kite.captain.json here.</pre><p class="note">Live TypeScript compilation uses the included local server. Types are erased there; runtime command validation is authoritative. Full strict type checking is available through the project build and SDK examples.</p><div class="code-block">decide(context) → {\n  mission?, power?, target?, focus?,\n  memory?, trace?\n}\n\nNo DOM, filesystem, or model API access.\n100 ms wall-time watchdog.\n24 KB decision limit.\n8 KB persistent memory limit.</div></div></div>`;
        const install = (code, name) => {
            if (!(0, dom_1.$)('trust-captain').checked)
                throw Error('Acknowledge that you trust this code first.');
            const ships = this.app.selected().map(s => s.id);
            if (!ships.length)
                throw Error('Select ships before installing.');
            this.app.installCaptain('player', ships, code, name);
            (0, dom_1.toast)(`Installed ${name}. Release player overrides to allow the captain to act.`);
        };
        (0, dom_1.$)('compile-captain').onclick = async () => {
            try {
                const source = (0, dom_1.$)('captain-source').value;
                const result = await this.app.bridge.compile(source);
                install(result.code, 'Custom TypeScript captain');
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
        (0, dom_1.$)('export-captain-source').onclick = () => (0, dom_1.download)('captain.ts', (0, dom_1.$)('captain-source').value);
        (0, dom_1.$)('import-captain').onclick = () => (0, dom_1.$)('captain-file').click();
        (0, dom_1.$)('captain-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 100000)
                    throw Error('Package exceeds 100 KB');
                const p = JSON.parse(await f.text());
                if (p.format !== 'iron-choir/captain-v1' || typeof p.code !== 'string')
                    throw Error('Invalid captain package');
                install(p.code, String(p.name || 'Imported captain').slice(0, 50));
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    analysis() {
        const w = this.app.world, own = w.ships.filter(s => s.team === 0);
        this.open('analysis', `<div class="modal-body"><span class="eyebrow">AFTER ACTION / ${w.paused ? 'SIMULATION PAUSED' : 'LIVE SNAPSHOT'}</span><h2>${w.ended ? (w.winner === 0 ? 'The fleet holds.' : w.winner === null ? 'Both fleets disarmed.' : 'An expensive lesson.') : 'Read the battle, not just the result.'}</h2><p class="intro">${(0, dom_1.clock)(w.time)} elapsed. Actual module losses and command provenance explain why ships behaved the way they did. Global counters are hidden during fog-limited live play. No generated explanations or invented efficiency scores.</p><div class="summary-stats"><div><strong>${w.ended || w.omniscient ? w.metrics.shots.toLocaleString() : '—'}</strong><span>SHOTS FIRED / BOTH SIDES</span></div><div><strong>${w.ended || w.omniscient ? w.metrics.partsLost.toLocaleString() : '—'}</strong><span>SECTIONS DESTROYED</span></div><div><strong>${w.ended || w.omniscient ? w.metrics.splits : '—'}</strong><span>STRUCTURAL SEPARATIONS</span></div><div><strong>${own.filter(s => (0, simulation_1.combatPower)(s) > 0).length}</strong><span>FRIENDLY COMBAT BODIES</span></div></div><div class="table-wrap"><table><thead><tr><th>VESSEL</th><th>INTEGRITY</th><th>POWER</th><th>ACCELERATION</th><th>BATTERIES</th><th>DEALT / TAKEN*</th><th>INTENT</th></tr></thead><tbody>${own.slice(0, 90).map(s => `<tr><td>${(0, dom_1.esc)(s.name)} <span class="subtle">${(0, dom_1.esc)(s.id)}</span></td><td>${Math.round(s.cap.integrity * 100)}%</td><td>${Math.round(s.cap.generation)} MW</td><td>${s.cap.acceleration.toFixed(1)} m/s²</td><td>${s.cap.weapons}</td><td>${Math.round(s.damageDealt)} / ${Math.round(s.damageTaken)}</td><td>${(0, dom_1.esc)(s.currentMission.kind)}</td></tr>`).join('')}</tbody></table></div><p class="note">* Damage is prototype damage units, including shield absorption. Rows are surviving physical bodies; fragments have their own local integrity baseline. Fleet results should be interpreted alongside section losses, not by averaging fragment integrity.</p><div class="fitting-actions"><button class="primary" id="export-report">Export telemetry</button><button class="secondary" id="export-scenario">Export starting scenario</button><button class="secondary" id="reset-seed">Run the same seed again</button></div><h3 style="margin-top:28px;font-weight:500">Command and damage log</h3><div class="code-block" style="max-height:300px;overflow:auto">${w.events.filter(e => e.team === 0).slice(-100).map(e => `[${(0, dom_1.clock)(e.time)}] ${(0, dom_1.esc)(e.kind.toUpperCase())} ${e.actor ? '[' + (0, dom_1.esc)(e.actor) + '] ' : ''}${(0, dom_1.esc)(e.text)}`).join('<br>')}</div></div>`);
        (0, dom_1.$)('export-report').onclick = () => (0, dom_1.download)(`iron-choir-report-seed-${w.seed}.json`, { format: 'iron-choir/report-v1', version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development', seed: w.seed, mode: w.mode, ticks: w.tick, ...(0, reporting_1.reportFacts)(w, 'player', 20000), initialConfig: w.initialConfig });
        (0, dom_1.$)('export-scenario').onclick = () => (0, dom_1.download)('iron-choir-scenario.json', w.initialConfig);
        (0, dom_1.$)('reset-seed').onclick = () => { this.close(false); if (this.app.tour.active)
            this.app.tour.restart();
        else
            this.app.loadScenario(w.initialConfig, true); };
    }
    help() { this.open('help', `<div class="modal-body"><span class="eyebrow">COMMAND REFERENCE / 0.18</span><h2>From bridge to helm.</h2><p class="intro">Weapons fire automatically. Your decisions are where to go, which face to present, what to power, and who to trust with the next order.</p><div class="help-grid"><div class="help-block"><h3>Battlefield controls</h3><dl><dt>Click / Shift-click</dt><dd>Select / add a ship</dd><dt>Drag empty space</dt><dd>Box-select friendly ships</dd><dt>Right-click</dt><dd>Move / attack a contact</dd><dt>Right / middle drag</dt><dd>Pan the camera</dd><dt>Wheel / pinch</dt><dd>Zoom continuously</dd><dt>Double-click / F</dt><dd>Focus selection</dd><dt>Space</dt><dd>Pause / resume</dd><dt>1 / 2 / 3 / 4 / 5</dt><dd>Fleet / hull-size groups</dd><dt>M / H</dt><dd>Move waypoint / hold</dd><dt>X / B</dt><dd>Systems overlay / Foundry</dd></dl></div><div class="help-block"><h3>Pilot / P</h3><p>W thrusts toward the gold bow. S reverses. A/D turn, Q/E strafe. Release to coast along the cyan line. Hold Shift to brake. Click a hostile or press T to cycle targets. C toggles Screen steering with automatic braking. The crew fires automatically. P restores fleet command.</p><p>Press 1 to burst forward. Line up your bow and press 2 for a heavy volley. A carrier uses 2 to scramble its reserves instead.</p><h3>Collision course</h3><p>Choose Ram, then click a hostile. Both ships risk hull damage. Esc cancels target selection. Captain returns movement control after giving an order. Find Orbit, Broadside and other specialist orders under Tactics.</p><h3 style="margin-top:20px">Touch</h3><p>Tap ships to select. Tap Move, then a location. Tap a hostile to focus fire with selected ships. Two fingers pan and pinch. Single-fighter keyboard possession is primarily a desktop test.</p></div><div class="help-block"><h3>Engineering and damage</h3><p>Foundry starts from generated hull templates. Fit power, engines, armor, weapons, and defense without placing hundreds of tiles. A reactor powers only modules connected through live bus links. Capacitors bridge shortfalls briefly.</p><p style="margin-top:10px">Systems lab lets you deliberately cut engines, buses, sensors, or a hull. Those buttons are sandbox experiments—not hidden combat abilities.</p></div><div class="help-block"><h3>Delegate through permissions</h3><p>Agents can be observers, local deterministic policies, or your own external tools. Pick unit scope, observation scope, independent control channels, and a priority. Delegation cannot amplify the parent’s grant.</p><p style="margin-top:10px">Manual orders win over delegates. “Release my overrides” lets their pending missions resume. Revoking a parent invalidates its descendants.</p></div></div><h3 style="margin-top:25px;font-weight:500">Offline command grammar</h3><pre>all engage                fighters orbit r1\nselected retreat          selected target engines\npower shields             move 400, -200\nall artillery             release\nall escort b18            pause / resume</pre><p class="note">The in-game text box is a small, explicitly supported grammar—not a built-in LLM. Connect Claude Code or another MCP client for free-form language, planning, and captain authoring. See the included README for setup and tested limitations.</p></div>`); }
}
exports.Panels = Panels;

},
"web/passage":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Passage = void 0;
const dom_1 = require("./dom");
const action_review_1 = require("../core/action-review");
const ships_1 = require("../core/ships");
const content_1 = require("../core/content");
const passage_1 = require("../core/passage");
const aftermath_1 = require("./aftermath");
const key = 'iron-choir.passage.v1';
const stats = (kind) => `${content_1.WEAPONS[kind].range} m range · ${content_1.WEAPONS[kind].cooldown} s reload`;
const options = {
    railgun: ['Rail battery', `Piercing shots · ${stats('railgun')}`],
    beam: ['Beam emitters', `Instant hits · ${stats('beam')}`],
    scout: ['Hire Pip', `Crescent interceptor · Rail · ${content_1.WEAPONS.railgun.range} m`],
    torpedo: ['Hire Sable', `Torpedo Lancer · ${stats('torpedo')}`],
    broadside: ['Split broadside', 'Six side mounts replace four forward guns. Turn sideways to fire. No forward salvo.'],
    pulse: ['Pulse drive', '1.7× engine scale and 12× capacitor storage. Generation falls to 72%.'],
    deck: ['Pocket carrier', 'Trade main mounts for a heavy deck. Twelve beam fighters, four active. Scramble replaces Heavy salvo.'],
    control: ['Fire control', 'A powered computer improves gun tracking on its circuit. Costs utility power.']
};
function interaction(d) {
    const picks = d.choices;
    switch (d.choice) {
        case 'beam': return 'Close fast. A pulse drive at the next port can help you stay in beam range.';
        case 'railgun': return 'Strike from outside beam range. At the next port you can turn these guns into a broadside.';
        case 'broadside': return picks.includes('beam') ? 'Close alongside to rake a hull with three beams.' : 'Keep your flank toward the target to fire three rails at range.';
        case 'pulse': return picks.includes('beam') ? 'Spend your opening charge closing the gap. Save enough for the beams.' : 'Use the drive to reopen distance between rail volleys.';
        case 'scout': return picks.includes('beam') ? 'Pip can open fire before Tern’s beams reach the target.' : 'Split your rail fire across two bearings to catch a turn.';
        case 'deck': return picks.includes('broadside') ? 'Fighters can attack ahead while Tern turns its side guns into position.' : picks.includes('pulse') ? 'The drive can move a loaded deck, but launching fighters competes for power.' : 'Pip can screen the deck while the first fighters launch.';
        case 'control': return picks.includes('broadside') ? 'Track a crossing target more quickly within each side arc. The bow stays blind.' : picks.includes('pulse') ? 'Track through high-speed turns. Less sustained generation makes utility power scarce.' : 'Let Pip draw the charge while Tern tracks the turn.';
        case 'torpedo': return picks.includes('scout') ? 'Pip can lead the chase while Sable launches from behind.' : 'Draw the Gnath across Sable’s firing lane. Slow torpedoes need a clean approach.';
    }
}
const number = (i) => '0' + (i + 1);
class Passage {
    constructor(app) {
        this.app = app;
        this.state = (0, passage_1.freshPassage)();
        this.start = { ...this.state, choice: 'railgun' };
        this.persistent = true;
        // A redraft is provisional until its first victory. A replay never rewinds a checkpoint.
        this.redraft = false;
        try {
            this.state = (0, passage_1.restorePassage)(localStorage.getItem(key));
        }
        catch {
            this.persistent = false;
        }
    }
    get mission() { return passage_1.legs[this.start.index]; }
    show(s, content, actions) {
        this.app.panels.open('command', `<div class="fc passage">
            <div class="fc-mast"><span class="eyebrow">THREE ENGAGEMENTS</span><strong>The Passage</strong></div>
            <ol class="passage-route">${passage_1.legs.map((m, i) => `<li class="${s.index > i ? 'done' : ''}" ${s.index === i ? 'aria-current="step"' : ''}>
                <span>${s.index > i ? '✓' : number(i)}</span> ${m.title}</li>`).join('')}</ol>
            <div class="fc-columns">${content}</div>
            <footer class="fc-footer"><button id="passage-home" class="secondary">Command deck</button>
            <span class="fc-small">${this.persistent ? 'Checkpoint after each win' : 'Session only · Keep this tab open'}</span>${actions}</footer>
        </div>`);
        (0, dom_1.$)('passage-home').onclick = () => this.app.trials.open();
    }
    replan() {
        const s = this.redraft ? (0, passage_1.freshPassage)() : this.state;
        this.brief(s, this.start.index === s.index ? this.start.choice : undefined);
    }
    brief(s = this.state, selected) {
        if (s.index === passage_1.legs.length) {
            this.record();
            return;
        }
        const m = passage_1.legs[s.index], opening = s.index === 0;
        const fresh = opening && this.state.index > 0;
        const active = this.app.tour.active;
        const restarting = active?.passage && !active.world.ended && this.start.index === s.index;
        const choice = selected ?? (restarting ? this.start.choice : opening ? 'railgun' : s.index === 2 ? 'torpedo' : 'broadside');
        const draft = { ...s, choice };
        const hull = (0, ships_1.makeShip)((0, passage_1.flagship)(draft), 'preview', 0, 0, 0);
        const primary = hull.parts.filter(p => (0, content_1.isWeapon)(p.kind) && p.primary).length;
        const roster = ['Tern', ...(s.index === 2 ? ['Lark'] : []), ...(s.choices.includes('scout') || choice === 'scout' ? ['Pip'] : []), ...(choice === 'torpedo' ? ['Sable'] : []), ...(s.index === 1 ? ['Pilgrim'] : [])];
        this.show(s, `<section class="fc-brief">
            <div class="eyebrow">ENGAGEMENT ${number(s.index)} / 03</div>
            <h2>${m.title}</h2><p class="fc-goal">${m.objective}</p><p>${m.story}</p>
            <div class="fc-hint" aria-live="polite"><b>${[...s.choices, choice].map(c => options[c][0]).join(' + ')}</b>${interaction(draft)}</div>
            <p class="fc-small">${fresh ? 'Your first win replaces the saved checkpoint.' : opening ? 'Start paused · Space to run · Captains fight on their own.' : 'Fleet &nbsp; ' + roster.join(' · ') + '<br>Tern &nbsp; ' + primary + ' primary mounts · ' + (0, passage_1.readiness)(s) + '% armor recovered'}</p>
        </section><section class="fc-dock">
            <div class="fc-id"><b>${opening ? 'FIT TERN' : 'PICK ONE UPGRADE'}</b><span aria-live="polite">${opening ? 'CORMORANT · CORVETTE' : 'PORT ' + s.index + ' / 2'}</span></div>
            <div class="passage-options">${(0, passage_1.available)(s).map(c => `<button id="passage-${c}" data-passage-choice="${c}" aria-pressed="${choice === c}" >
                <b>${options[c][0]}</b><span>${c === choice ? '✓' : ''}</span><small>${options[c][1]}</small></button>`).join('')}</div>
            <p class="fc-small">${opening ? 'Keep your battery. Win to pick a new upgrade at each of two ports.' :
            'Your picks stack. The yard replaces systems and escorts, patching each of Tern’s plates to at least 40%.'}</p>
        </section>`, `${!opening ? '<button id="passage-new" class="secondary">New run</button>' : fresh ? '<button id="passage-resume" class="secondary">Back to checkpoint</button>' : ''}
            <button class="primary" id="passage-deploy">${fresh ? 'Start new run' : restarting ? 'Restart fleet' : 'Deploy fleet'} &nbsp; ↗</button>`);
        if (!opening)
            (0, dom_1.$)('passage-new').onclick = () => this.brief((0, passage_1.freshPassage)());
        if (fresh)
            (0, dom_1.$)('passage-resume').onclick = () => this.brief();
        for (const c of (0, passage_1.available)(s))
            (0, dom_1.$)('passage-' + c).onclick = () => {
                const scroll = (0, dom_1.$)('modal').scrollTop;
                this.brief(s, c);
                (0, dom_1.$)('passage-' + c).focus({ preventScroll: true });
                (0, dom_1.$)('modal').scrollTop = scroll;
            };
        (0, dom_1.$)('passage-deploy').onclick = () => this.launch({ ...s, choice }, fresh);
    }
    launch(start, redraft = false) {
        const { world, lead } = (0, passage_1.sail)(start);
        this.app.panels.close(false);
        this.redraft = redraft;
        this.start = start;
        this.app.tour.active = { world, root: lead.root, review: new action_review_1.ActionReview(world, lead), vault: (0, aftermath_1.vaultPosition)(world), passage: true, start: this.app.tour.state };
        this.app.loadWorld(world, false);
        this.app.view.selected = new Set([lead.id]);
        document.body.classList.remove('clean-view');
        this.app.renderUI(true);
    }
    restart() { this.launch(this.start, this.redraft); }
    finish(world) {
        const a = this.app.tour.active;
        if (!a?.passage || a.world !== world || world.winner !== 0 || (!this.redraft && this.start.index !== this.state.index))
            return;
        this.state = (0, passage_1.dock)(this.start, world, a.root);
        this.redraft = false;
        try {
            localStorage.setItem(key, JSON.stringify(this.state));
        }
        catch {
            this.persistent = false;
        }
    }
    results() {
        const a = this.app.tour.active, r = a?.report;
        if (!a?.passage || !r)
            return;
        const won = a.world.winner === 0, advanced = !this.redraft && this.state.index > this.start.index;
        const gain = won && this.start.index < 2;
        this.show(this.redraft ? this.start : this.state, `<section class="fc-brief">
            <div class="eyebrow">${this.mission.title} / ${(0, dom_1.clock)(a.world.time)}</div>
            <h2>${(0, dom_1.esc)(r.headline)}</h2><p class="fc-goal">${(0, dom_1.esc)(r.summary)}</p>
            <div class="fc-hint"><b>${gain ? 'Upgrade unlocked' : 'Captain’s note'}</b>${gain ?
            `${options[this.start.choice][0]} secured · ${(0, passage_1.readiness)(this.state)}% armor recovered. Choose your next upgrade in port.` : (0, dom_1.esc)(r.tip)}</div>
            </section><section class="fc-dock"><div class="fc-id"><b>SHIP’S LOG</b><span>${r.surviving} / ${r.deployed} ACTIVE</span></div>
            ${r.moments.map(t => `<div class="fc-event"><time>${(0, dom_1.clock)(t.time)}</time>${(0, dom_1.esc)(t.text)}</div>`).join('')}</section>`, `<button id="passage-retry" class="secondary">Retry same fit</button>
             <button id="passage-next" class="primary">${advanced ? (this.state.index === 3 ? 'Voyage record' : 'Next port') : 'Replan'} →</button>`);
        (0, dom_1.$)('passage-retry').onclick = () => this.restart();
        (0, dom_1.$)('passage-next').onclick = () => this.replan();
    }
    record() {
        const s = this.state;
        this.show(s, `<section class="fc-brief"><div class="eyebrow">PASSAGE COMPLETE</div><h2>All names accounted for.</h2>
            <p class="fc-goal">The last boat answers the roll call. Tern can stand down.</p>
            <p>${(0, dom_1.clock)(s.times.reduce((a, b) => a + b, 0))} across three victories</p></section>
            <section class="fc-dock"><div class="fc-id"><b>VOYAGE RECORD</b></div>
            ${s.choices.map((c, i) => `<div class="fc-event"><time>${(0, dom_1.clock)(s.times[i])}</time>${passage_1.legs[i].title} · ${options[c][0]}</div>`).join('')}</section>`, '<button class="primary" id="passage-new">New passage →</button>');
        (0, dom_1.$)('passage-new').onclick = () => this.brief((0, passage_1.freshPassage)());
    }
}
exports.Passage = Passage;

},
"web/pilot":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Pilot = void 0;
exports.helm = helm;
exports.pilotTracks = pilotTracks;
exports.pilotZoom = pilotZoom;
exports.driveReadout = driveReadout;
exports.releaseHelm = releaseHelm;
exports.skillState = skillState;
const abilities_1 = require("../core/abilities");
const math_1 = require("../core/math");
const observation_1 = require("../core/observation");
const permissions_1 = require("../core/permissions");
const dom_1 = require("./dom");
// Both layouts submit manual leases. Only the simulation can apply thrust.
function helm(style, keys, heading) {
    const axis = (positive, negative) => Number(keys.has(positive)) - Number(keys.has(negative));
    const x = axis('d', 'a'), y = axis('s', 'w');
    if (style === 'inertial')
        return { heading, turn: x, throttle: axis('w', 's'), strafe: axis('e', 'q'), brake: keys.has('shift') };
    // Both layouts use the same brake jets, including during a drive burst.
    if (keys.has('shift'))
        return { heading, turn: 0, throttle: 0, strafe: 0, brake: true };
    const moving = !!(x || y);
    return { heading: moving ? Math.atan2(y, x) : heading, throttle: moving ? 1 : 0, strafe: 0 };
}
function pilotTracks(w, s) {
    return (0, observation_1.contactsForShip)(w, s).filter(c => !c.neutral && c.team !== s.team && w.time - c.seen <= .5);
}
// Fit the nearest reported encounter if practical, without shrinking the hull
// to a dot for a distant sensor return. The wheel owns zoom after entry.
function pilotZoom(w, s, width, height) {
    const close = (0, math_1.clamp)(Math.min(width * .34, height * .28) / Math.max(140, s.radius * 2.8), .004, 1.45);
    const near = pilotTracks(w, s).sort((a, b) => (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b))[0];
    if (!near)
        return close;
    return (0, math_1.clamp)(Math.min(width * .45 / (Math.abs(near.x - s.x) + near.radius), height * .29 / (Math.abs(near.y - s.y) + near.radius)), close * .39, close);
}
function driveReadout(s) {
    if (s.cap.anchored)
        return 'Anchored';
    if (!s.cap.acceleration)
        return s.cap.engines ? 'Drive offline' : 'Drive lost';
    if (!s.cap.turn)
        return 'Turn offline';
    return s.cap.acceleration.toFixed(1) + ' m/s²';
}
function releaseHelm(s) {
    // A movement-channel release would also cancel the player's standing mission.
    s.intents = s.intents.filter(i => !(i.actor === 'player' && i.manual));
}
const bearing = (r) => String((Math.round(r * 180 / Math.PI) + 450) % 360).padStart(3, '0') + '°';
const skillIcons = {
    boost: 'M6 25L16 16L26 25M6 17L16 8L26 17M11 27L16 23L21 27',
    salvo: 'M16 2L19 8V21H13V8ZM5 12L8 8L10 12V24H5ZM22 12L24 8L27 12V24H22ZM16 25V30M7 27V29M25 27V29',
    scramble: 'M16 4L19 13L29 18V22L19 20L18 25L22 28H10L14 25L13 20L3 22V18L13 13ZM3 10L9 7M29 10L23 7'
};
function skillState(skill) {
    const seconds = (Math.ceil(skill.remaining * 10) / 10).toFixed(1) + ' s';
    return skill.active ? 'Active' : skill.remaining > 0 ? seconds : skill.blocked || 'Ready';
}
class Pilot {
    constructor(app) {
        this.app = app;
        this.style = 'inertial';
        this.heading = 0;
        this.lead = { x: 0, y: 0 };
    }
    enter(s, style) {
        const { view, renderer, keys } = this.app;
        this.app.deck.hide();
        this.chart = { x: view.x, y: view.y, zoom: view.zoom };
        this.lead = { x: 0, y: 0 };
        this.zoomGoal = undefined;
        view.hero = s.id;
        view.pending = undefined;
        view.x = s.x;
        view.y = s.y;
        view.zoom = pilotZoom(this.app.world, s, renderer.width, renderer.height);
        keys.clear();
        document.body.classList.add('piloting');
        const hud = (0, dom_1.$)('hero-indicator');
        hud.innerHTML = `
            <div class="helm-row">
                <strong id="helm-name"></strong>
                <button id="helm-inertial" title="Ship-relative thrust and free drift [C]">Ship</button>
                <button id="helm-assisted" title="Steer by screen direction with automatic braking [C]">Screen</button>
                <button id="helm-return" title="Resume fleet command">Return <kbd>P</kbd></button>
            </div>
            <div class="helm-row helm-instruments">
                <svg viewBox="-25 -25 50 50" width="46" height="46" aria-hidden="true">
                    <circle r="21" fill="none" stroke="#688297" stroke-dasharray="1 4.5"/>
                    <path id="helm-bow" d="M15 0L-8 -6L-4 0L-8 6Z" fill="currentColor"/>
                    <path id="helm-course" d="M0 0H19M15 -4L19 0L15 4" fill="none" stroke="var(--cyan)" stroke-width="2"/>
                </svg>
                <div><b id="helm-speed"></b><small id="helm-drive"></small></div>
                <div><b id="helm-angle"></b><small id="helm-track"></small></div>
                <button id="helm-target" title="T cycles current hostile reports. Automatic fire stays on."></button>
            </div>
            <div class="helm-row helm-keys"><strong id="helm-state"></strong><div id="helm-help"></div></div>`;
        (0, dom_1.$)('helm-name').textContent = s.name;
        (0, dom_1.$)('helm-return').onclick = () => this.app.hero();
        (0, dom_1.$)('helm-assisted').onclick = () => this.switchStyle('assisted');
        (0, dom_1.$)('helm-inertial').onclick = () => this.switchStyle('inertial');
        (0, dom_1.$)('helm-target').onclick = () => this.target();
        this.mountActions();
        this.switchStyle(style);
        this.update(0);
    }
    exit(restore = true) {
        const { view, keys } = this.app;
        const ship = this.ship();
        if (ship)
            releaseHelm(ship);
        view.hero = undefined;
        if (restore && this.chart)
            Object.assign(view, this.chart);
        this.chart = undefined;
        keys.clear();
        document.body.classList.remove('piloting');
        document.getElementById('helm-actions')?.remove();
        document.getElementById('helm-guide')?.remove();
        document.getElementById('helm-view')?.remove();
        document.body.classList.remove('pilot-views');
        document.getElementById('helm-reticle')?.remove();
        (0, dom_1.$)('hero-indicator').classList.add('hidden');
    }
    ship() {
        return this.app.world.ships.find(s => s.id === this.app.view.hero);
    }
    switchStyle(next = this.style === 'inertial' ? 'assisted' : 'inertial') {
        this.style = next;
        const s = this.ship();
        if (!s)
            return;
        this.heading = s.angle;
        this.app.keys.clear();
        for (const style of ['inertial', 'assisted'])
            (0, dom_1.$)('helm-' + style).setAttribute('aria-pressed', String(style === next));
        (0, dom_1.$)('helm-help').textContent = next === 'inertial' ? 'Release to coast · Click to target · C switch' : 'Auto brake · Click to target · C switch';
        const groups = next === 'inertial' ? [['W S', 'Thrust / reverse'], ['A D', 'Turn'], ['Q E', 'Strafe'], ['Shift', 'Brake']] :
            [['W A S D', 'Screen direction'], ['Shift', 'Brake']];
        (0, dom_1.$)('helm-guide').innerHTML = groups.map(([keys, label]) => '<div>' + keys.split(' ').map(k => '<kbd data-drive="' + k.toLowerCase() + '">' + k + '</kbd>').join('') + label + '</div>').join('');
    }
    target(id) {
        const w = this.app.world, s = this.ship();
        if (!s)
            return;
        const tracks = pilotTracks(w, s).sort((a, b) => (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b));
        const current = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target;
        const next = id ? tracks.find(c => c.id === id) : tracks[tracks.findIndex(c => c.id === current) + 1] ?? tracks[0];
        if (!next) {
            (0, dom_1.toast)('No fresh hostile track from this ship or its radio network.');
            return;
        }
        const receipt = (0, permissions_1.issue)(w, 'player', { type: 'target', ships: [s.id], target: next.id, note: 'Pilot priority' });
        if (!receipt.ok)
            (0, dom_1.toast)(receipt.message);
        this.update(0);
    }
    mountActions() {
        const actions = document.createElement('div');
        actions.id = 'helm-actions';
        actions.innerHTML = '<output id="helm-feedback" role="status"></output>';
        for (const key of ['1', '2']) {
            const b = document.createElement('button');
            b.id = 'helm-skill-' + key;
            b.innerHTML = `<kbd>${key}</kbd><svg viewBox="0 0 32 32" aria-hidden="true"><path/></svg>
                <div><b></b><small></small></div><i></i>`;
            b.onclick = () => this.activate(key);
            actions.append(b);
        }
        const reticle = document.createElement('div');
        reticle.id = 'helm-reticle';
        reticle.setAttribute('aria-hidden', 'true');
        reticle.innerHTML = '<div id="helm-sight"><i></i></div><div id="helm-drift"></div>';
        const guide = document.createElement('div');
        guide.id = 'helm-guide';
        const views = document.createElement('button');
        views.id = 'helm-view';
        views.textContent = 'View';
        views.setAttribute('aria-expanded', 'false');
        views.onclick = () => views.setAttribute('aria-expanded', String(document.body.classList.toggle('pilot-views')));
        (0, dom_1.$)('hero-button').before(views);
        (0, dom_1.$)('battlefield').append(reticle, actions, guide);
    }
    activate(key) {
        const w = this.app.world, s = this.ship();
        if (!s || w.ended || this.app.modalOpen)
            return;
        const skill = (0, abilities_1.pilotSkills)(w, s).find(a => a.key === key);
        if (!skill)
            return;
        const blocked = skill.remaining > 0 ? skill.name + ' · ' + skillState(skill) : skill.blocked;
        const result = blocked ? undefined : (0, permissions_1.issue)(w, 'player', { type: 'ability', ships: [s.id], ability: skill.id });
        const output = (0, dom_1.$)('helm-feedback');
        const ok = result?.ok;
        output.textContent = blocked || (!ok ? result?.message :
            skill.id === 'boost' ? 'Drive burst · forward thrust' :
                skill.id === 'salvo' ? 'Heavy salvo · rounds away' : 'Scramble · launching when clear') || 'Unavailable';
        output.classList.toggle('failed', !ok);
        output.getAnimations().forEach(a => a.cancel());
        output.animate([{ opacity: 1 }, { opacity: 1, offset: .72 }, { opacity: 0 }], { duration: 1750 });
        if (ok && !this.app.view.reducedMotion) {
            const color = skill.id === 'boost' ? '#72f4ff' : skill.id === 'salvo' ? '#ffbe72' : '#b9a6ff';
            (0, dom_1.$)('helm-skill-' + key).animate([{ boxShadow: 'inset 0 0 26px ' + color + '99, 0 0 16px ' + color + '66' },
                { boxShadow: 'none' }], { duration: 530 });
            (0, dom_1.$)('helm-reticle').animate([{ outline: '2px solid ' + color, outlineOffset: '0px', opacity: 1 },
                { outline: '1px solid ' + color, outlineOffset: '24px', opacity: 0 }], { duration: 380 });
        }
        this.update(0);
    }
    instruments(s, speed, course) {
        const { renderer, world, view } = this.app;
        const skills = (0, abilities_1.pilotSkills)(world, s);
        for (const skill of skills) {
            const b = (0, dom_1.$)('helm-skill-' + skill.key);
            if (b.dataset.skill !== skill.id) {
                b.dataset.skill = skill.id;
                b.querySelector('path').setAttribute('d', skillIcons[skill.id]);
                b.querySelector('b').textContent = skill.name;
            }
            const cooling = skill.remaining > 0;
            const status = skillState(skill);
            const label = b.querySelector('small');
            if (label.textContent !== status)
                label.textContent = status;
            b.title = skill.detail;
            b.dataset.state = skill.active ? 'active' : cooling ? 'cooling' : skill.blocked ? 'blocked' : 'ready';
            b.setAttribute('aria-disabled', String(cooling || !!skill.blocked));
            b.style.setProperty('--charge', String((0, math_1.clamp)(1 - skill.remaining / skill.cooldown, 0, 1)));
        }
        // This axis describes the bow. Rocks, intervening hulls and target motion
        // can all invalidate a shot, so it never promises a hit.
        const salvo = skills.find(a => a.id === 'salvo');
        const point = renderer.toScreen(s.x, s.y), r = Math.max(17, s.radius * view.zoom + 10);
        const dial = (0, dom_1.$)('helm-reticle');
        dial.style.cssText = `left:${point.x - r}px;top:${point.y - r}px;width:${2 * r}px;height:${2 * r}px`;
        const sight = (0, dom_1.$)('helm-sight'), drift = (0, dom_1.$)('helm-drift');
        const reach = Math.max(0, (salvo?.range ?? 0) * view.zoom - r);
        const preview = salvo && !salvo.blocked && (!salvo.remaining || (0, dom_1.$)('helm-skill-2').matches(':hover'));
        sight.style.cssText = `transform:rotate(${s.angle}rad) translateX(${r}px);width:${preview ? reach : 0}px`;
        drift.style.cssText = `transform:rotate(${course}rad) translateX(${r + 7}px);width:${(0, math_1.clamp)(speed * view.zoom * .4, 12, 90)}px`;
        drift.classList.toggle('hidden', speed < .1);
    }
    zoom(factor) {
        this.zoomGoal = (0, math_1.clamp)((this.zoomGoal ?? this.app.view.zoom) * factor, .002, 8);
    }
    // Refresh the short movement lease at simulation cadence, including fast-forward.
    tick() {
        const { world, keys } = this.app, s = this.ship();
        if (!s?.parts.length)
            return;
        const manual = helm(this.style, keys, this.style === 'inertial' ? s.angle : this.heading);
        this.heading = manual.heading;
        const receipt = (0, permissions_1.issue)(world, 'player', { type: 'manual', ships: [s.id], manual });
        if (!receipt.ok) {
            this.exit();
            (0, dom_1.toast)(receipt.message);
        }
    }
    update(dt) {
        const { view, renderer, world: w, keys } = this.app, s = this.ship();
        if (!s?.parts.length || w.ended) {
            this.exit(!w.ended);
            if (!w.ended)
                (0, dom_1.toast)('Helm lost · back in fleet command');
            return;
        }
        if (this.zoomGoal !== undefined) {
            view.zoom += (this.zoomGoal - view.zoom) * (view.reducedMotion ? 1 : 1 - Math.exp(-dt * 15));
            if (Math.abs(this.zoomGoal - view.zoom) < view.zoom * .001) {
                view.zoom = this.zoomGoal;
                this.zoomGoal = undefined;
            }
        }
        // Smooth only the look-ahead offset. A fast hull always stays in frame.
        const speed = Math.hypot(s.vx, s.vy);
        const horizon = Math.min(.65, Math.min(renderer.width, renderer.height) * .115 / (view.zoom * Math.max(1, speed)));
        const mix = 1 - Math.exp(-dt * 4);
        this.lead.x += (s.vx * horizon * view.zoom - this.lead.x) * mix;
        this.lead.y += (s.vy * horizon * view.zoom - this.lead.y) * mix;
        view.x = s.x + (view.reducedMotion ? 0 : this.lead.x / view.zoom);
        view.y = s.y + (view.reducedMotion ? 0 : this.lead.y / view.zoom);
        const course = Math.atan2(s.vy, s.vx);
        this.instruments(s, speed, course);
        const set = (id, value) => { const node = (0, dom_1.$)('helm-' + id); if (node.textContent !== value)
            node.textContent = value; };
        const thrust = keys.has('w') !== keys.has('s'), lateral = keys.has('q') !== keys.has('e');
        const state = w.paused ? 'Space ▶ Resume' : (s.boostUntil ?? 0) > w.tick ? 'Drive burst' : keys.has('shift') ? 'Braking' :
            this.style !== 'inertial' ? 'Screen steering' : thrust ? (keys.has('w') ? 'Thrust ahead' : 'Reverse') :
                lateral ? (keys.has('q') ? 'Strafe left' : 'Strafe right') : speed > .1 ? 'Coasting' : 'Idle';
        set('state', state);
        (0, dom_1.$)('helm-guide').querySelectorAll('kbd').forEach(k => {
            k.classList.toggle('down', keys.has(k.dataset.drive));
        });
        set('speed', speed.toFixed(1) + ' m/s');
        set('angle', 'Bow ' + bearing(s.angle));
        set('track', 'Track ' + (speed < .1 ? '—' : bearing(course)));
        set('drive', driveReadout(s));
        (0, dom_1.$)('helm-drive').classList.toggle('danger', !s.cap.acceleration || !s.cap.turn);
        (0, dom_1.$)('helm-bow').setAttribute('transform', `rotate(${s.angle * 180 / Math.PI})`);
        (0, dom_1.$)('helm-course').setAttribute('transform', `rotate(${course * 180 / Math.PI})`);
        (0, dom_1.$)('helm-course').classList.toggle('hidden', speed < .1);
        const target = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target;
        const reports = pilotTracks(w, s);
        const track = target ? reports.find(c => c.id === target) : reports.reduce((best, c) => !best || (0, math_1.dist)(s, c) < (0, math_1.dist)(s, best) ? c : best, undefined);
        set('target', track ? `T · ${target ? track.id : 'Near'} · ${Math.round((0, math_1.dist)(s, track))} m · ${bearing(Math.atan2(track.y - s.y, track.x - s.x))}` : target ? 'T · Reacquire' : 'No fresh track');
    }
}
exports.Pilot = Pilot;

},
"web/renderer":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Renderer = void 0;
const outskirts_1 = require("./outskirts");
const order_preview_1 = require("./order-preview");
const organic_renderer_1 = require("./organic-renderer");
const assault_navigation_1 = require("../core/assault-navigation");
const observation_1 = require("../core/observation");
const fire_control_1 = require("../core/fire-control");
const tiles_1 = require("../core/tiles");
const contact_model_1 = require("./contact-model");
const observation_2 = require("../core/observation");
const math_1 = require("../core/math");
const content_1 = require("../core/content");
const simulation_1 = require("../core/simulation");
const BLUE = '#79d9df', RED = '#eb9680', GOLD = '#d6b580';
class Renderer {
    constructor(canvas, view) {
        this.renderedFrames = 0;
        this.drawnShips = 0;
        this.status = 'waiting-layout';
        this.width = 100;
        this.height = 100;
        this.dpr = 1;
        this.cache = new Map();
        this.contactVisuals = new Map();
        this.fogCanvas = document.createElement('canvas');
        this.backgroundCanvas = document.createElement('canvas');
        this.backgroundKey = '';
        this.lastFogTick = -1;
        this.fogKey = '';
        this.lastFog = -1;
        this.lastRenderTime = 0;
        this.collisionFlash = 0;
        this.width = 0;
        this.height = 0;
        this.renderedFrames = 0;
        this.drawnShips = 0;
        this.status = 'waiting-layout';
        this.dpr = 1;
        this.cache = new Map();
        this.contactVisuals = new Map();
        this.fogCanvas = document.createElement('canvas');
        this.fogKey = '';
        this.lastFog = -1;
        this.lastRenderTime = 0;
        this.collisionFlash = 0;
        this.canvas = canvas;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx)
            throw Error('Canvas 2D is unavailable. Try another browser or enable graphics support.');
        this.ctx = ctx;
        this.view = view;
        this.resize();
        // An embedded/hidden canvas may become visible without a window resize event.
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(canvas);
        }
        canvas.addEventListener('contextlost', e => { e.preventDefault(); this.status = 'context-lost'; });
        canvas.addEventListener('contextrestored', () => { this.recover(); });
    }
    resize() {
        const rect = this.canvas.getBoundingClientRect();
        if (!Number.isFinite(rect.width + rect.height) || rect.width < 2 || rect.height < 2) {
            if (this.status !== 'context-lost')
                this.status = 'waiting-layout';
            return false; // Never allocate/draw a zero-sized backing surface.
        }
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(rect.width * dpr)), height = Math.max(1, Math.round(rect.height * dpr));
        const changed = width !== this.canvas.width || height !== this.canvas.height || dpr !== this.dpr;
        this.width = rect.width;
        this.height = rect.height;
        this.dpr = dpr;
        if (changed) {
            this.canvas.width = width;
            this.canvas.height = height;
            this.fogKey = '';
            this.lastFog = -1;
        }
        if (this.status !== 'context-lost')
            this.status = 'ready';
        if (this.pendingFrame) {
            const ships = this.pendingFrame;
            this.pendingFrame = undefined;
            this.frame(ships);
        }
        return this.status === 'ready';
    }
    recover() {
        // Reset the drawing stack too: a throw between save/restore must not leak a clip.
        this.canvas.width = Math.max(1, this.canvas.width);
        this.status = 'waiting-layout';
        this.reset();
        this.resize();
    }
    toWorld(x, y) { return { x: (x - this.width / 2) / this.view.zoom + this.view.x, y: (y - this.height / 2) / this.view.zoom + this.view.y }; }
    toScreen(x, y) { return { x: (x - this.view.x) * this.view.zoom + this.width / 2, y: (y - this.view.y) * this.view.zoom + this.height / 2 }; }
    frame(ships) {
        if (this.width < 2 || this.height < 2 || this.status !== 'ready') {
            this.pendingFrame = ships;
            return;
        }
        if (!ships.length)
            return;
        const minX = Math.min(...ships.map(s => s.x - s.radius)), maxX = Math.max(...ships.map(s => s.x + s.radius)), minY = Math.min(...ships.map(s => s.y - s.radius)), maxY = Math.max(...ships.map(s => s.y + s.radius));
        this.view.x = (minX + maxX) / 2;
        this.view.y = (minY + maxY) / 2;
        const availableW = Math.max(260, this.width - (this.width > 1500 ? 560 : 100)), availableH = Math.max(220, this.height - 240);
        this.view.zoom = (0, math_1.clamp)(Math.min(availableW / Math.max(750, maxX - minX), availableH / Math.max(450, maxY - minY)), .002, 1.7);
    }
    zoomAt(factor, px = this.width / 2, py = this.height / 2) { const before = this.toWorld(px, py); this.view.zoom = (0, math_1.clamp)(this.view.zoom * factor, .002, 8); const after = this.toWorld(px, py); this.view.x += before.x - after.x; this.view.y += before.y - after.y; }
    background(time) {
        // The distant backdrop is static for a camera position. Reuse pixels, never physics.
        const key = `${this.width}:${this.height}:${this.view.x}:${this.view.y}`;
        if (this.backgroundKey !== key) {
            this.backgroundCanvas.width = Math.max(1, Math.ceil(this.width));
            this.backgroundCanvas.height = Math.max(1, Math.ceil(this.height));
            const target = this.backgroundCanvas.getContext('2d');
            const original = this.ctx;
            try {
                this.ctx = target;
                this.paintBackground(time);
                this.backgroundKey = key;
            }
            finally {
                this.ctx = original;
            }
        }
        this.ctx.drawImage(this.backgroundCanvas, 0, 0, this.width, this.height);
    }
    paintBackground(time) {
        const c = this.ctx, W = this.width, H = this.height;
        c.fillStyle = '#080f1b';
        c.fillRect(0, 0, W, H);
        const haze = c.createRadialGradient(W * .62, H * .45, 20, W * .62, H * .45, W * .7);
        haze.addColorStop(0, '#203344');
        haze.addColorStop(.42, '#121e31');
        haze.addColorStop(1, '#080e19');
        c.fillStyle = haze;
        c.fillRect(0, 0, W, H);
        const violet = c.createRadialGradient(W * .28, H * .7, 0, W * .28, H * .7, W * .48);
        violet.addColorStop(0, '#42324928');
        violet.addColorStop(1, '#42324900');
        c.fillStyle = violet;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 620; i++) {
            const par = .025 + (0, math_1.hash)(i + 73) * .03;
            const x = (((0, math_1.hash)(i * 7 + 1) * W - this.view.x * par) % W + W) % W, y = (((0, math_1.hash)(i * 13 + 2) * H - this.view.y * par) % H + H) % H;
            const b = .15 + (0, math_1.hash)(i + 600) * .55;
            c.fillStyle = `rgba(185,211,228,${b})`;
            const sz = (0, math_1.hash)(i + 190) > .987 ? 1.7 : .5 + (0, math_1.hash)(i + 811) * .55;
            c.fillRect(x, y, sz, sz);
            if (sz > 1.6) {
                c.fillStyle = '#b2d3e321';
                c.fillRect(x - 3, y, 7, .7);
                c.fillRect(x, y - 3, .7, 7);
            }
        }
        // Atmospheric, non-collidable distant world; gameplay terrain is separately simulated.
        const px = W * .7 - this.view.x * .012, py = H * .1 - this.view.y * .012, r = Math.min(220, W * .16);
        c.save();
        c.translate(px, py);
        c.rotate(-.28);
        c.strokeStyle = '#9aabb519';
        c.lineWidth = 13;
        c.beginPath();
        c.ellipse(0, 0, r * 1.8, r * .31, 0, 0, math_1.TAU);
        c.stroke();
        const planet = c.createRadialGradient(-r * .45, -r * .4, 0, 0, 0, r);
        planet.addColorStop(0, '#273a49');
        planet.addColorStop(.45, '#172736');
        planet.addColorStop(.83, '#0b1522');
        planet.addColorStop(1, '#070e18');
        c.fillStyle = planet;
        c.beginPath();
        c.arc(0, 0, r, 0, math_1.TAU);
        c.fill();
        c.strokeStyle = '#80929f13';
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = '#aec0c118';
        c.lineWidth = 7;
        c.beginPath();
        c.ellipse(0, 0, r * 1.8, r * .31, 0, 0, Math.PI);
        c.stroke();
        c.restore();
    }
    reset() { this.cache.clear(); this.contactVisuals.clear(); this.fogKey = ''; this.backgroundKey = ''; this.lastFog = -1; this.lastFogTick = -1; this.lastRenderTime = 0; }
    sensorPolygon(w, s) {
        const range = s.cap.sensors * (0, observation_2.sensorFactor)(w, s), angles = [];
        const blockers = w.terrain.filter(t => t.kind === 'asteroid' && (0, math_1.dist)(s, t) <= range + t.radius);
        for (let i = 0; i < 80; i++)
            angles.push(i / 80 * math_1.TAU);
        for (const t of blockers) {
            if (t.kind !== 'asteroid')
                continue;
            const d = (0, math_1.dist)(s, t);
            if (d > range + t.radius || d < t.radius)
                continue;
            const a = Math.atan2(t.y - s.y, t.x - s.x), spread = Math.asin(Math.min(.99, t.radius * .93 / d));
            for (const edge of [a - spread, a + spread])
                angles.push(edge - .002, edge, edge + .002);
        }
        for (let i = 0; i < angles.length; i++)
            angles[i] = (angles[i] % math_1.TAU + math_1.TAU) % math_1.TAU;
        angles.sort((a, b) => a - b);
        return angles.map(a => {
            const end = { x: s.x + Math.cos(a) * range, y: s.y + Math.sin(a) * range };
            let scale = 1;
            for (const t of blockers) {
                if (t.kind !== 'asteroid')
                    continue;
                const v = (0, math_1.segmentCircle)(s, end, t, t.radius * .93);
                if (v !== null)
                    scale = Math.min(scale, v);
            }
            return { x: s.x + (end.x - s.x) * scale, y: s.y + (end.y - s.y) * scale };
        });
    }
    sensorFog(w, time) {
        if ((0, observation_2.fullView)(w) || this.view.sensorWash === false)
            return;
        const scale = .35, W = Math.ceil(this.width * scale), H = Math.ceil(this.height * scale);
        const signature = `${Math.round(this.view.x / 3)}:${Math.round(this.view.y / 3)}:${this.view.zoom.toFixed(3)}:${W}:${H}`;
        if (w.tick !== this.lastFogTick && time - this.lastFog > .16 || signature !== this.fogKey) {
            this.lastFog = time;
            this.lastFogTick = w.tick;
            this.fogKey = signature;
            if (this.fogCanvas.width !== W)
                this.fogCanvas.width = W;
            if (this.fogCanvas.height !== H)
                this.fogCanvas.height = H;
            const c = this.fogCanvas.getContext('2d');
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, W, H);
            c.fillStyle = 'rgba(2,7,17,.63)';
            c.fillRect(0, 0, W, H);
            c.globalCompositeOperation = 'destination-out';
            for (const s of w.ships) {
                if (!(s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) || !s.parts.length || s.cap.sensors < 1)
                    continue;
                const p = this.toScreen(s.x, s.y), r = s.cap.sensors * (0, observation_2.sensorFactor)(w, s) * this.view.zoom;
                if (p.x + r < 0 || p.y + r < 0 || p.x - r > this.width || p.y - r > this.height)
                    continue;
                c.save();
                c.beginPath();
                this.sensorPolygon(w, s).forEach((v, i) => { const q = this.toScreen(v.x, v.y); if (i)
                    c.lineTo(q.x * scale, q.y * scale);
                else
                    c.moveTo(q.x * scale, q.y * scale); });
                c.closePath();
                c.clip();
                const g = c.createRadialGradient(p.x * scale, p.y * scale, r * .67 * scale, p.x * scale, p.y * scale, r * scale);
                g.addColorStop(0, 'rgba(0,0,0,1)');
                g.addColorStop(.7, 'rgba(0,0,0,.8)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = g;
                const x = Math.max(0, (p.x - r) * scale), y = Math.max(0, (p.y - r) * scale), right = Math.min(W, (p.x + r) * scale), bottom = Math.min(H, (p.y + r) * scale);
                if (right > x && bottom > y)
                    c.fillRect(x, y, right - x, bottom - y);
                c.restore();
            }
        }
        this.ctx.save();
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.drawImage(this.fogCanvas, 0, 0, this.width, this.height);
        this.ctx.restore();
    }
    drawContacts(w, time, z) {
        const c = this.ctx, dt = (0, math_1.clamp)(time - this.lastRenderTime, 0, .1);
        // Iterate remembered REPORTS, not enemy bodies. Unseen death/motion must not erase memory.
        for (const t of w.contacts[0].values()) {
            const d = (0, contact_model_1.contactDisplay)(t, w.time);
            if (d.expiry <= 0)
                continue;
            let v = this.contactVisuals.get(t.id);
            if (!v) {
                v = { seen: -1, born: time, x: t.x, y: t.y, angle: t.bearing, mix: 0, radius: t.radius, hull: [], shields: [], flashes: [] };
                this.contactVisuals.set(t.id, v);
            }
            if (t.seen !== v.seen) {
                v.seen = t.seen;
                if (t.snapshot && t.quality > .34) {
                    const snap = t.snapshot;
                    if (!v.image || v.revision !== t.revision) {
                        const r = Math.ceil(snap.radius + 6), image = document.createElement('canvas'), pixels = Math.min(768, Math.ceil(r * 2));
                        image.width = image.height = pixels;
                        const ctx = image.getContext('2d');
                        ctx.translate(pixels / 2, pixels / 2);
                        ctx.scale(pixels / (r * 2), pixels / (r * 2));
                        // Only geometry copied into this report is used, never a live enemy body.
                        if (snap.organic)
                            (0, organic_renderer_1.tissue)(ctx, snap.tiles);
                        else
                            for (const p of snap.tiles) {
                                ctx.fillStyle = p.kind === 'armor' ? (t.neutral ? '#879597' : t.hull !== 'unknown' && content_1.HULLS[t.hull]?.shape ? '#b8a375' : '#897363') : p.kind === 'structure' ? (t.neutral ? '#394749' : '#403831') : content_1.PARTS[p.kind].color;
                                ctx.globalAlpha = .4 + p.health * .6;
                                const poly = (0, tiles_1.tilePolygon)(p);
                                ctx.beginPath();
                                poly.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
                                ctx.closePath();
                                ctx.fill();
                                ctx.strokeStyle = '#19222bbb';
                                ctx.lineWidth = Math.max(.5, Math.min(p.width, p.height) * .025);
                                ctx.stroke();
                            }
                        ctx.globalAlpha = 1;
                        v.image = image;
                        v.radius = r;
                        v.hull = snap.hull.map(p => ({ ...p }));
                        v.revision = t.revision;
                    }
                    v.shields = snap.shields.slice();
                    v.flashes = [];
                    v.shieldRadius = snap.shieldRadius;
                }
            }
            const blend = 1 - Math.exp(-dt * 10);
            v.x += (t.x - v.x) * blend;
            v.y += (t.y - v.y) * blend;
            v.angle += (0, math_1.normAngle)(t.bearing - v.angle) * blend;
            v.mix += (d.body - v.mix) * (1 - Math.exp(-dt * 5));
            const acquisition = (0, contact_model_1.smooth)(0, .65, time - v.born);
            const x = v.x * (1 - d.stale) + t.x * d.stale, y = v.y * (1 - d.stale) + t.y * d.stale;
            const screen = this.toScreen(x, y), radius = (v.radius + d.uncertainty) * z;
            if (screen.x + radius < 0 || screen.y + radius < 0 || screen.x - radius > this.width || screen.y - radius > this.height)
                continue;
            c.save();
            c.translate(x, y);
            c.rotate(v.angle);
            if (v.image) {
                c.globalAlpha = acquisition * d.expiry * v.mix * (1 - d.stale * .85);
                c.drawImage(v.image, -v.radius, -v.radius, v.radius * 2, v.radius * 2);
            }
            if (t.snapshot?.organic && d.age < .65) {
                c.globalAlpha = acquisition * d.expiry * v.mix;
                (0, organic_renderer_1.pulse)(c, t.snapshot.tiles, w.time, !!t.snapshot.pulse, 1 - d.stale);
            }
            if (d.stale < 1) {
                for (let i = 0; i < 4; i++) {
                    if ((v.shields[i] || 0) < .01)
                        continue;
                    c.globalAlpha = acquisition * d.expiry * v.mix * (1 - d.stale);
                    c.strokeStyle = `rgba(236,162,123,${.12 + v.shields[i] * .15 + (v.flashes[i] || 0) * .6})`;
                    c.lineWidth = ((v.flashes[i] || 0) > .1 ? 2.5 : 1) / z;
                    c.beginPath();
                    c.arc(0, 0, (v.shieldRadius || v.radius * 1.08), i * Math.PI / 2 - Math.PI / 4 + .03, i * Math.PI / 2 + Math.PI / 4 - .03);
                    c.stroke();
                }
            }
            if (d.stale > .05 && v.hull.length) {
                c.globalAlpha = d.expiry * d.stale * .52;
                c.strokeStyle = '#c5a18d';
                c.lineWidth = 1 / z;
                c.setLineDash([3 / z, 5 / z]);
                c.beginPath();
                v.hull.forEach((p, i) => { if (i)
                    c.lineTo(p.x, p.y);
                else
                    c.moveTo(p.x, p.y); });
                c.closePath();
                c.stroke();
                c.setLineDash([]);
            }
            c.restore();
            c.save();
            c.globalAlpha = d.expiry * acquisition;
            const icon = 1 - v.mix * (1 - d.stale * .65);
            c.strokeStyle = t.neutral ? '#a6c3ba' : d.stale > .5 ? '#bb9a87' : RED;
            c.lineWidth = 1 / z;
            if (icon > .02) {
                c.globalAlpha *= icon;
                this.contactIcon(c, { ...t, x, y }, z);
                c.globalAlpha = d.expiry * acquisition;
            }
            if (d.stale > .05 || t.quality < .55) {
                c.globalAlpha *= .2 + d.stale * .45;
                c.setLineDash([3 / z, 5 / z]);
                c.beginPath();
                c.arc(t.x, t.y, t.radius + d.uncertainty, 0, math_1.TAU);
                c.stroke();
                if (d.age > .5) {
                    c.beginPath();
                    c.moveTo(t.x, t.y);
                    c.lineTo(d.forecast.x, d.forecast.y);
                    c.stroke();
                }
                c.setLineDash([]);
                c.globalAlpha = d.expiry * acquisition;
            }
            const priority = this.view.hover === t.id || this.view.selected.size <= 3 && w.ships.some(s => this.view.selected.has(s.id) && s.aim === t.id);
            if (z > .65 || t.radius * z > 43 || priority) {
                c.font = `${9 / z}px ui-monospace,monospace`;
                c.textAlign = 'center';
                c.fillStyle = t.neutral ? '#a6c3ba' : d.stale > .5 ? '#b39b90' : RED;
                c.fillText(t.neutral && t.quality > .34 ? `${t.name.toUpperCase()} · NEUTRAL` : d.age > .5 ? `${t.name.toUpperCase()} · ${d.label}` : t.quality > .65 ? t.name.toUpperCase() : `${d.label} · ${Math.round(d.confidence * 100)}%`, x, y + v.radius + 18 / z);
            }
            c.restore();
        }
        for (const [id] of this.contactVisuals)
            if (!w.contacts[0].has(id))
                this.contactVisuals.delete(id);
    }
    render(w, time) {
        if (!this.resize())
            return;
        this.drawnShips = 0;
        const c = this.ctx;
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.setLineDash([]);
        this.background(time);
        const z = this.view.zoom;
        c.save();
        c.translate(this.width / 2, this.height / 2);
        c.scale(z, z);
        c.translate(-this.view.x, -this.view.y);
        const left = this.view.x - this.width / 2 / z, right = this.view.x + this.width / 2 / z, top = this.view.y - this.height / 2 / z, bottom = this.view.y + this.height / 2 / z;
        const grid = Math.pow(10, Math.floor(Math.log10(150 / z)));
        c.strokeStyle = '#98bfce0b';
        c.lineWidth = 1 / z;
        c.beginPath();
        for (let x = Math.floor(left / grid) * grid; x < right; x += grid) {
            c.moveTo(x, top);
            c.lineTo(x, bottom);
        }
        for (let y = Math.floor(top / grid) * grid; y < bottom; y += grid) {
            c.moveTo(left, y);
            c.lineTo(right, y);
        }
        c.stroke();
        for (const t of w.terrain) {
            if (t.kind === 'nebula') {
                const g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.radius);
                g.addColorStop(0, '#83639732');
                g.addColorStop(.5, '#8065a91e');
                g.addColorStop(1, '#83639700');
                c.fillStyle = g;
                c.beginPath();
                c.arc(t.x, t.y, t.radius, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#b89cdd25';
                c.setLineDash([8 / z, 16 / z]);
                c.lineWidth = 1 / z;
                c.stroke();
                c.setLineDash([]);
                if (z > .22) {
                    c.font = `${9 / z}px ui-monospace,monospace`;
                    c.fillStyle = '#b89dcf75';
                    c.textAlign = 'center';
                    c.fillText('SENSOR INTERFERENCE', t.x, t.y + t.radius * .6);
                }
            }
            else {
                if ((t.hp ?? 1) <= 0)
                    continue;
                c.save();
                // Cull offscreen rocks before creating gradients. Dense outskirts need not tax close combat.
                const screen = { x: (t.x - this.view.x) * z + this.width / 2, y: (t.y - this.view.y) * z + this.height / 2 };
                if (screen.x + t.radius * z < 0 || screen.x - t.radius * z > this.width || screen.y + t.radius * z < 0 || screen.y - t.radius * z > this.height) {
                    c.restore();
                    continue;
                }
                c.translate(t.x, t.y);
                c.rotate(t.angle || 0);
                const g = c.createRadialGradient(-t.radius * .4, -t.radius * .5, 0, 0, 0, t.radius);
                g.addColorStop(0, '#495059');
                g.addColorStop(1, '#171e29');
                c.fillStyle = g;
                c.strokeStyle = '#87918e55';
                c.lineWidth = 1 / z;
                c.beginPath();
                for (let i = 0; i < 12; i++) {
                    const a = i / 12 * math_1.TAU, r = t.radius * (.88 + (0, math_1.hash)(t.seed + i) * .12);
                    if (!i)
                        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                    else
                        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                }
                c.closePath();
                c.fill();
                c.stroke();
                for (let i = 0; i < 7; i++) {
                    const px = ((0, math_1.hash)(i + t.seed + 4) - .5) * t.radius * 1.15, py = ((0, math_1.hash)(i + t.seed + 9) - .5) * t.radius * 1.1, r = t.radius * (.04 + (0, math_1.hash)(i + t.seed + 33) * .1);
                    c.fillStyle = '#101b266b';
                    c.beginPath();
                    c.ellipse(px, py, r, r * .7, .2, 0, math_1.TAU);
                    c.fill();
                }
                (0, outskirts_1.drawFissures)(c, t, z);
                c.restore();
            }
        }
        this.sensorFog(w, time);
        (0, outskirts_1.drawDrift)(c, w, z, left, top, right, bottom);
        if (w.chart) {
            c.save();
            for (const st of w.chart.structures) {
                if (st.x + st.radius < left || st.x - st.radius > right || st.y + st.radius < top || st.y - st.radius > bottom)
                    continue;
                c.save();
                c.translate(st.x, st.y);
                c.rotate(st.angle);
                c.beginPath();
                for (const wall of st.walls)
                    c.rect(wall.x - wall.width / 2, wall.y - wall.height / 2, wall.width, wall.height);
                c.fillStyle = '#76909725';
                c.fill();
                c.strokeStyle = '#829ba333';
                c.lineWidth = .65 / z;
                c.stroke();
                c.restore();
            }
            c.font = `${10 / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.fillStyle = '#a7b6b47a';
            for (const label of w.chart.labels)
                c.fillText(label.text, label.point.x, label.point.y);
            // Traffic beacons mark the navigable centerline, not an invisible collision boundary.
            c.strokeStyle = '#9fbba321';
            c.lineWidth = 1 / z;
            c.setLineDash([4 / z, 18 / z]);
            for (const n of w.chart.nodes) {
                c.beginPath();
                c.arc(n.x, n.y, 45, 0, math_1.TAU);
                c.stroke();
            }
            c.restore();
        }
        if (w.objective) {
            const o = w.objective;
            c.save();
            c.strokeStyle = o.outcome === 'failure' ? '#ee9b82' : '#d9c28a';
            c.fillStyle = '#d9c28a08';
            c.lineWidth = 1.4 / z;
            c.setLineDash([10 / z, 8 / z]);
            c.beginPath();
            c.arc(o.point.x, o.point.y, o.radius, 0, math_1.TAU);
            c.fill();
            c.stroke();
            c.setLineDash([]);
            c.fillStyle = '#ecd7a6';
            c.font = `${10 / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.fillText(o.kind === 'rendezvous' ? 'CONVOY BEACON' : o.kind === 'extract' ? 'EXTRACTION BEACON' : o.kind === 'survival' ? 'LASTLIGHT CORE' : o.kind === 'reactor' ? 'CONTAINMENT CORE' : 'CONTROL RELAY', o.point.x, o.point.y - o.radius - 18 / z);
            c.beginPath();
            c.moveTo(o.point.x - 12 / z, o.point.y);
            c.lineTo(o.point.x + 12 / z, o.point.y);
            c.moveTo(o.point.x, o.point.y - 12 / z);
            c.lineTo(o.point.x, o.point.y + 12 / z);
            c.stroke();
            c.restore();
        }
        // Desired motion still belongs to the previous tick until the captain replans.
        if (!w.paused && (this.view.traces || this.view.selected.size)) {
            for (const s of w.ships) {
                if (s.team !== 0 || !this.view.selected.has(s.id) && !this.view.traces)
                    continue;
                if (!s.parts.length)
                    continue;
                c.lineWidth = 1 / z;
                c.setLineDash([4 / z, 6 / z]);
                c.strokeStyle = this.view.selected.has(s.id) ? '#d5b27880' : '#75adbc25';
                c.beginPath();
                c.moveTo(s.x, s.y);
                c.lineTo(s.desired.x, s.desired.y);
                c.stroke();
                c.setLineDash([]);
                c.strokeStyle = '#d5b27877';
                c.beginPath();
                c.arc(s.desired.x, s.desired.y, 6 / z, 0, math_1.TAU);
                c.stroke();
                if (s.pushPlan && this.view.selected.has(s.id)) {
                    const plan = s.pushPlan, report = (0, observation_1.contactsForShip)(w, s).find(t => t.id === plan.wreck && w.time - t.seen < 1);
                    if (report) {
                        c.save();
                        c.lineWidth = 1.5 / z;
                        c.strokeStyle = '#dfc28999';
                        c.setLineDash([10 / z, 8 / z]);
                        c.beginPath();
                        c.moveTo(report.x, report.y);
                        c.lineTo(plan.goal.x, plan.goal.y);
                        c.stroke();
                        c.setLineDash([]);
                        c.beginPath();
                        c.arc(plan.goal.x, plan.goal.y, 8 / z, 0, math_1.TAU);
                        c.stroke();
                        c.font = `${10 / z}px ui-monospace,monospace`;
                        c.fillStyle = '#dec48f';
                        c.textAlign = 'left';
                        c.fillText(`${plan.phase.toUpperCase()} · ${Math.round(plan.plannedSpeed || 0)} m/s release`, report.x + 20 / z, report.y - (report.radius || 50) - 20 / z);
                        c.restore();
                    }
                }
                if (s.assault && this.view.selected.has(s.id)) {
                    const a = s.assault, contact = (0, observation_1.contactsForShip)(w, s).find(t => t.id === a.target && w.time - t.seen < 2);
                    if (contact) {
                        c.save();
                        c.strokeStyle = '#77cedb99';
                        c.lineWidth = 1.5 / z;
                        c.setLineDash([8 / z, 5 / z]);
                        c.beginPath();
                        a.path.forEach((p, i) => { const q = (0, assault_navigation_1.toObservedWorld)(p, contact); if (i)
                            c.lineTo(q.x, q.y);
                        else
                            c.moveTo(q.x, q.y); });
                        c.stroke();
                        const q = (0, assault_navigation_1.toObservedWorld)(a.aim, contact);
                        c.setLineDash([]);
                        c.strokeStyle = '#e2b672';
                        c.beginPath();
                        c.arc(q.x, q.y, 9 / z, 0, math_1.TAU);
                        c.stroke();
                        c.restore();
                    }
                }
            }
        }
        if (this.view.internals && this.view.selected.size === 1) {
            const s = w.ships.find(s => this.view.selected.has(s.id));
            if (s) {
                c.strokeStyle = '#719dab33';
                c.lineWidth = 1 / z;
                c.setLineDash([7 / z, 8 / z]);
                c.beginPath();
                c.arc(s.x, s.y, (0, simulation_1.weaponRange)(s), 0, math_1.TAU);
                c.stroke();
                c.strokeStyle = '#a798cb30';
                c.beginPath();
                c.arc(s.x, s.y, s.cap.sensors, 0, math_1.TAU);
                c.stroke();
                c.setLineDash([]);
                for (const side of [-1, 1]) {
                    const guns = s.parts.filter(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind) && Math.sign(p.mountHeading || 0) === side);
                    if (!guns.length || s.initial.batteryLayout !== 'broadside')
                        continue;
                    const gun = guns[0], r = (0, fire_control_1.mountStats)(gun).range, heading = s.angle + (gun.mountHeading || 0), arc = (0, fire_control_1.mountStats)(gun).arc;
                    c.strokeStyle = '#d9b88448';
                    c.beginPath();
                    c.moveTo(s.x, s.y);
                    c.arc(s.x, s.y, r, heading - arc, heading + arc);
                    c.closePath();
                    c.stroke();
                }
            }
        }
        for (const s of w.ships) {
            if (!s.parts.length || (s.team !== 0 || s.neutral) && !(0, observation_2.fullView)(w) || s.x + s.radius < left || s.x - s.radius > right || s.y + s.radius < top || s.y - s.radius > bottom)
                continue;
            this.drawVessel(c, s, z, this.view.internals && (s.team === 0 || (0, observation_2.fullView)(w)), this.view.selected.has(s.id), time, (s.boostUntil ?? 0) > w.tick);
            for (const part of s.staticParts?.modules || s.parts)
                if (part.hp > 0 && part.fireWarmup && w.time - part.fireWarmup.lastValid < .09) {
                    const p = (0, math_1.rotate)(part.x, part.y, s.angle), fraction = (0, math_1.clamp)(part.fireWarmup.progress / ((0, content_1.isWeapon)(part.kind) ? content_1.WEAPONS[part.kind].windup || 1 : 1), 0, 1);
                    c.save();
                    c.strokeStyle = (0, content_1.isWeapon)(part.kind) ? content_1.WEAPONS[part.kind].color : '#c6f1ff';
                    c.lineWidth = 1.5 / z;
                    c.beginPath();
                    c.arc(s.x + p.x, s.y + p.y, Math.max(4 / z, (s.cellSize || 7) * .7), -Math.PI / 2, -Math.PI / 2 + math_1.TAU * fraction);
                    c.stroke();
                    c.restore();
                }
        }
        if (!(0, observation_2.fullView)(w))
            this.drawContacts(w, time, z);
        for (const p of w.projectiles) {
            if (p.x < left || p.x > right || p.y < top || p.y > bottom)
                continue;
            if (!(0, observation_2.fullView)(w) && p.team !== 0 && !w.ships.some(s => (s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) && (0, math_1.dist)(s, p) < s.cap.sensors * (0, observation_2.sensorFactor)(w, s) * (0, observation_2.sensorFactor)(w, p) && !(0, observation_2.obscured)(w, s, p)))
                continue;
            if (p.salvo) {
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.scale(1 / z, 1 / z);
                const length = Math.min(94, 24 + Math.hypot(p.vx, p.vy) * z * .04);
                const flare = c.createLinearGradient(-length, 0, 0, 0);
                flare.addColorStop(0, '#ff904400');
                flare.addColorStop(.7, '#ff9e42a8');
                flare.addColorStop(1, '#fff3cb');
                c.fillStyle = flare;
                c.beginPath();
                c.moveTo(-length, 0);
                c.lineTo(-4, -3);
                c.lineTo(3, 0);
                c.lineTo(-4, 3);
                c.fill();
                c.fillStyle = '#fffce8';
                c.fillRect(-11, -1, 14, 2);
                c.restore();
            }
            else if ((0, content_1.isGuided)(p.kind)) {
                c.strokeStyle = p.team === 0 ? (content_1.WEAPONS[p.kind].pattern ? content_1.WEAPONS[p.kind].color : '#e2c38a70') : '#e68b6c90';
                c.lineWidth = 1.4 / z;
                c.beginPath();
                p.trail.forEach((t, i) => {
                    if (!i)
                        c.moveTo(t.x, t.y);
                    else
                        c.lineTo(t.x, t.y);
                });
                c.lineTo(p.x, p.y);
                c.stroke();
                c.fillStyle = p.team === 0 ? '#fff1c9' : '#ffd4b5';
                c.beginPath();
                c.arc(p.x, p.y, (p.kind === 'torpedo' ? 3.5 : 2) / z, 0, math_1.TAU);
                c.fill();
            }
            else if (content_1.WEAPONS[p.kind].splashShare) {
                const r = (2.8 + Math.min(2, Math.sqrt(p.caliber || 1))) / z;
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.fillStyle = content_1.WEAPONS[p.kind].color;
                c.beginPath();
                c.moveTo(-r * 5, 0);
                c.lineTo(0, -r * .72);
                c.lineTo(r, 0);
                c.lineTo(0, r * .72);
                c.fill();
                c.fillStyle = '#fff5d6';
                c.fillRect(-r * .6, -r * .35, r, r * .7);
                c.restore();
            }
            else if (content_1.WEAPONS[p.kind].pattern && content_1.WEAPONS[p.kind].shieldDisruption) {
                // A short fork of light makes suppression fire legible beside long kinetic tracers.
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.scale(1 / z, 1 / z);
                c.strokeStyle = content_1.WEAPONS[p.kind].color;
                c.lineWidth = 1.6;
                c.beginPath();
                c.moveTo(-14, 0);
                c.lineTo(-8, -2);
                c.lineTo(-6, 1.5);
                c.lineTo(0, 0);
                c.stroke();
                c.fillStyle = '#eef5ff';
                c.fillRect(-1, -1, 2, 2);
                c.restore();
            }
            else if (p.kind === 'bomb') {
                const r = (2.3 + Math.min(2, Math.sqrt(p.caliber || 1)) * .5) / z;
                c.fillStyle = '#ffb471';
                c.beginPath();
                c.arc(p.x, p.y, r, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#fff1c5';
                c.lineWidth = .7 / z;
                c.stroke();
            }
            else if (p.kind === 'plasma' || p.kind === 'ion') {
                const r = (2.2 + Math.sqrt(p.caliber || 1) * .8) / z;
                c.fillStyle = '#bf82ff38';
                c.beginPath();
                c.arc(p.x, p.y, r * 2, 0, math_1.TAU);
                c.fill();
                c.fillStyle = content_1.WEAPONS[p.kind].color;
                c.beginPath();
                c.arc(p.x, p.y, r * .55, 0, math_1.TAU);
                c.fill();
                c.fillStyle = '#f1e3ff';
                c.fillRect(p.x - 1 / z, p.y - 1 / z, 2 / z, 2 / z);
            }
            else {
                const v = (0, math_1.rotate)((9 + Math.sqrt(p.caliber || 1) * 6) / z, 0, Math.atan2(p.vy, p.vx));
                c.lineWidth = (1 + Math.min(2.4, Math.sqrt(p.caliber || 1) * .35)) / z;
                c.strokeStyle = p.team === 0 ? content_1.WEAPONS[p.kind].color : '#ffad7e';
                c.beginPath();
                c.moveTo(p.x - v.x, p.y - v.y);
                c.lineTo(p.x, p.y);
                c.stroke();
                c.fillStyle = '#edfaff';
                c.fillRect(p.x - 1 / z, p.y - 1 / z, 2 / z, 2 / z);
            }
        }
        for (const e of w.effects) {
            if (e.x + e.size < left || e.x - e.size > right || e.y + e.size < top || e.y - e.size > bottom)
                continue;
            if (!(0, observation_2.fullView)(w) && !w.ships.some(s => (s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) && (0, math_1.dist)(s, e) < Math.max(s.cap.sensors, 180) * (0, observation_2.sensorFactor)(w, s) * (0, observation_2.sensorFactor)(w, e) && !(0, observation_2.obscured)(w, s, e)))
                continue;
            const a = (0, math_1.clamp)(e.life / e.maxLife, 0, 1);
            c.save();
            c.globalAlpha = a;
            if (e.kind === 'repair' && e.to) {
                c.strokeStyle = '#8af0c1';
                c.lineWidth = 1.7 / z;
                c.setLineDash([7 / z, 4 / z]);
                c.lineDashOffset = -w.time * 22 / z;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.setLineDash([]);
                c.beginPath();
                c.arc(e.to.x, e.to.y, 5 / z, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'grapple' && e.to) {
                c.strokeStyle = '#e6ce91';
                c.lineWidth = 2.2 / z;
                c.shadowColor = '#dcb55c';
                c.shadowBlur = 5;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.shadowBlur = 0;
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(e.to.x, e.to.y, 6 / z, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'bite' && e.to) {
                const dx = e.to.x - e.x, dy = e.to.y - e.y, angle = Math.atan2(dy, dx), reach = Math.hypot(dx, dy), spread = (.12 + .38 * a);
                c.strokeStyle = '#ecedb7';
                c.lineWidth = Math.max(1.5 / z, e.size * .22);
                c.lineCap = 'round';
                for (const side of [-1, 1]) {
                    c.beginPath();
                    c.moveTo(e.x, e.y);
                    c.quadraticCurveTo(e.x + dx * .55 - Math.sin(angle) * reach * spread * side, e.y + dy * .55 + Math.cos(angle) * reach * spread * side, e.to.x, e.to.y);
                    c.stroke();
                }
            }
            else if (e.kind === 'blood') {
                c.fillStyle = '#c483a0';
                c.globalAlpha = a * .7;
                c.beginPath();
                c.ellipse(e.x, e.y, e.size * (1.2 - a * .4), e.size * .55, e.angle || 0, 0, math_1.TAU);
                c.fill();
            }
            else if (e.kind === 'beam' && e.to) {
                c.strokeStyle = e.weapon ? content_1.WEAPONS[e.weapon].color : e.team === 0 ? '#74e4e3' : '#ffb289';
                c.lineWidth = e.size / z;
                c.shadowColor = c.strokeStyle;
                c.shadowBlur = 8;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.shadowBlur = 0;
                c.strokeStyle = '#eefbff';
                c.lineWidth = .6 / z;
                c.stroke();
            }
            else if (e.kind === 'launch' || e.kind === 'ion') {
                c.strokeStyle = e.kind === 'launch' ? '#9ff4db' : '#d3a6ff';
                c.lineWidth = 1.6 / z;
                c.beginPath();
                c.arc(e.x, e.y, e.size * (1.1 - a * .7), 0, math_1.TAU);
                c.stroke();
                if (e.kind === 'launch') {
                    c.beginPath();
                    c.moveTo(e.x, e.y);
                    c.lineTo(e.x + Math.cos(e.angle || 0) * e.size, e.y + Math.sin(e.angle || 0) * e.size);
                    c.stroke();
                }
            }
            else if (e.kind === 'muzzle') {
                c.translate(e.x, e.y);
                c.rotate(e.angle || 0);
                const r = Math.max(2 / z, e.size * a);
                c.fillStyle = '#fff0c4';
                c.beginPath();
                c.moveTo(-r * .2, -r * .22);
                c.lineTo(r, 0);
                c.lineTo(-r * .2, r * .22);
                c.closePath();
                c.fill();
                c.strokeStyle = '#f5bc7a70';
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(0, 0, r * .6, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'impact') {
                c.translate(e.x, e.y);
                c.rotate(e.angle || 0);
                const r = e.size * (.25 + (1 - a) * 1.1);
                c.strokeStyle = '#ffbd82';
                c.lineWidth = (1 + a * 3) / z;
                c.beginPath();
                c.ellipse(0, 0, r * .38, r, 0, 0, math_1.TAU);
                c.stroke();
                c.fillStyle = '#fff0c5';
                c.globalAlpha *= Math.max(0, (a - .45) / .55);
                c.beginPath();
                c.ellipse(0, 0, Math.max(2, r * .1), r * .8, 0, 0, math_1.TAU);
                c.fill();
                c.globalAlpha = a;
                c.font = `${10 / z}px ui-monospace,monospace`;
                c.fillStyle = '#ffd3a2';
                c.textAlign = 'center';
                c.rotate(-(e.angle || 0));
            }
            else if (e.kind === 'flak') {
                c.strokeStyle = '#ffde9b';
                c.lineWidth = 1.5 / z;
                c.setLineDash([3 / z, 4 / z]);
                c.beginPath();
                c.arc(e.x, e.y, e.size * (1 - a * .7), 0, math_1.TAU);
                c.stroke();
                c.setLineDash([]);
            }
            else if (e.kind === 'repair') {
                c.strokeStyle = '#91e7b9';
                c.lineWidth = 1.6 / z;
                c.beginPath();
                c.moveTo(e.x - 5 / z, e.y);
                c.lineTo(e.x + 5 / z, e.y);
                c.moveTo(e.x, e.y - 5 / z);
                c.lineTo(e.x, e.y + 5 / z);
                c.stroke();
            }
            else if (e.kind === 'blast' || e.kind === 'breach') {
                const r = e.size * (.2 + (1 - a) * 1.4);
                const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
                g.addColorStop(0, '#fff4d1');
                g.addColorStop(.17, '#ffb067d0');
                g.addColorStop(.48, '#f06b2f80');
                g.addColorStop(1, '#b7492600');
                c.fillStyle = g;
                c.beginPath();
                c.arc(e.x, e.y, r, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#c8d9e335';
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(e.x, e.y, r * 1.5, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'debris') {
                c.translate(e.x, e.y);
                c.rotate((e.angle || 0) + (1 - a) * 2);
                c.fillStyle = '#78828b';
                c.fillRect(-e.size / 2, -e.size / 2, e.size, e.size * .6);
            }
            else {
                c.strokeStyle = '#ffd08e';
                c.lineWidth = 1 / z;
                for (let i = 0; i < 5; i++) {
                    const angle = i * 1.26 + e.x;
                    const r = e.size * (1 - a);
                    c.beginPath();
                    c.moveTo(e.x + Math.cos(angle) * r * .4, e.y + Math.sin(angle) * r * .4);
                    c.lineTo(e.x + Math.cos(angle) * r, e.y + Math.sin(angle) * r);
                    c.stroke();
                }
            }
            c.restore();
        }
        c.restore();
        if (w.paused && !w.ended) {
            const plans = (0, order_preview_1.orderPreviews)(w);
            if (plans.length)
                (0, order_preview_1.drawOrderPreviews)(c, plans, this.view.selected, (x, y) => this.toScreen(x, y), z, this.width, this.height);
        }
        const hero = this.view.hero && w.ships.find(s => s.id === this.view.hero);
        const impacted = !w.ended && w.ships.find(s => this.view.selected.has(s.id) && s.lastImpact && w.time - s.lastImpact.time < .6);
        if (impacted && this.view.reducedMotion !== true) {
            const age = w.time - impacted.lastImpact.time;
            c.strokeStyle = `rgba(241,151,92,${(1 - age / .6) * .42})`;
            c.lineWidth = 5;
            c.strokeRect(2, 2, this.width - 4, this.height - 4);
        }
        const meters = Math.pow(10, Math.floor(Math.log10(120 / z))), pixels = meters * z;
        c.strokeStyle = '#9baebc99';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(this.width / 2 - pixels / 2, 34);
        c.lineTo(this.width / 2 + pixels / 2, 34);
        c.stroke();
        c.fillStyle = '#93a9b9';
        c.textAlign = 'center';
        c.font = '10px ui-monospace,monospace';
        c.fillText(meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, this.width / 2, 27);
        this.lastRenderTime = time;
        this.renderedFrames++;
        if (this.view.drag) {
            const { a, b } = this.view.drag;
            c.fillStyle = '#88d9db0b';
            c.strokeStyle = '#a4dfe399';
            c.lineWidth = 1;
            c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
            c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
        }
        if (this.view.pending && this.view.pending !== 'ram') {
            c.fillStyle = '#e4c489';
            c.font = '11px ui-monospace,monospace';
            c.textAlign = 'center';
            c.fillText(`${this.view.pending.toUpperCase()} · CLICK ${this.view.pending === 'escort' ? 'A FRIENDLY SHIP' : 'DESTINATION / CONTACT'} · ESC TO CANCEL`, this.width / 2, this.height - 138);
        }
    }
    ghost(c, t, time, z) { c.save(); c.globalAlpha = (0, math_1.clamp)(1 - (time - t.seen) / 12, 0, .5); c.strokeStyle = RED; c.setLineDash([2 / z, 4 / z]); c.lineWidth = 1 / z; c.beginPath(); c.arc(t.x, t.y, (t.radius + 20 + (time - t.seen) * 8), 0, math_1.TAU); c.stroke(); c.setLineDash([]); c.font = `${8 / z}px ui-monospace,monospace`; c.fillStyle = RED; c.textAlign = 'center'; c.fillText('LAST CONTACT', t.x, t.y); c.restore(); }
    contactIcon(c, t, z) { c.strokeStyle = t.neutral ? '#a2afb8' : RED; c.lineWidth = 1 / z; c.beginPath(); c.moveTo(t.x, t.y - 7 / z); c.lineTo(t.x + 6 / z, t.y); c.lineTo(t.x, t.y + 7 / z); c.lineTo(t.x - 6 / z, t.y); c.closePath(); c.stroke(); }
    drawVessel(c, s, z, internals, selected, time, boosting = false) {
        this.drawnShips++;
        const color = s.neutral ? '#a2afb8' : s.team === 0 ? BLUE : RED;
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.angle);
        const organic = (0, organic_renderer_1.living)(s);
        if (s.cap.acceleration > 0) {
            for (const p of s.parts) {
                if (p.kind !== 'engine' || p.hp <= 0 || p.supplied < .03)
                    continue;
                const len = (2 + (boosting ? 115 : 28) * p.supplied * (boosting ? 1 : s.throttle)) * Math.sqrt((s.cellSize || math_1.CELL) / math_1.CELL) * (1 + .14 * Math.sin(time * 36 + p.id));
                const g = c.createLinearGradient(p.x, p.y, p.x - len, p.y);
                g.addColorStop(0, boosting ? '#ffffff' : organic ? '#c4e5b3' : s.team === 0 ? '#bdfff0' : '#ffd7a8');
                g.addColorStop(.25, organic ? '#a7c39699' : s.team === 0 ? '#5bc9e9cc' : '#eb874dcc');
                g.addColorStop(1, organic ? '#a7c39600' : s.team === 0 ? '#378cba00' : '#d3432400');
                c.fillStyle = g;
                c.beginPath();
                c.moveTo(p.x + 1, p.y - (0, tiles_1.tileHeight)(p) * .35);
                c.lineTo(p.x - len, p.y);
                c.lineTo(p.x + 1, p.y + (0, tiles_1.tileHeight)(p) * .35);
                c.fill();
            }
        }
        if (!organic && s.team === 0 && s.controlForce && z > .35) {
            const force = s.controlForce;
            c.fillStyle = '#9dedf0b0';
            const jet = (x, y, dx, dy, f) => {
                if (f < .08)
                    return;
                const len = 3 + f * 14;
                c.beginPath();
                c.moveTo(x - dy * 2, y + dx * 2);
                c.lineTo(x + dx * len, y + dy * len);
                c.lineTo(x + dy * 2, y - dx * 2);
                c.closePath();
                c.fill();
            };
            if (force.x < -.08) {
                const front = Math.max(...s.collisionHull.map(p => p.x));
                jet(front, 0, 1, 0, -force.x);
            }
            if (Math.abs(force.y) > .08) {
                const sign = Math.sign(force.y), edge = s.collisionHull.reduce((a, b) => sign * b.y < sign * a.y ? b : a, s.collisionHull[0] || { x: 0, y: 0 });
                jet(edge.x, edge.y, 0, -sign, Math.abs(force.y));
            }
        }
        if (s.radius * z < 9) {
            c.fillStyle = color;
            c.beginPath();
            c.moveTo(7 / z, 0);
            c.lineTo(-4 / z, -3 / z);
            c.lineTo(-2 / z, 0);
            c.lineTo(-4 / z, 3 / z);
            c.closePath();
            c.fill();
        }
        else if (z > .7 && s.parts.length < 1300) {
            this.parts(c, s, internals);
        }
        else {
            const cacheKey = `${s.id}:${internals ? 1 : 0}`;
            let cache = this.cache.get(cacheKey);
            const visualRevision = s.revision * 2 + Number((s.cap.controlledFraction || 0) > 0);
            const materialRevision = s.materialRevision ?? s.revision, control = Number((s.cap.controlledFraction || 0) > 0);
            // Cosmetic health changes may coalesce; real missing material/control must
            // invalidate immediately. Repair should not repaint an entire hull every tick.
            const cosmeticDue = cache && cache.revision !== visualRevision && (time - cache.refreshed >= .15 || time < cache.refreshed);
            if (!cache || cache.materialRevision !== materialRevision || cache.control !== control || cosmeticDue) {
                const r = Math.ceil(s.radius + 5), image = document.createElement('canvas');
                image.width = image.height = Math.min(768, r * 2);
                const ctx = image.getContext('2d');
                ctx.translate(image.width / 2, image.height / 2);
                ctx.scale(image.width / (r * 2), image.height / (r * 2));
                this.parts(ctx, s, internals);
                cache = { revision: visualRevision, materialRevision, control, refreshed: time, image, radius: r };
                this.cache.set(cacheKey, cache);
                if (this.cache.size > 200)
                    this.cache.delete(this.cache.keys().next().value);
            }
            c.drawImage(cache.image, -cache.radius, -cache.radius, cache.radius * 2, cache.radius * 2);
        }
        if (organic && s.radius * z >= 9) {
            (0, organic_renderer_1.pulse)(c, s.staticParts?.modules || s.parts, time, (s.cap.controlledFraction || 0) > 0, s.regeneration?.active ? 1.8 : 1);
            (0, organic_renderer_1.budding)(c, s, time);
        }
        if (!organic && (s.cellSize || 7) * z > 1.1) {
            c.lineCap = 'round';
            for (const p of s.staticParts?.modules || s.parts) {
                if (p.hp <= 0 || !(0, content_1.isWeapon)(p.kind))
                    continue;
                const a = p.aimHeading ?? p.mountHeading ?? 0, len = (s.cellSize || 7) * (p.primary ? .8 : .45);
                c.strokeStyle = p.connected ? (p.cooldown < .1 ? '#e4ddba' : '#a4c1cb') : '#596572';
                c.lineWidth = Math.max(.6 / z, (s.cellSize || 7) * .13);
                c.beginPath();
                c.moveTo(p.x, p.y);
                c.lineTo(p.x + Math.cos(a) * len, p.y + Math.sin(a) * len);
                c.stroke();
            }
            c.lineCap = 'butt';
        }
        for (let i = 0; i < 4; i++) {
            if (s.shields[i] < 1)
                continue;
            const ratio = s.shields[i] / Math.max(1, s.cap.shieldMax[i]);
            c.strokeStyle = s.flash[i] > .01 ? (s.team === 0 ? `rgba(154,237,255,${.5 + s.flash[i] * .5})` : `rgba(255,191,140,${.5 + s.flash[i] * .5})`) : (s.team === 0 ? `rgba(95,177,226,${.07 + ratio * .14})` : `rgba(218,146,112,${.07 + ratio * .12})`);
            c.lineWidth = (s.flash[i] > .01 ? 3 : 1) / z;
            c.beginPath();
            c.arc(0, 0, (s.cap.shieldRadius || s.radius * 1.08), i * Math.PI / 2 - Math.PI / 4 + .03, i * Math.PI / 2 + Math.PI / 4 - .03);
            c.stroke();
        }
        c.restore();
        if (selected || this.view.hover === s.id) {
            const r = s.radius + 10 / z;
            c.strokeStyle = selected ? GOLD : color;
            c.lineWidth = 1 / z;
            const b = 10 / z;
            c.beginPath();
            for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                c.moveTo(s.x + dx * r, s.y + dy * (r - b));
                c.lineTo(s.x + dx * r, s.y + dy * r);
                c.lineTo(s.x + dx * (r - b), s.y + dy * r);
            }
            c.stroke();
        }
        if (selected || s.radius * z > 55) {
            c.fillStyle = selected ? GOLD : color;
            c.font = `${(selected ? 10 : 9) / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.globalAlpha = selected ? 1 : .75;
            c.fillText(s.name.toUpperCase(), s.x, s.y + s.radius + 18 / z);
            c.globalAlpha = 1;
            const width = (0, math_1.clamp)(s.radius * z * 1.4, 28, 74) / z;
            c.fillStyle = '#1a2d36';
            c.fillRect(s.x - width / 2, s.y + s.radius + 23 / z, width, 2 / z);
            c.fillStyle = color;
            c.fillRect(s.x - width / 2, s.y + s.radius + 23 / z, width * (0, math_1.clamp)(s.cap.integrity, 0, 1), 2 / z);
        }
    }
    parts(c, s, internals) {
        if ((0, organic_renderer_1.living)(s)) {
            (0, organic_renderer_1.tissue)(c, s.parts, internals);
            return;
        }
        const team = s.team === 0, baseAlpha = c.globalAlpha, u = s.cellSize || math_1.CELL, alien = !!content_1.HULLS[s.hull].shape;
        for (const p of s.parts) {
            if (p.hp <= 0)
                continue;
            const health = p.hp / p.maxHp, w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), pad = Math.min(w, h) * .05;
            let color = p.kind === 'armor' ? (p.material === 'ceramic' ? '#999793' : p.material === 'ablative' ? '#967b63' : team ? '#74848f' : '#8f7968') : team ? '#30414d' : '#4e4139';
            if (p.kind === 'structure')
                color = team ? '#273944' : '#403930';
            if (alien)
                color = p.kind === 'armor' ? (p.material === 'ceramic' ? '#d4c6a0' : '#b7a06c') : '#454260';
            if (internals || !['armor', 'structure'].includes(p.kind))
                color = content_1.PARTS[p.kind].color;
            c.fillStyle = color;
            c.globalAlpha = baseAlpha * (.4 + health * .6);
            if (p.shape === 'wedge') {
                const poly = (0, tiles_1.tilePolygon)(p);
                c.beginPath();
                poly.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y));
                c.closePath();
                c.fill();
            }
            else if (p.shape === 'truss') {
                c.strokeStyle = color;
                c.lineWidth = Math.max(.8, u * .11);
                c.strokeRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2);
                c.beginPath();
                c.moveTo(p.x - w / 2 + pad, p.y - h / 2 + pad);
                c.lineTo(p.x + w / 2 - pad, p.y + h / 2 - pad);
                c.moveTo(p.x + w / 2 - pad, p.y - h / 2 + pad);
                c.lineTo(p.x - w / 2 + pad, p.y + h / 2 - pad);
                c.stroke();
            }
            else
                c.fillRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2);
            c.globalAlpha = baseAlpha;
            if (p.kind === 'armor') {
                c.fillStyle = '#e0e8eb27';
                c.fillRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, Math.max(.6, u * .07));
                if ((p.layer || 0) > 0) {
                    c.fillStyle = '#11192155';
                    c.fillRect(p.x - w / 2 + pad, p.y + h / 2 - pad - u * .08, w - pad * 2, u * .08);
                }
                if (health < .7) {
                    c.strokeStyle = '#111921';
                    c.lineWidth = u * .08;
                    c.beginPath();
                    c.moveTo(p.x - u * .2, p.y - h * .22);
                    c.lineTo(p.x + u * .1, p.y);
                    c.lineTo(p.x - u * .1, p.y + h * .27);
                    c.stroke();
                }
            }
            else if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd') {
                c.save();
                c.translate(p.x, p.y);
                c.rotate(p.mountHeading || 0);
                c.fillStyle = p.supplied > .1 ? (team ? '#bfedf1' : '#f1c797') : '#464b50';
                c.fillRect(-u * .1, -u * .08, u * .75, u * .16);
                c.fillStyle = '#1b2831';
                c.fillRect(-u * .19, -u * .21, u * .38, u * .42);
                c.restore();
            }
            else if (p.kind === 'reactor') {
                c.fillStyle = p.connected ? (s.initial.reactorType === 'volatile' ? '#f6958e' : s.initial.reactorType === 'pulse' ? '#b4a3f2' : '#f5d691') : '#3c4449';
                c.beginPath();
                c.arc(p.x, p.y, u * .19, 0, math_1.TAU);
                c.fill();
            }
            else if (p.kind === 'hangar') {
                c.fillStyle = '#101d28';
                c.fillRect(p.x - u * .39, p.y - u * .35, u * .78, u * .70);
                const count = Math.min(4, p.deck?.stock || 0);
                c.fillStyle = p.supplied > .05 ? '#91e9cf' : '#59656d';
                for (let i = 0; i < count; i++)
                    c.fillRect(p.x - u * .28 + i * u * .15, p.y - u * .22, u * .09, u * .44);
            }
            else if (p.kind === 'nanoforge') {
                c.strokeStyle = p.supplied > .03 && p.charge > 0 ? '#91f1c4' : '#555e59';
                c.lineWidth = u * .14;
                c.beginPath();
                c.moveTo(p.x - u * .3, p.y);
                c.lineTo(p.x + u * .3, p.y);
                c.moveTo(p.x, p.y - u * .3);
                c.lineTo(p.x, p.y + u * .3);
                c.stroke();
            }
            else if (p.kind === 'firecontrol') {
                c.strokeStyle = '#a5cbff';
                c.lineWidth = u * .07;
                c.strokeRect(p.x - u * .28, p.y - u * .28, u * .56, u * .56);
                c.beginPath();
                c.arc(p.x, p.y, u * .13, 0, math_1.TAU);
                c.stroke();
            }
            else if (p.kind === 'heatsink') {
                c.fillStyle = '#84d1d3';
                for (let i = -1; i <= 1; i++)
                    c.fillRect(p.x + i * u * .2 - u * .05, p.y - u * .3, u * .1, u * .6);
            }
            else if (p.kind === 'relay') {
                c.strokeStyle = '#e9d79c';
                c.lineWidth = u * .09;
                c.beginPath();
                c.moveTo(p.x, p.y + u * .3);
                c.lineTo(p.x, p.y - u * .3);
                c.moveTo(p.x - u * .3, p.y - u * .2);
                c.lineTo(p.x, p.y - u * .05);
                c.lineTo(p.x + u * .3, p.y - u * .2);
                c.stroke();
            }
            else if (p.kind === 'grapple') {
                c.strokeStyle = p.supplied > .05 ? '#f1d18e' : '#565653';
                c.lineWidth = u * .12;
                c.beginPath();
                c.moveTo(p.x + u * .35, p.y - u * .27);
                c.lineTo(p.x - u * .24, p.y - u * .27);
                c.lineTo(p.x - u * .24, p.y + u * .27);
                c.lineTo(p.x + u * .35, p.y + u * .27);
                c.stroke();
            }
            else if (p.kind === 'resonator') {
                c.strokeStyle = p.supplied > .05 ? '#efcbff' : '#686273';
                c.lineWidth = u * .09;
                c.beginPath();
                c.moveTo(p.x, p.y - u * .37);
                c.lineTo(p.x + u * .25, p.y);
                c.lineTo(p.x, p.y + u * .37);
                c.lineTo(p.x - u * .25, p.y);
                c.closePath();
                c.stroke();
            }
            else if (p.kind === 'capacitor') {
                c.fillStyle = '#aeb0e299';
                c.fillRect(p.x - u * .2, p.y + u * .22 - u * .44 * (0, math_1.clamp)(p.charge / (180 * Math.pow(u / math_1.CELL, 1.25) * (s.initial.reactorType === 'pulse' ? 12 : 1)), 0, 1), u * .4, u * .44 * (0, math_1.clamp)(p.charge / 180, 0, 1));
            }
            else if (p.kind === 'engine') {
                c.fillStyle = team ? '#a8e7f0' : '#efc28c';
                c.fillRect(p.x - u * .5, p.y - u * .28, u * .15, u * .56);
            }
            else if (p.kind === 'sensor' || p.kind === 'scanner' || p.kind === 'anchor') {
                c.strokeStyle = '#d6d7e1';
                c.lineWidth = u * .09;
                c.beginPath();
                c.arc(p.x, p.y, u * .27, 0, math_1.TAU);
                c.stroke();
            }
            if (internals && p.demand > 0 && p.supplied < .02) {
                c.strokeStyle = '#f18876';
                c.lineWidth = u * .08;
                c.beginPath();
                c.moveTo(p.x - u * .27, p.y - u * .27);
                c.lineTo(p.x + u * .27, p.y + u * .27);
                c.moveTo(p.x + u * .27, p.y - u * .27);
                c.lineTo(p.x - u * .27, p.y + u * .27);
                c.stroke();
            }
        }
        if (internals) {
            c.strokeStyle = '#e2bb665c';
            c.lineWidth = u * .08;
            const map = new Map(s.parts.map(p => [p.id, p]));
            for (const p of s.parts) {
                if (p.hp <= 0 || p.kind === 'armor' || p.kind === 'structure')
                    continue;
                for (const id of p.links) {
                    const q = map.get(id);
                    if (q && q.hp > 0 && q.id > p.id) {
                        c.beginPath();
                        c.moveTo(p.x, p.y);
                        c.lineTo(q.x, q.y);
                        c.stroke();
                    }
                }
            }
        }
    }
    preview(canvas, s, internals = true) {
        const rect = canvas.getBoundingClientRect(), W = rect.width || 440, H = rect.height || 220;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const c = canvas.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = '#0a1620';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#263b4744';
        for (let x = 0; x < W; x += 24) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, H);
            c.stroke();
        }
        for (let y = 0; y < H; y += 24) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(W, y);
            c.stroke();
        }
        const maxX = Math.max(...s.parts.map(p => Math.abs(p.x) + (0, tiles_1.tileWidth)(p) / 2)) + 10, maxY = Math.max(...s.parts.map(p => Math.abs(p.y) + (0, tiles_1.tileHeight)(p) / 2)) + 10;
        const scale = Math.min((W - 50) / (2 * maxX), (H - 35) / (2 * maxY), 4);
        c.translate(W / 2, H / 2);
        c.scale(scale, scale);
        this.parts(c, s, internals);
        return { scale, cx: W / 2, cy: H / 2 };
    }
    minimap(canvas, w) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        c.fillStyle = '#0c1723';
        c.fillRect(0, 0, W, H);
        const sc = (0, outskirts_1.overviewScale)(w, W, H);
        const b = w.bounds;
        if (b?.stormRadius) {
            const r = b.stormRadius * sc;
            c.save();
            c.translate(W / 2 + b.center.x * sc, H / 2 + b.center.y * sc);
            c.beginPath();
            c.rect(-W, -H, W * 2, H * 2);
            c.arc(0, 0, r, 0, math_1.TAU, true);
            c.fillStyle = '#9c508944';
            c.fill('evenodd');
            c.beginPath();
            c.arc(0, 0, r, 0, math_1.TAU);
            c.strokeStyle = '#df95db99';
            c.lineWidth = 1;
            c.stroke();
            c.restore();
        }
        c.strokeStyle = '#20343f';
        c.lineWidth = .5;
        for (let x = 0; x < W; x += 26) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, H);
            c.stroke();
        }
        for (const t of w.terrain) {
            c.fillStyle = t.kind === 'asteroid' ? '#53636966' : '#8b70b638';
            c.beginPath();
            c.arc(W / 2 + t.x * sc, H / 2 + t.y * sc, t.radius * sc, 0, math_1.TAU);
            c.fill();
        }
        if (w.chart) {
            c.fillStyle = '#94a8a655';
            for (const st of w.chart.structures) {
                c.save();
                c.translate(W / 2 + st.x * sc, H / 2 + st.y * sc);
                c.rotate(st.angle);
                for (const wall of st.walls)
                    c.fillRect((wall.x - wall.width / 2) * sc, (wall.y - wall.height / 2) * sc, Math.max(.5, wall.width * sc), Math.max(.5, wall.height * sc));
                c.restore();
            }
        }
        for (const s of w.ships) {
            if (!s.parts.length || (s.team !== 0 || s.neutral) && !(0, observation_2.fullView)(w))
                continue;
            c.fillStyle = this.view.selected.has(s.id) ? GOLD : s.neutral ? '#96b1a8' : s.team === 0 ? BLUE : RED;
            const size = s.radius > 95 ? 3 : 2;
            c.fillRect(W / 2 + s.x * sc - size / 2, H / 2 + s.y * sc - size / 2, size, size);
        }
        if (!(0, observation_2.fullView)(w))
            for (const t of w.contacts[0].values()) {
                const d = (0, contact_model_1.contactDisplay)(t, w.time);
                c.globalAlpha = d.expiry * (1 - d.stale * .55);
                c.fillStyle = t.neutral ? '#96b1a8' : RED;
                if (d.stale > .5) {
                    c.strokeStyle = RED;
                    c.strokeRect(W / 2 + t.x * sc - 2, H / 2 + t.y * sc - 2, 4, 4);
                }
                else
                    c.fillRect(W / 2 + t.x * sc - 1, H / 2 + t.y * sc - 1, 2, 2);
                c.globalAlpha = 1;
            }
        c.strokeStyle = '#9eb9c179';
        c.strokeRect(W / 2 + (this.view.x - this.width / this.view.zoom / 2) * sc, H / 2 + (this.view.y - this.height / this.view.zoom / 2) * sc, this.width / this.view.zoom * sc, this.height / this.view.zoom * sc);
    }
}
exports.Renderer = Renderer;

},
"web/tactical-hud":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.combatTarget = combatTarget;
exports.drawPausePlan = drawPausePlan;
exports.drawCampaignStatus = drawCampaignStatus;
const command_deck_1 = require("./command-deck");
const permissions_1 = require("../core/permissions");
const fire_control_1 = require("../core/fire-control");
const observation_1 = require("../core/observation");
const blackwake_1 = require("../core/blackwake");
const order_preview_1 = require("./order-preview");
const dom_1 = require("./dom");
// Explicit targets must come from the ship's reports. Never consult an enemy body.
function combatTarget(w, ship) {
    const aim = (0, permissions_1.winningIntent)(w, ship, 'targeting');
    const previous = (0, permissions_1.winningIntent)(w, ship, 'movement')?.mission;
    const target = previous?.kind === 'escort' || previous?.kind === 'push' ? undefined : previous?.target;
    const reports = (0, observation_1.contactsForShip)(w, ship).filter(c => !c.neutral && w.time - c.seen < 3);
    return (0, fire_control_1.chooseTarget)(ship, reports, aim?.targetPolicy || ship.initial.targetPolicy || 'threat', aim?.target || target || ship.aim)?.id;
}
const cues = {
    orbit: 'Close in and circle, bow toward contact',
    broadside: 'Turn side-on and hold battery range',
    engage: 'Face the contact and hold range',
    ram: 'Intercept the marked ship at full thrust. Both hulls risk damage.',
    escort: 'Screen the marked ship from attackers',
    push: 'Drive the marked wreck toward the destination',
    hold: 'Brake at the marked position',
    move: 'Fly to the marked position',
    flank: 'Approach from the side'
};
function drawPausePlan(app) {
    const w = app.world, selected = app.view.selected;
    const show = w.paused && !app.modalOpen && !app.tour.active?.report;
    (0, dom_1.$)('pause-state').classList.toggle('hidden', !show);
    if (!show)
        return;
    const plans = (0, order_preview_1.orderPreviews)(w);
    const helm = plans.filter(p => selected.has(p.ship.id) && p.kind !== 'target');
    const label = app.view.pending === 'ram' ? 'Ram · choose hostile' : app.view.pending === 'move' ? 'Choose a waypoint' : app.view.pending === 'escort' ? 'Choose a ship to protect' :
        app.view.pending === 'push' ? (app.pushTarget ? 'Choose a destination' : 'Choose a wreck') : undefined;
    const p = helm[0], common = p && helm.every(o => o.kind === p.kind && (o.kind !== 'retreat' || o.label === p.label));
    const caption = common ? `${p.kind === 'retreat' ? (p.label === 'BREAK AWAY' ? 'Break away' : 'Fall back') : p.kind[0].toUpperCase() + p.kind.slice(1)} · ${helm.length} of ${selected.size} selected` :
        p ? `Mixed orders · ${helm.length} of ${selected.size} selected` :
            plans.length ? `${plans.length} fleet order${plans.length === 1 ? '' : 's'} plotted` : 'Select ships and issue orders before resuming';
    const rally = app.tour.active?.plan && w.objective?.kind === 'rendezvous';
    (0, dom_1.$)('pause-plan').textContent = label || (rally ? 'Relay secured · Rally two ships west' : caption);
    (0, dom_1.$)('pause-detail').textContent = !label && rally ? (selected.size < 2 ? 'Shift-click a second ship, then Join convoy' : caption) : !label && common ? (p.kind === 'target' ? 'Fire on the marked target' : p.kind === 'retreat' && p.label === 'BREAK AWAY' ? command_deck_1.orders.break.hint : cues[p.kind] || command_deck_1.orders[p.kind].hint) : '';
    (0, dom_1.$)('clear-plan').classList.toggle('hidden', !p || !!label);
    for (const button of Array.from(document.querySelectorAll('[data-order]'))) {
        const active = app.view.pending || (common ? p.kind : '');
        button.classList.toggle('planned', active === button.dataset.order);
    }
}
function drawCampaignStatus(app) {
    const w = app.world, o = w.objective;
    const active = !!app.tour.active?.plan;
    (0, dom_1.$)('bw-status').classList.toggle('hidden', !active || app.modalOpen || w.ended);
    if (!active || !o || w.ended)
        return;
    const rendezvous = o.kind === 'rendezvous';
    (0, dom_1.$)('bw-clock').textContent = `${rendezvous ? '02 · ESCORT' : o.contested ? '01 · CONTESTED' : '01 · RELAY'}  /  ${(0, dom_1.clock)(Math.max(0, Math.ceil(o.deadline - w.time)))}`;
    (0, dom_1.$)('bw-lead').textContent = (0, blackwake_1.flagshipOperational)(w) ? 'Resolute ready' : 'Resolute disabled';
    const go = (0, dom_1.$)('bw-contest');
    go.textContent = rendezvous ? 'Join convoy ↗' : 'Move to relay ↗';
    go.title = rendezvous ? 'Move selected ships to the convoy beacon' : 'Move selected ships to the relay';
    go.disabled = !app.selected().length;
    const max = rendezvous ? o.required : o.duration;
    const friendly = rendezvous ? o.arrived : o.progress[0], hostile = rendezvous ? 0 : o.progress[1];
    for (const [id, value] of [['bw-blue', friendly], ['bw-red', hostile]]) {
        const bar = (0, dom_1.$)(id);
        bar.max = max;
        bar.value = value;
    }
    (0, dom_1.$)('bw-red').classList.toggle('hidden', rendezvous);
    (0, dom_1.$)('objective-status').textContent = rendezvous ? `CONVOY · ${friendly}/${max} SHIPS IN RING` :
        `CONTROL · YOU ${friendly.toFixed(1)}s / RIVAL ${hostile.toFixed(1)}s · GOAL ${max}s`;
    if (rendezvous)
        (0, dom_1.$)('operation-tip').textContent = 'Rally two powered ships at the western beacon together. The convoy leaves when the timer expires.';
}

},
"web/trials":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Trials = void 0;
exports.trialConfig = trialConfig;
const content_1 = require("../core/content");
const dom_1 = require("./dom");
const courses = {
    ram: 'Ram', engage: 'Engage', orbit: 'Orbit', broadside: 'Broadside',
    fighter: 'Fighter', heavy: 'Heavy', carrier: 'Carrier'
};
const moves = ['ram', 'engage', 'orbit', 'broadside'];
const pilots = ['fighter', 'heavy', 'carrier'];
const isCommand = (id) => moves.some(x => x === id);
function trialConfig(id) {
    if (isCommand(id))
        return { mode: 'duel', seed: 42, visibility: 'open' };
    if (id === 'carrier')
        return { mode: 'carrier', seed: 42 };
    const fighter = id === 'fighter';
    return { mode: 'custom', seed: 42, visibility: 'open',
        blue: [{ blueprint: fighter ? (0, content_1.blueprint)('needle', { name: 'Vesper', weapon: 'beam', engine: 1.5 }) :
                    (0, content_1.blueprint)('bastion', { name: 'Keel', weapon: 'railgun', defense: 'shield' }), count: 1 }],
        red: [{ blueprint: fighter ? (0, content_1.blueprint)('needle', { name: 'Ferry', weapon: 'beam' }) :
                    (0, content_1.blueprint)('cormorant', { name: 'Jackal', weapon: 'plasma' }), count: fighter ? 1 : 2 }] };
}
function reading(w, id) {
    const s = w.ships.find(s => s.id === 'b1');
    // Compare the visible hull as drawn. A periodic sensor report can lag the impact.
    const target = w.visibility === 'open' ? w.ships.find(t => t.id === 'r1' && t.parts.length) : undefined;
    const angle = target ? Math.round(Math.acos(Math.cos(s.angle - Math.atan2(target.y - s.y, target.x - s.x))) * 180 / Math.PI) : undefined;
    return { order: courses[id], time: w.time, angle, speed: Math.round(Math.hypot(s.vx, s.vy)),
        shots: s.combat?.shots || 0, integrity: Math.round(s.cap.integrity * 100), collisions: w.metrics.collisions,
        changed: w.commandLog.filter(e => e.actor === 'player').length !== 1 };
}
const questions = [
    ['Which order would you use again?', 'Ram', 'Engage', 'Orbit', 'Broadside', 'Still unclear'],
    ['Where did the skills feel best?', 'Fighter', 'Heavy', 'Carrier', 'None yet'],
    ['What would bring you back?', 'Stranger upgrade combos', 'More helm skills', 'Bigger fleet battles', 'More story']
];
const recordKey = 'iron-choir.command-deck.notes.v1';
class Trials {
    constructor(app) {
        this.app = app;
        this.readings = {};
        this.captured = false;
        this.picks = [];
        this.notes = '';
        this.strip = (0, dom_1.$)('trial-strip');
        this.saved = true;
        document.querySelector('.topbar .sector').after(this.strip);
        try {
            const v = JSON.parse(localStorage.getItem(recordKey) || '{}');
            this.picks = questions.map(([_, ...choices], i) => choices.includes(v?.picks?.[i]) ? v.picks[i] : '');
            this.notes = typeof v?.notes === 'string' ? v.notes.slice(0, 1200) : '';
        }
        catch {
            this.saved = false;
        }
    }
    reset() {
        this.current = undefined;
        this.captured = false;
        this.strip.classList.add('hidden');
        document.body.classList.remove('testing-course');
    }
    save() {
        try {
            localStorage.setItem(recordKey, JSON.stringify({ picks: this.picks, notes: this.notes }));
        }
        catch {
            this.saved = false;
        }
        (0, dom_1.$)('notes-status').textContent = this.saved ? 'Saved in this browser' : 'Session only';
    }
    start(id) {
        const a = this.app;
        a.panels.close(false);
        a.loadScenario(trialConfig(id), false);
        document.body.classList.remove('clean-view');
        document.body.classList.add('testing-course');
        const s = a.world.ships.find(x => x.team === 0 && (id !== 'carrier' || x.cap.hangars));
        a.view.selected = new Set([s.id]);
        if (isCommand(id)) {
            a.issueMission(id, 'r1');
            a.renderer.frame(a.world.ships);
        }
        else
            a.hero();
        const actions = isCommand(id) ? moves : pilots;
        this.strip.innerHTML = '<span id="trial-reading"></span>' + actions.map(x => '<button data-compare="' + x + '" aria-pressed="' + (id === x) + '" title="Restart as ' + courses[x] + '">' + courses[x] + '</button>').join('');
        this.strip.querySelectorAll('[data-compare]').forEach(b => b.onclick = () => this.start(b.dataset.compare));
        // Issuing the opening order also renders the HUD. Publish only a mounted course.
        this.current = id;
        this.strip.classList.remove('hidden');
        a.renderUI(true);
    }
    // A short fixed window makes different orders comparable. Space continues the battle.
    sample() {
        const id = this.current, w = this.app.world;
        if (!id || !isCommand(id) || this.captured || w.tick < 150 && !w.ended)
            return false;
        this.captured = true;
        this.readings[id] = reading(w, id);
        w.paused = true;
        return true;
    }
    render() {
        const id = this.current;
        if (!id)
            return;
        const w = this.app.world, read = this.captured && this.readings[id];
        (0, dom_1.$)('trial-reading').textContent = read ? read.integrity + '% hull · ' + read.shots + ' shots' :
            isCommand(id) ? 'Compare at 5 s' : w.paused ? 'Space to fly' : 'Helm trial';
    }
    open() {
        const a = this.app, rows = Object.values(this.readings);
        const buttons = (ids) => ids.map((id, i) => `<button data-trial="${id}" class="${i ? 'secondary' : 'primary'}">${courses[id]}${!i ? ' ↗' : ''}</button>`).join('');
        const chart = (n) => `<svg class="trial-chart" viewBox="0 0 148 96" fill="none" aria-hidden="true">
          <path d="M0 24H148M0 48H148M0 72H148M24 0V96M49 0V96M74 0V96M99 0V96M124 0V96" stroke="#243947" stroke-width=".7"/>
          <g stroke="currentColor" stroke-width="1.35">${[
            '<circle cx="109" cy="46" r="26" stroke-dasharray="4 4"/><path d="M33 62L94 49M84 45L94 49L87 56"/><path d="M15 59L38 61L19 73L22 65Z" fill="currentColor"/><path d="M94 45L111 37L124 44L124 52L108 55Z" fill="#ee9279" stroke="#ee9279"/>',
            '<circle cx="70" cy="51" r="32" opacity=".45"/><path d="M79 42L111 10M89 16H105M109 20V34M55 73L34 92M41 64L17 86" stroke-dasharray="4 4"/><path d="M91 29L81 58L64 65L61 73L46 69L52 60L47 55L38 60L39 46L54 44L64 34Z" fill="currentColor"/><path d="M53 51L73 45L63 59Z" fill="#091925" stroke="none"/>',
            '<path d="M19 48H41L71 19H95L125 48L95 77H71L41 48M41 48H125" stroke-dasharray="3 3"/><circle cx="20" cy="48" r="6" fill="currentColor"/><circle cx="81" cy="19" r="7"/><circle cx="81" cy="48" r="7" fill="currentColor"/><circle cx="81" cy="77" r="7"/><path d="M125 37L136 48L125 59L114 48Z" fill="#162835"/>'
        ][n]}</g></svg>`;
        a.panels.open('trials', `<div class="trial-hub">
            <header><span>IRON CHOIR &nbsp; / &nbsp; PLAYTEST 01</span><h2>Command Deck</h2><p>Every fight starts paused. Press Space to go. Open Playtest to come back.</p></header>
            <section>${chart(0)}<div><small>01 &nbsp; / &nbsp; FLEET ORDERS</small><h3>Close the distance</h3>
            <p>Two identical corvettes. Change just the order. Each run pauses at five seconds or first result.</p>
            <div class="trial-actions">${buttons(moves)}</div></div></section>
            ${!rows.length ? '' : `<div class="trial-reads">${rows.map(r => `<div><b>${r.order}${r.changed ? ' *' : ''}</b>${r.time.toFixed(1)} s · ${r.speed} m/s${r.angle === undefined ? '' : ' · target ' + r.angle + '° off bow'} · ${r.shots} shots · ${r.collisions} impacts · ${r.integrity}% hull</div>`).join('')}${rows.some(r => r.changed) ? '<small>* Orders changed during the trial</small>' : ''}</div>`}
            <section>${chart(1)}<div><small>02 &nbsp; / &nbsp; SOLO HELM</small><h3>Take the controls</h3>
            <p>W thrusts forward. A/D turn. Release to coast, Shift to brake. Your crew fires. Press 1 to boost or 2 for a salvo or carrier scramble.</p>
            <div class="trial-actions">${buttons(pilots)}</div></div></section>
            <section>${chart(2)}<div><small>03 &nbsp; / &nbsp; THREE BATTLES</small><h3>The Passage</h3>
            <p>Choose your first battery. Draft an upgrade after each win and see how your choices work together.</p>
            <div class="trial-actions"><button id="trial-passage" class="primary">${a.tour.passage.state.index === 3 ? 'Run record' : a.tour.passage.state.index ? 'Continue run' : 'Start a run'} ↗</button></div></div></section>
            <footer><button id="trial-training">Training</button><button id="trial-sandbox">Sandbox</button>
            <button id="trial-notes" class="secondary">Playtest notes ${this.picks.some(Boolean) || this.notes ? '✓' : '→'}</button></footer></div>`);
        document.querySelectorAll('[data-trial]').forEach(b => b.onclick = () => this.start(b.dataset.trial));
        (0, dom_1.$)('trial-passage').onclick = () => a.tour.passage.brief();
        (0, dom_1.$)('trial-training').onclick = () => a.tour.brief();
        (0, dom_1.$)('trial-sandbox').onclick = () => a.panels.scenarios();
        (0, dom_1.$)('trial-notes').onclick = () => this.feedback();
    }
    feedback() {
        this.app.panels.open('notes', `<div class="trial-hub"><header><span>COMMAND DECK &nbsp; / &nbsp; FIELD NOTES</span>
            <h2>What felt worth repeating?</h2><p>Pick only what you tried. Your notes stay on this device.</p></header>
            <div class="trial-form">${questions.map(([q, ...answers], i) => `<fieldset><legend>${q}</legend>${answers.map(x => `<button data-vote="${i}" aria-pressed="${this.picks[i] === x}">${x}</button>`).join('')}</fieldset>`).join('')}
            <label>What did you wish you could do?<textarea id="taste-notes" rows="3" maxlength="1200">${(0, dom_1.esc)(this.notes)}</textarea></label></div>
            <footer><button id="trial-back">← Playtest</button><small id="notes-status"></small><button class="primary" id="trial-export">Export notes ↓</button></footer></div>`);
        (0, dom_1.$)('trial-back').onclick = () => this.open();
        (0, dom_1.$)('notes-status').textContent = this.saved ? 'Local notes' : 'Session only';
        (0, dom_1.$)('taste-notes').oninput = e => { this.notes = e.target.value; this.save(); };
        document.querySelectorAll('[data-vote]').forEach(b => b.onclick = () => {
            const i = Number(b.dataset.vote);
            this.picks[i] = this.picks[i] === b.textContent ? '' : b.textContent;
            document.querySelectorAll('[data-vote="' + i + '"]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.textContent === this.picks[i])));
            this.save();
        });
        (0, dom_1.$)('trial-export').onclick = () => (0, dom_1.download)('iron-choir-playtest.json', { version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content'),
            questions: questions.map(([question], i) => ({ question, answer: this.picks[i] || null })), notes: this.notes, comparisons: this.readings });
    }
}
exports.Trials = Trials;

}};const C={};function load(id){if(C[id])return C[id].exports;if(!M[id])throw Error('Missing module '+id);const m=C[id]={exports:{}};M[id](m,m.exports,(p)=>{const base=id.split('/').slice(0,-1);for(const bit of p.split('/')){if(bit==='..')base.pop();else if(bit!=='.')base.push(bit);}return load(base.join('/').replace(/\.js$/,''));});return m.exports;}load('web/main');})();