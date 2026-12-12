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
            <header><span>IRON CHOIR &nbsp; / &nbsp; FLIGHT SCHOOL</span><h2>Command Deck</h2><p>Every fight starts paused. Press Space to go. Choose Trials to come back.</p></header>
            <section>${chart(0)}<div><small>01 &nbsp; / &nbsp; FLEET ORDERS</small><h3>Close the distance</h3>
            <p>Two identical corvettes. Change just the order. Each run pauses at five seconds or first result.</p>
            <div class="trial-actions">${buttons(moves)}</div></div></section>
            ${!rows.length ? '' : `<div class="trial-reads">${rows.map(r => `<div><b>${r.order}${r.changed ? ' *' : ''}</b>${r.time.toFixed(1)} s · ${r.speed} m/s${r.angle === undefined ? '' : ' · target ' + r.angle + '° off bow'} · ${r.shots} shots · ${r.collisions} impacts · ${r.integrity}% hull</div>`).join('')}${rows.some(r => r.changed) ? '<small>* Orders changed during the trial</small>' : ''}</div>`}
            <section>${chart(1)}<div><small>02 &nbsp; / &nbsp; SOLO HELM</small><h3>Take the controls</h3>
            <p>W thrusts forward. A/D turn. Release to coast, Shift to brake. Your crew fires. Press 1 for the fitted drive skill or 2 to fire a special volley or launch fighters.</p>
            <div class="trial-actions">${buttons(pilots)}</div></div></section>
            <section>${chart(2)}<div><small>03 &nbsp; / &nbsp; THREE BATTLES</small><h3>The Passage</h3>
            <p>Choose your first battery. Draft an upgrade after each win and see how your choices work together.</p>
            <div class="trial-actions"><button id="trial-passage" class="primary">${a.tour.passage.state.index === 3 ? 'Run record' : a.tour.passage.state.index ? 'Continue run' : 'Start a run'} ↗</button></div></div></section>
            <footer><button id="trial-home">Main menu</button><button id="trial-training">Training</button><button id="trial-sandbox">Sandbox</button>
            <button id="trial-notes" class="secondary">Field notes ${this.picks.some(Boolean) || this.notes ? '✓' : '→'}</button></footer></div>`);
        document.querySelectorAll('[data-trial]').forEach(b => b.onclick = () => this.start(b.dataset.trial));
        (0, dom_1.$)('trial-passage').onclick = () => a.tour.passage.brief();
        (0, dom_1.$)('trial-home').onclick = () => a.voyage.home();
        (0, dom_1.$)('trial-training').onclick = () => a.tour.brief();
        (0, dom_1.$)('trial-sandbox').onclick = () => a.panels.scenarios();
        (0, dom_1.$)('trial-notes').onclick = () => this.feedback();
    }
    feedback() {
        this.app.panels.open('notes', `<div class="trial-hub"><header><span>COMMAND DECK &nbsp; / &nbsp; FIELD NOTES</span>
            <h2>What felt worth repeating?</h2><p>Pick only what you tried. Your notes stay on this device.</p></header>
            <div class="trial-form">${questions.map(([q, ...answers], i) => `<fieldset><legend>${q}</legend>${answers.map(x => `<button data-vote="${i}" aria-pressed="${this.picks[i] === x}">${x}</button>`).join('')}</fieldset>`).join('')}
            <label>What did you wish you could do?<textarea id="taste-notes" rows="3" maxlength="1200">${(0, dom_1.esc)(this.notes)}</textarea></label></div>
            <footer><button id="trial-back">← Command Deck</button><small id="notes-status"></small><button class="primary" id="trial-export">Export notes ↓</button></footer></div>`);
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
