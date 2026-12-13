import {orders} from './command-deck';
import type {GameApp} from './main';
import type {Mission, Ship, World} from '../core/types';
import {winningIntent} from '../core/permissions';
import {chooseTarget} from '../core/fire-control';
import {contactsForShip} from '../core/observation';
import {flagshipOperational} from '../core/blackwake';
import {orderPreviews} from './order-preview';
import {$,clock} from './dom';

// Explicit targets must come from the ship's reports. Never consult an enemy body.
export function combatTarget(w:World, ship:Ship) {
    const aim=winningIntent(w,ship,'targeting');
    const previous=winningIntent(w,ship,'movement')?.mission;
    const target=previous?.kind==='escort'||previous?.kind==='push'?undefined:previous?.target;
    const reports=contactsForShip(w,ship).filter(c=>!c.neutral && w.time-c.seen<3);
    return chooseTarget(ship,reports,aim?.targetPolicy||ship.initial.targetPolicy||'threat',aim?.target||target||ship.aim)?.id;
}
const cues:Partial<Record<Mission['kind']|'target',string>>={
    orbit:'Close in and circle, bow toward contact',
    broadside:'Turn side-on and hold battery range',
    engage:'Face the contact and hold range',
    ram:'Intercept the marked ship at full thrust. Both hulls risk damage.',
    escort:'Screen the marked ship from attackers',
    push:'Drive the marked wreck toward the destination',
    hold:'Brake at the marked position',
    move:'Fly to the marked position',
    flank:'Approach from the side'
};
export function drawPausePlan(app:GameApp) {
    const w=app.world, selected=app.view.selected;
    const show=w.paused && !app.modalOpen && !app.tour.active?.report;
    $('pause-state').classList.toggle('hidden',!show);
    if(!show)return;
    const plans=orderPreviews(w);
    const helm=plans.filter(p=>selected.has(p.ship.id) && p.kind!=='target');
    const label=app.view.pending==='ram'?'Ram · choose hostile':app.view.pending==='move'?'Choose a waypoint':app.view.pending==='escort'?'Choose a ship to protect':
        app.view.pending==='push'?(app.pushTarget?'Choose a destination':'Choose a wreck'):undefined;
    const p=helm[0], common=p&&helm.every(o=>o.kind===p.kind&&(o.kind!=='retreat'||o.label===p.label));
    const caption=common?`${p.kind==='retreat'?(p.label==='BREAK AWAY'?'Break away':'Fall back'):p.kind[0].toUpperCase()+p.kind.slice(1)} · ${helm.length} of ${selected.size} selected`:
        p?`Mixed orders · ${helm.length} of ${selected.size} selected`:
        plans.length?`${plans.length} fleet order${plans.length===1?'':'s'} plotted`:'Select ships and issue orders before resuming';
    const rally=app.tour.active?.plan && w.objective?.kind==='rendezvous';
    $('pause-plan').textContent=label||(rally?'Relay secured · Rally two ships west':caption);
    $('pause-detail').textContent=!label&&rally?(selected.size<2?'Shift-click a second ship, then Join convoy':caption):!label&&common?(p.kind==='target'?'Fire on the marked target':p.kind==='retreat'&&p.label==='BREAK AWAY'?orders.break.hint:cues[p.kind]||orders[p.kind].hint):'';
    $('clear-plan').classList.toggle('hidden',!p||!!label);
    for(const button of Array.from(document.querySelectorAll<HTMLElement>('[data-order]'))){
        const active=app.view.pending || (common?p.kind:'');
        button.classList.toggle('planned',active===button.dataset.order);
    }
}

export function drawCampaignStatus(app:GameApp) {
    const w=app.world,o=w.objective;
    const active=!!app.tour.active?.plan;
    $('bw-status').classList.toggle('hidden',!active||app.modalOpen||w.ended);
    if(!active||!o||w.ended)return;
    const rendezvous=o.kind==='rendezvous';
    $('bw-clock').textContent=`${rendezvous?'02 · ESCORT':o.contested?'01 · CONTESTED':'01 · RELAY'}  /  ${clock(o.deadline===undefined?w.time:Math.max(0,Math.ceil(o.deadline-w.time)))}`;
    $('bw-lead').textContent=flagshipOperational(w)?'Resolute ready':'Resolute disabled';
    const go=$<HTMLButtonElement>('bw-contest');
    go.textContent=rendezvous?'Join convoy ↗':'Move to relay ↗';
    go.title=rendezvous?'Move selected ships to the convoy beacon':'Move selected ships to the relay';
    go.disabled=!app.selected().length;
    const max=rendezvous?o.required!:o.duration;
    const friendly=rendezvous?o.arrived!:o.progress[0], hostile=rendezvous?0:o.progress[1];
    for(const [id,value] of [['bw-blue',friendly],['bw-red',hostile]] as const) {
        const bar=$<HTMLProgressElement>(id);
        bar.max=max;bar.value=value;
    }
    $('bw-red').classList.toggle('hidden',rendezvous);
    $('objective-status').textContent=rendezvous?`CONVOY · ${friendly}/${max} SHIPS IN RING`:
        `CONTROL · YOU ${friendly.toFixed(1)}s / RIVAL ${hostile.toFixed(1)}s · GOAL ${max}s`;
    if(rendezvous)$('operation-tip').textContent='Rally two powered ships at the western beacon together. The convoy leaves when the timer expires.';
}
