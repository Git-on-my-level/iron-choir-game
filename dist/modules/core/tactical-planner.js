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
