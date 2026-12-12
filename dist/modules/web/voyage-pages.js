"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.artAt = exports.act = exports.arrow = void 0;
exports.cover = cover;
exports.top = top;
exports.modes = modes;
exports.hangar = hangar;
exports.plans = plans;
exports.resources = resources;
exports.route = route;
exports.yard = yard;
exports.draft = draft;
exports.mystery = mystery;
exports.scene = scene;
exports.endPage = endPage;
exports.archive = archive;
const content_1 = require("../core/content");
const voyage_fits_1 = require("../core/voyage-fits");
const voyage_1 = require("../core/voyage");
const voyage_diagrams_1 = require("./voyage-diagrams");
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
const spareLock = (r) => r.scrap < voyage_1.spareCost ? `disabled title="Requires ${voyage_1.spareCost} scrap"` : '';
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
        <div class="ic-bottom">${actions(sound)}<div class="ic-release">${(0, exports.act)('credits', 'Credits', 'ic-plain')}<span>V1.0.0</span></div></div>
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
            <span>${m === 'pilot' ? 'Fly by hand. Dodge fire and time a heavy salvo. Rebuild the same ship after every fight.' :
            'Pause to give orders. Recruit escorts, refit any flagship and keep the surviving crews together.'}</span>
            <b>${live ? `Continue ${(0, dom_1.esc)(r.starter.name)} · ${r.depth}/9` : 'Choose ' + (i ? 'a fleet' : 'a ship')} ${exports.arrow}</b>
          </span></button>
         ${live && r.phase !== 'choice' ? (0, exports.act)('abandon:' + m, 'End voyage', 'ic-abandon') : ''}</div>`;
    }).join('')}</div>
      <p class="ic-center">Parts and ships you discover stay in the archive. Each new crew starts at full strength.</p></div>`;
}
const weapon = (b) => content_1.WEAPONS[b.weapon]?.label ?? b.weapon;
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
    const single = s.mode === 'pilot', lead = s.fleet[0];
    return `<div class="ic-wrap ic-hangar">
       <div class="ic-heading"><h2>Choose your ${single ? 'ship' : 'fleet'}</h2><p>${single ? 'Your gunners fire automatically. You fly the ship and trigger its skills.' : 'Your captains fight on their own. Give an order whenever you want to take charge.'}</p></div>
       <div class="ic-hangar-grid">
          <div class="ic-berths">${voyage_fits_1.starters.filter(x => x.mode === s.mode).map(b => {
        const locked = voyage_1.patterns[b.id] && !p.patterns.includes(b.id);
        return `<button class="ic-berth" data-action="berth:${b.id}" ${active(b === s)} ${locked ? 'disabled' : ''}>
                   <span class="ic-mini">${(0, voyage_diagrams_1.diagram)(b.fleet[0])}</span>
                   <span><strong>${(0, dom_1.esc)(b.name)}</strong>${muted(locked ? voyage_1.patterns[b.id] : b.role)}</span>${locked ? (0, voyage_art_1.icon)('lock') : b === s ? (0, voyage_art_1.icon)('check') : ''}</button>`;
    }).join('')}</div>
          <div class="ic-blueprint">
            <div class="ic-plan"><div>${note(s.role)}<h3>${(0, dom_1.esc)(s.name)}</h3></div><span>${(0, dom_1.esc)(content_1.HULLS[lead.hull].name)} &nbsp; / &nbsp; ${(0, dom_1.esc)(weapon(lead))}</span></div>
            <div class="ic-scheme">${(0, voyage_diagrams_1.diagram)(lead, true)}</div>
            ${!single ? `<div class="ic-wingmen">${s.fleet.slice(1).map(b => `<div><i>${(0, voyage_diagrams_1.diagram)(b)}</i>${(0, dom_1.esc)(b.name)}<small>${(0, dom_1.esc)(weapon(b))}</small></div>`).join('')}</div>` : ''}
            ${ratings(lead)}
            <p>${(0, dom_1.esc)(s.description)}</p>
          </div>
       </div>
       <div class="ic-foot"><div class="ic-seed"><label for="ic-seed">Route seed</label>
         <input id="ic-seed" inputmode="numeric" pattern="[0-9]+" maxlength="10" value="${seed}" aria-describedby="ic-seed-error">
         ${(0, exports.act)('random', (0, voyage_art_1.icon)('refresh'), 'ic-plain', 'aria-label="Random seed"')}<span id="ic-seed-error" role="status"></span></div>
         ${go('start', 'Begin voyage')}</div></div>`;
}
function loadout(b) {
    return links([weapon(b), b.defense === 'pd' ? 'Point defense' : b.defense, b.utility && b.utility !== 'standard' ? content_1.UTILITIES[b.utility].label : b.reactorType || 'fission']);
}
function machinery(b) {
    const organic = !!content_1.HULLS[b.hull].anatomy;
    const power = { stable: 'Fission', fusion: 'Fusion', volatile: 'Antimatter', pulse: 'Pulse banks' };
    const defense = { shield: 'Shields', pd: 'Point defense', flak: 'Flak screen', jammer: 'Jammer', none: 'Unshielded' };
    const plates = b.armorLayers ?? 1;
    const wing = content_1.WINGS[b.wing ?? 'interceptor'];
    return [
        ['Battery', weapon(b) + ' · ' + (organic ? 'living' : b.batteryLayout ?? 'axial')],
        ['Plating', organic ? 'Living tissue' : plates + ' × ' + (b.armorMaterial ?? 'steel') + ' · ' + (b.armorLayout ?? 'uniform')],
        ['Power', organic ? 'Neural network' : power[b.reactorType ?? 'stable'] + ' · drive ' + b.engine],
        ['Defense', defense[b.defense] + (b.defense === 'shield' ? ' · ' + b.shieldRadius + '× radius' : '')],
        [b.utility === 'carrier' ? 'Flight deck' : 'Systems', organic ? 'Regrowth' : b.utility === 'carrier' ?
                (0, content_1.carrierBayCount)(b) * wing.stock + ' ' + wing.label + 's' : b.utility && b.utility !== 'standard' ? content_1.UTILITIES[b.utility].label : 'Standard'],
        ['Captain', content_1.DOCTRINES[b.doctrine].name]
    ];
}
// Resolve previews against the same filtered hand and validated blueprint as
// the actual purchase. Browsing a plan never changes the fleet or its journal.
function plans(r, index, yard) {
    const compare = yard || r.phase === 'draft', base = r.fleet[0];
    const cards = yard ? (0, voyage_1.spares)(r) : (0, voyage_1.offers)(r);
    const items = compare ? [base, ...cards.map(u => u.recruit ?? (0, voyage_fits_1.fit)(r.mode, r.fleet, u)[0])] : r.fleet;
    const b = items[index], u = compare && index ? cards[index - 1] : undefined;
    const baseline = u && !u.recruit ? base : undefined;
    const previous = baseline && machinery(baseline);
    const condition = u?.recruit ? 100 : r.armor[compare ? 0 : index];
    const heading = compare ? 'Compare fittings' : r.mode === 'pilot' ? 'Ship plans' : 'Fleet plans';
    const back = yard ? 'Second pick' : compare ? 'Salvage' : 'Chart';
    const submit = u ? go((yard ? 'buy:' : 'take:') + u.id, (yard ? 'Buy ' : 'Take ') + (0, dom_1.esc)(u.name) + (yard ? ' · ' + voyage_1.spareCost + ' scrap' : ''), yard ? spareLock(r) : '') :
        !compare && index ? go('lead:' + index, 'Promote ' + (0, dom_1.esc)(b.name)) : '';
    return `<div class="ic-wrap ic-hangar ic-plans">
        <div class="ic-spread"><h2>${heading}</h2>${resources(r)}</div>
        <div class="ic-hangar-grid">
          <div class="ic-berths${!compare && items.length === 1 ? ' ic-solo-plan' : ''}">${items.map((bp, i) => {
        const item = compare && i ? cards[i - 1] : undefined;
        const sub = item ? item.summary : compare ? 'Current fitting' : (i ? 'Escort' : 'In command') + ' · ' + r.armor[i] + '% armor';
        return `<button data-action="plan:${i}" class="ic-berth" ${active(index === i)}>
                <span class="ic-mini">${(0, voyage_diagrams_1.diagram)(bp)}</span>
                <span><strong>${(0, dom_1.esc)(item?.name ?? bp.name)}</strong>${muted((0, dom_1.esc)(sub))}</span>
                ${index === i ? (0, voyage_art_1.icon)('check') : ''}</button>`;
    }).join('')}
          ${!compare && items.length === 1 ? `<div class="ic-ship-log">
             ${note('Ship’s log')}<strong>${r.depth} / 9 clear &nbsp; · &nbsp; ${(0, dom_1.clock)(r.ticks / 30)} in battle</strong>
             ${r.last ? muted('Last crossing &nbsp; / &nbsp; ' + (0, dom_1.esc)(r.last.encounter.title)) : ''}
             ${r.picks.length ? `<p>Salvage history</p>${muted(links(r.picks.map(voyage_1.patternName)))}` :
        '<p>Each victory brings a choice of salvage. Look for a fitting that works with the hardware you want to keep.</p>'}
          </div>` : ''}</div>
          <div class="ic-blueprint">
            <div class="ic-plan"><div>${note(u ? u.recruit ? 'Recruit' : 'Proposed refit' : 'Current fitting')}<h3>${(0, dom_1.esc)(b.name)}</h3></div>
              <span>${(0, dom_1.esc)(content_1.HULLS[b.hull].name)} &nbsp; / &nbsp; ${condition}% armor</span></div>
            <div class="ic-scheme">${(0, voyage_diagrams_1.diagram)(b, true)}</div>
            ${ratings(b, baseline)}
            <div class="ic-machinery">${machinery(b).map(([key, value], i) => `<div>${muted(key)}<b${previous && value !== previous[i][1] ? ' class="ic-changed"' : ''}>${(0, dom_1.esc)(value)}</b></div>`).join('')}</div>
            ${u ? `<p>${(0, dom_1.esc)(u.detail)} ${(0, dom_1.esc)((0, voyage_fits_1.fitHint)(r.mode, r.fleet, u))}.</p>` : ''}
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
            ${muted(loadout(b))}</span></button>
           <div class="ic-plate"><span>${r.armor[i]}% armor</span><i><b style="width:${r.armor[i]}%"></b></i></div>
           ${r.armor[i] < 100 ? (0, exports.act)('repair:' + i, 'Repair · 2', 'ic-repair', r.scrap < 2 ? 'disabled title="Requires 2 scrap"' : 'title="Restore all armor for 2 scrap"') : ''}
        </div>`).join('')}
    </div>`;
}
function route(r, fork, shape) {
    const sites = (0, voyage_1.chartSites)(r), site = sites[fork], sector = Math.floor(r.depth / 3);
    return `<div class="ic-wrap ic-route">
      <div class="ic-spread"><div class="ic-heading">
        ${note(`Sector &nbsp; 0${sector + 1} / 03 &nbsp; · &nbsp; Jump ${pad(r.depth + 1)} / 09`)}
        <h2>${(0, dom_1.esc)(voyage_1.sectors[sector])}</h2>
      </div>${resources(r)}</div>
      <div class="ic-map">
        <div class="ic-navigator">
          ${(0, voyage_art_1.chart)(r, fork)}
          <div class="ic-forks">${sites.map((s, i) => `<button class="ic-fork" data-fork="${i}" ${active(i === fork)}>
             ${(0, voyage_art_1.icon)(s.kind)}<span>${(0, dom_1.esc)(s.title)}${muted(`${voyage_1.kindName[s.kind]} · ${s.enemies.length} hostile${s.enemies.length === 1 ? '' : 's'} · +${(0, voyage_1.salvage)(s)} scrap`)}</span></button>`).join('')}</div>
        </div>
        <article class="ic-brief">
            ${note(voyage_1.kindName[site.kind] + ' &nbsp; / &nbsp; ' + ['Low', 'High', 'Severe'][site.risk - 1] + ' risk')}
            <h3>${(0, dom_1.esc)(site.title)}</h3><p class="ic-flavor">${(0, dom_1.esc)(site.story)}</p>
            <div class="ic-goal"><strong>${(0, dom_1.esc)(site.objective)}</strong>
            ${muted(site.deadline + 's &nbsp; · &nbsp; ' + links(site.enemies))}</div>
            <p>${(0, dom_1.esc)(site.hint)}</p>
            ${go('launch', 'Jump to battle')}
        </article>
      </div>
      <div class="ic-ready">
        <div class="ic-mast">${note(r.mode === 'pilot' ? 'Your ship' : 'Your fleet')}
         ${r.mode === 'admiral' ? `<div class="ic-formation">${Object.keys(voyage_1.formations).map(f => (0, exports.act)('formation:' + f, f, 'ic-chip', active(f === shape) + ` title="${voyage_1.formations[f]}"`)).join('')}</div>` : ''}
         ${r.spares.length ? (0, exports.act)('yard', (0, voyage_art_1.icon)('scrap') + 'Second pick · ' + voyage_1.spareCost + ' scrap', 'ic-chip ic-yard', spareLock(r) || 'title="Pick another item before leaving this wreck."') : ''}
         ${(0, exports.act)('plans', r.mode === 'pilot' ? 'Ship plans' : 'Fleet plans', 'ic-plain')}
         ${(0, exports.act)('guide', (0, voyage_art_1.icon)('help') + 'Controls', 'ic-plain')}</div>
         ${berth(r)}
        <div class="ic-spread ic-footnotes"><span>${r.mode === 'admiral' ? voyage_1.formations[shape] : 'W thrusts forward · A / D turn · Q / E strafe · Shift brakes · 1 / 2 skills'}</span>
        <span>Seed ${r.seed} &nbsp; · &nbsp; ${(0, exports.act)('abandon:' + r.mode, 'End voyage', 'ic-plain')}</span></div>
      </div></div>`;
}
function changes(r, u) {
    if (u.recruit)
        return `<span class="ic-change">${(0, dom_1.esc)(weapon(u.recruit))} &nbsp; / &nbsp; ${(0, dom_1.esc)((0, voyage_diagrams_1.stats)(u.recruit).speed)}</span>`;
    const old = (0, voyage_diagrams_1.stats)(r.fleet[0]), after = (0, voyage_diagrams_1.stats)((0, voyage_fits_1.fit)(r.mode, r.fleet, u)[0]);
    const delta = ['range', 'guns', 'armor', 'speed', 'turn'].filter(k => old[k] !== after[k]).slice(0, 2);
    return `<span class="ic-change">${delta.map(k => `<span>${k[0].toUpperCase() + k.slice(1)} &nbsp; ${(0, dom_1.esc)(old[k])} → ${(0, dom_1.esc)(after[k])}</span>`).join('')}</span>`;
}
function rewardCards(r, visible, buy) {
    return `<div class="ic-cards">${visible.map(u => `<button class="ic-card ${u.rare ? 'ic-rare' : ''}" data-action="${buy ? 'buy' : 'take'}:${u.id}" ${buy ? spareLock(r) : ''}>
        <span class="ic-card-cap">${(0, voyage_art_1.icon)(u.group)} ${note((u.rare ? 'Alien &nbsp; / &nbsp; ' : '') + u.group)}</span>
        <strong>${(0, dom_1.esc)(u.name)}</strong>
        <span class="ic-sub">${(0, dom_1.esc)(u.summary)}</span>
        <span class="ic-card-text">${(0, dom_1.esc)(u.detail)}</span>
        ${changes(r, u)}
        <span class="ic-card-fate">${buy ? 'Buy · ' + voyage_1.spareCost + ' scrap &nbsp; / &nbsp; ' : ''}${(0, dom_1.esc)((0, voyage_fits_1.fitHint)(r.mode, r.fleet, u))} ${exports.arrow}</span>
      </button>`).join('') || (buy ? '<p>No spare fits this ship. Choose another flagship or return to the chart.</p>' : '<p>There is no new equipment this hull can fit. Take the scrap or promote a different ship.</p>')}</div>`;
}
function yard(r) {
    return `<div class="ic-wrap ic-rewards ic-spares">
        <div class="ic-spread"><div class="ic-heading">
          ${note((0, dom_1.esc)(r.last.encounter.title) + ' &nbsp; / &nbsp; Last chance')}
          <h2>Second pick</h2>
        </div>${resources(r)}</div>
        <div class="ic-summary"><span>Fit <strong>${(0, dom_1.esc)(r.fleet[0].name)}</strong> &nbsp; · &nbsp; ${loadout(r.fleet[0])}</span>
        <b>One item costs ${voyage_1.spareCost} scrap. Anything left drifts away when you jump.</b></div>
        ${rewardCards(r, (0, voyage_1.spares)(r), true)}
        <div class="ic-foot">${(0, exports.act)('back', (0, voyage_art_1.icon)('back') + 'Return to chart')}${(0, voyage_1.spares)(r).length ? (0, exports.act)('plans', 'Compare fittings') : ''}</div>
        ${r.mode === 'admiral' && r.fleet.length > 1 ? `<div class="ic-draft-crew">${note('Choose who gets the refit')}${berth(r)}</div>` : ''}
    </div>`;
}
function draft(r) {
    const last = r.last, visible = (0, voyage_1.offers)(r);
    return `<div class="ic-wrap ic-rewards">
      <div class="ic-spread"><div class="ic-heading">
        ${note(`${(0, dom_1.esc)(last.encounter.title)} clear &nbsp; · &nbsp; ${(0, dom_1.clock)(last.ticks / 30)} &nbsp; · &nbsp; +${last.bounty} scrap`)}
        <h2>Choose your salvage</h2>
      </div>${resources(r)}</div>
      <div class="ic-summary">
       <span>Refit <strong>${(0, dom_1.esc)(r.fleet[0].name)}</strong> &nbsp; · &nbsp; ${loadout(r.fleet[0])}</span>
       ${last.lost.length ? `<b class="ic-danger">Lost &nbsp; ${links(last.lost)}</b>` : ''}
       ${last.gains.length ? `<b>Archive unlocked &nbsp; ${links(last.gains.map(voyage_1.patternName))}</b>` : ''}
      </div>
      ${rewardCards(r, visible, false)}
      <div class="ic-foot">
        ${(0, exports.act)('reroll', (0, voyage_art_1.icon)('refresh') + 'New choices · 1 scrap', '', r.scrap < 1 || r.rerolls >= 2 || (0, voyage_1.offers)({ ...r, rerolls: r.rerolls + 1 }).length < 2 ? 'disabled' : '')}
        ${visible.length ? (0, exports.act)('plans', 'Compare fittings') : ''}
        ${(0, exports.act)('take:scrap', 'Take 2 scrap instead ' + exports.arrow, 'ic-skip')}
      </div>
      ${r.mode === 'admiral' && r.fleet.length > 1 ? `<div class="ic-draft-crew">${note('Choose who gets the refit')}${berth(r)}</div>` : ''}
    </div>`;
}
function mystery(r) {
    if (r.phase === 'choice') {
        return scene('ending', 'First Voice &nbsp; / &nbsp; The last transmission', 'The call is yours', 'A transmitter hangs in the dark. The brass is warm where your hand will rest. Its needle points nine years into the past.', `<div class="ic-responses">${Object.keys(voyage_1.endings).map(id => (0, exports.act)('ending:' + id, voyage_1.endings[id].choice + ((0, voyage_1.endingAvailable)(r, id) ? exports.arrow : muted('Needs all three signals')), '', (0, voyage_1.endingAvailable)(r, id) ? '' : 'disabled')).join('')}</div>`);
    }
    const s = voyage_1.signals[r.depth], index = r.signals.length;
    return scene(['box', 'lens', 'diver'][index], `Signal 0${index + 1} / 03 &nbsp; · &nbsp; ${(0, dom_1.esc)(r.last.encounter.title)} clear`, s.name, s.story, `<div class="ic-responses">
        ${(0, exports.act)('listen', `<span>${s.take}${muted(`Keep the signal · ${r.known.includes(s.pattern) ? 'Recovered' : 'Discover'} ${(0, voyage_1.patternName)(s.pattern)}`)}
           ${r.signals.every(Boolean) ? muted(index === 2 ? 'Complete the chord · Reveal the transmitter' : 'Collect all three to locate the transmitter') : ''}</span>` + (0, voyage_art_1.icon)('signal'))}
        ${(0, exports.act)('leave', `<span>${s.leave}${muted('Gain 2 scrap · Repair 20% armor on every ship')}</span>` + (0, voyage_art_1.icon)('scrap'))}
        </div>`);
}
function scene(image, label, headline, text, footer) {
    return `<div class="ic-wrap ic-scene"><div class="ic-illustration" style="background-image:var(--art-${image})"></div>
        <div class="ic-story">${note(label)}<h2>${(0, dom_1.esc)(headline)}</h2><p>${(0, dom_1.esc)(text)}</p>${footer}</div></div>`;
}
function endPage(r) {
    const ending = r.ending && voyage_1.endings[r.ending];
    const label = `${(0, voyage_1.title)(r.mode)} &nbsp; / &nbsp; ${ending ? 'Voyage complete' : 'Voyage lost'}`;
    const site = r.last?.encounter;
    const advice = r.cause === 'scuttled' ? 'The crew made it back to port. Your discoveries are safe.' :
        r.cause === 'disarmed' ? 'The engines survived, but the last battery went silent. Turn a damaged side away from the next volley.' :
            r.cause === 'cargo' ? 'Fly ahead of the courier to draw fire. Keep its path to the beacon open.' :
                site?.kind === 'control' ? 'Hold the ring alone to run up your clock. If time runs out you need a lead. A tie closes the passage.' :
                    r.cause === 'clock' && site?.kind === 'convoy' ? 'The vault missed the beacon. Clear the eastern lane and keep your own ships off its course.' :
                        r.cause === 'clock' && site?.kind === 'hunt' ? 'Concentrate fire on a damaged ship. A powered fragment with a working gun can still fight.' :
                            r.cause === 'clock' && site?.kind === 'raid' ? 'Slip past the escorts and focus on ' + site.target + '. The guards can be left behind.' :
                                site?.hint ?? 'A fresh route waits on the chart.';
    return scene(ending ? 'ending' : (0, exports.artAt)(r.depth), label, ending ? ending.name : voyage_1.reason[r.cause], ending ? ending.story : advice, `<div class="ic-run-stats">
            <strong>${(0, dom_1.esc)(r.starter.name)} · ${r.depth} / 9 clear · ${(0, dom_1.clock)(r.ticks / 30)} in battle</strong>
            ${muted(`Route ${r.seed}${r.last ? ' &nbsp; / &nbsp; ' + (0, dom_1.esc)(r.last.encounter.title) : ''}`)}
            ${r.picks.length ? muted('Recovered &nbsp; ' + links(r.picks.map(voyage_1.patternName))) : ''}
            ${r.lost.length ? muted('Lost &nbsp; ' + links(r.lost)) : ''}
            ${r.unlocks.length ? `<b>Unlocked &nbsp; ${links(r.unlocks.map(voyage_1.patternName))}</b>` : ''}
        </div>
        <div class="ic-responses">${go('retry', ending ? 'Another voyage' : 'Fly again')}
          ${(0, exports.act)('hangar:' + r.mode, 'Change ' + (r.mode === 'pilot' ? 'ship' : 'fleet'))}</div>`);
}
function archive(p, tab) {
    const menu = [['patterns', 'Blueprints'], ['log', 'Voyages'], ['echoes', 'Transmissions']];
    const index = Object.keys(voyage_1.patterns);
    const rows = tab === 'patterns' ? `<div class="ic-patterns">${index.map(id => {
        const on = p.patterns.includes(id), b = voyage_fits_1.starters.find(s => s.id === id), u = voyage_fits_1.upgrades.find(u => u.id === id);
        return `<article class="${on ? 'found' : ''}"><div class="ic-pattern-mark">${b ? (0, voyage_diagrams_1.diagram)(b.fleet[0]) : (0, voyage_art_1.icon)(u.group)}</div>
        <div>${note(b ? (0, voyage_1.title)(b.mode) + ' · ' + b.role : u.group + (u.admiralOnly ? ' · Admiral' : ''))}
            <strong>${(0, dom_1.esc)((0, voyage_1.patternName)(id))}</strong><p>${(0, dom_1.esc)(on ? (b ? b.description : u.detail) : voyage_1.patterns[id])}</p></div>${(0, voyage_art_1.icon)(on ? 'check' : 'lock')}</article>`;
    }).join('')}</div>` : tab === 'log' ? `<div class="ic-records">${p.records.map(e => {
        const starter = voyage_fits_1.starters.find(s => s.id === e.starter);
        return `<article>${(0, voyage_art_1.icon)(starter.mode)}<div><strong>${(0, dom_1.esc)(starter.name)} &nbsp; · &nbsp; ${e.ending ? voyage_1.endings[e.ending].name : voyage_1.reason[e.cause]}</strong>
            ${muted(links(e.build.map(voyage_1.patternName)) || 'Original fitting')}</div>
            ${muted('Seed ' + e.seed)}<b>${e.cleared} / 9</b><span>${(0, dom_1.clock)(e.ticks / 30)}</span></article>`;
    }).join('') || '<p>The log keeps your last twelve journeys. No ship has yet made the crossing.</p>'}</div>` :
        `<div class="ic-echoes">${Object.keys(voyage_1.endings).map(id => {
            const on = p.endings.includes(id);
            return `<article>${(0, voyage_art_1.icon)(on ? 'signal' : 'lock')}<h3>${on ? voyage_1.endings[id].name : 'Unheard'}</h3>
        <p>${on ? voyage_1.endings[id].story : id === 'open' ? 'Carry all three signals to First Voice.' : 'Decide what becomes of the distress call.'}</p></article>`;
        }).join('')}</div>`;
    return `<div class="ic-wrap ic-archive"><div class="ic-heading"><h2>Archive</h2>
      <p>${p.patterns.length} / ${index.length} discoveries &nbsp; · &nbsp; ${p.cleared} jumps &nbsp; · &nbsp; ${p.victories} crossings &nbsp; · &nbsp; ${p.defeats} losses</p></div>
      <div class="ic-tabs">${menu.map(([k, s]) => (0, exports.act)('tab:' + k, s, 'ic-chip', active(tab === k))).join('')}</div>${rows}
      <p>New blueprints widen your choices. Each loss leaves the archive intact.</p></div>`;
}
