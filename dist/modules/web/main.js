"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameApp = void 0;
const voyage_recovery_1 = require("./voyage-recovery");
const voyage_1 = require("./voyage");
const voyage_shields_1 = require("./voyage-shields");
const score_1 = require("./score");
const command_deck_1 = require("./command-deck");
const trials_1 = require("./trials");
const pilot_1 = require("./pilot");
const asteroids_1 = require("../core/asteroids");
const outskirts_1 = require("./outskirts");
const tactical_hud_1 = require("./tactical-hud");
const command_tour_1 = require("./command-tour");
const reporting_1 = require("../core/reporting");
const components_1 = require("../core/components");
const tiles_1 = require("../core/tiles");
const permissions_1 = require("../core/permissions");
const math_1 = require("../core/math");
const content_1 = require("../core/content");
const simulation_1 = require("../core/simulation");
const ships_1 = require("../core/ships");
const permissions_2 = require("../core/permissions");
const observation_1 = require("../core/observation");
const runtime_1 = require("../agents/runtime");
const renderer_1 = require("./renderer");
const bridge_1 = require("./bridge");
const panels_1 = require("./panels");
const dom_1 = require("./dom");
class GameApp {
    constructor() {
        this.runtimeErrors = [];
        this.world = (0, simulation_1.createWorld)({ mode: 'skirmish', seed: 42 });
        this.view = { x: 0, y: 0, zoom: .5, selected: new Set(), internals: false, traces: false, sensorWash: true, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
        this.last = 0;
        this.accumulator = 0;
        this.lastUI = 0;
        this.fps = 60;
        this.stepMs = 0;
        this.effectiveSpeed = 1;
        this.lastSimTime = 0;
        this.keys = new Set();
        this.pilot = new pilot_1.Pilot(this);
        this.selectionKey = '';
        this.lastFleetTick = -1;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastSoundShots = 0;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.noticeTimer = 0;
        this.captains = new Map();
        this.tutorialStep = 0;
        this.tutorialActive = false;
        this.observed = new Set();
        this.score = new score_1.Score();
        this.modalOpen = false;
        this.lastWon = false;
        this.world = (0, simulation_1.createWorld)({ mode: 'skirmish', seed: 42 });
        this.view = { x: 0, y: 0, zoom: .5, selected: new Set(), internals: false, traces: false, sensorWash: true, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
        this.last = 0;
        this.accumulator = 0;
        this.lastUI = 0;
        this.fps = 60;
        this.stepMs = 0;
        this.effectiveSpeed = 1;
        this.keys = new Set();
        this.selectionKey = '';
        this.lastFleetTick = -1;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastSoundShots = 0;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.noticeTimer = 0;
        this.captains = new Map();
        this.tutorialStep = 0;
        this.tutorialActive = false;
        this.observed = new Set();
        this.modalOpen = false;
        this.lastWon = false;
        this.runtimeErrors = [];
        this.renderer = new renderer_1.Renderer((0, dom_1.$)('space'), this.view);
        this.panels = new panels_1.Panels(this);
        this.deck = new command_deck_1.CommandDeck(this);
        this.trials = new trials_1.Trials(this);
        this.tour = new command_tour_1.CommandTour(this);
        this.voyage = new voyage_1.Voyage(this);
        this.bridge = new bridge_1.Bridge(() => this.world, (a, s, c, n) => this.installCaptain(a, s, c, n));
        this.bind();
        this.loadScenario({ mode: 'skirmish', seed: 42 }, false);
        const params = new URLSearchParams(location.search);
        const scenario = params.get('scenario');
        if (scenario && Object.prototype.hasOwnProperty.call(panels_1.SCENARIOS, scenario)) {
            this.loadScenario({ mode: scenario, seed: params.has('seed') && /^\d+$/.test(params.get('seed')) && Number(params.get('seed')) <= 4294967295 ? Number(params.get('seed')) : 42 }, params.get('autoplay') === '1');
        }
        else if (params.has('trials') || location.hash === '#trials')
            this.trials.open();
        else if (location.hash === '#training')
            this.tour.brief();
        else
            this.voyage.home();
        this.renderer.canvas.addEventListener('contextlost', () => this.fail('graphics', 'The graphics context was lost. Recover rendering, then resume when the battlefield is visible.'));
        window.addEventListener('error', e => this.fail('runtime', e.error || e.message));
        window.addEventListener('unhandledrejection', e => this.fail('async', e.reason));
        (0, dom_1.$)('recover-render').onclick = () => this.recover();
        (0, dom_1.$)('download-diagnostics').onclick = () => this.exportDiagnostics();
        (0, dom_1.$)('btn-report').onclick = () => this.exportDiagnostics();
        setInterval(() => void this.bridge.sync(), 400);
        requestAnimationFrame(t => this.frame(t));
        window.ironChoir = { version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development', get world() { return app.world; }, visibility: (mode) => this.setVision(mode), observe: (actor = 'player') => (0, observation_1.observe)(this.world, actor), issue: (actor, order) => { const receipt = (0, permissions_2.issue)(this.world, actor, order); if (this.world.paused && receipt.ok)
                this.renderUI(); return receipt; }, scenario: (mode, seed = 42) => { this.panels.close(false); this.loadScenario({ mode, seed }, false); }, step: (n = 1) => {
                if (this.tour.active?.voyage && this.view.hero && Number.isSafeInteger(n) && n > 0) {
                    for (let i = 0; i < n && !this.world.ended; i++) {
                        this.pilot.tick();
                        this.tour.step(1);
                    }
                }
                else
                    this.tour.step(n);
                this.trials.sample();
                this.renderUI(true);
            }, select: (ids) => { this.select(ids); }, app: this };
    }
    selected() { return this.world.ships.filter(s => this.view.selected.has(s.id) && s.team === 0 && !s.neutral && s.parts.length > 0); }
    select(ids) {
        const voyage = this.tour.active?.voyage;
        if (voyage) {
            if (voyage.mode === 'pilot' || this.view.hero)
                return;
            const requested = ids.length;
            ids = ids.filter(id => this.world.ships.some(s => s.id === id && voyage.roots.includes(s.root)));
            if (!ids.length && requested) {
                this.notice('ALLIED SHIP · AUTONOMOUS');
                return;
            }
        }
        this.view.selected = new Set(ids);
        this.selectionKey = '';
        this.observed.add('select');
        if (ids.length === 1) {
            const ship = this.world.ships.find(s => s.id === ids[0]);
            if (ship) {
                this.view.x = ship.x;
                this.view.y = ship.y;
            }
        }
        this.renderUI(true);
    }
    loadScenario(config, play = true) {
        const w = (0, simulation_1.createWorld)(config);
        this.tour.active = undefined;
        this.loadWorld(w, play);
    }
    loadWorld(w, play) {
        this.voyage.log.stop();
        this.voyage.hud.end();
        this.renderer.voyageScene(undefined);
        this.score.scene('battle');
        this.lastSoundShots = 0;
        for (const c of this.captains.values())
            c.runner.dispose();
        this.captains.clear();
        if (this.view.hero)
            this.pilot.exit(false);
        this.world = w;
        this.deck.reset(w);
        this.trials.reset();
        const touring = !!this.tour.active;
        document.body.classList.toggle('tour-active', touring);
        (0, dom_1.$)('btn-foundry').innerHTML = touring ? 'Mission <kbd>B</kbd>' : 'Foundry <kbd>B</kbd>';
        for (const id of ['visibility-mode', 'toggle-fog', 'inspect-damage']) {
            const control = document.getElementById(id);
            if (control) {
                control.disabled = touring;
                control.title = touring ? 'Available in the sandbox' : '';
            }
        }
        this.lastFleetTick = -1;
        this.world.paused = !play;
        this.view.hero = undefined;
        this.view.pending = undefined;
        this.pushTarget = undefined;
        this.view.selected.clear();
        this.renderer.recover();
        this.fault = undefined;
        (0, dom_1.$)('runtime-fault').classList.add('hidden');
        clearTimeout(this.noticeTimer);
        (0, dom_1.$)('notice').classList.remove('visible');
        (0, dom_1.$)('toasts').replaceChildren();
        this.renderer.frame(this.world.ships);
        this.selectionKey = '';
        this.accumulator = 0;
        this.lastSimTime = this.world.time;
        this.effectiveSpeed = 0;
        this.lastAgentTick = -100;
        this.lastCaptainTick = -100;
        this.lastWon = false;
        this.lastImpactAudio = -10;
        this.lastDamageAlert = -1;
        this.observed.clear();
        this.tutorialActive = w.mode === 'tutorial';
        this.tutorialStep = 0;
        const first = this.world.ships.filter(s => s.team === 0 && !s.neutral).sort((a, b) => b.cap.mass - a.cap.mass)[0];
        if (first)
            this.view.selected.add(first.id);
        this.renderUI(true);
        this.renderTutorial();
        this.bridge.pendingReceipts = [];
    }
    order(order, actor = 'player', refresh = true) {
        if (this.tour.active?.report)
            return { ok: false, applied: [], rejected: [], status: 'rejected', tick: this.world.tick, message: 'Battle complete' };
        const result = (0, permissions_2.issue)(this.world, actor, order);
        if (!result.ok)
            (0, dom_1.toast)(result.message + ' ' + result.rejected.map(r => r.reason).join('; '));
        else {
            if (actor === 'player' && order.type === 'mission')
                this.score.cue('order');
            if (actor === 'player')
                this.observed.add(order.type === 'mission' ? order.mission.kind : order.type);
            if (refresh)
                this.renderUI();
        }
        return result;
    }
    issueMission(kind, target, point) {
        const ships = this.selected();
        if (!ships.length) {
            (0, dom_1.toast)('Select at least one friendly ship.');
            return;
        }
        if (this.tour.active?.report)
            return;
        const mission = { kind, target, point };
        this.pushTarget = undefined;
        if (kind === 'flank')
            mission.side = -1;
        if (kind === 'escort' && target)
            mission.leash = 600;
        let count = 0;
        if (kind === 'retreat' && !point) {
            for (const ship of ships) {
                const home = this.deck.home(ship.root);
                const goal = home ?? { x: (this.world.bounds?.center.x ?? 0) - (this.world.bounds?.radius ?? 2500) * .55, y: this.world.bounds?.center.y ?? 0 };
                count += this.order({ type: 'mission', ships: [ship.id], mission: { kind, point: goal }, note: 'Fall back to formation' }, 'player', false).applied.length;
            }
        }
        else if (!target && (kind === 'orbit' || kind === 'broadside' || kind === 'flank' || kind === 'strike')) {
            for (const ship of ships) {
                const contact = (0, tactical_hud_1.combatTarget)(this.world, ship);
                count += this.order({ type: 'mission', ships: [ship.id], mission: { ...mission, target: contact } }, 'player', false).applied.length;
            }
        }
        else if (kind === 'move' && point && ships.length > 1) {
            const cols = Math.ceil(Math.sqrt(ships.length)), rows = Math.ceil(ships.length / cols);
            // Use one spacing for the entire group. Per-ship scaling made mixed-size slots overlap.
            // Bounding diameter leaves turning clearance, not only static hull clearance.
            const spacing = Math.max(85, ...ships.map(s => s.radius * 2 + 32));
            ships.forEach((s, i) => { count += this.order({ type: 'mission', ships: [s.id], mission: { kind, point: { x: point.x + (i % cols - (cols - 1) / 2) * spacing, y: point.y + (Math.floor(i / cols) - (rows - 1) / 2) * spacing } } }, 'player', false).applied.length; });
        }
        else
            count = this.order({ type: 'mission', ships: ships.map(s => s.id), mission }, 'player', false).applied.length;
        // An accepted attack supersedes a break-rock order on either mouse button.
        // Let the mission select the contact, without pinning a stale ID over later orders.
        if (count && target && ['engage', 'orbit', 'broadside', 'flank', 'strike'].includes(kind)) {
            const switching = ships.filter(ship => (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission?.target === target &&
                (0, asteroids_1.liveRock)(this.world, (0, permissions_1.winningIntent)(this.world, ship, 'targeting')?.target));
            if (switching.length)
                this.order({ type: 'target', ships: switching.map(ship => ship.id), focus: 'center' }, 'player', false);
        }
        if (count && kind === 'ram' && this.view.hero)
            this.pilot.exit();
        if (count || kind !== 'ram')
            this.view.pending = undefined;
        this.renderUI();
        if (count && !this.world.paused)
            this.notice(`${kind.toUpperCase()} · ${count} ${count === 1 ? 'VESSEL' : 'VESSELS'}`);
    }
    breakAway() {
        if (!this.selected().length) {
            (0, dom_1.toast)('Select ships to break away.');
            return;
        }
        this.view.pending = undefined;
        const contacts = (0, observation_1.observe)(this.world, 'player').contacts.filter(c => !c.neutral && this.world.time - c.seen < 3);
        for (const ship of this.selected()) {
            const target = contacts.find(c => c.id === ship.aim) || contacts.slice().sort((a, b) => (0, math_1.dist)(ship, a) - (0, math_1.dist)(ship, b))[0];
            const away = target ? (0, math_1.normalize)(ship.x - target.x, ship.y - target.y) : (0, math_1.rotate)(-1, 0, ship.angle);
            const motion = (0, math_1.normalize)(ship.vx, ship.vy);
            const direction = (0, math_1.normalize)(away.x + motion.x * .4, away.y + motion.y * .4);
            this.order({ type: 'mission', ships: [ship.id], mission: { kind: 'retreat', point: { x: (0, math_1.clamp)(ship.x + direction.x * Math.max(1000, ship.radius * 2, Math.hypot(ship.vx, ship.vy) * 12), -250000, 250000), y: (0, math_1.clamp)(ship.y + direction.y * Math.max(1000, ship.radius * 2, Math.hypot(ship.vx, ship.vy) * 12), -250000, 250000) } }, note: 'Break contact on a fixed escape vector; preserve other control channels' });
        }
        if (this.view.hero)
            this.hero();
        this.notice('BREAK AWAY · HELM OVERRIDE · WEAPONS REMAIN AUTOMATIC');
    }
    setCombatRange(factor) {
        for (const ship of this.selected()) {
            const previous = (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission ?? { kind: 'engage' };
            const kind = previous.kind === 'orbit' || previous.kind === 'flank' || previous.kind === 'broadside' ? previous.kind : 'engage';
            this.order({ type: 'mission', ships: [ship.id], mission: { kind, target: (0, tactical_hud_1.combatTarget)(this.world, ship), range: Math.round((0, simulation_1.weaponRange)(ship) * factor), side: previous.side }, note: 'Change preferred combat range' });
        }
        this.notice(factor < .7 ? 'CLOSE ENGAGEMENT RANGE' : 'STAND-OFF ENGAGEMENT RANGE');
    }
    reverseOrbit() {
        for (const ship of this.selected()) {
            const previous = (0, permissions_1.winningIntent)(this.world, ship, 'movement')?.mission;
            const side = (previous?.kind === 'orbit' ? previous.side : undefined) ?? (ship.id.charCodeAt(ship.id.length - 1) % 2 ? 1 : -1);
            this.order({ type: 'mission', ships: [ship.id], mission: { kind: 'orbit', target: (0, tactical_hud_1.combatTarget)(this.world, ship), range: previous?.range, side: -side }, note: 'Reverse orbit direction' });
        }
        this.notice('REVERSING ORBIT · THRUST AND TURN LIMITS APPLY');
    }
    setVision(mode) { if (this.tour.active)
        return; (0, observation_1.setVisibility)(this.world, mode); this.renderer.reset(); this.renderUI(true); (0, ships_1.event)(this.world, 'system', `Sandbox visibility changed to ${mode}; applies equally to both sides`, 0); (0, dom_1.toast)(mode === 'open' ? 'Full live contact reporting for BOTH fleets and their agents. Physical cover and weapon tracking remain active.' : mode === 'civic' ? 'Civic vision: powered neutral arrays broadcast contacts. Their destruction removes coverage.' : 'Sensor-limited play restored. Omniscient contact memory cleared.'); }
    frameRelay() {
        const o = this.world.objective;
        if (!o)
            return;
        // A fixed chart extent avoids deriving the camera from unseen enemy positions.
        const exit = o.kind === 'rendezvous';
        this.view.x = exit ? o.point.x * .55 : 0;
        this.view.y = this.tour.active?.plan === 'flank' ? 180 : 0;
        const width = this.renderer.width || innerWidth, height = this.renderer.height || innerHeight - 58;
        const free = width - (width >= 1450 ? 595 : 75);
        this.view.zoom = Math.max(.05, Math.min(free / 2800, Math.max(140, height - 350) / 2000));
    }
    frameMap() {
        if (this.tour.active?.voyage && !this.view.hero) {
            this.voyage.hud.frame(this.tour.active.voyage);
            return;
        }
        const w = this.world, points = [...w.ships.filter(s => s.team === 0 && !s.neutral).map(s => ({ x: s.x, y: s.y, r: s.radius })), ...Array.from(w.contacts[0].values()).map(c => ({ x: c.x, y: c.y, r: c.radius })), ...(w.chart?.structures || []).map(c => ({ x: c.x, y: c.y, r: c.radius }))];
        if (!points.length)
            return;
        const minX = Math.min(...points.map(p => p.x - p.r)), maxX = Math.max(...points.map(p => p.x + p.r)), minY = Math.min(...points.map(p => p.y - p.r)), maxY = Math.max(...points.map(p => p.y + p.r));
        this.view.x = (minX + maxX) / 2;
        this.view.y = (minY + maxY) / 2;
        this.view.zoom = (0, math_1.clamp)(Math.min(this.renderer.width * .8 / Math.max(1, maxX - minX), this.renderer.height * .74 / Math.max(1, maxY - minY)), .002, 1.3);
    }
    broadside(side, target) { for (const s of this.selected())
        this.order({ type: 'mission', ships: [s.id], mission: { kind: 'broadside', target: target ?? (0, tactical_hud_1.combatTarget)(this.world, s), side, range: (0, permissions_1.winningIntent)(this.world, s, 'movement')?.mission?.range }, note: side === -1 ? 'Present port battery' : side === 1 ? 'Present starboard battery' : 'Select strongest usable broadside' }); }
    notice(text) { clearTimeout(this.noticeTimer); const e = (0, dom_1.$)('notice'); e.textContent = text; e.classList.add('visible'); this.noticeTimer = window.setTimeout(() => e.classList.remove('visible'), 2200); }
    togglePause() { if (this.tour.active && this.world.ended) {
        this.tour.results();
        return;
    } this.world.paused = !this.world.paused; this.accumulator = 0; this.renderUI(); }
    hero(style) {
        if (this.view.hero && this.tour.active?.voyage?.mode === 'pilot' && !style)
            return;
        if (this.view.hero) {
            if (style)
                this.pilot.switchStyle(style);
            else {
                this.pilot.exit();
                this.notice('RETURNED TO FLEET COMMAND');
            }
        }
        else {
            if (this.tour.active?.report || this.world.ended)
                return;
            const s = this.selected()[0];
            if (!s) {
                (0, dom_1.toast)('Select a ship first.');
                return;
            }
            this.pilot.enter(s, style ?? this.pilot.style);
            this.observed.add('hero');
        }
        this.renderUI();
    }
    focus() { const list = this.selected(); if (list.length === 1) {
        const s = list[0];
        this.view.x = s.x;
        this.view.y = s.y;
        this.view.zoom = (0, math_1.clamp)(Math.min(this.renderer.width * .55, this.renderer.height * .62) / Math.max(120, s.radius * 2.6), .004, 3);
    }
    else
        this.renderer.frame(list.length ? list : this.world.ships.filter(s => s.team === 0 && !s.neutral)); }
    bind() {
        const body = document.body;
        if (window.innerWidth < 1450)
            for (const name of ['fleet', 'inspector', 'intel', 'events'])
                body.classList.add(`hide-${name}`);
        if (window.innerWidth < 850)
            body.classList.add('hide-minimap');
        document.querySelectorAll('[data-panel]').forEach(b => {
            const update = () => { const open = !body.classList.contains(`hide-${b.dataset.panel}`); b.classList.toggle('active', open); b.setAttribute('aria-pressed', String(open)); };
            b.onclick = () => { body.classList.remove('clean-view'); body.classList.toggle(`hide-${b.dataset.panel}`); update(); };
            update();
        });
        const clean = () => { body.classList.toggle('clean-view'); (0, dom_1.$)('clean-hud').textContent = body.classList.contains('clean-view') ? 'Restore UI' : 'Clear view'; };
        (0, dom_1.$)('clean-hud').onclick = clean;
        (0, dom_1.$)('strip-inspect').onclick = () => { body.classList.remove('hide-inspector', 'clean-view'); };
        (0, dom_1.$)('strip-focus').onclick = () => this.focus();
        (0, dom_1.$)('btn-home').onclick = () => this.voyage.home();
        (0, dom_1.$)('btn-trials').onclick = () => this.trials.open();
        (0, dom_1.$)('pause').onclick = () => this.togglePause();
        (0, dom_1.$)('see-debrief').onclick = () => this.tour.results();
        (0, dom_1.$)('clear-plan').onclick = () => {
            this.view.pending = undefined;
            this.order({ type: 'release', ships: this.selected().map(s => s.id), channels: ['movement'] });
        };
        (0, dom_1.$)('bw-contest').onclick = () => {
            const o = this.world.objective;
            if (o && this.tour.active?.plan && !this.world.ended)
                this.issueMission('move', undefined, { ...o.point });
        };
        (0, dom_1.$)('brand').onclick = (0, dom_1.$)('scenario-button').onclick = () => this.panels.scenarios();
        (0, dom_1.$)('restart').onclick = () => { if (this.tour.active)
            this.tour.restart();
        else if (this.trials.current)
            this.trials.start(this.trials.current);
        else
            this.loadScenario(this.world.initialConfig, false); this.notice('SAME SEED · RESET'); };
        (0, dom_1.$)('btn-foundry').onclick = () => this.panels.foundry();
        (0, dom_1.$)('btn-agents').onclick = () => this.panels.agents();
        (0, dom_1.$)('btn-analysis').onclick = () => this.tour.active?.report ? this.tour.results() : this.panels.analysis();
        (0, dom_1.$)('btn-help').onclick = () => this.panels.help();
        (0, dom_1.$)('hero-button').onclick = () => this.hero();
        (0, dom_1.$)('select-all').onclick = () => this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
        (0, dom_1.$)('fleet-home').onclick = () => this.renderer.frame(this.world.ships.filter(s => s.team === 0 && !s.neutral));
        (0, dom_1.$)('clear-selection').onclick = () => document.body.classList.add('hide-inspector');
        (0, dom_1.$)('zoom-in').onclick = () => this.renderer.zoomAt(1.4);
        (0, dom_1.$)('zoom-out').onclick = () => this.renderer.zoomAt(1 / 1.4);
        (0, dom_1.$)('toggle-internals').onclick = () => { this.view.internals = !this.view.internals; this.renderUI(); };
        (0, dom_1.$)('toggle-sensors').onclick = () => { this.view.sensorWash = !this.view.sensorWash; this.renderUI(); };
        (0, dom_1.$)('toggle-motion').onclick = () => { this.voyage.changeMotion(); this.renderUI(); };
        (0, dom_1.$)('break-away').onclick = () => this.breakAway();
        (0, dom_1.$)('toggle-traces').onclick = () => { this.view.traces = !this.view.traces; this.renderUI(); };
        (0, dom_1.$)('toggle-fog').onclick = () => this.setVision(this.world.visibility === 'open' ? 'sensors' : 'open');
        (0, dom_1.$)('visibility-mode').onchange = () => this.setVision((0, dom_1.$)('visibility-mode').value);
        (0, dom_1.$)('frame-map').onclick = () => this.frameMap();
        (0, dom_1.$)('toggle-sound').onclick = () => this.voyage.changeSound();
        document.querySelectorAll('.speed').forEach(b => b.onclick = () => { this.world.speed = Number(b.dataset.speed); this.renderUI(); });
        document.querySelectorAll('[data-order]').forEach(b => b.onclick = () => {
            const k = b.dataset.order;
            if (k === 'move' || k === 'escort' || k === 'push' || k === 'ram') {
                if (!this.selected().length) {
                    (0, dom_1.toast)('Select your ships first.');
                    return;
                }
                if (this.view.pending === k) {
                    this.view.pending = undefined;
                    this.renderUI();
                    return;
                }
                this.view.pending = k;
                this.pushTarget = undefined;
                if (k === 'ram') {
                    this.renderUI();
                    return;
                }
                this.notice(k === 'push' ? 'CLICK OBSERVED WRECK, THEN DESTINATION' : k === 'escort' ? 'CLICK THE SHIP TO PROTECT' : 'CLICK A WAYPOINT');
            }
            else
                this.issueMission(k);
            this.renderUI();
        });
        (0, dom_1.$)('send-command').onclick = () => this.commandText();
        (0, dom_1.$)('command-input').addEventListener('keydown', e => {
            if (e.key === 'Enter')
                this.commandText();
        });
        window.addEventListener('resize', () => this.renderer.resize());
        window.addEventListener('pagehide', () => this.voyage.log.flush());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.voyage.log.flush();
                this.world.paused = true;
                this.keys.clear();
                this.renderUI();
            }
        });
        window.addEventListener('keydown', e => {
            if (this.panels.current === 'voyage') {
                this.voyage.key(e);
                return;
            }
            if (e.target?.matches('input,textarea,select'))
                return;
            if (this.modalOpen) {
                if (e.key === 'Escape')
                    this.panels.close();
                return;
            }
            if (this.view.hero && this.tour.active?.voyage && e.key.startsWith('Arrow'))
                e.preventDefault();
            this.keys.add(e.key.toLowerCase());
            if (e.repeat)
                return;
            if (this.view.hero && !e.metaKey && !e.ctrlKey && !e.altKey) {
                if (this.tour.active?.voyage && e.key.toLowerCase() === 'v') {
                    e.preventDefault();
                    this.pilot.toggleCamera();
                    return;
                }
                if (e.key === '1' || e.key === '2') {
                    e.preventDefault();
                    this.pilot.activate(e.key);
                    return;
                }
                if (e.key.toLowerCase() === 'c') {
                    this.pilot.switchStyle();
                    return;
                }
                if (e.key.toLowerCase() === 't') {
                    this.pilot.target();
                    return;
                }
            }
            const voyage = this.tour.active?.voyage;
            if (voyage) {
                if (e.key === 'Escape' || e.key.toLowerCase() === 'b') {
                    e.preventDefault();
                    if (this.deck.hide())
                        return;
                    if (this.view.pending) {
                        this.view.pending = undefined;
                        this.renderUI();
                        return;
                    }
                    this.voyage.pause();
                    return;
                }
                if (e.code === 'Tab')
                    return;
                if (voyage.mode === 'pilot' && ['h', 'p', 'r', 'm', 'f', 'v'].includes(e.key.toLowerCase()))
                    return;
                if (!this.view.hero && e.key === '1') {
                    e.preventDefault();
                    (0, dom_1.$)('voyage-all').click();
                    return;
                }
            }
            if (e.code === 'Tab') {
                e.preventDefault();
                clean();
                return;
            }
            if (e.code === 'Space') {
                e.preventDefault();
                this.togglePause();
            }
            else if (e.key.toLowerCase() === 'p')
                this.hero();
            else if (e.key.toLowerCase() === 'r')
                this.breakAway();
            else if (e.key.toLowerCase() === 'g') {
                this.view.sensorWash = !this.view.sensorWash;
                this.renderUI();
            }
            else if (e.key.toLowerCase() === 'v')
                this.frameMap();
            else if (e.key.toLowerCase() === 'f')
                this.renderer.frame(this.world.ships.filter(s => s.team === 0 && !s.neutral));
            else if (e.key.toLowerCase() === 'b')
                this.panels.foundry();
            else if (e.key.toLowerCase() === 'm')
                this.view.pending = 'move';
            else if (e.key.toLowerCase() === 'h')
                this.issueMission('hold');
            else if (e.key.toLowerCase() === 'x') {
                this.view.internals = !this.view.internals;
                this.renderUI();
            }
            else if (e.key === 'Escape') {
                if (this.deck.hide())
                    return;
                if (this.view.pending) {
                    this.view.pending = undefined;
                    this.pushTarget = undefined;
                    this.renderUI();
                    return;
                }
                if (this.view.hero)
                    this.hero();
                else
                    this.select([]);
            }
            else if (e.key === '1')
                this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
            else if (['2', '3', '4', '5'].includes(e.key)) {
                const hull = ['needle', 'cormorant', 'bastion', 'leviathan'][Number(e.key) - 2];
                this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === hull && s.parts.length > 0).map(s => s.id));
            }
        });
        window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
        window.addEventListener('blur', () => {
            this.keys.clear();
            if (this.tour.active?.voyage && !this.world.ended) {
                this.world.paused = true;
                this.renderUI();
            }
        });
        const canvas = this.renderer.canvas;
        const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
        let start = null;
        const touches = new Map();
        let pinch = null;
        let pinched = false;
        canvas.addEventListener('contextmenu', e => e.preventDefault());
        canvas.addEventListener('wheel', e => { e.preventDefault(); if (this.view.hero) {
            this.pilot.zoom(Math.exp(-e.deltaY * .0012));
            return;
        } const r = canvas.getBoundingClientRect(); this.renderer.zoomAt(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        canvas.addEventListener('pointerdown', e => {
            canvas.focus();
            canvas.setPointerCapture(e.pointerId);
            const p = pos(e);
            if (e.pointerType === 'touch') {
                touches.set(e.pointerId, p);
                if (touches.size === 2) {
                    const [a, b] = Array.from(touches.values());
                    pinch = { d: (0, math_1.dist)(a, b), zoom: this.view.zoom, center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, x: this.view.x, y: this.view.y };
                    pinched = true;
                    start = null;
                    return;
                }
            }
            start = { ...p, button: e.button, shift: e.shiftKey, cx: this.view.x, cy: this.view.y };
        });
        canvas.addEventListener('pointermove', e => {
            const p = pos(e);
            if (touches.has(e.pointerId))
                touches.set(e.pointerId, p);
            if (pinch && touches.size === 2) {
                const [a, b] = Array.from(touches.values());
                if (this.view.hero && this.tour.active?.voyage)
                    this.pilot.pan();
                this.view.zoom = (0, math_1.clamp)(pinch.zoom * (0, math_1.dist)(a, b) / Math.max(1, pinch.d), .004, 8);
                this.view.x = pinch.x - ((a.x + b.x) / 2 - pinch.center.x) / this.view.zoom;
                this.view.y = pinch.y - ((a.y + b.y) / 2 - pinch.center.y) / this.view.zoom;
                return;
            }
            if (start && (0, math_1.dist)(start, p) > 7) {
                const look = this.view.hero && this.tour.active?.voyage && !this.view.pending;
                if (look || start.button === 1 || start.button === 2 || e.altKey) {
                    if (look) {
                        this.pilot.pan();
                        start.panned = true;
                    }
                    this.view.x = start.cx - (p.x - start.x) / this.view.zoom;
                    this.view.y = start.cy - (p.y - start.y) / this.view.zoom;
                }
                else if (!this.view.hero)
                    this.view.drag = { a: { x: start.x, y: start.y }, b: p };
            }
            else
                this.view.hover = this.pick(p.x, p.y)?.id;
        });
        canvas.addEventListener('pointerup', e => {
            const p = pos(e);
            touches.delete(e.pointerId);
            if (pinched) {
                if (touches.size === 0) {
                    pinch = null;
                    pinched = false;
                }
                return;
            }
            if (!start)
                return;
            const s = start;
            start = null;
            if (s.panned || (0, math_1.dist)(s, p) > 8) {
                if (this.view.drag) {
                    const a = this.renderer.toWorld(s.x, s.y), b = this.renderer.toWorld(p.x, p.y);
                    const selected = this.world.ships.filter(x => x.team === 0 && !x.neutral && x.parts.length > 0 && x.x >= Math.min(a.x, b.x) && x.x <= Math.max(a.x, b.x) && x.y >= Math.min(a.y, b.y) && x.y <= Math.max(a.y, b.y)).map(s => s.id);
                    this.select(s.shift ? [...this.view.selected, ...selected] : selected);
                }
                this.view.drag = undefined;
                return;
            }
            const hit = this.pick(p.x, p.y), point = this.renderer.toWorld(p.x, p.y);
            if (this.view.hero && !this.view.pending) {
                if (hit?.team === 1 && !hit.neutral)
                    this.pilot.target(hit.id);
                return;
            }
            if (this.view.pending) {
                const kind = this.view.pending;
                if (kind === 'ram') {
                    if (!hit || hit.team !== 1 || hit.neutral) {
                        (0, dom_1.toast)('Choose a live hostile contact. Esc cancels.');
                        return;
                    }
                    this.issueMission('ram', hit.id);
                }
                else if (kind === 'push') {
                    if (!this.pushTarget) {
                        if (!hit || hit.team === 0 || hit.neutral) {
                            (0, dom_1.toast)('Choose an observed enemy hull or wreck. Grapples require power and close range.');
                            return;
                        }
                        this.pushTarget = hit.id;
                        this.notice('CLICK WHERE TO DRIVE THE WRECK');
                        return;
                    }
                    this.issueMission('push', this.pushTarget, point);
                }
                else if (kind === 'escort') {
                    if (!hit || hit.team !== 0) {
                        (0, dom_1.toast)('Choose a friendly ship to protect.');
                        return;
                    }
                    this.issueMission('escort', hit.id);
                }
                else if (kind === 'move')
                    this.issueMission('move', undefined, point);
                else
                    this.issueMission(kind, hit?.id);
                return;
            }
            const rock = !hit && this.world.terrain.find(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 &&
                (0, math_1.dist)(point, t) <= t.radius && (0, tiles_1.segmentPolygon)(point, point, (0, asteroids_1.rockPolygon)(t)) !== undefined);
            if (s.button === 2) {
                if (hit && hit.team === 1 && !hit.neutral) {
                    this.issueMission('engage', hit.id);
                }
                else if (rock) {
                    const ships = this.selected().map(ship => ship.id);
                    if (!ships.length) {
                        (0, dom_1.toast)('Select ships to fire on this rock.');
                        return;
                    }
                    if (this.order({ type: 'target', ships, target: rock.id, duration: 18, note: 'Break asteroid' }).ok)
                        (0, dom_1.toast)('Break rock · 18 s priority for guns in range and arc. Course unchanged.');
                }
                else
                    this.issueMission('move', undefined, point);
                return;
            }
            if (rock) {
                (0, dom_1.toast)('Asteroid · ' + Math.ceil(100 * (rock.hp ?? 1) / (rock.maxHp ?? 1)) + '% intact · Right-click to fire');
                return;
            }
            if (hit?.neutral) {
                this.view.x = hit.x;
                this.view.y = hit.y;
                (0, dom_1.toast)(`${hit.name} · neutral infrastructure · no command authority`);
            }
            else if (hit?.team === 0) {
                const ids = s.shift ? new Set(this.view.selected) : new Set();
                if (s.shift && ids.has(hit.id))
                    ids.delete(hit.id);
                else
                    ids.add(hit.id);
                this.select([...ids]);
            }
            else if (hit?.team === 1) {
                this.view.x = hit.x;
                this.view.y = hit.y;
                if (this.selected().length && !hit.neutral)
                    this.issueMission('engage', hit.id);
                else {
                    const c = this.world.contacts[0].get(hit.id);
                    (0, dom_1.toast)(c ? `${c.name} · confidence ${Math.round(c.confidence * 100)}%. Select friendlies to issue an attack.` : 'No authorized contact.');
                }
            }
            else
                this.select([]);
        });
        canvas.addEventListener('pointercancel', () => { start = null; pinch = null; pinched = false; touches.clear(); this.view.drag = undefined; });
        canvas.addEventListener('dblclick', e => {
            if (this.view.hero && this.tour.active?.voyage)
                return;
            const r = canvas.getBoundingClientRect(), s = this.pick(e.clientX - r.left, e.clientY - r.top);
            if (s?.team === 0 && !s.neutral) {
                this.select([s.id]);
                this.focus();
            }
        });
        (0, dom_1.$)('minimap').addEventListener('pointerdown', e => { if (this.view.hero && this.tour.active?.voyage)
            this.pilot.pan(); const c = (0, dom_1.$)('minimap'), r = c.getBoundingClientRect(); const scale = (0, outskirts_1.overviewScale)(this.world, c.width, c.height); this.view.x = ((e.clientX - r.left) / r.width * c.width - c.width / 2) / scale; this.view.y = ((e.clientY - r.top) / r.height * c.height - c.height / 2) / scale; });
    }
    pick(x, y) {
        const p = this.renderer.toWorld(x, y);
        const candidates = this.world.ships.filter(s => s.parts.length && (s.team === 0 && !s.neutral || (0, observation_1.fullView)(this.world)));
        if (!(0, observation_1.fullView)(this.world))
            candidates.push(...this.world.contacts[0].values());
        return candidates.map(s => ({ s, d: (0, math_1.dist)(p, s) })).filter(v => {
            const item = v.s;
            if ('parts' in item && item.compound)
                return Boolean((0, tiles_1.raycastTile)(item, p, p));
            if ('snapshot' in item && item.snapshot?.compound) {
                const local = (0, math_1.rotate)(p.x - item.x, p.y - item.y, -item.bearing);
                return item.snapshot.tiles.some(t => (0, tiles_1.segmentPolygon)(local, local, (0, tiles_1.tilePolygon)(t)) !== undefined);
            }
            return v.d < Math.max(item.radius * .85, 13 / this.view.zoom);
        }).sort((a, b) => a.d - b.d)[0]?.s;
    }
    commandText() {
        const input = (0, dom_1.$)('command-input');
        const original = input.value.trim(), text = original.toLowerCase();
        if (!text)
            return;
        input.value = '';
        if (text === 'pause') {
            this.world.paused = true;
            return;
        }
        if (text === 'resume' || text === 'play') {
            if (this.world.paused)
                this.togglePause();
            return;
        }
        if (text === 'help') {
            this.panels.help();
            return;
        }
        if (text === 'foundry') {
            this.panels.foundry();
            return;
        }
        if (text === 'agents') {
            this.panels.agents();
            return;
        }
        if (/\ball\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0).map(s => s.id));
        if (/\b(fighters|needles)\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === 'needle').map(s => s.id));
        if (/\b(frigates|cormorants)\b/.test(text))
            this.select(this.world.ships.filter(s => s.team === 0 && !s.neutral && s.hull === 'cormorant').map(s => s.id));
        const ids = this.selected().map(s => s.id);
        if (!ids.length) {
            (0, dom_1.toast)('Select ships, or begin with “all” or “fighters”.');
            return;
        }
        if (/\b(power|divert|boost)\b/.test(text)) {
            const p = /engine/.test(text) ? { engines: .72, weapons: .1, shields: .18 } : /weapon/.test(text) ? { engines: .15, weapons: .7, shields: .15 } : /shield/.test(text) ? { engines: .15, weapons: .1, shields: .75 } : { engines: .34, weapons: .4, shields: .26 };
            this.order({ type: 'power', ships: ids, power: p });
            return;
        }
        if (/\b(release|autonomy|automatic)\b/.test(text)) {
            this.order({ type: 'release', ships: ids });
            return;
        }
        if (/\b(launch|hold wing|recall wing)\b/.test(text)) {
            this.order({ type: 'flight', ships: ids, flightMode: /recall/.test(text) ? 'recall' : /hold/.test(text) ? 'hold' : 'auto' });
            return;
        }
        if (/\b(possess|hero)\b/.test(text)) {
            this.hero();
            return;
        }
        const point = text.match(/(?:move|go)\s+(?:to\s+)?(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
        if (point) {
            this.issueMission('move', undefined, { x: Number(point[1]), y: Number(point[2]) });
            return;
        }
        const target = text.match(/\b([br]\d+(?:-f\d+)?)\b/)?.[1];
        if (/\bram\b/.test(text)) {
            if (target)
                this.issueMission('ram', target);
            else {
                this.view.pending = 'ram';
                this.renderUI();
            }
            return;
        }
        if (/\b(target|aim)\b/.test(text) && /\b(engine|engines|weapons|reactors|brain|brains|center)\b/.test(text)) {
            this.order({ type: 'target', ships: ids, target, focus: /brain/.test(text) ? 'brain' : /reactor/.test(text) ? 'reactors' : /engine/.test(text) ? 'engines' : /weapon/.test(text) ? 'weapons' : 'center' });
            return;
        }
        if (/\b(break away|break contact|disengage)\b/.test(text)) {
            this.breakAway();
            return;
        }
        if (/\b(push|salvage|wreck driver)\b/.test(text)) {
            this.issueMission('push', target);
            return;
        }
        if (/\b(retreat|withdraw)\b/.test(text)) {
            this.issueMission('retreat');
            return;
        }
        if (/\b(hold|stop)\b/.test(text)) {
            this.issueMission('hold');
            return;
        }
        if (/\bbroadside\b/.test(text)) {
            this.broadside(/port/.test(text) ? -1 : /starboard/.test(text) ? 1 : undefined, target);
            return;
        }
        if (/\b(strike|bomb run)\b/.test(text)) {
            this.issueMission('strike', target);
            return;
        }
        if (/\borbit\b/.test(text)) {
            this.issueMission('orbit', target);
            return;
        }
        if (/\bflank\b/.test(text)) {
            this.issueMission('flank', target);
            return;
        }
        if (/\b(escort|protect)\b/.test(text) && target) {
            this.issueMission('escort', target);
            return;
        }
        if (/\b(engage|attack|fight|advance)\b/.test(text)) {
            this.issueMission('engage', target);
            return;
        }
        const doctrine = Object.keys(content_1.DOCTRINES).find(k => text.includes(k));
        if (doctrine) {
            this.order({ type: 'doctrine', ships: ids, doctrine });
            return;
        }
        (0, dom_1.toast)('Local parser: “all engage”, “selected retreat”, “power engines”, “move 400, -200”, “orbit r1”. For free-form planning, connect an agent through MCP.');
    }
    runLocalAgents() {
        if (this.world.tick - this.lastAgentTick < 60)
            return;
        this.lastAgentTick = this.world.tick;
        for (const a of this.world.actors) {
            if (a.kind !== 'local' || !a.policy || !(0, ships_1.ownsDescendant)(this.world, a))
                continue;
            const ships = this.world.ships.filter(s => (0, ships_1.inScope)(a, s) && s.parts.length > 0);
            const doc = content_1.DOCTRINES[a.policy];
            for (const s of ships) {
                const obs = (0, observation_1.observe)(this.world, a.id);
                const target = obs.contacts.filter(c => this.world.time - c.seen < 3).sort((x, y) => (0, math_1.dist)(x, s) - (0, math_1.dist)(y, s))[0];
                const low = s.cap.integrity < doc.retreat;
                let mission = low ? { kind: 'retreat' } : { kind: doc.orbit > .5 ? 'orbit' : a.policy === 'sentry' ? 'hold' : 'engage', target: target?.id };
                if (a.policy === 'escort') {
                    const anchor = ships.slice().sort((a, b) => b.cap.mass - a.cap.mass)[0];
                    if (anchor && anchor !== s)
                        mission = { kind: 'escort', target: anchor.id, leash: 600 };
                }
                if (a.channels.includes('movement'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'mission', ships: [s.id], mission, duration: 5, note: 'Local delegated policy' });
                if (a.channels.includes('power'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'power', ships: [s.id], power: low ? doc.withdraw : target ? doc.attack : doc.approach, duration: 5 });
                if (a.channels.includes('targeting'))
                    (0, permissions_2.issue)(this.world, a.id, { type: 'target', ships: [s.id], focus: doc.focus, target: target?.id, duration: 5 });
            }
        }
    }
    installCaptain(parentId, ships, code, name) {
        if (typeof code !== 'string' || code.length > 60000)
            throw Error('Captain code must be under 60 KB');
        const parent = this.world.actors.find(a => a.id === parentId);
        if (!parent)
            throw Error('Unknown actor');
        if (!parent.canInstallCode)
            throw Error('Trusted code deployment was not granted');
        const targets = this.world.ships.filter(s => ships.includes(s.id));
        if (!targets.length || targets.length > 30)
            throw Error('Install on 1–30 ships');
        if (!targets.every(s => (0, permissions_2.permitted)(this.world, parent, s, 'doctrine')))
            throw Error('Captain installation requires doctrine permission');
        if (this.world.actors.length >= 256)
            throw Error('Prototype actor limit reached; start a fresh scenario.');
        const childId = `cap_${++this.world.nextId}`;
        const channels = parent.channels.filter(c => c !== 'doctrine');
        const child = { id: childId, name: name.slice(0, 50), team: parent.team, parent: parent.id, scope: targets.map(s => s.id), observe: 'scope', channels, priority: Math.min(12, parent.priority), canDelegate: false, expires: parent.expires, enabled: true, kind: 'local' };
        this.world.actors.push(child);
        for (const s of targets) {
            this.captains.get(s.id)?.runner.dispose();
            const runner = new runtime_1.CaptainRunner(code, message => (0, dom_1.toast)(message));
            this.captains.set(s.id, { runner, actor: childId, ship: s.id, busy: false, name });
            s.customCaptain = name;
            s.captainMemory = null;
        }
        (0, ships_1.event)(this.world, 'agent', `Installed ${name} on ${targets.length} ship(s) in isolated workers`, 0, targets[0].id, parentId);
        this.observed.add('agent');
        this.renderUI(true);
    }
    runCaptains() {
        if (this.world.tick - this.lastCaptainTick < 15)
            return;
        this.lastCaptainTick = this.world.tick;
        for (const entry of this.captains.values()) {
            const w = this.world, s = w.ships.find(s => s.id === entry.ship), a = w.actors.find(a => a.id === entry.actor);
            if (!s || !a || !(0, ships_1.ownsDescendant)(w, a) || entry.busy || !entry.runner.ready)
                continue;
            entry.busy = true;
            const ctx = { tick: w.tick, time: w.time, self: (0, observation_1.ownView)(s), contacts: (0, observation_1.observe)(w, entry.actor).contacts, mission: { ...s.currentMission }, memory: s.captainMemory };
            void entry.runner.decide(ctx).then(decision => {
                if (this.world !== w)
                    return;
                if (decision.mission)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'mission', ships: [s.id], mission: decision.mission, duration: 1.25 });
                if (decision.power)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'power', ships: [s.id], power: decision.power, duration: 1.25 });
                if (decision.flightMode)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'flight', ships: [s.id], flightMode: decision.flightMode, duration: 1.25 });
                if (decision.target || decision.focus || decision.targetPolicy)
                    (0, permissions_2.issue)(w, entry.actor, { type: 'target', ships: [s.id], target: decision.target, focus: decision.focus, targetPolicy: decision.targetPolicy, duration: 1.25 });
                if (decision.memory !== undefined && JSON.stringify(decision.memory).length <= 8192)
                    s.captainMemory = decision.memory;
                if (typeof decision.trace === 'string')
                    (0, ships_1.event)(w, 'agent', `${entry.name}: ${decision.trace.slice(0, 160)}`, s.team, s.id, entry.actor);
            }).catch(e => { (0, dom_1.toast)(e.message); (0, ships_1.event)(w, 'agent', `${entry.name}: fallback after policy failure`, s.team, s.id, entry.actor); entry.runner.dispose(); }).finally(() => entry.busy = false);
        }
    }
    fail(phase, error) {
        const message = error instanceof Error ? error.message : String(error);
        if (this.fault?.phase === phase && this.fault.message === message)
            return;
        this.fault = { phase, message: message.slice(0, 600), tick: this.world.tick };
        this.runtimeErrors.push(this.fault);
        this.runtimeErrors = this.runtimeErrors.slice(-20);
        this.world.paused = true;
        this.accumulator = 0;
        (0, dom_1.$)('runtime-fault-message').textContent = `${phase}: ${message}`;
        (0, dom_1.$)('runtime-fault').classList.remove('hidden');
        (0, dom_1.$)('pause').textContent = '▶';
        console.error('[IRON CHOIR]', phase, message);
    }
    recover() {
        this.fault = undefined;
        this.accumulator = 0;
        this.last = 0;
        this.renderer.recover();
        (0, dom_1.$)('runtime-fault').classList.add('hidden');
        this.renderUI(true); // Stay paused. Recovery never advances the battle blindly.
    }
    diagnostics() {
        const facts = (0, reporting_1.reportFacts)(this.world, 'player');
        return {
            format: 'iron-choir-dogfood/1', version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development',
            sourceHash: document.querySelector('meta[name="iron-choir-source"]')?.getAttribute('content') || 'development',
            userAgent: navigator.userAgent,
            viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
            renderer: { width: this.renderer.width, height: this.renderer.height, status: this.renderer.status,
                frames: this.renderer.renderedFrames, drawnShips: this.renderer.drawnShips },
            passage: this.tour.active?.passage ? this.tour.passage.start : undefined, firstCommand: this.tour.active?.passage ? undefined : this.tour.active?.start, blackwake: this.tour.active?.plan, scenario: this.world.initialConfig, tick: this.world.tick, time: this.world.time, paused: this.world.paused,
            camera: { x: this.view.x, y: this.view.y, zoom: this.view.zoom },
            performance: { fps: this.fps, meanStepMs: this.stepMs, requestedSpeed: this.world.speed, effectiveSpeed: this.effectiveSpeed },
            ...facts, errors: this.runtimeErrors.slice(),
            note: facts.note + ' No bridge tokens, URL, or agent code included.'
        };
    }
    exportDiagnostics() { (0, dom_1.download)(`iron-choir-report-${this.world.mode}-${this.world.seed}-t${this.world.tick}.json`, this.diagnostics()); (0, dom_1.toast)('Local report exported: build, seed, recent orders, observations, and runtime health.'); }
    frame(t) {
        try {
            if (!this.fault)
                this.advanceFrame(t);
        }
        catch (error) {
            this.fail('frame', error);
        }
        finally {
            // A failed draw must not permanently kill the animation lifecycle.
            requestAnimationFrame(n => this.frame(n));
        }
    }
    advanceFrame(t) {
        const dt = Math.min(.1, (t - (this.last || t)) / 1000);
        this.last = t;
        this.score.frame(t);
        if (this.panels.current === 'voyage')
            return;
        this.fps = this.fps * .93 + (.07 / Math.max(.001, dt));
        if ((!this.view.hero || this.tour.active?.voyage) && !this.modalOpen) {
            if (this.view.hero && ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].some(k => this.keys.has(k)))
                this.pilot.pan();
            const pan = 650 * dt / this.view.zoom;
            if (this.keys.has('arrowleft'))
                this.view.x -= pan;
            if (this.keys.has('arrowright'))
                this.view.x += pan;
            if (this.keys.has('arrowup'))
                this.view.y -= pan;
            if (this.keys.has('arrowdown'))
                this.view.y += pan;
        }
        if (!this.world.paused && this.renderer.resize()) {
            this.accumulator += dt * this.world.speed;
            this.accumulator = Math.min(this.accumulator, Math.max(.3, this.world.speed * .12));
            let count = 0;
            const begin = performance.now();
            while (this.accumulator >= math_1.DT && count < 36) {
                const before = performance.now();
                this.runLocalAgents();
                if (this.view.hero)
                    this.pilot.tick();
                this.tour.step(1);
                if (this.trials.sample()) {
                    this.accumulator = 0;
                    this.renderUI(true);
                    break;
                }
                if (this.tour.active && (this.world.ended || this.world.paused)) {
                    this.accumulator = 0;
                    this.renderUI(true);
                    break;
                }
                this.runCaptains();
                this.stepMs = this.stepMs * .9 + (performance.now() - before) * .1;
                this.accumulator -= math_1.DT;
                count++;
                if (performance.now() - begin > 20)
                    break;
            }
        }
        this.effectiveSpeed = this.effectiveSpeed * .92 + .08 * (this.world.paused ? 0 : (0, math_1.clamp)((this.world.time - this.lastSimTime) / Math.max(.001, dt), 0, this.world.speed));
        this.lastSimTime = this.world.time;
        if (this.view.hero)
            this.pilot.update(dt);
        else if (this.tour.active?.voyage)
            this.voyage.hud.track(dt);
        this.renderer.render(this.tour.active?.aftermath?.frame(dt) ?? this.world, t / 1000);
        if (!this.world.ended)
            (0, voyage_recovery_1.drawRecovery)(this.renderer, this.tour.active?.voyage);
        if (t - this.lastUI > 350) {
            this.renderUI();
            this.lastUI = t;
            this.renderer.minimap((0, dom_1.$)('minimap'), this.world);
            if (!this.world.ended)
                (0, voyage_recovery_1.pinRecovery)((0, dom_1.$)('minimap'), this.tour.active?.voyage);
            if (this.tutorialActive)
                this.renderTutorial();
        }
        if (this.score.enabled && this.world.visibility === 'open' && this.world.metrics.shots > this.lastSoundShots) {
            this.score.cue('fire');
        }
        this.lastSoundShots = this.world.metrics.shots;
        if (this.score.enabled) {
            const e = this.world.effects.find(e => e.kind === 'impact' && this.world.time - e.maxLife + e.life > this.lastImpactAudio && e.life > e.maxLife - .12 && (e.ships || []).some(id => this.world.ships.some(s => s.id === id && s.team === 0)));
            if (e) {
                this.lastImpactAudio = this.world.time;
                this.score.cue((e.strength || 0) > .65 ? 'fracture' : 'hit');
            }
        }
        if (this.world.ended && !this.tour.active && !this.lastWon) {
            this.lastWon = true;
            this.notice(this.world.winner === 0 ? 'ENGAGEMENT WON' : 'ENGAGEMENT RESOLVED');
        }
    }
    renderUI(force = false) {
        this.tour.finishIfNeeded();
        const w = this.world, mission = this.tour.mission;
        const meta = mission ? { title: mission.title.toUpperCase(), description: mission.objective, tactic: mission.hint,
            number: this.tour.active?.voyage ? 'VOYAGE' : this.tour.active?.passage ? '0' + (this.tour.passage.start.index + 1) + ' / 03' : this.tour.active?.plan ? '01 / BLACKWAKE' : '0' + (this.tour.active.start.index + 1) + ' / 05' } : panels_1.SCENARIOS[w.mode] || panels_1.SCENARIOS.skirmish;
        document.title = `IRON CHOIR · ${meta.title}`;
        (0, dom_1.$)('sector-name').textContent = meta.title;
        (0, dom_1.$)('battle-title').textContent = meta.title;
        (0, dom_1.$)('battle-subtitle').textContent = meta.description;
        const objective = w.objective;
        (0, dom_1.$)('operation-tip').textContent = meta.tactic;
        const timeLeft = objective?.deadline === undefined ? '' : ' · ' + Math.max(0, Math.ceil(objective.deadline - w.time)) + 's remaining';
        (0, dom_1.$)('objective-status').textContent = objective ? (objective.outcome ? (objective.outcome === 'success' ? 'OBJECTIVE SECURED' : 'OBJECTIVE FAILED') : objective.kind === 'survival' ? `SIEGE ${w.siege?.wave || 1} · HELD ${(0, dom_1.clock)(w.time)} · ${w.siege?.deferred ? 'ENTRY / CAPACITY CHECK · ' : ''}NEXT WAVE ${Math.ceil(Math.max(0, (w.siege?.next || 0) - w.time))}s` : objective.kind === 'reactor' ? `CORE RUN · ${w.reinforcements?.remaining || 0} waves left${timeLeft}` : objective.kind === 'extract' ? `CARGO → EXTRACTION · ${Math.round(objective.progress[0] * 100)}%${timeLeft}` : `${objective.contested ? 'CONTESTED' : 'RELAY CONTROL'} · BLUE ${objective.progress[0].toFixed(1)} / ${objective.duration}s · RED ${objective.progress[1].toFixed(1)} / ${objective.duration}s`) : mission ? mission.objective : 'SANDBOX · NEUTRALIZE OPPOSING OFFENSIVE CAPABILITY';
        (0, dom_1.$)('objective-status').classList.toggle('objective-done', !!objective?.outcome);
        (0, dom_1.$)('operation').textContent = meta.number;
        (0, dom_1.$)('clock').textContent = (0, dom_1.clock)(w.time);
        (0, dom_1.$)('pause').textContent = w.paused ? '▶' : 'Ⅱ';
        (0, dom_1.$)('pause').title = w.paused ? 'Resume [Space]' : 'Pause [Space]';
        const blue = w.ships.filter(s => s.team === 0 && !s.neutral && s.parts.length > 0), redVisible = Array.from(w.contacts[0].values()).filter(c => !c.neutral && w.time - c.seen < 2);
        (0, dom_1.$)('blue-score').textContent = `${blue.filter(s => (0, simulation_1.combatPower)(s) > 0).length} COMBAT-CAPABLE`;
        (0, dom_1.$)('red-score').textContent = (0, observation_1.fullView)(w) ? `${w.ships.filter(s => s.team === 1 && (0, simulation_1.combatPower)(s) > 0).length} HOSTILES` : `${redVisible.length} CONTACT${redVisible.length === 1 ? '' : 'S'}`;
        (0, dom_1.$)('balance-blue').style.width = `${blue.length / (blue.length + redVisible.length || 1) * 100}%`;
        document.querySelectorAll('.speed').forEach(e => e.classList.toggle('active', Number(e.dataset.speed) === w.speed));
        (0, dom_1.$)('toggle-internals').classList.toggle('active', this.view.internals);
        (0, dom_1.$)('toggle-traces').classList.toggle('active', this.view.traces);
        (0, dom_1.$)('toggle-sensors').classList.toggle('active', !!this.view.sensorWash);
        (0, dom_1.$)('toggle-motion').textContent = this.view.reducedMotion ? 'Impact flash: off' : 'Impact flash: on';
        (0, dom_1.$)('sensor-legend').classList.toggle('hidden', false);
        const live = Array.from(w.contacts[0].values()).filter(c => w.time - c.seen <= .5).length;
        (0, dom_1.$)('intel-summary').textContent = `${live} LIVE / ${w.contacts[0].size - live} LAST KNOWN`;
        const finished = !!this.tour.active?.report;
        document.body.classList.toggle('mission-over', finished);
        document.body.classList.toggle('campaign-battle', !!this.tour.active?.plan);
        document.body.classList.toggle('planning', w.paused && !finished);
        (0, dom_1.$)('aftermath').classList.toggle('hidden', !finished || this.modalOpen);
        if (!finished)
            (0, dom_1.$)('outcome-marker').classList.add('hidden');
        const warning = (0, outskirts_1.stormWarning)(w, this.view.selected);
        (0, dom_1.$)('storm-warning').textContent = warning;
        (0, dom_1.$)('storm-warning').classList.toggle('hidden', !warning || this.modalOpen || finished);
        (0, tactical_hud_1.drawCampaignStatus)(this);
        (0, tactical_hud_1.drawPausePlan)(this);
        this.voyage.hud.render();
        this.deck.render();
        this.trials.render();
        (0, dom_1.$)('break-away').disabled = !this.selected().length;
        (0, dom_1.$)('toggle-fog').textContent = w.visibility === 'open' ? 'Full visibility: on' : 'Reveal all';
        (0, dom_1.$)('toggle-fog').classList.toggle('active', w.visibility === 'open');
        (0, dom_1.$)('visibility-mode').value = w.visibility || 'sensors';
        (0, dom_1.$)('vision-note').textContent = w.visibility === 'open' ? 'Both fleets + agents receive live contacts. Tracking and physical cover still apply.' : w.visibility === 'civic' ? 'Powered civic arrays share reports with both sides. Chart outlines are a static survey.' : 'Ship sensors only. A known map does not reveal hidden moving targets.';
        (0, dom_1.$)('hero-button').classList.toggle('active', !!this.view.hero);
        (0, dom_1.$)('hero-button').textContent = this.view.hero ? 'Return [P]' : 'Pilot [P]';
        (0, dom_1.$)('hero-indicator').classList.toggle('hidden', !this.view.hero);
        (0, dom_1.$)('connection-state').textContent = this.bridge?.status || 'LOCAL SIMULATION';
        (0, dom_1.$)('agent-count').textContent = String(w.actors.filter(a => a.team === 0 && a.kind !== 'player' && (0, ships_1.ownsDescendant)(w, a)).length);
        (0, dom_1.$)('performance').textContent = `${this.world.paused ? 'PAUSED' : this.effectiveSpeed.toFixed(1) + '× ACTUAL'} · ${Math.round(this.fps)} FPS · ${this.stepMs.toFixed(1)} MS / TICK · ${w.ships.length} BODIES · SEED ${w.seed}`;
        if (force || w.tick !== this.lastFleetTick) {
            this.lastFleetTick = w.tick;
            const byHull = Object.keys(content_1.HULLS).sort((a, b) => content_1.HULLS[b].nx * (content_1.HULLS[b].cell || 7) - content_1.HULLS[a].nx * (content_1.HULLS[a].cell || 7)).map(h => {
                const list = blue.filter(s => s.hull === h && !s.sortie);
                if (!list.length)
                    return '';
                return `<div class="fleet-group">${content_1.HULLS[h].tag} / ${list.length}</div>` + list.slice(0, 18).map(s => `<button class="fleet-row ${this.view.selected.has(s.id) ? 'selected' : ''}" data-ship="${(0, dom_1.esc)(s.id)}"><span class="ship-icon">${h === 'leviathan' ? '◈' : h === 'needle' ? '›' : '◇'}</span><span class="ship-info"><strong>${(0, dom_1.esc)(s.name)}</strong><span class="tiny"><span>${Math.round(s.cap.generation)} MW</span><span>${s.cap.acceleration < .02 ? 'NO MAIN THRUST' : s.cap.armed + ' ONLINE'}</span></span><span class="meter"><i style="width:${(0, math_1.clamp)(s.cap.integrity * 100, 0, 100)}%;${s.cap.integrity < .3 ? 'background:var(--red)' : ''}"></i></span></span></button>`).join('') + (list.length > 18 ? `<div class="fleet-group">+ ${list.length - 18} MORE · PRESS ${h === 'needle' ? '2' : h === 'cormorant' ? '3' : h === 'bastion' ? '4' : '5'} TO SELECT</div>` : '');
            }).join('');
            const wingRoots = [...new Set(blue.filter(s => s.sortie).map(s => s.sortie.carrierRoot))];
            const wingRows = wingRoots.map(root => { const craft = blue.filter(s => s.sortie?.carrierRoot === root), parent = w.ships.find(s => s.id === root); return `<button class="fleet-row wing-row" data-wing="${(0, dom_1.esc)(root)}"><span class="ship-icon">⋮</span><span class="ship-info"><strong>${(0, dom_1.esc)(parent?.initial.name || 'Detached')} / wing</strong><span class="tiny">${craft.length} surviving bodies · select wing</span></span></button>`; }).join('');
            (0, dom_1.$)('fleet-list').innerHTML = byHull + (wingRows ? '<div class="fleet-group">DEPLOYED WINGS / FINITE</div>' + wingRows : '');
            document.querySelectorAll('[data-wing]').forEach(e => e.onclick = () => this.select(blue.filter(s => s.sortie?.carrierRoot === e.dataset.wing).map(s => s.id)));
            document.querySelectorAll('[data-ship]').forEach(e => e.onclick = ev => { const id = e.dataset.ship; this.select(ev.shiftKey ? [...this.view.selected, id] : [id]); });
            (0, dom_1.$)('part-count').textContent = `${blue.reduce((v, s) => v + s.cap.sections, 0).toLocaleString()} SECTIONS`;
        }
        const key = [...this.view.selected].sort().join('|');
        if (force || key !== this.selectionKey) {
            // A forced telemetry refresh must not fold the player's open diagnostics.
            // Deliberately reset on a different selection; never retain another ship's UI state.
            const expanded = key === this.selectionKey
                ? new Set(Array.from(document.querySelectorAll('#inspect-content details[open]'), d => d.id || d.className))
                : undefined;
            this.selectionKey = key;
            this.inspector();
            if (expanded)
                document.querySelectorAll('#inspect-content details').forEach(d => {
                    d.open = expanded.has(d.id || d.className);
                });
        }
        this.updateInspector();
        if (force && this.renderer.width > 0) {
            this.renderer.minimap((0, dom_1.$)('minimap'), w);
            if (!w.ended)
                (0, voyage_recovery_1.pinRecovery)((0, dom_1.$)('minimap'), this.tour.active?.voyage);
        }
        const compact = this.selected()[0];
        (0, dom_1.$)('selection-strip').classList.toggle('hidden', !compact);
        if (compact) {
            (0, dom_1.$)('strip-name').textContent = compact.name;
            (0, dom_1.$)('strip-stats').textContent = `${content_1.HULLS[compact.hull].tag} · ${Math.round(compact.cap.integrity * 100)}% · ${Math.round(Math.hypot(compact.vx, compact.vy))} m/s`;
        }
        const logs = w.events.filter(e => e.team === 0 && e.kind !== 'order' && !e.text.includes('HULL IMPACT') && w.time - e.time < 12).slice(-2);
        (0, dom_1.$)('event-feed').innerHTML = logs.map(e => `<div class="event-item ${e.kind}"><time>${(0, dom_1.clock)(e.time)}</time>${(0, dom_1.esc)(e.text)}</div>`).join('');
    }
    inspector() {
        const list = this.selected();
        if (!list.length) {
            (0, dom_1.$)('inspect-content').innerHTML = '<div class="empty-inspect"><span>⌖</span><h3>Take command</h3><p>Select a ship to inspect its physical systems, captain, and orders.</p><p style="margin-top:12px">Drag to select a wing. Right-click to command.</p></div>';
            return;
        }
        const s = list[0];
        (0, dom_1.$)('selection-label').textContent = list.length > 1 ? 'TASK GROUP / ' + list.length : 'VESSEL INSPECTOR';
        (0, dom_1.$)('inspect-content').innerHTML = `<div class="inspect-title"><span class="eyebrow">${list.length > 1 ? 'MULTI-VESSEL' : content_1.HULLS[s.hull].tag}</span><h2>${list.length > 1 ? list.length + ' vessels selected' : (0, dom_1.esc)(s.name)}</h2><div class="id-line">${list.length === 1 ? (0, dom_1.esc)(s.id) + ' / ' + (0, dom_1.esc)(s.customCaptain || content_1.DOCTRINES[s.doctrine].name) : 'ORDERS APPLY TO ALL SELECTED SHIPS'}</div></div><canvas class="ship-preview" id="inspect-preview"></canvas><div class="stat-grid"><div><span>INTEGRITY</span><b id="stat-integrity"></b></div><div><span>GENERATION</span><b id="stat-power"></b></div><div><span>ACCELERATION</span><b id="stat-accel"></b></div><div><span id="defense-label">SHIELD CHARGE</span><b id="stat-shield"></b></div><div><span>CONNECTED / MOUNTED</span><b id="stat-guns"></b></div><div><span>POWER ISLANDS</span><b id="stat-networks"></b></div></div><div class="section"><div class="section-heading">POWER ALLOCATION <button id="auto-power">Auto</button></div>${['engines', 'weapons', 'shields'].map(k => `<div class="power-row"><label>${k[0].toUpperCase() + k.slice(1)}</label><input aria-label="${k} power" type="range" min="0" max="100" step="1" id="power-${k}"><output id="power-${k}-value"></output></div>`).join('')}<div class="power-presets"><button data-posture="engines">Thrust</button><button data-posture="weapons">Attack</button><button data-posture="shields">Defend</button></div></div><div class="section"><div class="section-heading">ENERGY RESERVES <span id="power-mode-label"></span></div><div id="energy-readout" class="note"></div><div class="power-presets"><button data-energy="normal">Normal</button><button data-energy="charge">Charge</button><button data-energy="burst">Burst</button></div></div><div class="section hidden" id="regen-section"><div class="section-heading">REGENERATIVE RESERVE <span id="regen-percent"></span></div><progress id="regen-bar" max="1" value="1" aria-label="Regenerative surge reserve"></progress><p class="note" id="regen-readout"></p><div class="power-presets"><button data-regeneration="auto">Auto surge</button><button data-regeneration="hold">Hold reserve</button><button data-regeneration="burst">Mend now</button></div><p class="note">Intrinsic healing never uses biomass. Glands recharge after 4 seconds without hull damage. Missing anatomy still needs finite physical substrate.</p></div><div class="section hidden" id="flight-section"><div class="section-heading">FLIGHT DECKS <span id="flight-count"></span></div><p class="note" id="flight-status"></p><div class="power-presets"><button data-flight="auto">Auto wing</button><button data-flight="assault">Assault</button><button data-flight="defend">Defend</button><button data-flight="hold">Hold stock</button><button data-flight="recall">Recall wing</button></div><button class="mini-button wide-button" id="select-wing">Select deployed wing</button><p class="note">Recall regroups survivors. No free repair, docking or resupply.</p></div><div class="section"><div class="section-heading">CURRENT INTENT</div><div class="intent-text" id="intent-text"></div><div class="intent-by" id="intent-by"></div><div id="helm-readout" class="helm-readout"></div><div class="helm-buttons"><button id="broadside-port">Port battery</button><button id="broadside-starboard">Starboard</button></div><div id="gunnery-status" class="gunnery-status"></div><details class="combat-receipt"><summary>Combat contribution</summary><div id="combat-receipt" class="helm-readout"></div><p id="battery-reason" class="note"></p></details><details class="captain-receipt" id="ai-decisions"><summary>Captain decisions & regeneration</summary><p class="note" id="tactical-status"></p><div class="helm-readout" id="tactical-options"></div><p class="note" id="growth-status"></p><p class="note" id="service-status"></p></details><div id="system-warning" class="system-warning hidden"></div><div class="helm-buttons"><button id="range-close" title="Close to 55% of maximum weapon range">Close range</button><button id="range-far" title="Stand off at 90% of maximum weapon range">Stand off</button><button id="reverse-orbit">Reverse orbit</button><button id="inspect-break">Break away</button></div><button class="mini-button wide-button" id="return-autonomy">Release my overrides</button></div><div class="section"><div class="section-heading">TARGET SELECTION</div><select id="target-policy" style="width:100%;margin-bottom:12px"><option value="threat">Prioritize active threats</option><option value="nearest">Nearest contact</option><option value="finish">Finish vulnerable targets</option></select><div class="power-presets"><button id="focus-reactors">Reactor focus</button><button id="focus-brain" title="Aim toward a brain only when one is visible in a detailed contact report. Armor still blocks the shot.">Ganglion</button><button id="focus-auto">Auto focus</button></div><div class="section-heading">CAPTAIN DOCTRINE</div><select id="doctrine-select" style="width:100%;font-size:11px">${Object.values(content_1.DOCTRINES).map(d => `<option value="${d.id}" ${d.id === s.doctrine ? 'selected' : ''}>${d.name}</option>`).join('')}</select><div class="inspect-actions"><button id="focus-ship">Focus</button><button id="inspect-damage">Systems lab</button><button id="refit-ship">Refit</button></div></div>`;
        for (const k of ['engines', 'weapons', 'shields']) {
            (0, dom_1.$)(`power-${k}`).oninput = e => {
                const value = Number(e.target.value) / 100;
                const before = this.selected()[0]?.power || { engines: .34, weapons: .4, shields: .26 };
                const rest = 1 - before[k];
                const p = { ...before };
                p[k] = value;
                for (const other of ['engines', 'weapons', 'shields'])
                    if (other !== k)
                        p[other] = (1 - value) * (rest > .001 ? before[other] / rest : .5);
                this.order({ type: 'power', ships: this.selected().map(s => s.id), power: p });
                for (const ship of this.selected())
                    ship.power = { ...p };
                this.updateInspector();
            };
        }
        (0, dom_1.$)('auto-power').onclick = () => this.order({ type: 'release', ships: this.selected().map(s => s.id), channels: ['power'] });
        (0, dom_1.$)('return-autonomy').onclick = () => this.order({ type: 'release', ships: this.selected().map(s => s.id) });
        document.querySelectorAll('[data-posture]').forEach(b => b.onclick = () => {
            const p = b.dataset.posture === 'engines' ? { engines: .75, weapons: .08, shields: .17 } : b.dataset.posture === 'weapons' ? { engines: .1, weapons: .75, shields: .15 } : { engines: .12, weapons: .08, shields: .8 };
            this.order({ type: 'power', ships: this.selected().map(s => s.id), power: p });
            for (const ship of this.selected())
                ship.power = { ...p };
            this.updateInspector();
        });
        (0, dom_1.$)('doctrine-select').onchange = e => this.order({ type: 'doctrine', ships: this.selected().map(s => s.id), doctrine: e.target.value });
        (0, dom_1.$)('broadside-port').onclick = () => this.broadside(-1);
        (0, dom_1.$)('broadside-starboard').onclick = () => this.broadside(1);
        (0, dom_1.$)('range-close').onclick = () => this.setCombatRange(.55);
        (0, dom_1.$)('range-far').onclick = () => this.setCombatRange(.9);
        (0, dom_1.$)('reverse-orbit').onclick = () => this.reverseOrbit();
        (0, dom_1.$)('inspect-break').onclick = () => this.breakAway();
        (0, dom_1.$)('focus-reactors').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'reactors' });
        (0, dom_1.$)('focus-brain').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'brain' });
        (0, dom_1.$)('focus-auto').onclick = () => this.order({ type: 'target', ships: this.selected().map(s => s.id), focus: 'center' });
        (0, dom_1.$)('focus-ship').onclick = () => this.focus();
        (0, dom_1.$)('target-policy').value = (0, permissions_1.winningIntent)(this.world, s, 'targeting')?.targetPolicy || s.initial.targetPolicy || 'threat';
        (0, dom_1.$)('target-policy').onchange = e => this.order({ type: 'target', ships: this.selected().map(s => s.id), targetPolicy: e.target.value });
        document.querySelectorAll('[data-energy]').forEach(b => b.onclick = () => { for (const ship of this.selected()) {
            const power = { ...ship.power, mode: b.dataset.energy };
            this.order({ type: 'power', ships: [ship.id], power });
            ship.power = power;
        } this.updateInspector(); });
        document.querySelectorAll('[data-regeneration]').forEach(b => b.onclick = () => { for (const ship of this.selected().filter(s => s.morphology)) {
            const power = { ...ship.power, regeneration: b.dataset.regeneration };
            this.order({ type: 'power', ships: [ship.id], power });
        } this.updateInspector(); });
        document.querySelectorAll('[data-flight]').forEach(b => b.onclick = () => { this.order({ type: 'flight', ships: this.selected().filter(s => (s.cap.hangars || 0) > 0).map(s => s.id), flightMode: b.dataset.flight }); this.updateInspector(); });
        (0, dom_1.$)('select-wing').onclick = () => { const roots = this.selected().map(s => s.root); this.select(this.world.ships.filter(s => s.sortie && roots.includes(s.sortie.carrierRoot) && s.parts.length > 0).map(s => s.id)); };
        (0, dom_1.$)('inspect-damage').onclick = () => this.panels.damage();
        (0, dom_1.$)('refit-ship').onclick = () => this.panels.foundry();
    }
    updateInspector() {
        const ships = this.selected();
        if (!ships.length || !document.getElementById('stat-integrity'))
            return;
        const s = ships[0], avg = (f) => ships.reduce((a, s) => a + f(s), 0) / ships.length, total = (f) => ships.reduce((a, s) => a + f(s), 0);
        (0, dom_1.$)('stat-integrity').textContent = Math.round(avg(s => s.cap.integrity) * 100) + '%';
        (0, dom_1.$)('stat-power').textContent = Math.round(total(s => s.cap.generation)).toLocaleString() + ' MW';
        (0, dom_1.$)('power-mode-label').textContent = (s.power.mode || 'normal').toUpperCase();
        (0, dom_1.$)('energy-readout').textContent = `${content_1.REACTORS[s.initial.reactorType || 'stable'].label} · ${Math.round(s.cap.stored).toLocaleString()} MJ stored · ${Math.round(s.cap.discharge || 0)} MW discharge. Shield perimeter ${Math.round((s.cap.shieldRadius || s.radius) * 2).toLocaleString()} m.`;
        document.querySelectorAll('[data-energy]').forEach(b => b.classList.toggle('active', (s.power.mode || 'normal') === b.dataset.energy));
        (0, dom_1.$)('stat-accel').textContent = avg(s => s.cap.acceleration).toFixed(1) + ' m/s²';
        const organic = s.cap.brains !== undefined;
        const fields = !organic && ships.length === 1 && s.initial.defense === 'shield' ? (0, voyage_shields_1.shieldReadout)(s, (0, voyage_shields_1.fittedFaces)(s)) : undefined;
        (0, dom_1.$)('defense-label').textContent = organic ? 'NEURAL CONTROL' : fields?.weak ? fields.weak.name.toUpperCase() + ' ' + fields.weak.label.toUpperCase() : 'TOTAL SHIELD';
        (0, dom_1.$)('stat-shield').title = fields?.faces.map(f => f.name + ' ' + f.label).join(' · ') ?? '';
        (0, dom_1.$)('stat-shield').textContent = organic ? `${Math.round((s.cap.controlledFraction || 0) * 100)}% / ${s.cap.brains} brain` : Math.round(total(s => s.shields.reduce((v, x) => v + x, 0))) + ' MJ';
        (0, dom_1.$)('regen-section').classList.toggle('hidden', !organic);
        if (organic) {
            (0, dom_1.$)('energy-readout').textContent = `Metabolic power · ${Math.round(s.cap.stored).toLocaleString()} MJ nutrients. ${Math.round(s.cap.regrowthMass || 0).toLocaleString()} t fabrication substrate · ${s.cap.missingTissue || 0} missing sections. No shields.`;
            const reserve = (s.cap.regenCapacity || 0) > 0 ? (s.cap.regenCharge || 0) / s.cap.regenCapacity : 0, regen = s.regeneration;
            (0, dom_1.$)('regen-percent').textContent = Math.round(reserve * 100) + '%';
            (0, dom_1.$)('regen-bar').value = reserve;
            (0, dom_1.$)('regen-readout').textContent = `${(regen?.phase || 'ready').toUpperCase()} · ${(s.cap.passiveRepairRate || 0).toFixed(1)} HP/s intrinsic + ${(s.cap.burstRepairRate || 0).toFixed(1)} HP/s surge. ${regen?.reason || 'Powered glands ready'}${regen?.delay ? ' · recharge in ' + regen.delay.toFixed(1) + 's' : ''}.`;
            document.querySelectorAll('[data-regeneration]').forEach(b => b.classList.toggle('active', (s.power.regeneration || 'auto') === b.dataset.regeneration));
        }
        (0, dom_1.$)('stat-guns').textContent = total(s => s.cap.armed) + ' / ' + total(s => s.cap.weapons);
        (0, dom_1.$)('stat-networks').textContent = String(total(s => s.cap.networks));
        for (const k of ['engines', 'weapons', 'shields']) {
            const input = (0, dom_1.$)(`power-${k}`);
            if (document.activeElement !== input)
                input.value = String(Math.round(s.power[k] * 100));
            (0, dom_1.$)(`power-${k}-value`).textContent = Math.round(s.power[k] * 100) + '%';
        }
        const helm = (0, permissions_1.winningIntent)(this.world, s, 'movement');
        const pending = this.world.paused && !this.world.ended;
        (0, dom_1.$)('intent-text').textContent = pending ? (helm?.mission ?
            `On resume · ${helm.mission.kind.toUpperCase()}${helm.mission.target ? ' → ' + helm.mission.target : ''}` :
            helm?.manual ? 'Manual control' : 'Captain chooses maneuver') : s.trace;
        const tactic = s.tactical, growth = s.growth;
        (0, dom_1.$)('tactical-status').textContent = tactic ? `${tactic.role.toUpperCase()} · ${tactic.reason}${tactic.progress?.stalled ? ' · Progress stalled: re-solving approach' : ''}` : 'Captain follows the assigned wing or stationary doctrine.';
        (0, dom_1.$)('tactical-options').innerHTML = (tactic?.alternatives || []).map(o => `<span class="wide" title="${(0, dom_1.esc)(o.reason)}">${(0, dom_1.esc)(o.role)} <b>${o.eligible ? o.score.toFixed(0) + ' utility' : 'not feasible'}</b></span>`).join('');
        (0, dom_1.$)('growth-status').textContent = s.morphology ? `${(growth?.phase || 'idle').toUpperCase()} · ${growth?.reason || 'Anatomy intact'} · ${growth?.regrown || 0} sections regrown${growth?.needed ? ' · bud ' + Math.round(growth.work / growth.needed * 100) + '%' : ''}. Destroyed brains never regrow; detached limbs remain separate bodies.` : '';
        (0, dom_1.$)('service-status').textContent = s.support ? `${s.support.phase.toUpperCase()} · ${s.support.reason}. ${Math.round(s.support.restored)} HP restored · ${Math.round(s.support.stock)} maintenance charges left.` : (s.cap.serviceRate || 0) > 0 ? `NANOFORGE · ${Math.round(s.cap.serviceRate || 0)} HP/s maximum supplied work · ${Math.round(s.cap.serviceStock || 0)} charges. Waiting for a useful allied casualty.` : '';
        (0, dom_1.$)('intent-by').textContent = `NAV ${pending ? helm?.actor || 'captain' : s.activeBy.movement} · POWER ${pending ? (0, permissions_1.winningIntent)(this.world, s, 'power')?.actor || 'captain' : s.activeBy.power}`;
        const n = s.navigation, speed = Math.hypot(s.vx, s.vy);
        (0, dom_1.$)('helm-readout').innerHTML = `<span>SPEED <b>${Math.round(speed)} m/s</b></span><span>STOPPING <b>${n.brakingDistance !== null && Number.isFinite(n.brakingDistance) ? Math.round(n.brakingDistance) + ' m' : 'NO BRAKING'}</b></span>${n.range !== undefined ? `<span>OBS. RANGE <b>~${Math.round(n.range)} / ${Math.round(n.desiredRange || 0)} m</b></span><span>CLOSURE <b>${Math.round(n.closingSpeed || 0)} m/s</b></span>` : ''}${n.avoiding ? `<span class="wide">AVOIDING <b>${(0, dom_1.esc)(n.avoiding)}</b></span>` : ''}`;
        const decks = total(s => s.cap.hangars || 0);
        (0, dom_1.$)('flight-section').classList.toggle('hidden', !decks);
        if (decks) {
            (0, dom_1.$)('flight-count').textContent = `${total(s => s.cap.reserveCraft || 0)} reserve / ${total(s => s.flight?.active || 0)} active`;
            (0, dom_1.$)('flight-status').textContent = s.flight ? `${s.flight.phase || 'muster'} · sortie ${s.flight.sorties || 0} · ${s.flight.reason} · ${Math.round(s.flight.progress * 100)}% cycle · ${s.flight.available}/${s.flight.bays} powered decks · ${s.parts.filter(p => p.hp > 0 && p.deck?.protected).length} sheltered ports` : 'Decks ready · resume to begin launch work';
            const mode = (0, permissions_1.winningIntent)(this.world, s, 'targeting')?.flightMode || s.initial.flightMode || 'auto';
            document.querySelectorAll('[data-flight]').forEach(b => b.classList.toggle('active', b.dataset.flight === mode));
        }
        const stats = s.combat;
        (0, dom_1.$)('combat-receipt').innerHTML = `<span>MAIN / DEFENSE SHOTS <b>${stats?.primaryShots || 0} / ${stats?.secondaryShots || 0}</b></span><span>SHIELD WORK <b>${Math.round(stats?.shieldDamage || 0).toLocaleString()} MJ</b></span><span>STRUCTURAL DAMAGE <b>${Math.round(stats?.hullDamage || 0).toLocaleString()}</b></span><span>ION DRAIN <b>${Math.round(stats?.ionDrain || 0)} MJ</b></span><span>DEFENSE COOLING <b>${stats?.coolingMounts || 0} mounts</b></span><span>ACQUIRING TRACK <b>${stats?.acquiringMounts || 0} mounts</b></span>${organic ? `<span>CONTACT HITS <b>${stats?.contactHits || 0}</b></span><span>CONTACT HULL DAMAGE <b>${Math.round(stats?.contactDamage || 0).toLocaleString()}</b></span><span>PASSIVE / SURGE MENDING <b>${Math.round(s.regeneration?.passiveRestored || 0)} / ${Math.round(s.regeneration?.burstRestored || 0)} HP</b></span>` : ''}${(s.cap.grappleForce || 0) > 0 ? `<span class="wide">GRAPPLE <b>${s.grapple ? Math.round(s.grapple.force).toLocaleString() + ' kN → ' + (0, dom_1.esc)(s.pushPlan?.wreck || '') : (0, dom_1.esc)(s.pushPlan?.phase || 'seeking ammunition')}</b></span>${s.pushPlan ? `<span>LAUNCH TARGET <b>${Math.round(s.pushPlan.plannedSpeed || 0)} m/s</b></span><span>INITIAL RUNWAY <b>${((s.pushPlan.runway || 0) / 1000).toFixed(1)} km</b></span><span>COAST ETA <b>${s.pushPlan.flightTime !== undefined ? Math.round(s.pushPlan.flightTime) + ' s' : 'NOT ALIGNED'}</b></span>` : ''}` : ''}`;
        (0, dom_1.$)('battery-reason').textContent = (0, components_1.capabilityReason)(s) || (stats?.lastVolley !== undefined && this.world.time - stats.lastVolley < 3 ? 'Batteries engaging · secondary defense is independently tasked.' : stats?.blocked || 'Awaiting an observed firing solution.');
        const bombs = s.parts.filter(p => p.hp > 0 && p.kind === 'bomb'), guns = s.parts.filter(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind));
        const ready = guns.filter(p => p.cooldown < .1 && p.connected && p.supplied > .03).length;
        (0, dom_1.$)('gunnery-status').innerHTML = `<span>WEAPON REACH <b>${((0, simulation_1.weaponRange)(s) / 1000).toFixed(1)} km</b></span><span>SENSORS <b>${(s.cap.sensors / 1000).toFixed(1)} km</b></span><span>MAIN BATTERY <b>${ready}/${guns.length} ready</b></span><span>TRACKING <b>${Math.round((s.aimQuality ?? s.cap.tracking ?? 0) * 100)}%</b></span>${bombs.length ? `<span class="wide">BOMB BAYS <b>${bombs.filter(p => p.cooldown < .1).length}/${bombs.length} ready · next in ${Math.max(0, Math.min(...bombs.map(p => p.cooldown))).toFixed(1)}s</b></span>` : ''}`;
        const warnings = [];
        const failure = (0, components_1.capabilityReason)(s);
        if (failure)
            warnings.push(failure.toUpperCase());
        if (s.cap.brains !== undefined)
            warnings.push(`NEURAL CONTROL — ${s.cap.brains} powered brain · ${Math.round((s.cap.controlledFraction || 0) * 100)}% tissue connected · ${Math.round(s.cap.repairStock)} biomass.`);
        if (s.cap.acceleration < .02 && !failure)
            warnings.push('DRIVES UNAVAILABLE — drift persists; turning and guns are independent.');
        if (!s.cap.anchored && s.cap.turn <= 1e-8)
            warnings.push('TURN AUTHORITY LOST — angular momentum persists.');
        if (s.cap.armed === 0 && s.cap.weapons > 0)
            warnings.push('WEAPON POWER DISCONNECTED — mounted guns have no live bus.');
        else if (s.cap.armed > 0 && s.cap.firepower < .1)
            warnings.push('WEAPONS POWER-STARVED — check allocation.');
        if (s.cap.repairRate > 0)
            warnings.push(`REPAIR READY — ${s.cap.repairRate.toFixed(1)} HP/s potential; ${Math.round(s.cap.repairStock)} fabrication/maintenance stock remains. ${s.morphology ? 'Missing sections regrow from controlled tissue; no brain resurrection.' : 'Surviving material repair only.'}`);
        (0, dom_1.$)('system-warning').classList.toggle('hidden', !warnings.length);
        (0, dom_1.$)('system-warning').textContent = warnings.join(' ');
        this.renderer.preview((0, dom_1.$)('inspect-preview'), s, this.view.internals);
    }
    renderTutorial() {
        const el = (0, dom_1.$)('tutorial-card');
        el.classList.toggle('hidden', !this.tutorialActive);
        if (!this.tutorialActive)
            return;
        const lessons = [
            ['TAKE THE HELM', 'Enemy weapons are safed. Select Resolute. Right-click open space, or press M and click a waypoint. Space pauses.', 'move'],
            ['POWER IS CAPABILITY', 'Move the Engines power slider or choose the Thrust preset. Watch acceleration and weapon cadence change.', 'power'],
            ['ENTER THE FIGHT', 'Give Engage or Orbit. Click an enemy to focus it. Pause with Space whenever you need to think.', 'engage'],
            ['BECOME THE FIGHTER HERO', 'Press P to possess your selected ship. W/S thrust or reverse, A/D turn, Q/E strafe. Release to coast. Shift brakes. P returns control and resumes the mission.', 'hero'],
            ['READ A PHYSICAL FAILURE', 'Open Systems lab. Cut the main drives, then resume. Your weapons and rotational authority can survive.', 'damage'],
            ['DESIGN THE NEXT ITERATION', 'Open Foundry. Fit a hull, change armor, power, and weapons, then test your design in a duel.', 'foundry'],
            ['DELEGATE, THEN SCALE', 'Open Agents and give a local policy only movement or power authority. Then try The Iron Line or a 120-ship battle.', 'agent']
        ];
        const item = lessons[Math.min(this.tutorialStep, lessons.length - 1)];
        el.innerHTML = `<span class="eyebrow">FLIGHT ACADEMY / ${this.tutorialStep + 1} OF ${lessons.length}</span><h3>${item[0]}</h3><p>${item[1]}</p><button id="tutorial-next">${this.observed.has(item[2]) ? '✓ Complete · Next' : 'Skip this lesson →'}</button>`;
        (0, dom_1.$)('tutorial-next').onclick = () => {
            this.tutorialStep++;
            if (this.tutorialStep === 2) {
                for (const ship of this.world.ships)
                    for (const p of ship.parts)
                        if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                            p.cooldown = .6;
                this.notice('LIVE FIRE ENABLED · SPACE TO PAUSE');
            }
            if (this.tutorialStep >= lessons.length) {
                this.tutorialActive = false;
                (0, dom_1.toast)('Academy complete. Your next operation is available in Scenarios.');
            }
            this.renderTutorial();
        };
    }
}
exports.GameApp = GameApp;
let app;
try {
    app = new GameApp();
}
catch (error) {
    const panel = document.getElementById('runtime-fault');
    if (panel)
        panel.classList.remove('hidden');
    const text = document.getElementById('runtime-fault-message');
    if (text)
        text.textContent = 'Startup failed: ' + (error instanceof Error ? error.message : String(error));
    const retry = document.getElementById('recover-render');
    if (retry)
        retry.onclick = () => location.reload();
    console.error('[IRON CHOIR] startup', error);
}
