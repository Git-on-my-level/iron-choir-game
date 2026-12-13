"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BREACH_BRAKE_TICKS = void 0;
exports.pilotLoadout = pilotLoadout;
exports.specialCooldown = specialCooldown;
exports.liveMount = liveMount;
exports.pilotSkills = pilotSkills;
exports.activateAbility = activateAbility;
/** Pilot actions consume simulation ticks. The HUD reads the same gates as issue(). */
const living_helm_1 = require("./living-helm");
const math_1 = require("./math");
const content_1 = require("./content");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const components_1 = require("./components");
const flight_recorder_1 = require("./flight-recorder");
const hull_mods_1 = require("./hull-mods");
const fire_control_1 = require("./fire-control");
const carriers_1 = require("./carriers");
exports.BREACH_BRAKE_TICKS = Math.round(.8 / math_1.DT);
// Deck clearance takes precedence over the battery when a hull converts.
function drivePlan(b) {
    const hull = content_1.HULLS[b.hull], battery = content_1.WEAPONS[b.weapon];
    const reinforced = b.armorLayout === 'prow' && (b.armor >= 1 || (b.armorLayers ?? 1) > 1);
    // Double skin trades the outermost prow layer for protection aft.
    // Two full belts still support the close-range approach.
    const armoredBow = reinforced || ((b.armorLayout ?? 'uniform') === 'uniform' && (b.armorLayers ?? 1) >= 2);
    const banks = b.batteryLayout === 'broadside' || b.batteryLayout === 'distributed';
    if (b.utility !== 'carrier') {
        if (hull.anatomy)
            return { id: 'pounce', name: 'Pounce',
                detail: 'Dash forward. Q or E + 1 dodges sideways. Shift brakes.' + (b.weapon === 'claw' ? ' Land a bite during a forward dash to unlock Spring back for 2 s.' : '') };
        if (battery.delivery === 'contact' || !banks && armoredBow && battery.range <= 650 && !battery.guided)
            return { id: 'breach', name: 'Breach drive', detail: 'Commit the bow for 1.4 s with limited steering. Brake forward speed for 0.8 s. Leave room to stop. Shift cuts the burn.' };
        if (banks || battery.pattern && !battery.guided)
            return { id: 'pivot', name: 'Snap turn', detail: 'Swing the bow around with 2.5 s of extra turning thrust. Keep your drift. Q or E + 1 picks a side. Defaults to starboard. Shift cancels.' };
        if (battery.guided)
            return { id: 'slide', name: 'Drift slide', detail: 'Push sideways for 1 s and keep drifting. Q or E + 1 picks a side. Defaults to starboard. Shift cuts the burn.' };
        if (battery.windup)
            return { id: 'brake', name: 'Full stop', detail: 'Brake forward and sideways for 1.5 s. Keep turning to line up a shot. Shift releases the drive.' };
    }
    const length = hull.nx * (hull.cell ?? math_1.CELL);
    const heavy = length >= 250 || length >= 175 && b.armor >= 1;
    const sniper = battery.range >= 1000 && !battery.guided;
    return b.utility === 'carrier' || heavy || reinforced || sniper ?
        { id: 'reverse', name: 'Crash reverse', detail: 'Brake forward motion, then back away for the rest of a 1.5 s burn. Keep aiming. Shift cuts the burn.' } :
        { id: 'boost', name: 'Drive burst', detail: 'Burst forward for 1 second. Hold Q or E when you press 1 to dodge sideways instead. Shift cuts the burn.' };
}
// A fitting selects the controls. Its live hardware still has to do the work.
function pilotLoadout(b) {
    const drive = drivePlan(b), battery = content_1.WEAPONS[b.weapon];
    if (b.utility === 'carrier')
        return [drive, { id: 'scramble', name: 'Scramble',
                detail: 'For 5 seconds, launch reserves rapidly and let attacking craft reload at 4× speed. Works with a full wing. Keep the deck powered.' }];
    if (battery.delivery === 'contact')
        return [drive, { id: 'barrage', name: 'Feeding frenzy',
                detail: 'Bite 3× as fast for 4 seconds. The helm slows your approach and backs up if prey closes. Keep the jaws pointed at it. You can still turn, strafe or escape.' }];
    if (b.batteryLayout === 'broadside' || b.batteryLayout === 'distributed')
        return [drive, { id: 'barrage', name: 'Rolling barrage',
                detail: 'Cycle the main guns at 3× speed for 4 seconds. Turn a loaded bank toward the target. Guns still need a clear shot.' }];
    if (battery.guided)
        return [drive, { id: 'salvo', name: 'Rocket fan',
                detail: 'Launch a spread of interceptable rounds. A fresh track and working radio let them home in.' }];
    if (battery.delivery === 'beam' && battery.windup)
        return [drive, { id: 'salvo', name: 'Snap lance',
                detail: 'Fire down the bow without waiting for a lock. Line up a clear shot first. The beams cannot bend.' }];
    if (battery.delivery === 'beam' && !battery.windup)
        return [drive, { id: 'salvo', name: 'Pulse fan',
                detail: 'Fire three fast energy pulses per clear bow emitter. Close in to land the whole spread.' }];
    if (battery.pattern)
        return [drive, { id: 'salvo', name: 'Scatter burst',
                detail: 'Throw a tight fan of heavy darts. Catch a crossing ship at close range.' }];
    if (battery.damageType === 'energy')
        return [drive, { id: 'salvo', name: 'Shield breaker',
                detail: 'Fire a fast line of energy bolts. Aim at a fresh shield arc to open a gap for the gunners.' }];
    if (battery.splash)
        return [drive, { id: 'salvo', name: 'Blast salvo',
                detail: 'Send explosive rounds straight ahead. Aim for clustered targets. Interceptors can stop them.' }];
    return [drive, { id: 'salvo', name: 'Heavy salvo',
            detail: 'Fire a heavy round straight ahead from each powered bow gun. No lock required.' }];
}
// Tenths of a second are exact multiples of three simulation ticks.
function specialSeconds(id, rank) {
    const base = id === 'scramble' ? 18 : id === 'barrage' ? 13 : 10;
    return Math.round(base * (rank === 2 ? 65 : rank === 1 ? 80 : 100) / 10) / 10;
}
/** Fitting preview assumes an intact, powered communications controller. */
function specialCooldown(b) {
    return specialSeconds(pilotLoadout(b)[1].id, (0, hull_mods_1.rankOf)(b, 'relay'));
}
const heavySpeed = (speed) => Math.max(1100, speed * 1.4);
const salvoSpeed = (stats) => stats.guided ? stats.speed * 1.65 :
    stats.delivery === 'beam' ? stats.windup ? stats.range * 1.8 / math_1.DT : 1700 : heavySpeed(stats.speed);
