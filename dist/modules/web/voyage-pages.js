"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.yard = exports.draft = exports.artAt = exports.act = exports.arrow = void 0;
exports.cover = cover;
exports.top = top;
exports.modes = modes;
exports.hangar = hangar;
exports.plans = plans;
exports.resources = resources;
exports.launchChanges = launchChanges;
exports.route = route;
exports.signalReceipt = signalReceipt;
exports.mystery = mystery;
exports.scene = scene;
exports.endPage = endPage;
exports.archive = archive;
const content_1 = require("../core/content");
const voyage_stories_1 = require("../core/voyage-stories");
const voyage_conditions_1 = require("../core/voyage-conditions");
const voyage_fits_1 = require("../core/voyage-fits");
const abilities_1 = require("../core/abilities");
const hull_mods_1 = require("../core/hull-mods");
const voyage_jobs_1 = require("./voyage-jobs");
const voyage_arcs_1 = require("../core/voyage-arcs");
const voyage_1 = require("../core/voyage");
const part_map_1 = require("./part-map");
const voyage_diagrams_1 = require("./voyage-diagrams");
const fitting_preview_1 = require("./fitting-preview");
const voyage_art_1 = require("./voyage-art");
const dom_1 = require("./dom");
exports.arrow = (0, voyage_art_1.icon)('arrow');
const note = (s) => `<div class="ic-label">${s}</div>`;
const pad = (n) => String(n).padStart(2, '0');
const act = (key, label, style = '', extra = '') => `<button type="button" data-action="${key}" class="ic-btn ${style}" ${extra}>${label}</button>`;
exports.act = act;
const go = (key, label, extra = '') => (0, exports.act)(key, label + exports.arrow, 'ic-main', extra);
const muted = (label) => `<small>${label}</small>`;
const active = (yes) => `aria-pressed="${yes}"`;
const spareLock = (r, cost) => r.scrap < cost ? `disabled title="Requires ${cost} scrap"` : '';
const links = (names) => names.map(dom_1.esc).join(' &middot; ');
const artAt = (depth) => ['wake', 'glass', 'throat'][Math.min(2, Math.floor(depth / 3))];
exports.artAt = artAt;
const actions = (sound) => `<div class="ic-utilities">
    ${(0, exports.act)('sound', (0, voyage_art_1.icon)(sound ? 'sound' : 'mute') + `<span>Sound ${sound ? 'on' : 'off'}</span>`, 'ic-plain', `aria-label="Sound" ${active(sound)}`)}
    ${(0, exports.act)('settings', (0, voyage_art_1.icon)('settings') + '<span>Settings</span>', 'ic-plain', 'aria-label="Settings"')}
    ${document.fullscreenEnabled ? (0, exports.act)('full', (0, voyage_art_1.icon)('screen'), 'ic-plain', 'title="Toggle fullscreen" aria-label="Toggle fullscreen"') : ''}</div>`;
