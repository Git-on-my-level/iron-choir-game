"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pilotSkills = pilotSkills;
exports.activateAbility = activateAbility;
const math_1 = require("./math");
const content_1 = require("./content");
const components_1 = require("./components");
const fire_control_1 = require("./fire-control");
const carriers_1 = require("./carriers");
const heavySpeed = (speed) => Math.max(1100, speed * 1.4);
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
            detail: 'Fire straight ahead from each powered bow gun. Multiple barrels combine into one round. No lock required.',
            active: false, speed: bank.length ? heavySpeed(bank[0].stats.speed) : undefined, range: Math.max(0, ...bank.map(b => b.range + b.p.x)), blocked: blocked || (!bank.length ? 'No forward guns' : undefined) }];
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
            const speed = heavySpeed(stats.speed), scale = p.weaponScale || 1;
            // An auxiliary kinetic round uses the mount's caliber, condition and present bus supply.
            // It enters normal swept projectile tracing, including terrain, shielding and armor.
            // A rack spends its whole pattern on one skill shot. Discount the
            // extra barrels because the fire is concentrated instead of spread.
            const charge = Math.sqrt(stats.pattern?.count ?? 1);
            w.projectiles.push({ id: ++w.nextId, kind: 'railgun', salvo: true, team: s.team, source: s.id, ...origin,
                px: origin.x, py: origin.y, vx: Math.cos(s.angle) * speed, vy: Math.sin(s.angle) * speed,
                damage: stats.damage * 3 * charge * Math.min(1, p.supplied * 2) * p.hp / p.maxHp, life: range / speed,
                penetration: stats.penetration, caliber: scale, trail: [] });
            w.effects.push({ kind: 'muzzle', ...origin, vx: s.vx, vy: s.vy, life: .35, maxLife: .35,
                size: Math.max(22, (s.cellSize || 7) * 3), team: s.team, angle: s.angle });
            p.lastShot = s.lastFired = combat.lastVolley = w.time;
            // The auxiliary round has its own reload. Recoil can delay a
            // normal shot, but never restarts a full heavy battery cycle.
            const recoil = Math.min(stats.cooldown, skill.cooldown / 4) / Math.max(.15, p.supplied);
            p.cooldown = Math.max(p.cooldown, recoil);
            combat.shots++;
            combat.primaryShots++;
            w.metrics.shots++;
        }
    }
}
