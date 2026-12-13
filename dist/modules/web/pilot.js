"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Pilot = void 0;
exports.burstSide = burstSide;
exports.helm = helm;
exports.pilotTracks = pilotTracks;
exports.pilotZoom = pilotZoom;
exports.driveReadout = driveReadout;
exports.releaseHelm = releaseHelm;
exports.skillState = skillState;
exports.pilotSkillLine = pilotSkillLine;
exports.volleyLine = volleyLine;
const fire_control_1 = require("../core/fire-control");
const living_helm_1 = require("../core/living-helm");
const bank_readout_1 = require("./bank-readout");
const carriers_1 = require("../core/carriers");
const abilities_1 = require("../core/abilities");
const flight_recorder_1 = require("../core/flight-recorder");
const math_1 = require("../core/math");
const observation_1 = require("../core/observation");
const permissions_1 = require("../core/permissions");
const dom_1 = require("./dom");
function burstSide(keys) {
    if (keys.has('q') !== keys.has('e'))
        return keys.has('q') ? 'port' : 'starboard';
}
// Both layouts submit manual leases. Only the simulation can apply thrust.
function helm(style, keys, heading) {
    const axis = (positive, negative) => Number(keys.has(positive)) - Number(keys.has(negative));
    const x = axis('d', 'a'), y = axis('s', 'w');
    if (style === 'inertial')
        return { heading, turn: x, throttle: axis('w', 's'), strafe: axis('e', 'q'), brake: keys.has('shift') };
    // Both layouts use the same brake jets, including during a drive burst.
    if (keys.has('shift'))
        return { heading, turn: 0, throttle: 0, strafe: 0, brake: true };
    const moving = !!(x || y);
    return { heading: moving ? Math.atan2(y, x) : heading, throttle: moving ? 1 : 0, strafe: 0 };
}
function pilotTracks(w, s) {
    return (0, observation_1.contactsForShip)(w, s).filter(c => !c.neutral && c.team !== s.team && w.time - c.seen <= .5);
}
// Fit the nearest reported encounter if practical, without shrinking the hull
// to a dot for a distant sensor return. The wheel owns zoom after entry.
function pilotZoom(w, s, width, height) {
    const close = (0, math_1.clamp)(Math.min(width * .34, height * .28) / Math.max(140, s.radius * 2.8), .004, 1.45);
    const near = pilotTracks(w, s).sort((a, b) => (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b))[0];
    if (!near)
        return close;
    return (0, math_1.clamp)(Math.min(width * .45 / (Math.abs(near.x - s.x) + near.radius), height * .29 / (Math.abs(near.y - s.y) + near.radius)), close * .39, close);
}
function driveReadout(s) {
    if (s.cap.anchored)
        return 'Anchored';
    if (!s.cap.acceleration)
        return s.cap.engines ? 'Drive offline' : 'Drive lost';
    if (!s.cap.turn)
        return 'Turn offline';
    return s.cap.acceleration.toFixed(1) + ' m/s²';
}
function releaseHelm(s) {
    // A movement-channel release would also cancel the player's standing mission.
    s.intents = s.intents.filter(i => !(i.actor === 'player' && i.manual));
}
const bearing = (r) => String((Math.round(r * 180 / Math.PI) + 450) % 360).padStart(3, '0') + '°';
const skillIcons = {
    reverse: 'M6 6L16 14L26 6M6 14L16 22L26 14M6 28H26',
    boost: 'M6 25L16 16L26 25M6 17L16 8L26 17M11 27L16 23L21 27',
    pounce: 'M3 24Q8 5 16 13Q24 5 29 24L20 18L16 27L12 18ZM11 9L16 4L21 9',
    breach: 'M3 9H9M23 9H29M16 2L24 18L16 14L8 18ZM16 14V30M10 22V26M22 22V26',
    slide: 'M3 16H29M9 10L3 16L9 22M23 10L29 16L23 22M12 10L16 3L20 10M12 27H20M15 22H17',
    brake: 'M5 13H27M5 19H27M10 3L16 9L22 3M10 29L16 23L22 29',
    pivot: 'M7 27V14A9 9 0 0 1 25 14V24M19 18L25 25L31 18M3 27H11',
    salvo: 'M8 24V8M24 24V8M12 18V9L16 3L20 9V18ZM16 21V30M12 22V26M20 22V26',
    barrage: 'M12 26V7L16 2L20 7V26L16 30ZM3 9H9M3 16H9M3 23H9M23 9H29M23 16H29M23 23H29',
    scramble: 'M16 4L19 13L29 18V22L19 20L18 25L22 28H10L14 25L13 20L3 22V18L13 13ZM3 10L9 7M29 10L23 7'
};
const specialArt = {
    'Feeding frenzy': 'M13 29Q1 22 4 5L11 11L7 12L13 19L10 20ZM19 29Q31 22 28 5L21 11L25 12L19 19L22 20ZM16 10V16',
    'Pulse fan': 'M13 26L4 10M16 24V3M19 26L28 10M8 28Q16 21 24 28M3 5L6 7M29 5L26 7',
    'Rocket fan': 'M16 2L19 8V21H13V8ZM5 12L8 8L10 12V24H5ZM22 12L24 8L27 12V24H22ZM16 25V30M7 27V29M25 27V29',
    'Snap lance': 'M14 24L16 2L18 24ZM6 13Q3 26 13 28M26 13Q29 26 19 28M9 8H23',
    'Blast salvo': 'M11 16L4 13L11 10L9 3L16 7L23 3L21 10L28 13L21 16M16 12V28M11 21V30M21 21V30',
    'Shield breaker': 'M13 27Q4 20 4 8L13 4M21 5L28 8Q28 21 19 27M19 2L12 16H20L15 30',
    'Scatter burst': 'M4 6L10 18M11 4L14 16M21 4L18 16M28 6L22 18M10 23L16 20L22 23M10 29L16 26L22 29'
};
function skillState(skill) {
    const seconds = (Math.ceil(skill.remaining * 10) / 10).toFixed(1) + ' s';
    return skill.active ? 'Active' : skill.remaining > 0 ? seconds : skill.blocked || 'Ready';
}
const directional = (id) => id === 'pounce' || id === 'boost' || id === 'slide' || id === 'pivot';
function pilotSkillLine(skill, s, tick) {
    if (skill.active) {
        if (skill.id === 'barrage') {
            if (s.initial.weapon !== 'claw')
                return '3× reload';
            const time = Math.ceil(((s.barrageUntil ?? tick) - tick) * math_1.DT * 10) / 10;
            return '3× bite · ' + time.toFixed(1) + ' s';
        }
        if (skill.id === 'boost' && s.boostSide)
            return 'Dodge · ' + s.boostSide;
        const burn = s.driveBurn;
        if (burn && skill.id === burn.id) {
            const left = burn.until - tick;
            if (burn.id === 'pounce') {
                const moving = left > living_helm_1.POUNCE_BRAKE;
                const phase = moving ? (s.boostSide === 'port' ? 'Slip left' : s.boostSide ? 'Slip right' : burn.returning ? 'Spring back' : 'Leap') : 'Brake';
                return phase + ' · ' + (Math.ceil((moving ? left - living_helm_1.POUNCE_BRAKE : left) * math_1.DT * 10) / 10).toFixed(1) + 's';
            }
            const rush = burn.id === 'breach' && left > abilities_1.BREACH_BRAKE_TICKS;
            const phase = rush ? 'Rush' : burn.id === 'breach' || burn.id === 'brake' ? 'Brake' :
                s.boostSide === 'port' ? 'Port' : 'Starboard';
            const ticks = rush ? left - abilities_1.BREACH_BRAKE_TICKS : left;
            return phase + ' · ' + (Math.ceil(ticks * math_1.DT * 10) / 10).toFixed(1) + 's';
        }
    }
    if (!skill.remaining && !skill.blocked) {
        if (skill.id === 'pounce')
            return 'Dash forward';
        if (directional(skill.id))
            return 'Ready · Q/E + 1';
        if (skill.mounts)
            return 'Ready · ' + skill.mounts + (skill.mounts === 1 ? ' mount' : ' mounts');
    }
    return skillState(skill);
}
function volleyLine(hit) {
    const amount = (n) => n < 1 ? '<1' : Math.round(n).toLocaleString('en-US');
    const fields = [hit.name];
    if (hit.shield > 0)
        fields.push(amount(hit.shield) + ' shield');
    if (hit.hull > 0)
        fields.push(amount(hit.hull) + ' hull');
    if (fields.length === 1)
        fields.push(hit.cover ? 'Hit cover' : 'No damage');
    return fields.join(' · ');
}
class Pilot {
    constructor(app) {
        this.app = app;
        this.style = 'inertial';
        this.heading = 0;
        this.lead = { x: 0, y: 0 };
        this.wingZoom = false;
        this.camera = 'ship';
    }
    enter(s, style) {
        const { view, renderer, keys } = this.app;
        this.app.deck.hide();
        this.chart = { x: view.x, y: view.y, zoom: view.zoom };
        this.lead = { x: 0, y: 0 };
        this.camera = 'ship';
        this.shipZoom = undefined;
        this.springNotice = undefined;
        this.lastVolley = (0, flight_recorder_1.volleyResult)(this.app.world, s.root)?.id;
        this.zoomGoal = undefined;
        view.hero = s.id;
        view.pending = undefined;
        view.x = s.x;
        view.y = s.y;
        view.zoom = pilotZoom(this.app.world, s, renderer.width, renderer.height);
        this.opening = this.app.tour.active?.voyage && this.app.world.tick === 0 ?
            { width: renderer.width, height: renderer.height, zoom: view.zoom } : undefined;
        keys.clear();
        document.body.classList.add('piloting');
        const hud = (0, dom_1.$)('hero-indicator');
        hud.innerHTML = `
            <div class="helm-row">
                <strong id="helm-name"></strong>
                <button id="helm-inertial" title="Ship-relative thrust and free drift [C]">Ship</button>
                <button id="helm-assisted" title="Steer by screen direction with automatic braking [C]">Screen</button>
                <button id="helm-return" title="Resume fleet command">Return <kbd>P</kbd></button>
            </div>
            <div class="helm-row helm-instruments">
                <svg viewBox="-25 -25 50 50" width="46" height="46" aria-hidden="true">
                    <circle r="21" fill="none" stroke="#688297" stroke-dasharray="1 4.5"/>
                    <path id="helm-bow" d="M15 0L-8 -6L-4 0L-8 6Z" fill="currentColor"/>
                    <path id="helm-course" d="M0 0H19M15 -4L19 0L15 4" fill="none" stroke="var(--cyan)" stroke-width="2"/>
                </svg>
                <div><b id="helm-speed"></b><small id="helm-drive"></small></div>
                <div><b id="helm-angle"></b><small id="helm-track"></small></div>
                <button id="helm-target" title="T cycles current hostile reports. Automatic fire stays on."></button>
            </div>
            <div class="helm-row helm-keys"><strong id="helm-state"></strong><div id="helm-help"></div></div>`;
        (0, dom_1.$)('helm-name').textContent = s.name;
        (0, dom_1.$)('helm-return').onclick = () => this.app.hero();
        (0, dom_1.$)('helm-assisted').onclick = () => this.switchStyle('assisted');
        (0, dom_1.$)('helm-inertial').onclick = () => this.switchStyle('inertial');
        (0, dom_1.$)('helm-target').onclick = () => this.target();
        this.mountActions();
        this.switchStyle(style);
        this.update(0);
    }
    exit(restore = true) {
        const { view, keys } = this.app;
        const ship = this.ship();
        if (ship)
            releaseHelm(ship);
        this.camera = 'ship';
        this.shipZoom = undefined;
        view.hero = undefined;
        if (restore && this.chart)
            Object.assign(view, this.chart);
        this.chart = undefined;
        keys.clear();
        document.body.classList.remove('piloting');
        document.getElementById('helm-actions')?.remove();
        document.getElementById('helm-guide')?.remove();
        document.getElementById('helm-view')?.remove();
        document.body.classList.remove('pilot-views');
        document.getElementById('helm-reticle')?.remove();
        (0, dom_1.$)('hero-indicator').classList.add('hidden');
    }
    ship() {
        return this.app.world.ships.find(s => s.id === this.app.view.hero);
    }
    transfer(s) {
        const previous = this.ship(), { view } = this.app;
        if (previous)
            releaseHelm(previous);
        // Retain held keys, steering style, wheel zoom and the surviving
        // hardware's cooldowns. Do not send new orders to the abandoned body.
        if (this.camera !== 'ship')
            this.returnToShip(s);
        view.hero = s.id;
        view.selected = new Set([s.id]);
        view.x = s.x;
        view.y = s.y;
        this.lead = { x: 0, y: 0 };
        this.heading = s.angle;
        (0, dom_1.$)('helm-name').textContent = s.name;
        (0, dom_1.toast)('Helm transferred to the surviving section');
    }
    switchStyle(next = this.style === 'inertial' ? 'assisted' : 'inertial') {
        this.style = next;
        const s = this.ship();
        if (!s)
            return;
        this.heading = s.angle;
        this.app.keys.clear();
        for (const style of ['inertial', 'assisted'])
            (0, dom_1.$)('helm-' + style).setAttribute('aria-pressed', String(style === next));
        (0, dom_1.$)('helm-help').textContent = next === 'inertial' ? 'Release to coast · Click to target · C switch' : 'Auto brake · Click to target · C switch';
        const groups = next === 'inertial' ? [['W S', 'Thrust / reverse'], ['A D', 'Turn'], ['Q E', 'Strafe'], ['Shift', 'Brake']] :
            [['W A S D', 'Screen direction'], ['Shift', 'Brake']];
        (0, dom_1.$)('helm-guide').innerHTML = groups.map(([keys, label]) => '<div>' + keys.split(' ').map(k => '<kbd data-drive="' + k.toLowerCase() + '">' + k + '</kbd>').join('') + label + '</div>').join('');
    }
    target(id) {
        const w = this.app.world, s = this.ship();
        if (!s)
            return;
        const tracks = pilotTracks(w, s).sort((a, b) => (0, math_1.dist)(s, a) - (0, math_1.dist)(s, b));
        const current = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target;
        const next = id ? tracks.find(c => c.id === id) : tracks[tracks.findIndex(c => c.id === current) + 1] ?? tracks[0];
        if (!next) {
            (0, dom_1.toast)('No fresh hostile track from this ship or its radio network.');
            return;
        }
        const receipt = (0, permissions_1.issue)(w, 'player', { type: 'target', ships: [s.id], target: next.id, focus: next.snapshot?.organic ? 'brain' : undefined, note: 'Pilot priority' });
        if (!receipt.ok)
            (0, dom_1.toast)(receipt.message);
        this.update(0);
    }
    mountActions() {
        const actions = document.createElement('div');
        actions.id = 'helm-actions';
        actions.innerHTML = '<output id="helm-feedback" role="status"></output>';
        for (const key of ['1', '2']) {
            const b = document.createElement('button');
            b.id = 'helm-skill-' + key;
            b.setAttribute('aria-keyshortcuts', key);
            b.innerHTML = `<kbd>${key}</kbd><svg viewBox="0 0 32 32" aria-hidden="true"><path/></svg>
                <div><b></b><small></small></div><i></i>`;
            b.onclick = () => this.activate(key);
            actions.append(b);
        }
        const reticle = document.createElement('div');
        reticle.id = 'helm-reticle';
        reticle.setAttribute('aria-hidden', 'true');
        reticle.innerHTML = `<div id="helm-sight"><i></i><span></span><span></span></div><div id="helm-drift"></div><div id="helm-leap" hidden></div><i id="helm-lead" hidden></i>
            <div id="helm-danger" hidden><svg viewBox="-50 -50 100 100" fill="none">
                <path d="M36 -27A45 45 0 0 1 44 -9 M44 9A45 45 0 0 1 36 27" stroke="currentColor" vector-effect="non-scaling-stroke"/>
                <path d="M48 -6L40 0L48 6Z" fill="currentColor"/>
            </svg></div>`;
        const guide = document.createElement('div');
        guide.id = 'helm-guide';
        const views = document.createElement('button');
        views.id = 'helm-view';
        views.textContent = 'View';
        views.setAttribute('aria-expanded', 'false');
        views.onclick = () => views.setAttribute('aria-expanded', String(document.body.classList.toggle('pilot-views')));
        (0, dom_1.$)('hero-button').before(views);
        (0, dom_1.$)('battlefield').append(reticle, actions, guide);
    }
    feedback(message, failed = false) {
        const output = (0, dom_1.$)('helm-feedback');
        output.textContent = message;
        output.classList.toggle('failed', failed);
        output.getAnimations().forEach(a => a.cancel());
        output.animate([{ opacity: 1 }, { opacity: 1, offset: .72 }, { opacity: 0 }], { duration: 1750 });
    }
    activate(key) {
        const w = this.app.world, s = this.ship();
        if (!s || w.ended || this.app.modalOpen)
            return;
        const skill = (0, abilities_1.pilotSkills)(w, s).find(a => a.key === key);
        if (!skill)
            return;
        const blocked = skill.remaining > 0 ? skill.name + ' · ' + skillState(skill) : skill.blocked;
        const side = directional(skill.id) ? burstSide(this.app.keys) : undefined;
        const result = blocked ? undefined : (0, permissions_1.issue)(w, 'player', { type: 'ability', ships: [s.id], ability: skill.id, ...(side ? { boostSide: side } : {}) });
        const ok = result?.ok;
        if (ok)
            this.app.score.cue(skill.id === 'boost' ? 'burst' : skill.id);
        this.feedback(blocked || (!ok ? result?.message :
            skill.id === 'reverse' ? skill.name + ' · backing away' :
                skill.id === 'boost' ? (side ? 'Dodge · ' + side : skill.name + ' · forward thrust') :
                    skill.id === 'pounce' ? (side ? 'Pounce · slip ' + side : s.driveBurn?.returning ? 'Springing back' : 'Pounce · forward') :
                        skill.id === 'breach' ? 'Breach drive · rush then brake' :
                            skill.id === 'slide' ? 'Drift slide · ' + s.boostSide :
                                skill.id === 'pivot' ? 'Snap turn · ' + s.boostSide :
                                    skill.id === 'brake' ? 'Full stop · turn to aim' :
                                        skill.id === 'barrage' && s.initial.weapon === 'claw' ? '3× bite rate · Auto braking for 4 s' :
                                            skill.id === 'salvo' ? skill.name + ' · fired' : skill.id === 'barrage' ? skill.name + ' · 3× reload for 4 s' :
                                                skill.name + ' · rapid launch and 4× wing reload') || 'Unavailable', !ok);
        if (ok && !this.app.view.reducedMotion) {
            const color = getComputedStyle((0, dom_1.$)('helm-skill-' + key)).getPropertyValue('--ink').trim();
            (0, dom_1.$)('helm-skill-' + key).animate([{ boxShadow: 'inset 0 0 26px ' + color + '99, 0 0 16px ' + color + '66' },
                { boxShadow: 'none' }], { duration: 530 });
            (0, dom_1.$)('helm-reticle').animate([{ outline: '2px solid ' + color, outlineOffset: '0px', opacity: 1 },
                { outline: '1px solid ' + color, outlineOffset: '24px', opacity: 0 }], { duration: 380 });
        }
        this.update(0);
    }
    instruments(s, speed, course, skills, track) {
        const { renderer, view } = this.app;
        const banks = skills[0].id === 'pivot' && skills[1].id === 'barrage' && s.initial.batteryLayout === 'broadside'
            ? (0, bank_readout_1.bankReadout)(s, track) : undefined;
        const drive = skills[0], w = this.app.world;
        const spring = drive.id === 'pounce' && (s.springUntil ?? 0) > w.tick && !drive.blocked;
        const side = burstSide(this.app.keys);
        const guide = drive.id === 'pounce' && !drive.blocked && !drive.remaining ? (0, living_helm_1.pounceGuide)(w, s, side, spring) : undefined;
        const path = (0, dom_1.$)('helm-leap');
        path.hidden = !guide || guide.travel * view.zoom < 8;
        if (guide && !path.hidden) {
            path.style.cssText = 'transform:rotate(' + guide.axis + 'rad) translateX(' + guide.nose * view.zoom + 'px);width:' + guide.travel * view.zoom + 'px';
            path.classList.toggle('return', spring);
        }
        if (spring && this.springNotice !== s.springUntil) {
            this.springNotice = s.springUntil;
            this.feedback('Bite landed · 1 to spring back');
            this.app.score.cue('connect');
        }
        if (banks || drive.id === 'pounce') {
            const help = (0, dom_1.$)('helm-help');
            const line = banks?.line ?? (spring ? '1 spring back · Q / E + 1 dodge sideways' :
                s.initial.weapon === 'claw' ? '1 leap · Bite to unlock retreat · Q / E + 1 dodge' : '1 leap · Q / E + 1 dodge · Shift brake');
            if (help.textContent !== line)
                help.textContent = line;
        }
        for (const skill of skills) {
            const b = (0, dom_1.$)('helm-skill-' + skill.key);
            if (b.dataset.skill !== skill.id || b.querySelector('b').textContent !== skill.name) {
                b.dataset.skill = skill.id;
                b.querySelector('path').setAttribute('d', spring && skill === drive ? skillIcons.reverse : specialArt[skill.name] ?? skillIcons[skill.id]);
                b.querySelector('b').textContent = skill.name;
            }
            const cooling = skill.remaining > 0;
            const bearing = skill.id === 'barrage' && !skill.blocked && !cooling && !skill.active ?
                banks?.bearing ?? (track && s.initial.weapon === 'claw' ? (0, bank_readout_1.jawReadout)(this.app.world, s, track) : undefined) : undefined;
            const retreat = skill === drive && spring;
            const windowLeft = retreat ? s.springUntil - w.tick : 0;
            const direction = side === 'port' ? 'Left' : side ? 'Right' : spring ? 'Back' : 'Forward';
            const status = retreat ? direction + ' · ' + (Math.ceil(windowLeft * math_1.DT * 10) / 10).toFixed(1) + ' s' :
                guide && skill === drive ? direction + ' · ' + (guide.travel < 5 ? '~0 m' : '~' + Math.round(guide.travel) + ' m') :
                    bearing ?? pilotSkillLine(skill, s, w.tick);
            b.classList.toggle('spring', retreat);
            b.classList.toggle('in-reach', bearing === 'Bite range' || !!bearing?.endsWith('in arc'));
            const label = b.querySelector('small');
            if (label.textContent !== status)
                label.textContent = status;
            b.title = skill.detail;
            b.dataset.state = skill.active ? 'active' : cooling ? 'cooling' : skill.blocked ? 'blocked' : 'ready';
            b.setAttribute('aria-disabled', String(cooling || !!skill.blocked));
            b.style.setProperty('--charge', String(retreat ? windowLeft / living_helm_1.SPRING_TICKS : (0, math_1.clamp)(1 - skill.remaining / skill.cooldown, 0, 1)));
        }
        // This axis describes the bow. Rocks, intervening hulls and target motion
        // can all invalidate a shot, so it never promises a hit.
        const salvo = skills.find(a => a.id === 'salvo');
        const point = renderer.toScreen(s.x, s.y), r = Math.max(17, s.radius * view.zoom + 10);
        const dial = (0, dom_1.$)('helm-reticle');
        dial.style.cssText = `left:${point.x - r}px;top:${point.y - r}px;width:${2 * r}px;height:${2 * r}px`;
        const sight = (0, dom_1.$)('helm-sight'), drift = (0, dom_1.$)('helm-drift');
        const reach = Math.max(0, (salvo?.range ?? 0) * view.zoom - r);
        const preview = salvo && !salvo.blocked && (!salvo.remaining || (0, dom_1.$)('helm-skill-2').matches(':hover'));
        sight.style.cssText = `transform:rotate(${s.angle}rad) translateX(${r}px);width:${preview ? reach : 0}px`;
        // Fan lines show the outer launch angles. A rack can still lose a lane to its own hull.
        const spread = preview ? salvo.spread : 0;
        sight.classList.toggle('fan', !!spread);
        if (spread)
            sight.style.setProperty('--spread', spread + 'rad');
        drift.style.cssText = `transform:rotate(${course}rad) translateX(${r + 7}px);width:${(0, math_1.clamp)(speed * view.zoom * .4, 12, 90)}px`;
        drift.classList.toggle('hidden', speed < .1);
        const pip = (0, dom_1.$)('helm-lead');
        pip.hidden = true;
        if (preview && track && salvo?.speed && salvo.range && this.app.tour.active?.voyage) {
            const aim = (0, fire_control_1.interceptPoint)(s, track, salvo.speed, salvo.range / salvo.speed);
            if (!aim.possible)
                return;
            const dx = aim.x - s.x, dy = aim.y - s.y;
            const lateral = dy * Math.cos(s.angle) - dx * Math.sin(s.angle);
            const ahead = dx * Math.cos(s.angle) + dy * Math.sin(s.angle);
            pip.hidden = false;
            pip.classList.toggle('aligned', ahead > 0 && Math.abs(lateral) < Math.max(5, track.radius * .48));
            pip.style.left = r + dx * view.zoom + 'px';
            pip.style.top = r + dy * view.zoom + 'px';
        }
    }
    // Camera changes never change the pilot, selection or manual lease.
    pan() {
        if (this.camera === 'free')
            return;
        if (this.camera === 'ship')
            this.shipZoom = this.zoomGoal ?? this.app.view.zoom;
        this.camera = 'free';
        this.zoomGoal = this.opening = undefined;
    }
    returnToShip(s) {
        const v = this.app.view;
        v.x = s.x;
        v.y = s.y;
        v.zoom = this.shipZoom ?? v.zoom;
        this.camera = 'ship';
        this.shipZoom = this.zoomGoal = undefined;
        this.lead = { x: 0, y: 0 };
    }
    toggleCamera() {
        const s = this.ship();
        if (!s)
            return;
        if (this.camera !== 'ship') {
            this.returnToShip(s);
            return;
        }
        this.pan();
        if (s.flight?.active) {
            this.camera = 'wing';
            this.wingZoom = false;
            this.trackWing(s, 1);
        }
    }
    trackWing(s, mix) {
        const { world, renderer, view } = this.app;
        const wing = (0, carriers_1.wingRepresentatives)(world.ships.filter(c => c.team === s.team && c.sortie?.carrierRoot === s.root));
        if (!wing.length) {
            this.returnToShip(s);
            return;
        }
        let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
        for (const c of wing) {
            l = Math.min(l, c.x - c.radius);
            r = Math.max(r, c.x + c.radius);
            t = Math.min(t, c.y - c.radius);
            b = Math.max(b, c.y + c.radius);
        }
        view.x = (l + r) / 2;
        view.y = (t + b) / 2;
        if (!this.wingZoom) {
            const fit = (0, math_1.clamp)(Math.min(renderer.width * .59 / Math.max(1, r - l), renderer.height * .49 / Math.max(1, b - t)), .002, 1.4);
            view.zoom += (fit - view.zoom) * (view.reducedMotion || fit < view.zoom ? 1 : mix);
        }
    }
    zoom(factor) {
        if (this.camera === 'wing')
            this.wingZoom = true;
        this.opening = undefined;
        this.zoomGoal = (0, math_1.clamp)((this.zoomGoal ?? this.app.view.zoom) * factor, .002, 8);
    }
    // Refresh the short movement lease at simulation cadence, including fast-forward.
    tick() {
        const { world, keys } = this.app, s = this.ship();
        if (!s?.parts.length)
            return;
        // When the pilot releases WASD, hold the new heading after a powered turn.
        const pivot = s.driveBurn?.id === 'pivot' && s.driveBurn.until > world.tick;
        const manual = helm(this.style, keys, this.style === 'inertial' || pivot ? s.angle : this.heading);
        this.heading = manual.heading;
        const receipt = (0, permissions_1.issue)(world, 'player', { type: 'manual', ships: [s.id], manual });
        if (!receipt.ok) {
            this.exit();
            (0, dom_1.toast)(receipt.message);
        }
    }
    updateCamera(s, speed, dt) {
        const { view, renderer } = this.app;
        if (this.camera === 'free')
            return;
        const mix = 1 - Math.exp(-dt * 4);
        if (this.camera === 'wing') {
            this.trackWing(s, mix);
            return;
        }
        const horizon = Math.min(.65, Math.min(renderer.width, renderer.height) * .115 / (view.zoom * Math.max(1, speed)));
        this.lead.x += (s.vx * horizon * view.zoom - this.lead.x) * mix;
        this.lead.y += (s.vy * horizon * view.zoom - this.lead.y) * mix;
        view.x = s.x + (view.reducedMotion ? 0 : this.lead.x / view.zoom);
        view.y = s.y + (view.reducedMotion ? 0 : this.lead.y / view.zoom);
    }
    update(dt) {
        const { view, renderer, world: w, keys } = this.app, s = this.ship();
        if (!s?.parts.length || w.ended) {
            this.exit(!w.ended);
            if (!w.ended)
                (0, dom_1.toast)('Helm lost · back in fleet command');
            return;
        }
        const opening = this.opening;
        if (opening) {
            if (w.tick || view.zoom !== opening.zoom)
                this.opening = undefined;
            else if (renderer.width !== opening.width || renderer.height !== opening.height) {
                const { width, height } = renderer;
                view.zoom = pilotZoom(w, s, width, height);
                this.opening = { width, height, zoom: view.zoom };
            }
        }
        if (this.zoomGoal !== undefined) {
            view.zoom += (this.zoomGoal - view.zoom) * (view.reducedMotion ? 1 : 1 - Math.exp(-dt * 15));
            if (Math.abs(this.zoomGoal - view.zoom) < view.zoom * .001) {
                view.zoom = this.zoomGoal;
                this.zoomGoal = undefined;
            }
        }
        const speed = Math.hypot(s.vx, s.vy);
        this.updateCamera(s, speed, dt);
        const course = Math.atan2(s.vy, s.vx);
        const set = (id, value) => { const node = (0, dom_1.$)('helm-' + id); if (node.textContent !== value)
            node.textContent = value; };
        const thrust = keys.has('w') !== keys.has('s'), lateral = keys.has('q') !== keys.has('e');
        const skills = (0, abilities_1.pilotSkills)(w, s);
        const state = w.paused ? 'Space ▶ Resume' : s.navigation.phase === 'Matching bite range' ? 'Matching bite range' : skills[0].active ? skills[0].name : keys.has('shift') ? 'Braking' :
            this.style !== 'inertial' ? 'Screen steering' : thrust ? (keys.has('w') ? 'Thrust ahead' : 'Reverse') :
                lateral ? (keys.has('q') ? 'Strafe left' : 'Strafe right') : speed > .1 ? 'Coasting' : 'Idle';
        set('state', state);
        (0, dom_1.$)('helm-guide').querySelectorAll('kbd').forEach(k => {
            k.classList.toggle('down', keys.has(k.dataset.drive));
        });
        set('speed', speed.toFixed(1) + ' m/s');
        set('angle', 'Bow ' + bearing(s.angle));
        set('track', 'Track ' + (speed < .1 ? '—' : bearing(course)));
        set('drive', driveReadout(s));
        (0, dom_1.$)('helm-drive').classList.toggle('danger', !s.cap.acceleration || !s.cap.turn);
        (0, dom_1.$)('helm-bow').setAttribute('transform', `rotate(${s.angle * 180 / Math.PI})`);
        (0, dom_1.$)('helm-course').setAttribute('transform', `rotate(${course * 180 / Math.PI})`);
        (0, dom_1.$)('helm-course').classList.toggle('hidden', speed < .1);
        const target = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target;
        const reports = pilotTracks(w, s);
        const track = target ? reports.find(c => c.id === target) : reports.reduce((best, c) => !best || (0, math_1.dist)(s, c) < (0, math_1.dist)(s, best) ? c : best, undefined);
        this.instruments(s, speed, course, skills, track);
        const hit = (0, flight_recorder_1.volleyResult)(w, s.root);
        if (hit && hit.id !== this.lastVolley) {
            this.lastVolley = hit.id;
            const landed = hit.hull + hit.shield > 0;
            this.feedback(volleyLine(hit), !landed);
            if (landed)
                this.app.score.cue('connect');
        }
        if (this.app.tour.active?.voyage)
            this.app.voyage.hud.batteries(s, skills, reports);
        const range = track ? Math.round((0, math_1.dist)(s, track)) + ' m · ' + bearing(Math.atan2(track.y - s.y, track.x - s.x)) : '';
        const caption = track && this.app.tour.active?.voyage ?
            `T · ${target ? track.name : 'Nearest'}\n${range}` : track ? `T · ${target ? track.id : 'Near'} · ${range}` : '';
        set('target', track ? caption : target ? 'T · Reacquire' : 'No fresh track');
    }
}
exports.Pilot = Pilot;
