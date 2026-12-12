"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandDeck = exports.commandName = exports.orders = void 0;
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
const commandName = (k) => exports.orders[k].name;
exports.commandName = commandName;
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
        this.toggle.onclick = () => { this.tray.classList.contains('hidden') ? this.show() : this.hide(); };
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
        const kind = assigned[0]?.mission?.kind;
        const current = assigned.length === picked.length && assigned.every(i => i?.mission?.kind === kind) ? kind : undefined;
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