function cover(p, sound) {
    const runs = [p.last, p.last === 'pilot' ? 'admiral' : 'pilot'].map(m => m && (0, voyage_1.readRun)(p, m)).filter((r) => !!r && !(0, voyage_1.finished)(r));
    const run = runs[0];
    return `<div class="ic-cover">
        <div class="ic-cover-copy">
         <h1>${voyage_art_1.wordmark}</h1>
         <p>Your distress call arrived nine years<br>before you sent it.</p>
         <div class="ic-title-menu">
           ${run ? go('continue:' + run.mode, `<span>Continue voyage<small>${(0, voyage_1.title)(run.mode)} &nbsp;·&nbsp; ${(0, dom_1.esc)(run.starter.name)} &nbsp;·&nbsp; ${run.depth} / 9 clear</small></span>`) : go('modes', 'New voyage')}
           ${run ? (0, exports.act)('modes', (0, voyage_art_1.icon)('pilot') + 'Voyages', 'ic-link') : ''}
           ${(0, exports.act)('archive', (0, voyage_art_1.icon)('archive') + 'Archive' + muted(`${p.patterns.length} / ${Object.keys(voyage_1.patterns).length}`), 'ic-link')}
           ${(0, exports.act)('sandbox', (0, voyage_art_1.icon)('sandbox') + 'Sandbox', 'ic-link')}
           ${(0, exports.act)('guide', (0, voyage_art_1.icon)('help') + 'How to play', 'ic-link')}
         </div>
        </div>
        <div class="ic-bottom">${actions(sound)}<div class="ic-release">${(0, exports.act)('credits', 'Credits', 'ic-plain')}<span>V1.2 · PLAYTEST 4</span></div></div>
        </div>`;
}
function top(label, back, sound) {
    return `<div class="ic-top"><div class="ic-breadcrumb">${(0, exports.act)('home', (0, voyage_art_1.icon)('mark') + 'IRON CHOIR', 'ic-stamp', 'aria-label="Main menu"')}
     <i></i>${back ? (0, exports.act)('back', (0, voyage_art_1.icon)('back') + back, 'ic-plain') : ''}</div>
     <div class="ic-page-label">${label}</div>${actions(sound)}</div>`;
}
function modes(p) {
    return `<div class="ic-wrap ic-mode-wrap"><div class="ic-heading"><h2>Choose your command</h2>
      <p>Nine jumps. One life. A separate voyage for each seat.</p></div>
      <div class="ic-modes">${['pilot', 'admiral'].map((m, i) => {
        const r = (0, voyage_1.readRun)(p, m), live = r && !(0, voyage_1.finished)(r);
        return `<div class="ic-role ic-${m}">
        <button data-action="${live ? 'continue' : 'hangar'}:${m}" class="ic-role-art">
          <span class="ic-role-corner">${(0, voyage_art_1.icon)(m)} &nbsp; 0${i + 1}</span>
          <span class="ic-role-text">${note(m === 'pilot' ? 'One ship &nbsp; / &nbsp; Direct flight' : 'A fleet &nbsp; / &nbsp; Tactical command')}
            <strong>${(0, voyage_1.title)(m)}</strong>
            <span>${m === 'pilot' ? 'Fly by hand. Dodge fire, master two ship skills and build up your hull after every fight.' :
            'Pause to give orders. Recruit escorts, refit any flagship and keep the surviving crews together.'}</span>
            <b>${live ? `Continue ${(0, dom_1.esc)(r.starter.name)} · ${r.depth}/9` : 'Choose ' + (i ? 'a fleet' : 'a ship')} ${exports.arrow}</b>
          </span></button>
         ${live && r.phase !== 'choice' ? (0, exports.act)('abandon:' + m, 'End voyage', 'ic-abandon') : ''}</div>`;
    }).join('')}</div>
      <p class="ic-center">Parts and ships you discover stay in the archive. Each new crew starts at full strength.</p></div>`;
}
const weapon = (b) => content_1.WEAPONS[b.weapon]?.label ?? b.weapon;
function skillList(b, admiral = false) {
    return `<div class="ic-skill-list">${admiral ? '<span><kbd>P</kbd> Take helm</span>' : ''}${(0, abilities_1.pilotLoadout)(b).map((a, i) => `<span title="${(0, dom_1.esc)(a.detail)}"><kbd>${i + 1}</kbd> ${(0, dom_1.esc)(a.name)}</span>`).join('')}</div>`;
}
function ratings(b, compare) {
    const s = (0, voyage_diagrams_1.stats)(b), old = compare && (0, voyage_diagrams_1.stats)(compare);
    const keys = ['speed', 'turn', 'range', 'guns', 'armor'];
    return `<div class="ic-stats">${keys.map(k => {
        const changed = old && s[k] !== old[k];
        return `<div>${muted(k === 'range' ? 'Reach' : k)}<b${changed ? ' class="ic-changed"' : ''}>${(0, dom_1.esc)(s[k])}</b>
            ${changed ? `<span>was ${(0, dom_1.esc)(old[k])}</span>` : ''}</div>`;
    }).join('')}</div>`;
}
function hangar(p, s, seed) {
    const single = s.mode === 'pilot', lead = s.fleet[0], achieved = (0, voyage_1.honors)(p);
    return `<div class="ic-wrap ic-hangar">
       <div class="ic-heading"><h2>Choose your ${single ? 'ship' : 'fleet'}</h2><p>${single ? 'Your gunners fire automatically. You fly the ship and trigger its skills.' : 'Your captains fight on their own. Give an order whenever you want to take charge.'}</p></div>
       <div class="ic-hangar-grid">
          <div class="ic-berths">${voyage_fits_1.starters.filter(x => x.mode === s.mode).map(b => {
        const locked = voyage_1.patterns[b.id] && !p.patterns.includes(b.id);
        return `<button class="ic-berth" data-action="berth:${b.id}" ${active(b === s)} ${locked ? 'disabled' : ''}>
                   <span class="ic-mini">${(0, voyage_diagrams_1.diagram)(b.fleet[0])}</span>
                   <span><strong>${(0, dom_1.esc)(b.name)}</strong>${achieved.wins.includes(b.id) ? '<span class="ic-badge">' + (achieved.veterans.includes(b.id) ? '★ Veteran' : '✓ Clear') + '</span>' : ''}${muted(locked ? voyage_1.patterns[b.id] : b.role)}</span>${locked ? (0, voyage_art_1.icon)('lock') : b === s ? (0, voyage_art_1.icon)('check') : ''}</button>`;
    }).join('')}</div>
          <div class="ic-blueprint">
            <div class="ic-plan"><div>${note(s.role)}<h3>${(0, dom_1.esc)(s.name)}</h3></div><span>${(0, dom_1.esc)(content_1.HULLS[lead.hull].name)} &nbsp; / &nbsp; ${(0, dom_1.esc)(weapon(lead))}</span></div>
            ${(0, part_map_1.partMap)(lead)}
            ${!single ? `<div class="ic-wingmen">${s.fleet.slice(1).map(b => `<div><i>${(0, voyage_diagrams_1.diagram)(b)}</i>${(0, dom_1.esc)(b.name)}<small>${(0, dom_1.esc)(weapon(b))}</small></div>`).join('')}</div>` : ''}
            ${ratings(lead)}
            ${single ? skillList(lead) : ''}
            <p>${(0, dom_1.esc)(s.description)}</p>
          </div>
       </div>
       <div class="ic-foot"><div class="ic-seed"><label for="ic-seed">Route seed</label>
         <input id="ic-seed" inputmode="numeric" pattern="[0-9]+" maxlength="10" value="${seed}" aria-describedby="ic-seed-error">
         ${(0, exports.act)('random', (0, voyage_art_1.icon)('refresh'), 'ic-plain', 'aria-label="Random seed"')}<span id="ic-seed-error" role="status"></span></div>
         ${go('start', 'View contracts')}</div></div>`;
}
function loadout(b) {
    return links([weapon(b), b.defense === 'pd' ? 'Point defense' : b.defense === 'shield' ? 'Shields' : b.defense === 'none' ? 'No shields' : b.defense,
        b.utility === 'carrier' ? (0, voyage_fits_1.wingManifest)(b) : b.utility && b.utility !== 'standard' ? content_1.UTILITIES[b.utility].label : b.reactorType || 'fission']);
}
function shieldCoverage(b) {
    const faces = (0, voyage_diagrams_1.systems)(b).shieldFaces;
    return !faces.length ? 'No coverage' : faces.length === 4 ? 'All arcs' : faces.join(' + ') + ' only';
}
function airGroup(b) {
    if (b.utility !== 'carrier')
        return '';
    const choices = (0, voyage_fits_1.wingChoices)(b), bays = (0, content_1.carrierBayCount)(b);
    if (!choices.length)
        return muted('Fit ' + (b.wing === 'bomber' ? 'Moth nest' : 'Widow maker') + ' to mix fighters and bombers on this ship.');
    const limit = (0, content_1.deckLoadout)(b).active * bays;
    return `<section class="ic-manifest" aria-label="Flight deck loadout">
       <div class="ic-spread"><strong>Air group · ${(0, voyage_fits_1.wingManifest)(b)}</strong><small>${limit} in flight at once</small></div>
       <div role="group" aria-label="Choose your air group">${choices.map(c => (0, exports.act)('mix:' + c.ratio, `<span>${c.interceptors * bays} fighters</span><span>${c.bombers * bays} bombers</span>`, 'ic-pack', active(c.ratio === (0, voyage_fits_1.wingRatio)(b)))).join('')}</div>
       <small>Change freely before launch. Fighters fly cover. Bombers hit harder but launch more slowly. Mixed decks alternate, fighters first.</small>
    </section>`;
}
function machinery(b) {
    const organic = !!content_1.HULLS[b.hull].anatomy;
    const power = { stable: 'Fission', fusion: 'Fusion', volatile: 'Antimatter', pulse: 'Pulse banks' };
    const defense = { shield: 'Shields', pd: 'Point defense', flak: 'Flak screen', jammer: 'Jammer', none: 'Unshielded' };
    const plates = b.armorLayers ?? 1;
    return [
        ['Battery', weapon(b) + ' · ' + (organic ? 'living' : b.batteryLayout ?? 'axial')],
        ['Plating', organic ? 'Living tissue' : plates + ' × ' + (b.armorMaterial ?? 'steel') + ' · ' + (b.armorLayout ?? 'uniform')],
        ['Power', organic ? 'Neural network' : power[b.reactorType ?? 'stable'] + ' · drive ' + b.engine],
        ['Defense', defense[b.defense] + (b.defense === 'shield' ? ' · ' + shieldCoverage(b) : '')],
        [b.utility === 'carrier' ? 'Flight deck' : 'Systems', organic ? 'Regrowth' : b.utility === 'carrier' ?
                (0, voyage_fits_1.wingManifest)(b) : b.utility && b.utility !== 'standard' ? content_1.UTILITIES[b.utility].label : 'Standard'],
        ['Captain', content_1.DOCTRINES[b.doctrine].name]
    ];
}
function originalFit(r, b) {
    const same = (ship) => ship?.name === b.name && ship.hull === b.hull;
    return r.starter.fleet.find(same) ?? voyage_fits_1.upgrades.find(u => same(u.recruit))?.recruit;
}
// Resolve previews against the same filtered hand and validated blueprint as
// the actual purchase. Browsing a plan never changes the fleet or its journal.
function plans(roster, index, yard, lane = yard && roster.edition === 2 ? 'mixed' : 'refit', target = 0) {
    const r = target ? (0, voyage_1.forShip)(roster, target) : roster;
    const compare = yard || r.phase === 'draft', base = r.fleet[0];
    const cards = rewardDeck(roster, lane, target).visible;
    const items = compare ? [base, ...cards.map(u => u.fleetMod ? (0, voyage_1.fleetChanges)(r, u)[0].ship : u.recruit ?? (0, voyage_fits_1.fit)(r.mode, r.fleet, u, r.edition === 2)[0])] : r.fleet;
    const b = items[index], u = compare && index ? cards[index - 1] : undefined;
    const original = !compare ? originalFit(r, b) : undefined;
    const gains = original && items.length === 1 ? (0, fitting_preview_1.voyageGains)(original, b) : '';
    const condition = u?.recruit ? 100 : r.armor[compare ? 0 : index];
    const heading = compare ? (lane === 'fleet' && cards.some(c => c.fleetMod || c.recruit) ? 'Fleet salvage' : lane === 'mixed' ? 'Compare salvage' : cards[0]?.mod ? 'Compare upgrades' : 'Compare fittings') : r.mode === 'pilot' ? 'Ship plans' : 'Fleet plans';
    const back = yard ? 'Second pick' : compare ? 'Salvage' : 'Chart';
    const submit = u ? go((yard ? 'buy:' : 'take:') + u.id, (yard ? 'Buy ' : u.fleetMod ? 'Equip ' : u.mod ? 'Install ' : u.recruit ? 'Recruit ' : 'Take ') + (0, dom_1.esc)(u.name) + (yard ? ' · ' + (0, voyage_1.secondPrice)(r, u) + ' scrap' : ''), yard ? spareLock(r, (0, voyage_1.secondPrice)(r, u)) : '') :
        !compare && index ? go('lead:' + index, 'Promote ' + (0, dom_1.esc)(b.name)) : '';
    return `<div class="ic-wrap ic-hangar ic-plans">
        <div class="ic-spread"><h2>${heading}</h2>${resources(r)}</div>
        <div class="ic-hangar-grid">
          <div class="ic-berths${!compare && items.length === 1 ? ' ic-solo-plan' : ''}">${items.map((bp, i) => {
        const item = compare && i ? cards[i - 1] : undefined;
        const sub = item ? summary(bp, item) : compare ? 'Current fitting' : (i ? 'Escort' : 'In command') + ' · ' + r.armor[i] + '% armor';
        return `<button data-action="plan:${i}" class="ic-berth" ${active(index === i)}>
                <span class="ic-mini">${(0, voyage_diagrams_1.diagram)(bp)}</span>
                <span><strong>${(0, dom_1.esc)(item?.name ?? bp.name)}</strong>${muted((0, dom_1.esc)(sub))}</span>
                ${index === i ? (0, voyage_art_1.icon)('check') : ''}</button>`;
    }).join('')}
          ${!compare && items.length === 1 ? `<div class="ic-ship-log">
             ${note('Ship’s log')}<strong>${r.depth} / 9 clear &nbsp; · &nbsp; ${(0, dom_1.clock)(r.ticks / 30)} in battle</strong>
             ${r.last ? muted('Last crossing &nbsp; / &nbsp; ' + (0, dom_1.esc)(r.last.encounter.title)) : ''}
             ${gains ? `<div class="ic-growth">${note('Since launch')}${gains}</div>` : ''}
             ${r.picks.length ? `<p>Salvage history</p>${muted(links(r.picks.map(voyage_1.patternName)))}` :
        '<p>Each victory brings a choice of salvage. Look for a fitting that works with the hardware you want to keep.</p>'}
          </div>` : ''}</div>
          <div class="ic-blueprint${u ? ' ic-comparison' : ''}">
            <div class="ic-plan"><div>${note(u ? u.fleetMod ? 'Fleet upgrade' : u.recruit ? 'Recruit' : u.mod ? 'Upgrade · keeps all gear' : 'Proposed refit' : 'Current fitting')}
              <h3>${(0, dom_1.esc)(u?.fleetMod ? (0, voyage_fits_1.modName)(u.fleetMod) : u?.name ?? b.name)}</h3></div>
              <span>${u?.fleetMod ? (0, voyage_1.fleetChanges)(r, u).length + ' ships · No second pick' : (0, dom_1.esc)(b.name) + ' &nbsp; / &nbsp; ' + (0, dom_1.esc)(content_1.HULLS[b.hull].name) + ' &nbsp; / &nbsp; ' + condition + '% armor'}</span></div>
            ${u?.fleetMod ? fleetPlan(r, u) : u ? comparison(r, u) : `
            ${!compare && r.edition === 2 ? airGroup(b) : ''}
            ${(0, part_map_1.partMap)(b)}
            ${ratings(b, items.length > 1 ? original : undefined)}
            <div class="ic-machinery">${machinery(b).map(([key, value]) => `<div>${muted(key)}<b>${(0, dom_1.esc)(value)}</b></div>`).join('')}</div>
            ${equipmentList(b)}
            <div class="ic-spread">${(0, fitting_preview_1.gridLine)(b)}${skillList(b, r.mode === 'admiral')}</div>`}
          </div>
        </div>
        <div class="ic-foot">${(0, exports.act)('back', (0, voyage_art_1.icon)('back') + back)}
          <small>Ratings show the undamaged fitting. Armor wear carries over.</small>${submit}</div>
      </div>`;
}
function resources(r) {
    return `<div class="ic-purse" title="Spend scrap on spare fittings, armor repairs and new reward choices.">${(0, voyage_art_1.icon)('scrap')} ${r.scrap} scrap
      <i></i> ${(0, voyage_art_1.icon)('signal')} ${r.signals.filter(Boolean).length} / 3</div>`;
}
function berth(r) {
    return `<div class="ic-crew">
        ${r.fleet.map((b, i) => `<div class="ic-mate">
           <button class="ic-flag" data-action="lead:${i}" ${i ? 'title="Make flagship"' : 'disabled'}>
            <span class="ic-thumb">${(0, voyage_diagrams_1.diagram)(b)}</span>
            <span><strong>${(0, dom_1.esc)(b.name)}</strong><em>${i ? 'Promote' : r.mode === 'admiral' ? 'Flagship' : ''}</em>
            ${muted(loadout(b))}${equipmentList(b)}</span></button>
           ${r.phase === 'route' && (0, voyage_fits_1.hasBothWings)(b) ? (0, exports.act)('deck:' + i, 'Edit wing', 'ic-edit-wing') : ''}
           <div class="ic-plate"><span>${r.armor[i]}% armor</span><i><b style="width:${r.armor[i]}%"></b></i></div>
           ${r.armor[i] < 100 ? (0, exports.act)('repair:' + i, 'Repair · 2', 'ic-repair', r.scrap < 2 ? 'disabled title="Requires 2 scrap"' : 'title="Restore all armor for 2 scrap"') : ''}
        </div>`).join('')}
    </div>`;
}
// Show the actual cheapest eligible fitting across the fleet, including a deal
// that only an escort can use. Opening the yard never commits this purchase.
function secondOffer(r) {
    const stock = r.fleet.flatMap((_, i) => (0, voyage_1.secondChoices)(r, i));
    if (!stock.length)
        return '';
    const prices = stock.map(u => (0, voyage_1.secondPrice)(r, u)), cost = Math.min(...prices);
    const affordable = r.scrap >= cost, range = prices.some(price => price > cost);
    const savings = stock.map((u, i) => (0, voyage_1.secondBasePrice)(r, u) - prices[i]), saving = Math.max(...savings);
    const deal = !saving ? 'standard' : r.last?.storyChoice?.discount ? 'story' : 'crew';
    const benefit = deal === 'crew' ? 'Save ' + saving + ' on ' + (r.last?.fitted?.[0].pick.mod ? 'recruits' : 'upgrades') :
        saving ? 'Save ' + (Math.min(...savings) < saving ? 'up to ' : '') + saving + ' scrap' :
            r.edition === 2 && stock.some(u => u.mod) ? 'Keep your gear' : '';
    const balance = affordable ? 'You have ' + r.scrap : 'You have ' + r.scrap + ' · Need ' + (cost - r.scrap) + ' more';
    const detail = [benefit, balance, 'Expires on jump'].filter(Boolean).join(' · ');
    const label = (affordable ? 'Preview second pick' : 'Second pick') + ' · ' + (range ? 'from ' : '') + cost + ' scrap';
    return (0, exports.act)('yard', `<span><strong>${label}</strong>${muted(detail)}</span>` + (affordable ? exports.arrow : (0, voyage_art_1.icon)('lock')), 'ic-yard', `data-cost="${cost}" data-deal="${deal}" ${spareLock(r, cost)}`);
}
function dockReport(r) {
    if (!r.last)
        return '';
    const fits = r.last.fitted;
    if (!fits?.length)
        return `<div class="ic-fitted" role="status">${(0, voyage_art_1.icon)('scrap')}<b>+2 scrap instead of equipment</b>
        <span class="ic-pick-note">Yard closed · No second pick</span></div>`;
    const { before, ship: installed, pick } = fits[fits.length - 1];
    const ship = r.fleet.find(b => b.name === installed.name) ?? installed;
    if (pick.fleetMod)
        return `<div class="ic-fitted" role="status">${(0, voyage_art_1.icon)('check')}<b>${(0, dom_1.esc)((0, voyage_fits_1.modName)(pick.fleetMod))} · ${fits.length} ships upgraded</b>
        <span>${links(fits.map(f => f.ship.name + ' ' + ((0, hull_mods_1.rankOf)(f.ship, pick.fleetMod) === 2 ? 'II' : 'I')))}</span>
        <span class="ic-pick-note">Fleet upgrade used both picks</span></div>`;
    const pair = (0, hull_mods_1.newPair)(before, ship);
    const title = pick.recruit ? ship.name + ' joined the fleet' : ship.name + ' · ' + pick.name + ' installed';
    const gear = pick.mod ? (0, fitting_preview_1.combination)(before, pick) : '';
    const offer = secondOffer(r), cost = (0, voyage_1.secondPrice)(r, pick), saved = (0, voyage_1.secondBasePrice)(r, pick) - cost;
    const closed = fits.length > 1 ? `Second pick used · ${cost} scrap spent${saved ? ' · Saved ' + saved : ''}` : 'No compatible second pick';
    return `<div class="ic-wreck"><div class="ic-fitted${pair ? ' ic-combo' : ''}" role="status">${(0, voyage_art_1.icon)('check')}<b>${(0, dom_1.esc)(title)}</b>
        <span>${(0, dom_1.esc)((0, fitting_preview_1.bestChange)(before, ship, pick))}</span>${helmChange(before, ship, pick)}
        ${pair ? `<strong>+ ${(0, dom_1.esc)(pair.label)} online</strong>` : gear}
        ${(0, fitting_preview_1.gridLine)(ship)}${offer ? '' : `<span class="ic-pick-note">${closed}</span>`}</div>${offer}</div>`;
}
// Match by hull and captain so promoting an escort after shopping cannot
// put the previous flagship’s equipment on the new helm display.
function launchChanges(r) {
    return r.fleet.map(b => {
        const fits = r.last?.fitted?.filter(f => f.ship.name === b.name && f.ship.hull === b.hull);
        if (!fits?.length)
            return;
        const first = fits.find(f => !f.pick.recruit);
        const pair = first && (0, hull_mods_1.newPair)(first.before, b);
        return { items: fits.map(f => f.pick.recruit ? 'Joined the fleet' : f.pick.name).join(' · '), pair: pair?.label };
    });
}
function route(r, fork, shape) {
    const sites = (0, voyage_1.chartSites)(r), site = sites[fork], sector = Math.floor(r.depth / 3);
    const field = (i) => r.expanded ? (0, voyage_conditions_1.conditionAt)(r.seed, r.depth, i) : undefined;
    const stop = field(fork), opportunity = (0, voyage_stories_1.storyOpportunity)(r, fork);
    const event = r.expanded && (0, voyage_stories_1.hasStory)(r.depth + 1) ? (0, voyage_stories_1.storyAt)(r.mode, r.seed, r.depth + 1, fork, r.edition) : undefined;
    return `<div class="ic-wrap ic-route">
      <div class="ic-spread"><div class="ic-heading">
        ${note(`Sector &nbsp; 0${sector + 1} / 03 &nbsp; · &nbsp; Jump ${pad(r.depth + 1)} / 09`)}
        <h2>${(0, dom_1.esc)(voyage_1.sectors[sector])}</h2>
      </div>${(0, voyage_jobs_1.jobProgress)(r)}${resources(r)}</div>
      ${r.last?.paidJob && r.last.fitted?.length === 2 ? (0, voyage_jobs_1.voyageNews)(r) : ''}
      ${dockReport(r)}
      <div class="ic-map">
        <div class="ic-navigator">
          ${(0, voyage_art_1.chart)(r, fork)}
          <div class="ic-forks">${sites.map((s, i) => `<button class="ic-fork" data-fork="${i}" ${active(i === fork)}>
             ${(0, voyage_art_1.icon)(s.kind)}<span>${(0, dom_1.esc)(s.title)}${muted([voyage_1.kindName[s.kind], field(i)?.name].filter(Boolean).join(' · '))}
               <strong class="ic-route-pay">+${(0, voyage_1.salvage)(s)} scrap${(0, voyage_1.dockRepair)(r, i) ? ' · up to 20 armor points each' : ''}</strong></span></button>`).join('')}</div>
        </div>
        <article class="ic-brief">
            ${note(voyage_1.kindName[site.kind] + ' &nbsp; / &nbsp; ' + ['Low', 'High', 'Severe'][site.risk - 1] + ' risk')}
            <h3>${(0, dom_1.esc)(site.title)}</h3><p class="ic-flavor">${(0, dom_1.esc)(site.story)}</p>
            <div class="ic-goal"><strong>${(0, dom_1.esc)(site.objective)}</strong>
            ${muted((site.deadline === undefined ? 'Untimed' : 'Timed') + ' · ' + links(site.enemies))}</div>
            ${stop ? `<div class="ic-weather"><b>${(0, dom_1.esc)(stop.name)}</b> · ${(0, dom_1.esc)(stop.description)}</div>` : ''}
            <p>${(0, dom_1.esc)(site.hint)}</p>
            ${r.remix && site.kind !== 'guardian' ? `<div class="ic-chart-extra"><b>+1 scrap</b> · Cross the gold ring and win.</div>` : ''}
            ${r.veteran ? `<div class="ic-rival-brief">${site.hunter ?
        '<b>' + (0, dom_1.esc)(site.hunter) + '</b> ' + (site.kind === 'guardian' ? 'caught up. The guardian is still your objective.' : 'is hunting you. Disable it before the guardian fight to face one less ship.') :
        'Hunter disabled · No pursuit this sector'}</div>` : ''}
            ${event ? `<div class="ic-next-stop"><b>After the fight</b> · ${(0, dom_1.esc)(event.teaser)}
              ${opportunity ? `<small class="ic-opportunity" data-equipped="${!!opportunity.ship}">${opportunity.ship ? 'Keep ' + (0, dom_1.esc)(opportunity.ship) + ' alive to unlock this option' : 'Requires ' + (0, dom_1.esc)(opportunity.requirement)} · ${(0, dom_1.esc)(opportunity.label)}</small>` : ''}</div>` : ''}
            ${go('launch', 'Jump to battle')}
        </article>
      </div>
      <div class="ic-ready">
        <div class="ic-mast">${note(r.mode === 'pilot' ? 'Your ship' : 'Your fleet')}
         ${r.mode === 'admiral' ? `<div class="ic-formation">${Object.keys(voyage_1.formations).map(f => (0, exports.act)('formation:' + f, f, 'ic-chip', active(f === shape) + ` title="${voyage_1.formations[f]}"`)).join('')}</div>` : ''}
         ${(0, exports.act)('plans', r.mode === 'pilot' ? 'Ship plans' : 'Fleet plans', 'ic-plain')}
         ${(0, exports.act)('guide', (0, voyage_art_1.icon)('help') + 'Controls', 'ic-plain')}</div>
         ${berth(r)}
        <div class="ic-spread ic-footnotes"><span>${r.mode === 'admiral' ? voyage_1.formations[shape] : 'W thrusts forward · A / D turn · Q / E strafe · Shift brakes · 1 / 2 skills'}</span>
        <span>Seed ${r.seed} &nbsp; · &nbsp; ${(0, exports.act)('abandon:' + r.mode, 'End voyage', 'ic-plain')}</span></div>
      </div></div>`;
}
function rewardDeck(roster, prefer, target = 0) {
    if (roster.edition === 2 && roster.phase === 'route') {
        const mixed = (0, voyage_1.secondChoices)(roster, target).sort((a, b) => (0, voyage_1.secondPrice)(roster, a) - (0, voyage_1.secondPrice)(roster, b));
        const jobs = mixed.filter(u => u.mod), refits = mixed.filter(u => !u.mod), canMix = !!(jobs.length && refits.length);
        const lane = prefer === 'upgrade' && jobs.length ? 'upgrade' : prefer === 'refit' && refits.length ? 'refit' :
            canMix ? 'mixed' : jobs.length ? 'upgrade' : 'refit';
        return { refits, jobs, mixed, canMix, lane, visible: lane === 'mixed' ? mixed : lane === 'upgrade' ? jobs : refits };
    }
    const r = target ? (0, voyage_1.forShip)(roster, target) : roster;
    const fleet = target ? [] : (0, voyage_1.fleetOffers)(r);
    const refits = (r.phase === 'draft' ? (0, voyage_1.offers)(r) : (0, voyage_1.spares)(r)).filter(u => !target || !u.recruit), jobs = (0, voyage_1.workshop)(r), radio = (0, voyage_1.tuning)(r);
    // Keep the journal's exact cards and order in their respective tabs.
    // Lead with a completed pairing, then a change of tactics and a skill.
    const b = r.fleet[0];
    const pair = jobs.find(u => (0, hull_mods_1.newPair)(b, (0, voyage_fits_1.fit)(r.mode, r.fleet, u, r.edition === 2)[0]));
    const special = (0, abilities_1.pilotLoadout)(b)[1].name;
    const wing = r.edition === 2 && b.utility === 'carrier' ? refits.find(u => u.group === 'wing') : undefined;
    const change = wing ?? refits.find(u => !u.recruit && (0, abilities_1.pilotLoadout)((0, voyage_fits_1.fit)(r.mode, r.fleet, u, r.edition === 2)[0])[1].name !== special)
        ?? refits.find(u => u.group === 'battery') ?? refits.find(u => u.group === 'wing') ?? refits[0];
    const choices = [...new Set([pair ?? jobs[0], change, ...radio, ...jobs, ...refits].filter((u) => !!u))];
    // Highlights may reorder the hand, but the dedicated tabs retain the saved order.
    if (r.phase === 'route')
        choices.sort((a, b) => (0, voyage_1.secondPrice)(r, a) - (0, voyage_1.secondPrice)(r, b));
    const mixed = choices.slice(0, 3);
    const canMix = !!radio.length || !!(jobs.length && refits.length) ||
        (r.phase === 'route' && choices.some(u => (0, voyage_1.secondPrice)(r, u) !== (0, voyage_1.secondPrice)(r, choices[0])));
    const lane = prefer === 'fleet' && fleet.length ? 'fleet' : (prefer === 'mixed' || prefer === 'fleet') && canMix ? 'mixed' : jobs.length && (prefer === 'upgrade' || !refits.length) ? 'upgrade' :
        refits.length ? 'refit' : canMix ? 'mixed' : 'upgrade';
    return { refits, jobs, mixed, canMix, lane, visible: lane === 'fleet' ? fleet : lane === 'mixed' ? mixed : lane === 'upgrade' ? jobs : refits };
}
function equipmentList(b) {
    if (!b.mods?.length)
        return '';
    const upgrades = hull_mods_1.modKinds.flatMap(m => (0, hull_mods_1.rankOf)(b, m) ? [(0, voyage_fits_1.modName)(m) + ((0, hull_mods_1.rankOf)(b, m) > 1 ? ' II' : ' I') +
            ((m === 'field' && b.defense !== 'shield' || m === 'deck' && b.utility !== 'carrier') ? ' (idle)' : '')] : []);
    const paired = (0, hull_mods_1.activePairs)(b);
    return `<span class="ic-installed"><b>${modCount(b)}</b> ${links(upgrades)}
        ${paired.length ? `<span>+ ${links(paired.map(p => p.label))}</span>` : ''}</span>`;
}
function summary(b, u) {
    if (u.patch?.utility === 'carrier')
        return (0, voyage_fits_1.wingManifest)(b);
    if (u.mod === 'relay')
        return (0, abilities_1.pilotLoadout)(b)[1].name + ' recharges faster';
    if (u.mod === 'caliber')
        return weapon(b) + ' · harder hits, longer reach';
    // The base recipe may already have bigger mounts fitted in this run.
    return u.mod || u.group !== 'battery' || !u.patch?.weapon ? u.summary :
        u.summary.split(' · ')[0] + ' · ' + Math.round((0, voyage_diagrams_1.systems)(b).range).toLocaleString('en-US') + ' m';
}
function gridWarning(b) {
    const s = (0, voyage_diagrams_1.systems)(b);
    return s.draw > s.power ? 'Full demand exceeds output. Batteries can cover a shortfall until they drain.' : '';
}
function helmChange(old, ship, u) {
    if (u.recruit || u.mod)
        return '';
    const before = (0, abilities_1.pilotLoadout)(old);
    return (0, abilities_1.pilotLoadout)(ship).map((skill, i) => skill.name === before[i].name ? '' : `
        <span class="ic-helm-change" title="${(0, dom_1.esc)(skill.detail)}"><kbd>${i + 1}</kbd> ${(0, dom_1.esc)(before[i].name)} → <b>${(0, dom_1.esc)(skill.name)}</b></span>`).join('');
}
function currentRatings(b, armor) {
    const s = (0, voyage_diagrams_1.systems)(b), num = (n) => Math.round(n).toLocaleString('en-US');
    const values = [
        ['Armor', armor + '% of ' + num(s.armor) + ' HP'], [s.shields && s.shieldFaces.length < 4 ? 'Shields · ' + shieldCoverage(b) : 'Shields', num(s.shields) + ' MJ'],
        ['Main guns', s.guns + ' × ' + num(s.damage) + ' dmg'], ['Reach', num(s.range) + ' m'],
        ['Speed', num(s.speed) + ' m/s'], ['Skill 2', (0, abilities_1.pilotLoadout)(b)[1].name + ' · ' + s.special + ' s']
    ];
    return `<dl class="ic-baseline" aria-label="Current ship ratings">${values.map(([label, value]) => `<div><dt>${label}</dt><dd>${(0, dom_1.esc)(value)}</dd></div>`).join('')}</dl>`;
}
function comparison(r, u) {
    const old = r.fleet[0], { ship, removed, added } = (0, voyage_fits_1.previewFit)(r.mode, r.fleet, u, r.edition === 2), job = !!u.mod;
    const side = (b, proposed, caption, parts) => `<div class="ic-side ${proposed ? 'ic-proposal' : job || !parts.length ? '' : 'ic-removal'}">
        <span class="ic-label">${caption}</span>
        <strong>${parts.length ? links(parts) : 'Nothing removed'}</strong>
        ${(0, fitting_preview_1.trial)(b, u, proposed)}
        ${(0, fitting_preview_1.gridLine)(b)}</div>`;
    const kept = u.mod ? (0, fitting_preview_1.combination)(old, u) : '';
    return `<div class="ic-sides${u.recruit ? ' ic-join' : ''}">
        ${u.recruit ? '' : side(old, false, job ? 'On board' : removed.length ? '− Removes' : 'Current', job ? [old.name + ' · ' + modCount(old)] : removed)}
        ${side(ship, true, u.recruit ? '+ Joins the fleet' : job ? '+ Keeps all gear' : '+ Installs', job ? [u.summary] : added)}
      </div>
      ${(0, part_map_1.partMap)(ship, u.recruit ? undefined : old)}
      <div class="ic-summary-diff">
        ${(0, fitting_preview_1.performanceRows)(old, ship, u, 5)}
        <div class="ic-impact-note">${helmChange(old, ship, u)}<p>${(0, dom_1.esc)((0, voyage_fits_1.fitDetail)(old, ship, u))}</p>${kept}
          ${skillList(ship, r.mode === 'admiral')}
          ${gridWarning(ship) ? `<small class="ic-minus">${gridWarning(ship)}</small>` : ''}
        </div>
      </div>
      <details class="ic-particulars"><summary>Full ship plan and equipment</summary>
        ${ratings(ship, u.recruit ? undefined : old)}
        <div class="ic-machinery">${machinery(ship).map(([key, value]) => `<div>${muted(key)}<b>${(0, dom_1.esc)(value)}</b></div>`).join('')}</div>
        ${equipmentList(ship)}
      </details>`;
}
function modCount(b) {
    const n = b.mods?.length ?? 0;
    return n ? n + ' upgrade' + (n === 1 ? '' : 's') : 'Base fitting';
}
function fleetPlan(r, u) {
    const changes = (0, voyage_1.fleetChanges)(r, u);
    const excluded = r.fleet.filter((_, i) => !changes.some(c => c.index === i));
    return `<p>${(0, dom_1.esc)(u.detail)} Each ship keeps its existing gear. This free upgrade closes the yard at this wreck.</p>
        <div class="ic-rollout">${changes.map(({ before, ship }) => {
        const job = (0, voyage_fits_1.nextUpgrade)(before, u.fleetMod);
        return `<div><span class="ic-mini">${(0, voyage_diagrams_1.diagram)(ship)}</span><span><b>${(0, dom_1.esc)(ship.name)} · ${(0, hull_mods_1.rankOf)(ship, u.fleetMod) === 2 ? 'II' : 'I'}</b>
                ${(0, fitting_preview_1.gridLine)(ship)}${(0, fitting_preview_1.combination)(before, job)}</span>${(0, fitting_preview_1.performanceRows)(before, ship, job, 2)}</div>`;
    }).join('')}</div>
        ${excluded.length ? muted('Unchanged · ' + links(excluded.map(b => b.name))) : ''}`;
}
function fleetCard(r, u, i) {
    const changes = (0, voyage_1.fleetChanges)(r, u);
    return `<article class="ic-offer ic-fleet-job" data-pick="${u.id}">
        <button class="ic-inspect" data-action="inspect:${i + 1}" type="button">
        <span class="ic-offer-heading"><span class="ic-card-cap">${(0, voyage_art_1.icon)(u.group)}${note('Fleet upgrade')}</span><span class="ic-caption">Preview ${exports.arrow}</span></span>
        <strong>${(0, dom_1.esc)((0, voyage_fits_1.modName)(u.fleetMod))}</strong>
        <span class="ic-sub">${(0, dom_1.esc)(u.summary)}</span>
        <span class="ic-squad">${changes.map(({ ship }) => `<span>${(0, voyage_diagrams_1.diagram)(ship)}</span>`).join('')}</span>
        <span class="ic-keeps"><b>${changes.length} of ${r.fleet.length} ships</b> · No second pick</span>
        <span class="ic-recipients">${changes.map(({ before, ship }) => `<span><b>${(0, dom_1.esc)(ship.name)}</b> ${(0, dom_1.esc)((0, fitting_preview_1.bestChange)(before, ship, (0, voyage_fits_1.nextUpgrade)(before, u.fleetMod)))}</span>`).join('')}</span>
        <span class="ic-linkage">${(0, dom_1.esc)(u.detail)}</span>
        </button>${(0, exports.act)('take:' + u.id, 'Equip ' + changes.length + ' ships' + exports.arrow, 'ic-card')}</article>`;
}
function rewardCards(r, visible, buy) {
    const b = r.fleet[0];
    return `<div class="ic-cards">${visible.map((u, i) => {
        if (u.fleetMod)
            return fleetCard(r, u, i);
        const { ship, removed, added } = (0, voyage_fits_1.previewFit)(r.mode, r.fleet, u, r.edition === 2);
        const cost = (0, voyage_1.secondPrice)(r, u);
        const label = buy ? (u.recruit ? 'Recruit' : u.mod ? 'Install' : 'Buy') + ' · ' + cost + ' scrap' : u.mod ? 'Install upgrade' : u.recruit ? 'Recruit ship' : 'Apply refit';
        // Skill rows below already name both the old and new action. Keep
        // the red strip about the hardware the player is giving up.
        const helm = helmChange(b, ship, u);
        const gear = helm ? removed.filter(name => !(0, abilities_1.pilotLoadout)(b).some(skill => skill.name === name)) : removed;
        const change = gear.length ? `<span class="ic-loss"><b>− Removes</b> ${links(gear)}</span>` :
            `<span class="ic-keeps"><b>+ ${u.recruit ? 'Joins' : u.mod ? 'Keeps all gear' : 'Adds'}</b> ${u.mod ? '' : links(added)}</span>`;
        const benefit = (0, fitting_preview_1.combination)(b, u);
        const combo = !u.recruit && (0, hull_mods_1.newPair)(b, ship);
        const group = combo ? 'Pair ready' : u.mod === 'relay' ? 'Skill 2' : u.mod === 'caliber' ? 'Weapon' : (u.rare ? 'Alien · ' : '') + u.group;
        return `<article class="ic-offer ${u.rare ? 'ic-rare' : u.mod ? 'ic-mod' : ''}${combo ? ' ic-combo' : ''}" data-pick="${u.id}">
          <button class="ic-inspect" data-action="inspect:${i + 1}" type="button">
           <span class="ic-offer-heading"><span class="ic-card-cap">${(0, voyage_art_1.icon)(u.group)}
              <span class="ic-label">${group}${u.mod && !combo ? ' · ' + ((0, hull_mods_1.rankOf)(b, u.mod) + 1) + ' / 2' : ''}</span></span>
              <span class="ic-caption">Preview ${exports.arrow}</span></span>
           <strong>${(0, dom_1.esc)(u.name)}</strong>
           <span class="ic-sub">${(0, dom_1.esc)(summary(ship, u))}</span>
           ${(0, fitting_preview_1.trial)(ship, u)}
           ${change}
           ${helm}
           ${(0, fitting_preview_1.performanceRows)(b, ship, u, helm ? 2 : 3)}
           ${u.mod ? benefit || `<span class="ic-linkage">${(0, dom_1.esc)(u.detail)}</span>` : `<span class="ic-card-text">${(0, dom_1.esc)((0, voyage_fits_1.fitDetail)(b, ship, u))}</span>`}
           ${(0, voyage_diagrams_1.systems)(ship).draw > (0, voyage_diagrams_1.systems)(ship).power ? (0, fitting_preview_1.gridLine)(ship) : ''}
          </button>
          ${(0, exports.act)((buy ? 'buy:' : 'take:') + u.id, label + exports.arrow, buy && cost < (0, voyage_1.secondBasePrice)(r, u) ? 'ic-card ic-deal' : 'ic-card', `aria-label="${(0, dom_1.esc)(label + ' · ' + u.name)}" ${buy ? 'data-cost="' + cost + '" ' + spareLock(r, cost) : ''}`)}
        </article>`;
    }).join('') || (buy ? '<p>No spare fits this ship. Choose another ship or return to the chart.</p>' : '<p>No new equipment fits this hull. Take the scrap or promote another ship.</p>')}</div>`;
}
function rewards(original, buy, prefer, target) {
    const r = target ? (0, voyage_1.forShip)(original, target) : original, fleet = (0, voyage_1.fleetOffers)(original);
    const last = r.last, { refits, jobs, mixed, canMix, lane, visible } = rewardDeck(original, prefer, target), lead = r.fleet[0];
    const other = refits.some(u => u.recruit) ? 'Refits & crew' : 'Refits';
    const tab = (key, label, count, on) => (0, exports.act)('lane:' + key, label + ' <span>' + count + '</span>', 'ic-choice', active(on) + (count ? '' : ' disabled'));
    const reroll = (0, voyage_1.redraw)(original), story = last.storyChoice;
    const crewDeal = jobs.length && (lane === 'fleet' ? fleet : refits).some(u => u.recruit);
    const discount = story?.discount;
    const special = buy && visible.find(u => (0, voyage_1.secondPrice)(r, u) < (0, voyage_1.secondBasePrice)(r, u));
    const saving = special ? (0, voyage_1.secondBasePrice)(r, special) - (0, voyage_1.secondPrice)(r, special) : 0;
    const explanation = buy ?
        (special ? discount ? `Any second pick · ${(0, voyage_1.secondPrice)(r, special)} scrap.` :
            `${special.recruit ? 'Recruit' : 'Upgrade'} for ${(0, voyage_1.secondPrice)(r, special)} scrap. Save ${saving}.` :
            r.edition === 2 ? 'Choose one. Upgrades keep your gear.' :
                `One more pick · ${voyage_1.spareCost} scrap.`) :
        discount && lane === 'fleet' ? 'Fleet upgrades use both picks. Fit one ship to keep the deal.' :
            discount ? 'One free pick. Use your discount before jumping.' :
                crewDeal ? `Recruit + one ship upgrade · ${voyage_1.crewCost} scrap total.` :
                    lane === 'fleet' ? 'Fleet upgrades use both picks.' : 'One free pick. Preview a card before installing.';
    const redrawLabel = lane === 'fleet' && reroll.label !== 'Redraw upgrades' ? 'Redraw salvage' : reroll.label;
    const redrawText = original.rerolls >= 2 ? 'Redraws used' : !reroll.allowed && r.scrap >= reroll.cost ? 'No new cards' :
        redrawLabel + (reroll.cost ? ' · ' + reroll.cost + ' scrap' : ' · Free');
    const impact = story?.impact.replace('First redraw free', r.rerolls ? 'Free redraw used' :
        reroll.allowed ? 'Free redraw available' : 'No redraw available');
    const current = `<span><strong>${(0, dom_1.esc)(lead.name)}${lead.mods?.length ? ' · ' + modCount(lead) : ''}</strong> &nbsp; · &nbsp; ${loadout(lead)}</span>
       ${(0, fitting_preview_1.gridLine)(lead)}
       ${!buy && last.lost.length ? `<b class="ic-danger">Lost &nbsp; ${links(last.lost)}</b>` : ''}
       ${!buy && last.gains.length && !voyage_1.signals[r.depth] ? `<b>Unlocked &nbsp; ${links(last.gains.map(voyage_1.patternName))}</b>` : ''}`;
    return `<div class="ic-wrap ic-rewards${buy ? ' ic-spares' : ''}">
      <div class="ic-spread"><div class="ic-heading">
        ${note((0, dom_1.esc)(last.encounter.title) + (buy ? ' &nbsp; / &nbsp; Expires on jump' : ` clear &nbsp; · &nbsp; ${(0, dom_1.clock)(last.ticks / 30)} &nbsp; · &nbsp; +${last.bounty} scrap`))}
        <h2>${buy ? 'Second pick' : lane === 'fleet' ? 'Strengthen your fleet' : 'Choose your salvage'}</h2>
      </div>${resources(r)}</div>
      ${r.mode === 'admiral' && r.fleet.length > 1 ? `<details class="ic-draft-crew">
        <summary class="ic-summary">${current}<span class="ic-manage">Change flagship &amp; repair ${exports.arrow}</span></summary>
        ${berth(original)}</details>` : `<div class="ic-summary">${current}</div>`}
      ${r.mode === 'admiral' && r.fleet.length > 1 ? `<div class="ic-targets" role="group" aria-label="Fit a ship without changing command">
        <span>${buy && r.edition === 2 ? 'Offers by ship' : 'Fit ship'}</span>${original.fleet.map((b, i) => (0, exports.act)('fitship:' + i, (0, dom_1.esc)(b.name) + ' · ' + original.armor[i] + '%', 'ic-choice', active(lane !== 'fleet' && target === i) + (buy && !(0, voyage_1.secondChoices)(original, i).length ? ' disabled' : ''))).join('')}</div>` : ''}
      ${lane === 'fleet' ? '' : currentRatings(lead, r.armor[0])}
      ${signalReceipt(original)}
      ${!buy && story ? `<div class="ic-story-receipt" role="status"><strong>${(0, dom_1.esc)(story.label)}</strong> · ${(0, dom_1.esc)(impact)}
        <span>${(0, dom_1.esc)(story.outcome)}</span></div>` : ''}
      <div class="ic-selector"><div class="ic-lanes" role="group" aria-label="Salvage type">
        ${fleet.length ? tab('fleet', 'Fleet', fleet.length, lane === 'fleet') : ''}
        ${canMix ? tab('mixed', 'Highlights', mixed.length, lane === 'mixed') : ''}
        ${tab('upgrade', 'Upgrades', jobs.length, lane === 'upgrade')}
        ${tab('refit', other, refits.length, lane === 'refit')}
      </div><span>${buy && r.edition !== 2 && last.fitted?.[0].pick.mod ? 'Upgrade used. ' : ''}${explanation}</span></div>
      ${rewardCards(r, visible, buy)}
      <div class="ic-foot">
        ${buy ? (0, exports.act)('back', (0, voyage_art_1.icon)('back') + 'Return to chart') :
        (0, exports.act)('reroll', (0, voyage_art_1.icon)('refresh') + redrawText, '', `data-free="${reroll.allowed && !reroll.cost}" ${reroll.allowed ? '' : 'disabled'}`)}
        ${visible.length ? (0, exports.act)('plans', lane === 'fleet' ? 'Compare fleet options' : lane === 'mixed' ? 'Compare salvage' : lane === 'upgrade' ? 'Compare upgrades' : 'Compare fittings') : ''}
        ${buy ? '' : (0, exports.act)('take:scrap', 'Take 2 scrap · Close yard ' + exports.arrow, 'ic-skip')}
      </div>
    </div>`;
}
const draft = (r, lane = r.mode === 'admiral' ? 'fleet' : 'mixed', target = 0) => rewards(r, false, lane, target);
exports.draft = draft;
const yard = (r, lane = r.edition === 2 ? 'mixed' : 'refit', target = 0) => rewards(r, true, lane, target);
exports.yard = yard;
function signalProgress(r) {
    const count = r.signals.filter(Boolean).length;
    return `${count} / 3 signals kept`;
}
function signalReceipt(r) {
    const s = (0, voyage_arcs_1.signalFor)(r, r.depth);
    if (!s || r.phase !== 'draft')
        return '';
    const last = r.last, kept = r.signals[r.signals.length - 1];
    const changes = last.signalArmor?.filter(row => row.before < row.after) ?? [];
    const repair = changes.length ? changes.map(row => (0, dom_1.esc)(row.name) + ' +' + (row.after - row.before)).join(' · ') + ' armor points' : 'Armor already full';
    const offered = kept && (0, voyage_1.offers)(r).some(u => u.id === s.pattern);
    const effect = kept ? `${last.gains.includes(s.pattern) ? 'Unlocked' : 'Already known'} ${(0, dom_1.esc)((0, voyage_1.patternName)(s.pattern))} · ${offered ? 'In Refits now' : 'In the refit pool'}` :
        '+2 scrap · ' + repair;
    const status = (0, voyage_1.endingAvailable)(r, 'open') ? 'Transmitter and harmony unlocked' : r.signals.includes(false) ? 'Harmony closed' : signalProgress(r);
    return `<div class="ic-signal-receipt" role="status"><strong>${kept ? 'Signal kept' : 'Signal salvaged'}</strong> · ${effect} · ${status}</div>`;
}
function mystery(r) {
    if (r.phase === 'story') {
        const card = (0, voyage_stories_1.storyAt)(r.mode, r.seed, r.depth, r.path[r.depth - 1], r.edition);
        const last = r.last;
        const armor = r.fleet.map((s, i) => (0, dom_1.esc)(s.name) + ' ' + r.armor[i] + '%').join(' · ');
        const dock = last.repairPoints === undefined ? '' : last.repairPoints ? ' · Yard restored ' + last.repairPoints + ' armor' : ' · Armor already full';
        return scene((0, exports.artAt)(r.depth - 1), (0, dom_1.esc)(last.encounter.title) + ' clear · +' + (last.bounty - Number(!!last.recovery)) + ' scrap', card.name, card.story, `${(0, voyage_jobs_1.voyageNews)(r)}<div class="ic-responses ic-transmission ic-crossing">
              <p><b>${r.scrap} scrap</b> · ${armor}${dock}</p>
              ${(0, voyage_stories_1.storyChoices)(r).map(c => (0, exports.act)('story:' + c.id, `<span>${(0, dom_1.esc)(c.label)}${muted((0, dom_1.esc)(c.impact))}${c.disabled ? muted((0, dom_1.esc)(c.disabled)) : ''}</span>` +
            (c.disabled ? (0, voyage_art_1.icon)('lock') : exports.arrow), '', c.disabled ? 'disabled' : '')).join('')}
              ${muted('Choose one, then pick your salvage.')}
            </div>`);
    }
    if (r.phase === 'choice') {
        const starter = r.mode === 'pilot' ? 'votive' : 'vigil';
        const effects = {
            warn: 'Send the distress call and a map to your younger self.',
            sever: 'Cut the channel so the call can never reach you.',
            open: (0, voyage_1.endingAvailable)(r, 'open') ? 'Your three signals can bring the missing crews back on air.' :
                signalProgress(r) + ' · Keep all three in one voyage to answer together.'
        };
        return scene('ending', (0, dom_1.esc)(r.last.encounter.title) + ' clear &nbsp; / &nbsp; 9 of 9 jumps', 'The call is yours', (0, voyage_arcs_1.finalePrompt)(r), `${(0, voyage_jobs_1.voyageNews)(r)}<div class="ic-responses ic-transmission">
              <p>Choose how this voyage ends. Every answer counts as a victory.</p>
              ${Object.keys(voyage_1.endings).map(id => (0, exports.act)('ending:' + id, `<span>${voyage_1.endings[id].choice}${muted(effects[id])}</span>` + ((0, voyage_1.endingAvailable)(r, id) ? exports.arrow : (0, voyage_art_1.icon)('lock')), '', (0, voyage_1.endingAvailable)(r, id) ? '' : 'disabled')).join('')}
              ${muted(`Your answer goes to the Archive. ${(0, dom_1.esc)((0, voyage_1.patternName)(starter))} ${r.known.includes(starter) ? 'is already available' : 'unlocks'} in the ${(0, voyage_1.title)(r.mode)} hangar.`)}
            </div>`);
    }
    const s = (0, voyage_arcs_1.signalFor)(r, r.depth), index = r.signals.length;
    const pattern = voyage_fits_1.upgrades.find(u => u.id === s.pattern);
    const closed = r.signals.includes(false);
    const destination = r.mode === 'pilot' ? 'reach the transmitter' : 'bring two ships to the transmitter together';
    const benefit = closed ? 'A previous signal was salvaged. You can still win, but the transmitter and harmony ending are out of reach.' :
        `Keep all three to unlock “Answer in harmony” and a second way to win jump 9 — ${destination}.`;
    const repairs = r.armor.map((hp, i) => `${(0, dom_1.esc)(r.fleet[i].name)} ${hp}% → ${Math.min(100, hp + 20)}%`);
    const repair = r.armor.every(hp => hp === 100) ? 'Armor already full. No repair.' : 'Repair up to 20 points each · ' + repairs.join(' · ');
    return scene(['box', 'lens', 'diver'][index], `${(0, dom_1.esc)((0, voyage_arcs_1.arcName)(r))} &nbsp; / &nbsp; Signal ${pad(index + 1)} / 03 &nbsp; · &nbsp; ${(0, dom_1.esc)(r.last.encounter.title)} clear`, s.name, s.story, `${(0, voyage_jobs_1.voyageNews)(r)}<div class="ic-responses ic-transmission">
        <p><b>${signalProgress(r)}</b> · ${benefit}</p>
        ${(0, exports.act)('listen', `<span>${(0, dom_1.esc)(s.take)}${muted(`Keep the signal · ${r.known.includes(s.pattern) ? 'Already known' : 'Unlock for refits'} — ${(0, dom_1.esc)(pattern.name)}`)}
            ${muted((0, dom_1.esc)(pattern.summary) + ' · Must be fitted separately.')}</span>` + (0, voyage_art_1.icon)('signal'))}
        ${(0, exports.act)('leave', `<span>${(0, dom_1.esc)(s.leave)}${muted('+2 scrap · Give up this signal' + (closed ? '' : ' and the harmony ending'))}
            ${muted(repair)}</span>` + (0, voyage_art_1.icon)('scrap'))}
        </div>`);
}
function scene(image, label, headline, text, footer, record = '') {
    return `<div class="ic-wrap ic-scene${record ? ' ic-result' : ''}"><div class="ic-illustration" style="background-image:var(--art-${image})">${record}</div>
        <div class="ic-story">${note(label)}<h2>${(0, dom_1.esc)(headline)}</h2><p>${(0, dom_1.esc)(text)}</p>${footer}</div></div>`;
}
const incidentName = {
    impact: 'Hull collision', rock: 'Rock impact', fire: 'Weapon hit', storm: 'Storm damage', other: 'Hull damage',
    'own-reactor': 'Own reactor breached', 'nearby-reactor': 'Nearby reactor blast',
    'own-capacitor': 'Own capacitor burst', 'nearby-capacitor': 'Nearby capacitor blast', breach: 'Containment blast'
};
function incidentLines(ship, rows) {
    const timeline = [];
    // Collapse a sustained stream for display without losing the order of
    // events such as a collision, a ruptured core and a second blast.
    for (const hit of rows) {
        const last = timeline[timeline.length - 1];
        if (last && last.kind === hit.kind && hit.tick - last.tick <= 15) {
            last.tick = hit.tick;
            last.damage += hit.damage;
            last.lost = [...new Set([...last.lost, ...hit.lost])];
        }
        else
            timeline.push({ ...hit });
    }
    return `<div class="ic-blackbox">${note('Last damage &nbsp; / &nbsp; ' + (0, dom_1.esc)(ship.name))}
        ${timeline.map(hit => `<div><time>${(0, dom_1.clock)(hit.tick / 30)}.${Math.floor(hit.tick % 30 / 3)}</time>
        <span>${incidentName[hit.kind]}${hit.lost.length ? muted('Lost ' + links(hit.lost)) : ''}</span>
        <b>−${hit.damage < 1 ? '&lt;1' : Math.round(hit.damage).toLocaleString('en-US')} HP</b></div>`).join('')}</div>`;
}
function finalFitting(r) {
    const log = r.last?.log, b = log?.ship ?? r.fleet[0];
    if (!b)
        return '';
    const original = originalFit(r, b);
    const gains = original ? (0, fitting_preview_1.voyageGains)(original, b) : '';
    return `<div class="ic-final">
        <div class="ic-built"><div class="ic-scheme">${(0, voyage_diagrams_1.diagram)(b)}</div>
            <div>${note('Final fitting &nbsp; / &nbsp; ' + (0, dom_1.esc)(b.name))}
            <strong>${loadout(b)}</strong>${equipmentList(b)}</div></div>
        ${gains ? `<div class="ic-growth">${note('Rated change since launch')}${gains}</div>` : ''}
        ${log ? incidentLines(b, log.rows) : ''}</div>`;
}
function endPage(r, logCount = 0) {
    const ending = r.ending && (0, voyage_arcs_1.endingFor)(r, r.ending);
    const label = (0, voyage_1.title)(r.mode) + ' &nbsp; / &nbsp; ' + (ending ? 'Victory · All 9 jumps clear' : 'Voyage lost');
    const starter = r.mode === 'pilot' ? 'votive' : 'vigil';
    const prize = voyage_fits_1.starters.find(s => s.id === starter);
    const answer = ending && (r.remix ? (0, voyage_arcs_1.arcName)(r) + ' · ' + (r.recovered ?? 0) + ' caches recovered.' : r.ending === 'open' ? 'The box, the lens and the diver formed the chord that brought the missing crews back.' :
        r.ending === 'warn' ? 'You sent the very warning that set your voyage in motion.' : 'You broke the loop. Your younger self will never receive the call.');
    const route = r.path.slice(0, r.depth).map((fork, i) => {
        const signal = (0, voyage_arcs_1.signalFor)(r, i + 1);
        const kept = signal && r.signals[[2, 4, 7].indexOf(i + 1)];
        return `<li>${(0, dom_1.esc)((0, voyage_1.chartSites)(r, i)[fork].title)}${kept === undefined ? '' : muted((0, dom_1.esc)(signal.name) + ' · ' + (kept ? 'Signal kept' : 'Salvaged for 2 scrap'))}</li>`;
    });
    const site = r.last?.encounter;
    const log = r.last?.log;
    const hits = log?.rows.map(h => h.kind) ?? [];
    const collision = hits.includes('impact') || hits.includes('rock');
    const tip = collision || hits.includes('nearby-reactor') || hits.includes('nearby-capacitor') ?
        r.mode === 'pilot' ? (0, abilities_1.pilotLoadout)(log.ship)[0].id === 'reverse' ?
            'Press 1 for Crash reverse to brake and back away. Keep your bow on target. Even a shattered hull can still hit you.' :
            'Hold Shift to brake before impact. ' + (0, abilities_1.pilotLoadout)(log.ship)[0].name + ' · ' + (0, abilities_1.pilotLoadout)(log.ship)[0].detail :
            'Pull the flagship out before contact. A wreck can still drift into your formation.' :
        hits.includes('own-reactor') ? 'A reactor on your ship ruptured. Keep a fresh belt of armor between the core and incoming fire.' :
            hits.includes('storm') ? 'The outer storm ate into your hull. Turn back inside the ring before you lose propulsion.' : '';
    const advice = r.cause === 'scuttled' ? 'The crew made it back to port. Your discoveries are safe.' :
        tip && (r.cause === 'adrift' || r.cause === 'lost') ? tip :
            r.cause === 'disarmed' ? 'Your last battery went silent. Turn the damaged side away to protect the guns that can still fire.' :
                r.cause === 'cargo' ? 'Fly ahead of the courier to draw fire. Keep its path to the beacon open.' :
                    site?.kind === 'control' ? 'Keep a powered ship inside the ring. Drive the enemy out to advance your capture.' :
                        r.cause === 'clock' && site?.kind === 'convoy' ? 'The vault missed the beacon. Clear the eastern lane and keep your own ships off its course.' :
                            r.cause === 'clock' && site?.kind === 'hunt' ? 'Concentrate fire on a damaged ship. A powered fragment with a working gun can still fight.' :
                                r.cause === 'clock' && site?.kind === 'raid' ? 'Slip past the escorts and focus on ' + site.target + '. The guards can be left behind.' :
                                    site?.hint ?? 'A fresh route waits on the chart.';
    return scene(ending ? 'ending' : (0, exports.artAt)(r.depth), label, ending ? ending.name : log && r.cause === 'adrift' ? log.ship.name + ' went dark' : voyage_1.reason[r.cause], ending ? ending.story : advice, `<div class="ic-run-stats">
            ${ending ? `<div class="ic-answer"><b>${(0, dom_1.esc)(ending.choice)} · ${signalProgress(r)}</b>
                ${muted((0, dom_1.esc)(answer) + ' Archive → Transmissions keeps this ending.')}</div>` : ''}
            <strong>${(0, dom_1.esc)(r.starter.name)}${r.veteran ? ' · Veteran' : ''} · ${r.depth} / 9 clear · ${(0, dom_1.clock)(r.ticks / 30)} in battle</strong>
            ${muted(`Route ${r.seed}${r.last ? ' &nbsp; / &nbsp; ' + (0, dom_1.esc)(r.last.encounter.title) : ''}`)}
            ${(0, voyage_jobs_1.jobProgress)(r)}
            ${r.veteran ? muted('Hunters disabled · ' + (r.hunterWins?.length ?? 0) + ' / 3') : ''}
            ${logCount ? (0, exports.act)('flight-export', 'Export flight log · ' + logCount + ' recent ' + (logCount === 1 ? 'battle' : 'battles'), 'ic-plain ic-export-log') : ''}
            ${route.length ? `<details class="ic-journey"><summary>Route &amp; signals · ${ending ? '9 jumps' : signalProgress(r)}</summary><ol>${route.join('')}</ol></details>` : ''}
            ${r.picks.length ? `<details><summary>Salvage history · ${r.picks.length} ${r.picks.length === 1 ? 'pick' : 'picks'}</summary>
                ${muted(links(r.picks.map(voyage_1.patternName)))}</details>` : ''}
            ${r.lost.length ? muted('Lost &nbsp; ' + links(r.lost)) : ''}
            ${ending ? `<b>${r.unlocks.includes(starter) ? (0, voyage_1.title)(r.mode) + ' victory unlocked' : 'Already in hangar'} · ${(0, dom_1.esc)(prize.name)} · ${(0, dom_1.esc)(prize.role)}</b>` : ''}
            ${r.unlocks.some(id => id !== starter) ? muted('New blueprints · ' + links(r.unlocks.filter(id => id !== starter).map(voyage_1.patternName))) : ''}
        </div>
        <div class="ic-responses">${go('retry', ending ? 'New route' : 'Fly again')}
          ${(0, exports.act)('hangar:' + r.mode, 'Change ' + (r.mode === 'pilot' ? 'ship' : 'fleet'))}
          ${r.remix ? (0, exports.act)('repeat', 'Try this route again · ' + r.seed, 'ic-plain ic-repeat-link') : ''}</div>`, finalFitting(r));
}
function archive(p, tab) {
    const menu = [['patterns', 'Blueprints'], ['log', 'Voyages'], ['echoes', 'Transmissions'], ['honors', 'Honors']];
    const index = Object.keys(voyage_1.patterns);
    const rows = tab === 'honors' ? (0, voyage_jobs_1.honorsPage)(p) : tab === 'patterns' ? `<div class="ic-patterns">${index.map(id => {
        const on = p.patterns.includes(id), b = voyage_fits_1.starters.find(s => s.id === id), u = voyage_fits_1.upgrades.find(u => u.id === id);
        return `<article class="${on ? 'found' : ''}"><div class="ic-pattern-mark">${b ? (0, voyage_diagrams_1.diagram)(b.fleet[0]) : (0, voyage_art_1.icon)(u.group)}</div>
        <div>${note(b ? (0, voyage_1.title)(b.mode) + ' · ' + b.role : u.group + (u.admiralOnly ? ' · Admiral' : ''))}
            <strong>${(0, dom_1.esc)((0, voyage_1.patternName)(id))}</strong><p>${(0, dom_1.esc)(on ? (b ? b.description : u.detail) : voyage_1.patterns[id])}</p></div>${(0, voyage_art_1.icon)(on ? 'check' : 'lock')}</article>`;
    }).join('')}</div>` : tab === 'log' ? `<div class="ic-records">${p.records.map(e => {
        const starter = voyage_fits_1.starters.find(s => s.id === e.starter);
        const ending = e.ending && (e.remix ? (0, voyage_arcs_1.archiveArc)((0, voyage_arcs_1.idForSeed)(e.seed), e.signals, e.ending) : voyage_1.endings[e.ending]);
        return `<article>${(0, voyage_art_1.icon)(starter.mode)}<div><strong>${(0, dom_1.esc)(starter.name)}${e.veteran ? ' · Veteran' : ''} &nbsp; · &nbsp; ${ending ? (0, dom_1.esc)(ending.name) : voyage_1.reason[e.cause]}</strong>
            ${muted(links(e.build.map(voyage_1.patternName)) || 'Original fitting')}</div>
            ${muted('Seed ' + e.seed)}<b>${e.cleared} / 9</b><span>${(0, dom_1.clock)(e.ticks / 30)}</span></article>`;
    }).join('') || '<p>The log keeps your last twelve journeys. No ship has yet made the crossing.</p>'}</div>` :
        `${(0, voyage_jobs_1.broadcastShelf)(p)}${(0, voyage_1.honors)(p).legacy.length ? `<div class="ic-echoes">${Object.keys(voyage_1.endings).map(id => {
            const on = (0, voyage_1.honors)(p).legacy.includes(id);
            return `<article>${(0, voyage_art_1.icon)(on ? 'signal' : 'lock')}<h3>${on ? voyage_1.endings[id].name : 'Unheard'}</h3>
        <p>${on ? voyage_1.endings[id].story : id === 'open' ? 'Carry all three signals to First Voice.' : 'Decide what becomes of the distress call.'}</p></article>`;
        }).join('')}</div>` : ''}`;
    return `<div class="ic-wrap ic-archive"><div class="ic-heading"><h2>Archive</h2>
      <p>${p.patterns.length} / ${index.length} discoveries &nbsp; · &nbsp; ${p.cleared} jumps &nbsp; · &nbsp; ${p.victories} crossings &nbsp; · &nbsp; ${p.defeats} losses</p></div>
      <div class="ic-tabs">${menu.map(([k, s]) => (0, exports.act)('tab:' + k, s, 'ic-chip', active(tab === k))).join('')}</div>${rows}
      <p>New blueprints widen your choices. Each loss leaves the archive intact.</p></div>`;
}
