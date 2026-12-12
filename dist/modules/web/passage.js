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
