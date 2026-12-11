"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Panels = exports.SCENARIOS = void 0;
const reporting_1 = require("../core/reporting");
const fire_control_1 = require("../core/fire-control");
const math_1 = require("../core/math");
const tiles_1 = require("../core/tiles");
const content_1 = require("../core/content");
const ships_1 = require("../core/ships");
const simulation_1 = require("../core/simulation");
const permissions_1 = require("../core/permissions");
const validation_1 = require("../core/validation");
const dom_1 = require("./dom");
const scenarios_1 = require("../core/scenarios");
var scenarios_2 = require("../core/scenarios");
Object.defineProperty(exports, "SCENARIOS", { enumerable: true, get: function () { return scenarios_2.SCENARIOS; } });
const SOURCE = `// TypeScript captain. No imports or external APIs are needed here.\n// Return semantic intents, not raw state mutations.\nexport function decide(ctx: any) {\n  const self = ctx.self;\n  const contacts = ctx.contacts\n    .filter((c: any) => ctx.time - c.seen < 3)\n    .sort((a: any, b: any) =>\n      Math.hypot(a.x-self.x,a.y-self.y) -\n      Math.hypot(b.x-self.x,b.y-self.y));\n  if (self.capabilities.integrity < 0.25) {\n    return {\n      mission: {kind: "retreat"},\n      power: {engines: 0.65, weapons: 0.1, shields: 0.25}\n    };\n  }\n  const target = contacts[0];\n  return {\n    mission: target\n      ? {kind: "orbit", target: target.id, range: 350}\n      : {kind: "engage"},\n    focus: "engines",\n    power: {engines: 0.4, weapons: 0.45, shields: 0.15},\n    memory: {decisions: (ctx.memory?.decisions || 0) + 1}\n  };\n}\n`;
class Panels {
    constructor(app) {
        this.app = app;
        this.wasPaused = true;
        this.current = '';
        this.app = app;
        this.wasPaused = true;
        this.current = '';
        (0, dom_1.$)('modal-close').onclick = () => this.close();
        (0, dom_1.$)('modal-backdrop').addEventListener('click', e => {
            if (e.target === (0, dom_1.$)('modal-backdrop'))
                this.close();
        });
    }
    open(name, html) {
        if (!this.app.modalOpen)
            this.wasPaused = this.app.world.paused;
        this.app.world.paused = true;
        this.app.modalOpen = true;
        this.current = name;
        (0, dom_1.$)('modal-content').innerHTML = html;
        (0, dom_1.$)('modal-backdrop').classList.remove('hidden');
        (0, dom_1.$)('modal').scrollTop = 0;
        this.app.keys.clear();
        this.app.renderUI();
    }
    close(resume = true) {
        (0, dom_1.$)('modal-backdrop').classList.add('hidden');
        this.app.modalOpen = false;
        this.current = '';
        if (resume)
            this.app.world.paused = this.wasPaused;
        this.app.accumulator = 0;
        this.app.renderUI(true);
    }
    scenarios(first = false) {
        const card = (key) => { const s = scenarios_1.SCENARIOS[key]; return `<button class="scenario-card ${key === 'ebbandrend' ? 'featured' : ''}" data-scenario="${key}"><span class="number">${s.number} / ${key === 'ebbandrend' ? 'NEW / RECOMMENDED' : scenarios_1.MAIN_SCENARIOS.includes(key) ? 'OPERATION' : 'LABORATORY'}</span><span class="card-art">${['shapes', 'halo', 'alienfleet', 'carrier'].includes(key) ? '◇' : key === 'nebula' ? '◌' : '◈'}</span><h3>${s.title}</h3><p>${s.detail}</p><footer>${s.count} →</footer></button>`; };
        this.open('scenarios', `<div class="modal-body"><span class="eyebrow">IRON CHOIR / 0.15</span><h2>Sandbox</h2><button id="fc-home" class="secondary">← The First Command</button> <span class="intro">Choose a standalone battle. Your tour progress stays saved.</span><div class="scenario-grid">${scenarios_1.MAIN_SCENARIOS.map(card).join('')}</div><details class="scenario-labs"><summary>Laboratories & earlier operations · ${Object.keys(scenarios_1.SCENARIOS).length - scenarios_1.MAIN_SCENARIOS.length - 1} focused fixtures</summary><p class="note">Retained for replay and comparison. The curated operations above combine the main lessons; these isolate damage, power, ramming and performance limits.</p><div class="scenario-grid">${Object.keys(scenarios_1.SCENARIOS).filter(k => k !== 'custom' && !scenarios_1.MAIN_SCENARIOS.includes(k)).map(card).join('')}</div></details><div class="modal-bottom"><div>No account or model key required.<br><span style="color:var(--gold)">Desktop or a landscape tablet recommended. Carried craft consume finite stock.</span></div><div style="display:flex;align-items:center;gap:8px"><select id="scenario-visibility" aria-label="Scenario visibility"><option value="default">Scenario visibility</option><option value="sensors">Ship sensors only</option><option value="civic">Civic vision</option><option value="open">Full visibility / both sides</option></select><span>Seed</span><input id="scenario-seed" type="number" min="0" max="4294967295" value="${this.app.world.seed}" style="width:88px"><button class="secondary" id="import-scenario">Import</button></div></div><input id="scenario-file" type="file" accept=".json" hidden></div>`);
        (0, dom_1.$)('fc-home').onclick = () => this.app.tour.brief();
        document.querySelectorAll('[data-scenario]').forEach(b => b.onclick = () => { const mode = b.dataset.scenario; const seed = Number((0, dom_1.$)('scenario-seed').value) >>> 0; this.close(false); this.app.loadScenario({ mode, seed, visibility: (0, dom_1.$)('scenario-visibility').value === 'default' ? undefined : (0, dom_1.$)('scenario-visibility').value }, true); });
        (0, dom_1.$)('import-scenario').onclick = () => (0, dom_1.$)('scenario-file').click();
        (0, dom_1.$)('scenario-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 1000000)
                    throw Error('File too large');
                const cfg = (0, validation_1.validateScenario)(JSON.parse(await f.text()));
                this.close(false);
                this.app.loadScenario(cfg, false);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    foundry(preset) {
        if (this.app.tour.active) {
            this.app.tour.brief();
            return;
        }
        this.app.observed.add('foundry');
        let bp = preset ? { ...preset } : this.app.selected()[0] ? { ...this.app.selected()[0].initial } : (0, content_1.blueprint)('cormorant');
        let preview;
        const form = () => `<div class="modal-body"><span class="eyebrow">FOUNDRY / FITTING AND DESIGN</span><h2>Engineering, not tile placement.</h2><p class="intro">The hull generates the mundane structure. You choose the tradeoffs. Armor adds mass. Reactors supply capability. Fitting redundant buses helps surviving sections keep working.</p><div class="foundry-grid"><div><div class="field"><label>Starting fitting / all fields remain editable</label><select id="design-preset"><option value="">Current fitting</option>${content_1.FITTINGS.map((b, i) => `<option value="${i}">${(0, dom_1.esc)(b.name)} / ${content_1.WEAPONS[b.blueprint.weapon].label}</option>`).join('')}</select></div><div class="field"><label>Vessel name</label><input id="design-name" maxlength="64" value="${(0, dom_1.esc)(bp.name)}"></div><div class="field-inline"><div class="field"><label>Hull template</label><select id="design-hull">${Object.entries(content_1.HULLS).map(([id, h]) => `<option value="${id}" ${id === bp.hull ? 'selected' : ''}>${h.name} / ${h.tag.toLowerCase()}</option>`).join('')}</select></div><div class="field"><label>Captain doctrine</label><select id="design-doctrine">${Object.values(content_1.DOCTRINES).map(d => `<option value="${d.id}" ${d.id === bp.doctrine ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div></div><div class="field-inline"><div class="field"><label>Weapon family</label><select id="design-weapon">${Object.entries(content_1.WEAPONS).map(([id, w]) => `<option value="${id}">${w.label}</option>`).join('')}</select></div><div class="field"><label>Defensive fitting</label><select id="design-defense"><option value="none">No shields / unshielded</option><option value="shield">Directional shields</option><option value="pd">Point defense / interception</option><option value="jammer">Jammer / sensor denial</option><option value="flak">Flak screen / burst interception</option></select></div></div><p class="note" id="weapon-description"></p><div class="field"><label>Main-battery layout</label><select id="design-battery">${Object.entries(content_1.BATTERY_LAYOUTS).map(([id, v]) => `<option value="${id}" ${id === (bp.batteryLayout || (0, content_1.blueprint)(bp.hull).batteryLayout) ? 'selected' : ''}>${v.label}</option>`).join('')}</select><p class="note" id="battery-description"></p></div><div class="field"><label>Utility package</label><select id="design-utility">${Object.entries(content_1.UTILITIES).map(([id, u]) => `<option value="${id}" ${id === (bp.utility || 'standard') ? 'selected' : ''}>${u.label}</option>`).join('')}</select><p class="note" id="utility-description"></p></div><div class="field" id="wing-fitting"><label>Loaded flight wing / finite carried stock</label><select id="design-wing">${Object.entries(content_1.WINGS).map(([id, v]) => `<option value="${id}" ${id === (bp.wing || 'interceptor') ? 'selected' : ''}>${v.label}</option>`).join('')}</select><p class="note" id="wing-description"></p></div><p class="note" id="hull-description"></p><div class="field"><label>Reactor architecture</label><select id="design-plant">${Object.entries(content_1.REACTORS).map(([id, r]) => `<option value="${id}" ${id === (bp.reactorType || 'stable') ? 'selected' : ''}>${r.label}</option>`).join('')}</select><p class="note" id="plant-description"></p></div><div class="field-inline"><div class="field"><label>Armor layout</label><select id="design-layout">${Object.entries(content_1.ARMOR_LAYOUTS).map(([id, r]) => `<option value="${id}" ${id === (bp.armorLayout || 'uniform') ? 'selected' : ''}>${id[0].toUpperCase() + id.slice(1)}</option>`).join('')}</select></div><div class="field"><label>Armor material</label><select id="design-material">${Object.entries(content_1.ARMORS).map(([id, r]) => `<option value="${id}" ${id === (bp.armorMaterial || 'steel') ? 'selected' : ''}>${r.label}</option>`).join('')}</select></div></div><div class="field-inline"><div class="field"><label>Armor layers</label><select id="design-layers">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === (bp.armorLayers || 1) ? 'selected' : ''}>${n} layers where material fits</option>`).join('')}</select></div><div class="field"><label>Construction pieces</label><select id="design-tiles">${Object.entries(content_1.TILE_STYLES).map(([id, r]) => `<option value="${id}" ${id === (bp.tileStyle || 'plates') ? 'selected' : ''}>${id[0].toUpperCase() + id.slice(1)}</option>`).join('')}</select></div></div><p class="note" id="armor-description"></p><div class="field"><label>Shield expansion / radius multiplier</label><input id="design-shield-size" type="range" min="1.02" max="1.85" step=".01" value="${bp.shieldRadius || 1.08}"><p class="note" id="shield-description"></p></div>${['armor', 'reactor', 'engine'].map(k => `<div class="field"><div class="range-label"><label>${k === 'armor' ? 'Armor thickness' : k === 'reactor' ? 'Reactor density' : 'Engine sizing'}</label><span id="design-${k}-value" class="subtle">${bp[k].toFixed(2)}×</span></div><input id="design-${k}" type="range" min="0.5" max="2" step="0.05" value="${bp[k]}"></div>`).join('')}<div class="field"><label><input id="design-redundancy" type="checkbox" ${bp.redundancy ? 'checked' : ''}> Redundant power backbone</label></div><p class="note">Prototype fitting bounds are experimental. This is a sandbox: refits restore a vessel, and deployment does not spend a campaign currency.</p></div><div><div class="preview-box"><canvas id="design-preview"></canvas><div class="stat-grid" id="design-stats"></div><div class="module-legend">${['armor', 'reactor', 'engine', 'railgun', 'shield', 'bus'].map(k => `<span class="legend-item"><i style="background:${content_1.PARTS[k].color}"></i>${content_1.PARTS[k].label}</span>`).join('')}</div></div><p class="note">A fitting is a physical graph—not a stat modifier. Gold lines show bus connections. Destroyed buses can isolate otherwise healthy modules.</p><div class="fitting-actions"><button class="primary" id="test-design">Test in a duel →</button><button class="secondary" id="apply-design" ${this.app.selected().length ? '' : 'disabled'}>Refit selected</button><button class="secondary" id="deploy-design">Add to fleet</button></div><div class="fitting-actions"><button class="mini-button" id="save-design">Export blueprint</button><button class="mini-button" id="load-design">Import blueprint</button><input type="file" id="design-file" accept=".json" hidden></div></div></div></div>`;
        this.open('foundry', form());
        (0, dom_1.$)('design-weapon').value = bp.weapon;
        (0, dom_1.$)('design-defense').value = bp.defense;
        const update = () => {
            bp = (0, validation_1.validateBlueprint)({ wing: (0, dom_1.$)('design-wing').value, flightMode: bp.flightMode || 'auto', name: (0, dom_1.$)('design-name').value || 'Untitled', hull: (0, dom_1.$)('design-hull').value, doctrine: (0, dom_1.$)('design-doctrine').value, armor: Number((0, dom_1.$)('design-armor').value), reactor: Number((0, dom_1.$)('design-reactor').value), engine: Number((0, dom_1.$)('design-engine').value), weapon: (0, dom_1.$)('design-weapon').value, defense: (0, dom_1.$)('design-defense').value, utility: (0, dom_1.$)('design-utility').value, redundancy: (0, dom_1.$)('design-redundancy').checked, reactorType: (0, dom_1.$)('design-plant').value, armorLayout: (0, dom_1.$)('design-layout').value, armorMaterial: (0, dom_1.$)('design-material').value, armorLayers: Number((0, dom_1.$)('design-layers').value), tileStyle: (0, dom_1.$)('design-tiles').value, shieldRadius: Number((0, dom_1.$)('design-shield-size').value), targetPolicy: bp.targetPolicy, batteryLayout: (0, dom_1.$)('design-battery').value });
            preview = (0, ships_1.makeShip)(bp, 'preview', 0, 0, 0);
            for (const k of ['armor', 'reactor', 'engine'])
                (0, dom_1.$)(`design-${k}-value`).textContent = bp[k].toFixed(2) + '×';
            this.app.renderer.preview((0, dom_1.$)('design-preview'), preview);
            (0, dom_1.$)('weapon-description').textContent = `${content_1.WEAPONS[bp.weapon].description} Installed primary reach ${(Math.max(...preview.parts.filter(p => p.kind === bp.weapon && p.primary).map(p => (0, fire_control_1.mountStats)(p).range)) / 1000).toFixed(1)} km. Heavy calibers trade tracking and cycle speed for reach and impact.`;
            (0, dom_1.$)('battery-description').textContent = content_1.BATTERY_LAYOUTS[bp.batteryLayout || 'axial'].description;
            (0, dom_1.$)('plant-description').textContent = content_1.REACTORS[bp.reactorType || 'stable'].description;
            (0, dom_1.$)('armor-description').textContent = (content_1.HULLS[bp.hull].shape && bp.armorLayout === 'spaced' ? 'Native voids remain empty. Between armor belts, thin support ribs are retained so the open frame stays connected.' : content_1.ARMOR_LAYOUTS[bp.armorLayout || 'uniform']) + ' ' + content_1.TILE_STYLES[bp.tileStyle || 'plates'];
            (0, dom_1.$)('shield-description').textContent = `${(bp.shieldRadius || 1.08).toFixed(2)}× hull radius. Larger fields cost more power and leave more interior space. Outboard emitters couple better; resonance vanes help only their powered island. Exposed rim modules and gaps remain vulnerabilities.`;
            (0, dom_1.$)('hull-description').textContent = content_1.HULLS[bp.hull].description || 'Compact industrial construction. Armor, mass and bus placement determine behavior.';
            const organic = !!content_1.HULLS[bp.hull].anatomy;
            (0, dom_1.$)('design-defense').value = bp.defense;
            (0, dom_1.$)('design-defense').disabled = organic;
            (0, dom_1.$)('design-shield-size').disabled = organic;
            if (organic)
                (0, dom_1.$)('shield-description').textContent = 'Living tissue cannot carry shields. Organs require both power and a physical nerve path to a powered brain.';
            (0, dom_1.$)('wing-fitting').classList.toggle('hidden', bp.utility !== 'carrier');
            (0, dom_1.$)('wing-description').textContent = content_1.WINGS[bp.wing || 'interceptor'].description + ' Launches draw weapon-bus power. Stock mass and reference cost include the actual craft.';
            (0, dom_1.$)('utility-description').textContent = organic && bp.utility === 'repair' ? `${(preview.cap.passiveRepairRate || 0).toFixed(1)} HP/s intrinsic repair, even without stocked glands. ${(preview.cap.burstRepairRate || 0).toFixed(1)} HP/s rechargeable surge. ${Math.round(preview.cap.regrowthMass || 0)} t finite fabrication biomass for new anatomy. No brain resurrection or remote control of severed limbs.` : content_1.UTILITIES[bp.utility || 'standard'].description;
            (0, dom_1.$)('design-stats').innerHTML = [['OPEN PLANFORM', Math.round((preview.cap.openness || 0) * 100) + '%'], ['SHIELD COUPLING', Math.round((preview.cap.shieldCoupling || 0) * 100) + '%'], ['LOADED CRAFT', preview.cap.reserveCraft || 0], ['POWERED DECKS', preview.cap.launchReady || 0], ['PHYSICAL PIECES', preview.parts.length], ['HULL LENGTH', (content_1.HULLS[bp.hull].nx * (content_1.HULLS[bp.hull].cell || 7)).toLocaleString() + ' m'], ['STORED ENERGY', Math.round(preview.cap.stored).toLocaleString() + ' MJ'], ['MASS', Math.round(preview.cap.mass) + ' t'], ['GENERATION', Math.round(preview.cap.generation) + ' MW'], ['ACCELERATION', preview.cap.acceleration.toFixed(1) + ' m/s²'], ['BATTERIES', preview.cap.weapons], ['REFERENCE COST', (0, content_1.cost)(bp).toLocaleString()]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
        };
        document.querySelectorAll('#modal-content input:not([type=file]),#modal-content select:not(#design-preset)').forEach(e => e.addEventListener('input', update));
        (0, dom_1.$)('design-preset').onchange = e => {
            const value = e.target.value;
            if (value !== '')
                this.foundry(content_1.FITTINGS[Number(value)].blueprint);
        };
        update();
        (0, dom_1.$)('test-design').onclick = () => { update(); const cfg = { mode: 'custom', seed: this.app.world.seed, blue: [{ blueprint: bp, count: 1 }], red: [{ blueprint: (0, content_1.blueprint)(bp.hull, { name: 'Baseline adversary' }), count: 1 }] }; this.close(false); this.app.loadScenario(cfg, true); (0, dom_1.toast)('Design trial: your fitting against the stock version of the same hull.'); };
        (0, dom_1.$)('apply-design').onclick = () => {
            update();
            const w = this.app.world;
            for (const old of this.app.selected()) {
                const running = this.app.captains.get(old.id);
                if (running) {
                    running.runner.dispose();
                    this.app.captains.delete(old.id);
                    if (!Array.from(this.app.captains.values()).some(c => c.actor === running.actor)) {
                        const actor = w.actors.find(a => a.id === running.actor);
                        if (actor)
                            actor.enabled = false;
                    }
                }
                const next = (0, ships_1.makeShip)(bp, old.id, 0, old.x, old.y, old.angle);
                let safe = false;
                for (let n = 0; n < 200; n++) {
                    if (w.ships.every(v => v === old || (0, math_1.dist)(v, next) > v.radius + next.radius + 40) && w.terrain.every(t => t.kind !== 'asteroid' || (0, math_1.dist)(t, next) > t.radius + next.radius + 35)) {
                        safe = true;
                        break;
                    }
                    const a = n * 2.3999632297, r = (old.radius + next.radius + 100) + Math.sqrt(n) * Math.max(180, next.radius * .7);
                    next.x = old.x + Math.cos(a) * r;
                    next.y = old.y + Math.sin(a) * r;
                }
                if (!safe) {
                    (0, dom_1.toast)('No clear space for this refit. Move other vessels away first.');
                    continue;
                }
                next.desired = { x: next.x, y: next.y };
                next.home = { ...next.desired };
                w.ships[w.ships.indexOf(old)] = next;
                const extent = Math.hypot(next.x, next.y) + next.radius + 3000;
                if (w.bounds && extent > w.bounds.radius) {
                    w.bounds.radius = extent;
                    w.width = w.height = (extent + w.bounds.band) * 2;
                }
                (0, ships_1.event)(w, 'system', `Sandbox refit: ${old.id} → ${bp.name}`, 0, old.id);
            }
            this.app.renderer.cache.clear();
            this.close();
            (0, dom_1.toast)('Selected hulls refitted and restored. Existing agent scopes still reference the same IDs.');
        };
        (0, dom_1.$)('deploy-design').onclick = () => {
            update();
            const w = this.app.world;
            if (w.ships.filter(s => s.team === 0).length >= 120) {
                (0, dom_1.toast)('Prototype limit: 120 vessels per side.');
                return;
            }
            const id = `bnew${++w.nextId}`, s = (0, ships_1.makeShip)(bp, id, 0, -1250, 0, 0);
            // A deployment must never begin inside a hull or terrain obstacle.
            const anchor = this.app.selected()[0] || w.ships.find(v => v.team === 0);
            for (let i = 0; i < 240; i++) {
                const angle = i * 2.399963229728653, radius = (anchor?.radius || 300) + s.radius + 100 + Math.sqrt(i) * Math.max(160, s.radius * .7);
                s.x = (anchor?.x ?? -900) + Math.cos(angle) * radius;
                s.y = (anchor?.y ?? 0) + Math.sin(angle) * radius;
                if (w.ships.every(v => Math.hypot(v.x - s.x, v.y - s.y) > v.radius + s.radius + 45) && w.terrain.every(t => t.kind !== 'asteroid' || Math.hypot(t.x - s.x, t.y - s.y) > t.radius + s.radius + 30))
                    break;
                if (i === 239) {
                    (0, dom_1.toast)('No safe deployment space near this fleet. Move the fleet first.');
                    return;
                }
            }
            s.desired = { x: s.x, y: s.y };
            w.ships.push(s);
            s.home = { x: s.x, y: s.y };
            const extent = Math.hypot(s.x, s.y) + s.radius + 3000;
            if (w.bounds && extent > w.bounds.radius) {
                w.bounds.radius = extent;
                w.width = w.height = (extent + w.bounds.band) * 2;
            }
            w.ended = false;
            w.winner = null;
            (0, ships_1.event)(w, 'system', `Sandbox deployment: ${bp.name}`, 0, id);
            this.close();
            this.app.select([id]);
            this.app.focus();
        };
        (0, dom_1.$)('save-design').onclick = () => { update(); (0, dom_1.download)('iron-choir-blueprint.json', bp); };
        (0, dom_1.$)('load-design').onclick = () => (0, dom_1.$)('design-file').click();
        (0, dom_1.$)('design-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 100000)
                    throw Error('Blueprint too large');
                const loaded = (0, validation_1.validateBlueprint)(JSON.parse(await f.text()));
                bp = loaded;
                this.foundry(bp);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    damage() {
        if (this.app.tour.active) {
            (0, dom_1.toast)('Systems Lab is available in the sandbox.');
            return;
        }
        const s = this.app.selected()[0];
        if (!s) {
            (0, dom_1.toast)('Select a friendly ship to inspect.');
            return;
        }
        this.app.observed.add('damage');
        this.open('damage', `<div class="modal-body"><span class="eyebrow">SYSTEMS LAB / ${(0, dom_1.esc)(s.id)}</span><h2>${(0, dom_1.esc)(s.name)}: what still works?</h2><p class="intro">The simulation has no “crippled” state. These are physical parts and the capabilities they currently produce. Click a module to inspect it. Shift-click to destroy it.</p><div class="debug-layout"><div><canvas id="damage-canvas" class="debug-canvas"></canvas><p class="note">Gold lines: power topology. Living veins pulse only with brain control. Power and neural continuity are independent requirements.</p><div class="damage-buttons"><button id="damage-engines">Sever main drives</button><button id="damage-reactors">Destroy reactors</button><button id="damage-buses">Sever power buses</button><button id="damage-sensors">Destroy sensor arrays</button><button id="damage-shields">Destroy shield emitters</button><button id="damage-weapons">Destroy all weapons</button><button id="damage-tissue" ${s.morphology ? '' : 'disabled'}>Excise distal tissue</button><button id="damage-brain" ${s.cap.brains === undefined ? 'disabled' : ''}>Destroy brain</button><button id="damage-cut">Cut the hull in half</button></div></div><div><div class="stat-grid" id="damage-stats"></div><div class="section-heading" style="margin-top:20px">MODULE INSPECTION</div><div class="code-block" id="part-info">Click a colored module in the schematic.</div><div class="section-heading" style="margin-top:20px">INSTALLED SYSTEMS</div><div class="module-list" id="module-list"></div><p class="note danger">Damage tools are explicit sandbox interventions, not combat actions. They exist to test failure modes quickly.</p></div></div></div>`);
        let transform = { scale: 1, cx: 0, cy: 0 };
        const update = () => { transform = this.app.renderer.preview((0, dom_1.$)('damage-canvas'), s, true); (0, dom_1.$)('damage-stats').innerHTML = [['ACCELERATION', s.cap.acceleration.toFixed(2) + ' m/s²'], ['ANGULAR AUTHORITY', s.cap.turn.toFixed(3) + ' rad/s²'], ['GENERATION', Math.round(s.cap.generation) + ' MW'], ['STORED ENERGY', Math.round(s.cap.stored) + ' MJ'], ['WEAPONS', s.cap.weapons], ['ISOLATED NETWORKS', s.cap.networks], ...(s.cap.brains !== undefined ? [['POWERED BRAINS', s.cap.brains], ['CONTROLLED TISSUE', Math.round((s.cap.controlledFraction || 0) * 100) + '%'], ['BIOMASS RESERVE', Math.round(s.cap.repairStock)], ['INTRINSIC REPAIR', (s.cap.passiveRepairRate || 0).toFixed(1) + ' HP/s'], ['SURGE REPAIR', (s.cap.burstRepairRate || 0).toFixed(1) + ' HP/s'], ['SURGE RESERVE', Math.round((s.cap.regenCharge || 0) / Math.max(1, s.cap.regenCapacity || 0) * 100) + '%']] : [])].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join(''); (0, dom_1.$)('module-list').innerHTML = s.parts.filter(p => !['armor', 'structure'].includes(p.kind)).map(p => `${(p.organ || content_1.PARTS[p.kind].label).padEnd(18, ' ')} #${p.id} · ${Math.ceil(p.hp)} HP · ${Math.round(p.supplied * 100)}% power`).join('<br>'); this.app.renderUI(true); };
        update();
        const damage = (kind) => { (0, simulation_1.disableSubsystem)(this.app.world, s.id, kind); update(); };
        (0, dom_1.$)('damage-engines').onclick = () => damage('engine');
        (0, dom_1.$)('damage-reactors').onclick = () => damage('reactor');
        (0, dom_1.$)('damage-buses').onclick = () => damage('bus');
        (0, dom_1.$)('damage-sensors').onclick = () => damage('sensor');
        (0, dom_1.$)('damage-shields').onclick = () => damage('shield');
        (0, dom_1.$)('damage-weapons').onclick = () => damage('weapons');
        (0, dom_1.$)('damage-tissue').onclick = () => { (0, simulation_1.exciseTissue)(this.app.world, s.id); update(); (0, dom_1.toast)('Resume: surge work grows connected tissue and spends fabrication biomass.'); };
        (0, dom_1.$)('damage-brain').onclick = () => damage('brain');
        (0, dom_1.$)('damage-cut').onclick = () => { (0, simulation_1.cutShip)(this.app.world, s.id); update(); (0, dom_1.toast)('Disconnected parts are independent bodies. Living tissue also needs a surviving powered brain.'); };
        (0, dom_1.$)('damage-canvas').onclick = e => {
            const r = (0, dom_1.$)('damage-canvas').getBoundingClientRect();
            const x = (e.clientX - r.left - transform.cx) / transform.scale, y = (e.clientY - r.top - transform.cy) / transform.scale;
            const p = s.parts.find(p => Math.abs(p.x - x) < (0, tiles_1.tileWidth)(p) / 2 && Math.abs(p.y - y) < (0, tiles_1.tileHeight)(p) / 2);
            if (!p)
                return;
            if (e.shiftKey) {
                (0, ships_1.damagePart)(this.app.world, s, p, p.maxHp * 2);
                (0, ships_1.processBreaches)(this.app.world);
                (0, ships_1.splitDisconnected)(this.app.world, s);
                (0, ships_1.resolvePower)(s, 0);
                update();
            }
            (0, dom_1.$)('part-info').textContent = `${p.organ || content_1.PARTS[p.kind].label} #${p.id}\nHull section: (${p.gx}, ${p.gy})\nIntegrity: ${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp.toFixed(0)} HP\nMass: ${p.mass.toFixed(1)} t\nPower demand: ${p.demand} MW\nDelivered: ${(p.demand * p.supplied).toFixed(1)} MW\nConnected: ${p.connected ? 'yes' : 'no'}\nNetwork edges: ${p.links.length}\nNeural control: ${p.controlRequired ? (p.controlled ? 'connected to brain' : 'SEVERED / INERT') : p.controlSource ? 'control source' : 'not required'}`;
        };
    }
    agents(tab = 'delegation') {
        const w = this.app.world, agents = w.actors.filter(a => a.team === 0 && a.kind !== 'player');
        this.open('agents', `<div class="modal-body"><span class="eyebrow">COMMAND FABRIC / PERMISSION-SCOPED ACTORS</span><h2>Many minds. One battlefield.</h2><p class="intro">No rigid officer classes. An actor can own movement for a wing, power for your entire fleet, or nothing but observations. Player orders retain higher priority.</p><div class="tabbar"><button data-agent-tab="delegation" class="${tab === 'delegation' ? 'active' : ''}">Delegation</button><button data-agent-tab="captain" class="${tab === 'captain' ? 'active' : ''}">TypeScript captains</button><button data-agent-tab="mcp" class="${tab === 'mcp' ? 'active' : ''}">Connect MCP</button></div><div id="agents-tab"></div></div>`);
        document.querySelectorAll('[data-agent-tab]').forEach(b => b.onclick = () => this.agents(b.dataset.agentTab));
        if (tab === 'mcp') {
            this.mcpTab();
            return;
        }
        if (tab === 'captain') {
            this.captainTab();
            return;
        }
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div class="agent-list">${agents.length ? agents.map(a => `<div class="agent-card"><h3>${(0, dom_1.esc)(a.name)} <span class="eyebrow">${(0, ships_1.ownsDescendant)(w, a) ? 'ACTIVE' : 'REVOKED'}</span></h3><div class="meta">${(0, dom_1.esc)(a.id)} · ${a.kind.toUpperCase()} · PRIORITY ${a.priority}<br>SCOPE: ${a.scope === 'all' ? 'ALL FRIENDLIES' : a.scope.length + ' SHIPS'} / OBSERVE ${a.observe.toUpperCase()}<br>GRANTED BY ${(0, dom_1.esc)(a.parent || 'player')}${a.canDelegate ? ' · CAN DELEGATE' : ''}</div><div class="tags">${a.channels.map(c => `<span class="pill">${c}</span>`).join('') || '<span class="pill">observation only</span>'}</div><div class="trace">${a.policy ? (0, dom_1.esc)(content_1.DOCTRINES[a.policy].name) + ' · deterministic delegated policy' : a.kind === 'external' ? 'Waiting for commands from your external agent.' : 'TypeScript executor · bounded decisions'}</div><button class="mini-button" data-revoke="${(0, dom_1.esc)(a.id)}" ${!a.enabled ? 'disabled' : ''}>Revoke grant</button>${a.kind === 'external' && a.enabled ? ` <button class="mini-button" data-pair="${(0, dom_1.esc)(a.id)}">Get MCP connection</button>` : ''}</div>`).join('') : '<div class="agent-card"><h3>Captains are already flying.</h3><p class="note">Zero external agents is a complete way to play. Stock captains handle maneuvering and automatic fire. Add actors when you want to delegate more specialized intent.</p></div>'}</div><div class="grant-form"><h3>Create a scoped actor</h3><div class="field"><label>Name</label><input id="agent-name" value="${agents.length ? 'Helm ' + (agents.length + 1) : 'Blue Wing'}" maxlength="48"></div><div class="field-inline"><div class="field"><label>Control source</label><select id="agent-kind"><option value="local">Local deterministic policy</option><option value="external">External agent / MCP</option></select></div><div class="field"><label>Policy (local actors)</label><select id="agent-policy">${Object.values(content_1.DOCTRINES).map(d => `<option value="${d.id}">${d.name}</option>`).join('')}</select></div></div><div class="field-inline"><div class="field"><label>Unit scope</label><select id="agent-scope"><option value="selected" ${this.app.selected().length ? '' : 'disabled'}>${this.app.selected().length} selected ships</option><option value="all" ${this.app.selected().length ? '' : 'selected'}>All friendly ships</option></select></div><div class="field"><label>Observation permission</label><select id="agent-observe"><option value="scope">Scoped ships and local sensors</option><option value="fleet">All friendly intelligence</option></select></div></div><div class="section-heading">ALLOWED CONTROL CHANNELS</div><div class="channel-grid">${['movement', 'targeting', 'power', 'doctrine'].map(c => `<label><input type="checkbox" data-channel="${c}" ${c === 'movement' ? 'checked' : ''}>${c[0].toUpperCase() + c.slice(1)}</label>`).join('')}</div><div class="field-inline"><div class="field"><label>Priority (player = 100)</label><input id="agent-priority" type="number" min="1" max="80" value="35"></div><div class="field"><label>Grant authority</label><select id="agent-parent"><option value="player">Fleet command / player</option>${agents.filter(a => a.canDelegate && a.enabled).map(a => `<option value="${(0, dom_1.esc)(a.id)}">${(0, dom_1.esc)(a.name)}</option>`).join('')}</select></div></div><div class="field"><label><input id="agent-delegate" type="checkbox"> May delegate a subset of this grant</label><label><input id="agent-code" type="checkbox"> May deploy trusted TypeScript captains</label></div><button class="primary" id="create-agent" style="width:100%">Create actor</button><p class="note">Exclusive player overrides are never silently replaced. Use “Release my overrides” in the inspector to let delegated commands execute. Unchecking all channels creates an observer.</p></div></div><pre id="pair-result" class="hidden"></pre>`;
        (0, dom_1.$)('create-agent').onclick = () => {
            try {
                const name = (0, dom_1.$)('agent-name').value.trim() || 'Agent';
                const kind = (0, dom_1.$)('agent-kind').value;
                const scope = (0, dom_1.$)('agent-scope').value === 'all' ? 'all' : this.app.selected().map(s => s.id);
                const channels = Array.from(document.querySelectorAll('[data-channel]:checked')).map(c => c.dataset.channel);
                const parent = (0, dom_1.$)('agent-parent').value;
                const a = (0, permissions_1.createActor)(w, parent, { id: `agent_${++w.nextId}`, name, scope, observe: (0, dom_1.$)('agent-observe').value, channels, priority: Number((0, dom_1.$)('agent-priority').value), canDelegate: (0, dom_1.$)('agent-delegate').checked, expires: Math.min(w.actors.find(x => x.id === parent).expires, w.time + 7200), enabled: true, kind, policy: kind === 'local' ? (0, dom_1.$)('agent-policy').value : undefined, canInstallCode: (0, dom_1.$)('agent-code').checked });
                this.app.observed.add('agent');
                this.app.lastAgentTick = -100;
                this.agents();
                (0, dom_1.toast)(`${a.name} created. ${channels.length ? channels.join(', ') : 'Observe-only'} authority.`);
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
        document.querySelectorAll('[data-revoke]').forEach(b => b.onclick = () => {
            try {
                (0, permissions_1.revokeActor)(w, 'player', b.dataset.revoke);
                this.agents();
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        });
        document.querySelectorAll('[data-pair]').forEach(b => b.onclick = async () => {
            try {
                await this.app.bridge.sync();
                const pair = await this.app.bridge.pair(b.dataset.pair);
                (0, dom_1.$)('pair-result').classList.remove('hidden');
                (0, dom_1.$)('pair-result').textContent = pair.command + '\n\nPaste into your terminal, then ask the agent to observe the battle. This token grants only this actor’s permissions.';
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        });
    }
    mcpTab() {
        const b = this.app.bridge;
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div><h3 style="font-weight:500">Your browser is the bridge window.</h3><p class="note">The bundled local server connects MCP agents to this live graphical simulation. Commands, permissions, fog, and receipts pass through the same game API used by your mouse.</p><pre>node server/bridge.cjs\n\n# Open the URL printed by the server.\n# In Agents → Delegation, create an external actor.\n# Click “Get MCP connection” for its exact command.</pre><p class="note">Each actor gets an independent bearer token. Connect different Claude Code sessions—or other MCP clients—to different actors. Your agents can share a fleet without sharing authority.</p><div class="agent-banner">Ask your agent: “Observe the battle. You control movement for my selected wing. Flank the hostile artillery while maintaining support distance. Do not change power allocations.”</div></div><div><div class="grant-form"><h3>${b.active ? 'Bridge connected' : 'Standalone/offline session'}</h3><p class="note">${b.active ? 'This window is paired with the local bridge. Resume the battle after configuring actors; the agent tools return observations and execution receipts.' : 'Double-clicking PLAY.html runs the whole game offline. To use live MCP, start the included Node server and open its printed URL instead. No npm install is required.'}</p>${location.protocol.startsWith('http') ? '<div class="network-connect"><input id="bridge-token" type="password" placeholder="Host token from server terminal"><button class="secondary" id="connect-bridge">Connect</button></div>' : ''}<p class="note">This is a local, single-player bridge—not a hosted multiplayer server. Do not expose it to the public internet. Agents cannot spend money, read arbitrary files, or obtain hidden world truth through these tools.</p></div><div class="code-block">MCP tools\n  observe_battle\n  inspect_ship\n  issue_order\n  delegate_actor\n  compile_captain\n  install_captain\n  get_captain_sdk\n  run_design_trial</div></div></div>`;
        if (document.getElementById('connect-bridge'))
            (0, dom_1.$)('connect-bridge').onclick = async () => {
                await b.connect((0, dom_1.$)('bridge-token').value.trim());
                if (!b.active)
                    (0, dom_1.toast)('Connection failed. Check the token and use the server’s own page.');
                this.agents('mcp');
            };
    }
    captainTab() {
        (0, dom_1.$)('agents-tab').innerHTML = `<div class="two-col"><div><h3 style="font-weight:500">Author a captain in TypeScript.</h3><p class="note">Each worker receives a serialized observation and returns a bounded decision. The simulator validates every order. Manual input and higher-priority delegates still win.</p><textarea id="captain-source" class="code" spellcheck="false" style="height:370px">${(0, dom_1.esc)(SOURCE)}</textarea><div class="fitting-actions"><button class="primary" id="compile-captain">Compile and install</button><button class="secondary" id="export-captain-source">Export .ts</button><button class="secondary" id="import-captain">Import package</button><input id="captain-file" type="file" accept=".json" hidden></div></div><div><div class="grant-form"><h3>${this.app.selected().length} selected ship(s)</h3><p class="note">Installation creates a low-priority executor for each selected ship. Existing missions and manual overrides are not erased.</p><div class="field" style="margin-top:16px"><label><input type="checkbox" id="trust-captain"> I trust the code I am installing.</label></div><p class="note danger">Experimental code isolation is not a certification for hostile code. Do not install unknown community packages. Worker timeouts preserve stock-controller fallback.</p></div><p class="note">In standalone mode, compile with the included command-line tool and import the resulting package:</p><pre>node scripts/compile-captain.cjs captains/kite.ts\n\n# Import captains/kite.captain.json here.</pre><p class="note">Live TypeScript compilation uses the included local server. Types are erased there; runtime command validation is authoritative. Full strict type checking is available through the project build and SDK examples.</p><div class="code-block">decide(context) → {\n  mission?, power?, target?, focus?,\n  memory?, trace?\n}\n\nNo DOM, filesystem, or model API access.\n100 ms wall-time watchdog.\n24 KB decision limit.\n8 KB persistent memory limit.</div></div></div>`;
        const install = (code, name) => {
            if (!(0, dom_1.$)('trust-captain').checked)
                throw Error('Acknowledge that you trust this code first.');
            const ships = this.app.selected().map(s => s.id);
            if (!ships.length)
                throw Error('Select ships before installing.');
            this.app.installCaptain('player', ships, code, name);
            (0, dom_1.toast)(`Installed ${name}. Release player overrides to allow the captain to act.`);
        };
        (0, dom_1.$)('compile-captain').onclick = async () => {
            try {
                const source = (0, dom_1.$)('captain-source').value;
                const result = await this.app.bridge.compile(source);
                install(result.code, 'Custom TypeScript captain');
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
        (0, dom_1.$)('export-captain-source').onclick = () => (0, dom_1.download)('captain.ts', (0, dom_1.$)('captain-source').value);
        (0, dom_1.$)('import-captain').onclick = () => (0, dom_1.$)('captain-file').click();
        (0, dom_1.$)('captain-file').onchange = async (e) => {
            try {
                const f = e.target.files?.[0];
                if (!f)
                    return;
                if (f.size > 100000)
                    throw Error('Package exceeds 100 KB');
                const p = JSON.parse(await f.text());
                if (p.format !== 'iron-choir/captain-v1' || typeof p.code !== 'string')
                    throw Error('Invalid captain package');
                install(p.code, String(p.name || 'Imported captain').slice(0, 50));
            }
            catch (e) {
                (0, dom_1.toast)(e.message);
            }
        };
    }
    analysis() {
        const w = this.app.world, own = w.ships.filter(s => s.team === 0);
        this.open('analysis', `<div class="modal-body"><span class="eyebrow">AFTER ACTION / ${w.paused ? 'SIMULATION PAUSED' : 'LIVE SNAPSHOT'}</span><h2>${w.ended ? (w.winner === 0 ? 'The fleet holds.' : w.winner === null ? 'Both fleets disarmed.' : 'An expensive lesson.') : 'Read the battle, not just the result.'}</h2><p class="intro">${(0, dom_1.clock)(w.time)} elapsed. Actual module losses and command provenance explain why ships behaved the way they did. Global counters are hidden during fog-limited live play. No generated explanations or invented efficiency scores.</p><div class="summary-stats"><div><strong>${w.ended || w.omniscient ? w.metrics.shots.toLocaleString() : '—'}</strong><span>SHOTS FIRED / BOTH SIDES</span></div><div><strong>${w.ended || w.omniscient ? w.metrics.partsLost.toLocaleString() : '—'}</strong><span>SECTIONS DESTROYED</span></div><div><strong>${w.ended || w.omniscient ? w.metrics.splits : '—'}</strong><span>STRUCTURAL SEPARATIONS</span></div><div><strong>${own.filter(s => (0, simulation_1.combatPower)(s) > 0).length}</strong><span>FRIENDLY COMBAT BODIES</span></div></div><div class="table-wrap"><table><thead><tr><th>VESSEL</th><th>INTEGRITY</th><th>POWER</th><th>ACCELERATION</th><th>BATTERIES</th><th>DEALT / TAKEN*</th><th>INTENT</th></tr></thead><tbody>${own.slice(0, 90).map(s => `<tr><td>${(0, dom_1.esc)(s.name)} <span class="subtle">${(0, dom_1.esc)(s.id)}</span></td><td>${Math.round(s.cap.integrity * 100)}%</td><td>${Math.round(s.cap.generation)} MW</td><td>${s.cap.acceleration.toFixed(1)} m/s²</td><td>${s.cap.weapons}</td><td>${Math.round(s.damageDealt)} / ${Math.round(s.damageTaken)}</td><td>${(0, dom_1.esc)(s.currentMission.kind)}</td></tr>`).join('')}</tbody></table></div><p class="note">* Damage is prototype damage units, including shield absorption. Rows are surviving physical bodies; fragments have their own local integrity baseline. Fleet results should be interpreted alongside section losses, not by averaging fragment integrity.</p><div class="fitting-actions"><button class="primary" id="export-report">Export telemetry</button><button class="secondary" id="export-scenario">Export starting scenario</button><button class="secondary" id="reset-seed">Run the same seed again</button></div><h3 style="margin-top:28px;font-weight:500">Command and damage log</h3><div class="code-block" style="max-height:300px;overflow:auto">${w.events.filter(e => e.team === 0).slice(-100).map(e => `[${(0, dom_1.clock)(e.time)}] ${(0, dom_1.esc)(e.kind.toUpperCase())} ${e.actor ? '[' + (0, dom_1.esc)(e.actor) + '] ' : ''}${(0, dom_1.esc)(e.text)}`).join('<br>')}</div></div>`);
        (0, dom_1.$)('export-report').onclick = () => (0, dom_1.download)(`iron-choir-report-seed-${w.seed}.json`, { format: 'iron-choir/report-v1', version: document.querySelector('meta[name="iron-choir-version"]')?.getAttribute('content') || 'development', seed: w.seed, mode: w.mode, ticks: w.tick, ...(0, reporting_1.reportFacts)(w, 'player', 20000), initialConfig: w.initialConfig });
        (0, dom_1.$)('export-scenario').onclick = () => (0, dom_1.download)('iron-choir-scenario.json', w.initialConfig);
        (0, dom_1.$)('reset-seed').onclick = () => { this.close(false); if (this.app.tour.active)
            this.app.tour.restart();
        else
            this.app.loadScenario(w.initialConfig, true); };
    }
    help() { this.open('help', `<div class="modal-body"><span class="eyebrow">COMMAND REFERENCE / BUILD 0.3</span><h2>You are fleet command. Not a turret.</h2><p class="intro">Weapons fire automatically. Your decisions are where to go, which face to present, what to power, and who to trust with the next order.</p><div class="help-grid"><div class="help-block"><h3>Battlefield controls</h3><dl><dt>Click / Shift-click</dt><dd>Select / add a ship</dd><dt>Drag empty space</dt><dd>Box-select friendly ships</dd><dt>Right-click</dt><dd>Move / attack a contact</dd><dt>Right / middle drag</dt><dd>Pan the camera</dd><dt>Wheel / pinch</dt><dd>Zoom continuously</dd><dt>Double-click / F</dt><dd>Focus selection</dd><dt>Space</dt><dd>Pause / resume</dd><dt>1 / 2 / 3 / 4 / 5</dt><dd>Fleet / hull-size groups</dd><dt>M / H</dt><dd>Move waypoint / hold</dd><dt>X / B</dt><dd>Systems overlay / Foundry</dd></dl></div><div class="help-block"><h3>Fighter hero / P</h3><p>Select any ship, then press P. W/S changes forward or reverse thrust, A/D turns, and Q/E strafes. Guns and power policy stay autonomous unless you explicitly change them. Press P again to hand movement back.</p><p style="margin-top:12px">Possession is a temporary movement-channel lease. It gives you no extra damage, speed, or knowledge. Destroyed engines remain destroyed.</p><h3 style="margin-top:20px">Touch</h3><p>Tap ships to select. Tap Move, then a location. Tap a hostile to focus fire with selected ships. Two fingers pan and pinch. Single-fighter keyboard possession is primarily a desktop test.</p></div><div class="help-block"><h3>Engineering and damage</h3><p>Foundry starts from generated hull templates. Fit power, engines, armor, weapons, and defense without placing hundreds of tiles. A reactor powers only modules connected through live bus links. Capacitors bridge shortfalls briefly.</p><p style="margin-top:10px">Systems lab lets you deliberately cut engines, buses, sensors, or a hull. Those buttons are sandbox experiments—not hidden combat abilities.</p></div><div class="help-block"><h3>Delegate through permissions</h3><p>Agents can be observers, local deterministic policies, or your own external tools. Pick unit scope, observation scope, independent control channels, and a priority. Delegation cannot amplify the parent’s grant.</p><p style="margin-top:10px">Manual orders win over delegates. “Release my overrides” lets their pending missions resume. Revoking a parent invalidates its descendants.</p></div></div><h3 style="margin-top:25px;font-weight:500">Offline command grammar</h3><pre>all engage                fighters orbit r1\nselected retreat          selected target engines\npower shields             move 400, -200\nall artillery             release\nall escort b18            pause / resume</pre><p class="note">The in-game text box is a small, explicitly supported grammar—not a built-in LLM. Connect Claude Code or another MCP client for free-form language, planning, and captain authoring. See the included README for setup and tested limitations.</p></div>`); }
}
exports.Panels = Panels;
