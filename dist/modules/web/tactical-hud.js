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
    (0, dom_1.$)('bw-clock').textContent = `${rendezvous ? '02 · ESCORT' : o.contested ? '01 · CONTESTED' : '01 · RELAY'}  /  ${(0, dom_1.clock)(o.deadline === undefined ? w.time : Math.max(0, Math.ceil(o.deadline - w.time)))}`;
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
