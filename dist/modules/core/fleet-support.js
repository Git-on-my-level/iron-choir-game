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