const salvoSpread = (stats) => stats.guided ? (stats.pattern?.spacing ?? .14) :
    stats.delivery === 'beam' && !stats.windup ? .083 : stats.pattern?.spacing ?? 0;
function liveMount(s, p) {
    return (0, hull_mods_1.fittedMount)(s.initial, p) && (0, content_1.isWeapon)(p.kind) && (0, components_1.systemEnabled)(p) && p.connected && p.supplied >= .03 && !p.defenseCooling;
}
function forwardBank(s) {
    const bank = [];
    const dx = Math.cos(s.angle), dy = Math.sin(s.angle);
    for (const p of s.staticParts?.modules || s.parts) {
        if (!liveMount(s, p) || (0, content_1.weaponDelivery)(p.kind) === 'contact' || !(0, fire_control_1.inMountArc)(s, p, s.angle))
            continue;
        const stats = (0, fire_control_1.mountStats)(p);
        // The extra round has its own recharge. A safed mount cannot fire it.
        if (p.cooldown > stats.cooldown / .15 + 1)
            continue;
        const range = stats.range * 1.8, offset = (0, math_1.rotate)(p.x, p.y, s.angle);
        const end = { x: s.x + offset.x + dx * range, y: s.y + offset.y + dy * range };
        if (!(0, fire_control_1.mountHasLine)(s, p, end))
            continue;
        bank.push({ p, stats, range, offset, origin: (0, fire_control_1.mountMuzzle)(s, p, end) });
    }
    return bank;
}
function deckBlock(w, s, decks) {
    const mode = (0, carriers_1.flightMode)(w, s);
    if (mode === 'hold' || mode === 'recall')
        return 'Reserve held';
    if (!decks.length)
        return 'Decks lost';
    const active = (0, carriers_1.wingRepresentatives)(w.ships).filter(c => c.team === s.team);
    if (active.some(c => (0, carriers_1.linkedWing)(s, c)))
        return;
    if (!decks.some(p => p.deck.stock > 0))
        return 'Reserve empty';
    const ready = decks.filter(p => p.deck.stock > 0 && (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .05);
    if (!ready.length)
        return 'No deck power';
    if (active.length >= carriers_1.ACTIVE_WING_LIMIT_PER_TEAM || !ready.some(p => (0, carriers_1.deckHasBerth)(s, p, active)))
        return 'Wing limit reached';
}
function pilotSkills(w, s) {
    const remaining = (id) => Math.max(0, (s.abilityReady?.[id] ?? 0) - w.tick) * math_1.DT;
    const blocked = w.ended ? 'Battle ended' : s.neutral || !s.parts.length || s.cap.controlledFraction === 0 ? 'No control' : undefined;
    const [movement, special] = pilotLoadout(s.initial);
    const wait = remaining(movement.id);
    const until = movement.id === 'reverse' ? s.reverseUntil : movement.id === 'boost' ? s.boostUntil :
        s.driveBurn?.id === movement.id ? s.driveBurn.until : undefined;
    const unavailable = movement.id === 'pivot' ? (s.cap.turn <= 0 ? 'No powered thrusters' : undefined) :
        s.cap.acceleration <= 0 ? 'No powered drive' :
            movement.id === 'brake' && !wait && Math.hypot(s.vx, s.vy) < 5 ? 'Already stopped' : undefined;
    const drive = { ...movement, key: '1', cooldown: movement.id === 'pounce' ? 5 : 8, remaining: wait,
        active: !unavailable && (until ?? 0) > w.tick, blocked: blocked || unavailable };
    if (movement.id === 'pounce' && (s.springUntil ?? 0) > w.tick) {
        drive.name = 'Spring back';
        drive.detail = 'Press 1 to leap backward. Q or E + 1 escapes sideways. Your original cooldown keeps running.';
        drive.remaining = 0;
        drive.active = false;
    }
    // Sample this body's powered controller at activation. A split cannot reset an
    // existing deadline or grant the next accelerated recharge to a radio-less fragment.
    const relay = (0, hull_mods_1.rankOf)(s.initial, 'relay');
    const powered = relay && s.cap.comms > 100 && (s.staticParts?.modules ?? s.parts).some(p => p.kind === 'comms' && (0, components_1.systemEnabled)(p) && p.connected && p.supplied > .05);
    const cooldown = specialSeconds(special.id, powered ? relay : 0);
    if (special.id === 'scramble') {
        const decks = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.kind === 'hangar' && p.deck);
        return [drive, { ...special, key: '2', cooldown, remaining: remaining('scramble'),
                active: (s.scrambleUntil ?? 0) > w.tick, blocked: blocked || deckBlock(w, s, decks) }];
    }
    if (special.id === 'barrage') {
        const mounts = (s.staticParts?.modules ?? s.parts).filter(p => liveMount(s, p)).length;
        return [drive, { ...special, key: '2', cooldown, remaining: remaining('barrage'), mounts,
                active: (s.barrageUntil ?? 0) > w.tick, blocked: blocked || (!mounts ? 'No powered mounts' : undefined) }];
    }
    const bank = forwardBank(s);
    return [drive, { ...special, key: '2', cooldown, remaining: remaining('salvo'),
            active: false, mounts: bank.length, speed: bank.length ? salvoSpeed(bank[0].stats) : undefined,
            spread: bank.length ? salvoSpread(bank[0].stats) : undefined,
            range: Math.max(0, ...bank.map(b => b.range + b.p.x)), blocked: blocked || (!bank.length ? 'No forward guns' : undefined) }];
}
// A manual pin never silently switches contacts. A cold launch is still legal.
function rocketTrack(w, s) {
    if (s.cap.comms <= 100)
        return;
    const pin = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target;
    const tracks = (0, observation_1.contactsForShip)(w, s).filter(c => !c.neutral && c.team !== s.team && w.time - c.seen <= .5);
    return pin ? tracks.find(c => c.id === pin) : tracks.sort((a, b) => (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b))[0];
}
/** Called by issue() only after canonical validation and channel arbitration. */
function activateAbility(w, s, id, actor, side) {
    const skill = pilotSkills(w, s).find(a => a.id === id);
    if (!skill)
        return 'Not fitted';
    if (skill.blocked)
        return skill.blocked;
    if (skill.remaining > 0)
        return 'Recharging';
    const ready = s.abilityReady ?? (s.abilityReady = {});
    if (skill.key === '2' && skill.cooldown < specialSeconds(id, 0))
        (0, flight_recorder_1.recordWork)(w, s, 'relay', 1);
    const returning = id === 'pounce' && (s.springUntil ?? 0) > w.tick;
    if (returning)
        s.springUntil = undefined;
    else
        ready[id] = w.tick + Math.round(skill.cooldown / math_1.DT);
    if (id === 'boost') {
        s.boostSide = side;
        s.boostUntil = w.tick + Math.round((side ? .8 : 1) / math_1.DT);
    }
    else if (id === 'reverse')
        s.reverseUntil = w.tick + Math.round(1.5 / math_1.DT);
    else if (id === 'pounce' || id === 'breach' || id === 'slide' || id === 'brake' || id === 'pivot') {
        s.boostSide = id === 'pounce' ? side : id === 'slide' || id === 'pivot' ? side ?? 'starboard' : undefined;
        const ticks = id === 'pounce' ? living_helm_1.POUNCE_TICKS : id === 'breach' ? Math.round(1.4 / math_1.DT) + exports.BREACH_BRAKE_TICKS :
            Math.round((id === 'slide' ? 1 : id === 'brake' ? 1.5 : 2.5) / math_1.DT);
        s.driveBurn = { id, until: w.tick + ticks, ...(returning ? { returning } : {}), heading: id === 'pivot' ? s.angle + Math.PI : s.angle };
    }
    else if (id === 'scramble')
        s.scrambleUntil = w.tick + Math.round(5 / math_1.DT);
    else if (id === 'barrage') {
        s.barrageUntil = w.tick + Math.round(4 / math_1.DT);
        s.barrageActor = actor;
    }
    else {
        const combat = s.combat ?? (s.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
        const track = (0, content_1.isGuided)(s.initial.weapon) ? rocketTrack(w, s) : undefined;
        const first = w.projectiles.length;
        for (const { p, stats, range, origin, offset: mount } of forwardBank(s)) {
            if (!(0, content_1.isWeapon)(p.kind))
                continue;
            const speed = salvoSpeed(stats), scale = p.weaponScale || 1;
            const pulse = stats.delivery === 'beam' && !stats.windup;
            const spacing = salvoSpread(stats);
            const count = spacing ? 3 : 1;
            // One finite discharge per mount. A blocked side lane loses its share.
            // Fan shots retain the fitted damage type and normal interception rules.
            const charge = Math.sqrt(stats.pattern?.count ?? 1);
            const budget = stats.damage * (pulse ? 5 : 3) * charge * Math.min(1, p.supplied * 2) * p.hp / p.maxHp;
            for (let i = 0; i < count; i++) {
                const offset = (i - (count - 1) / 2) * spacing, angle = s.angle + offset;
                const aim = { x: s.x + mount.x + Math.cos(angle) * range, y: s.y + mount.y + Math.sin(angle) * range };
                if (offset && (!(0, fire_control_1.inMountArc)(s, p, angle) || !(0, fire_control_1.mountHasLine)(s, p, aim)))
                    continue;
                const muzzle = offset ? (0, fire_control_1.mountMuzzle)(s, p, aim) : origin;
                w.projectiles.push({ id: ++w.nextId, kind: p.kind, salvo: true,
                    ...(p.pairedMount === 'main' ? { bank: 'extra' } : {}),
                    team: s.team, source: s.id, ...muzzle, px: muzzle.x, py: muzzle.y,
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                    damage: budget / count, life: range / speed, penetration: stats.penetration, caliber: scale, trail: [],
                    ...(stats.splash ? { splashScale: Math.sqrt(scale) } : {}),
                    ...(stats.guided ? { target: track?.id, guidanceTurn: stats.turnRate } : {}) });
                combat.shots++;
                combat.primaryShots++;
                w.metrics.shots++;
            }
            w.effects.push({ kind: 'muzzle', ...origin, vx: s.vx, vy: s.vy, life: .35, maxLife: .35,
                size: Math.max(22, (s.cellSize || 7) * 3), team: s.team, angle: s.angle });
            p.lastShot = s.lastFired = combat.lastVolley = w.time;
            // The auxiliary round has its own reload. Recoil can delay a
            // normal shot, but never restarts a full heavy battery cycle.
            const recoil = Math.min(stats.cooldown, specialSeconds('salvo', 0) / 4) / Math.max(.15, p.supplied);
            p.cooldown = Math.max(p.cooldown, recoil);
        }
        (0, flight_recorder_1.followVolley)(w, s, skill.name, first);
    }
}
