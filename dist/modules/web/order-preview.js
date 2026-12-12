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
