"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobBoard = jobBoard;
exports.jobProgress = jobProgress;
exports.voyageNews = voyageNews;
exports.honorsPage = honorsPage;
exports.broadcastShelf = broadcastShelf;
/** A job is an offer before cast-off and an earned fitting after a real objective.
 * Only the journal grants parts, scrap and returning clients. */
const voyage_1 = require("../core/voyage");
const voyage_contracts_1 = require("../core/voyage-contracts");
const voyage_arcs_1 = require("../core/voyage-arcs");
const voyage_fits_1 = require("../core/voyage-fits");
const hull_mods_1 = require("../core/hull-mods");
const dom_1 = require("./dom");
const voyage_art_1 = require("./voyage-art");
const voyage_diagrams_1 = require("./voyage-diagrams");
const groups = { salvage: 'scrap', hazard: 'hunt', survey: 'control', yard: 'sandbox', clean: 'armor', reserve: 'tech',
    shelter: 'survive', courier: 'convoy', formation: 'admiral', crew: 'admiral', carrier: 'wing', airmail: 'wing' };
const tick = (on) => on ? (0, voyage_art_1.icon)('check') : '';
const jobTitle = (c) => (0, dom_1.esc)(c.name);
const glyph = (c) => groups[c.id] ?? 'mark';
function card(s, c, selected, done) {
    const ships = s.fleet.filter(b => (0, voyage_fits_1.nextUpgrade)(b, c.start));
    const pair = hull_mods_1.pairs.find(p => p.a === c.start && p.b === c.reward || p.b === c.start && p.a === c.reward);
    const info = voyage_fits_1.enhancements.find(u => u.mod === c.start);
    const scope = ships.length === s.fleet.length ? (s.mode === 'admiral' ? 'All ' + ships.length + ' ships' : 'Your ship') : ships.map(b => b.name).join(' · ');
    return `<button class="ic-contract-btn" data-action="contract:${c.id}" aria-pressed="${selected}">
        <span class="ic-client"><span class="ic-job-mark">${(0, voyage_art_1.icon)(glyph(c))}</span><span class="ic-label">${(0, dom_1.esc)(c.client)}</span>
          ${selected ? (0, voyage_art_1.icon)('check') : done ? '<small>Done</small>' : ''}</span>
        <span class="ic-job-name">${jobTitle(c)}</span>
        <span class="ic-quip">“${(0, dom_1.esc)(c.quote)}”</span>
        <span class="ic-kit"><small>On departure · ${(0, dom_1.esc)(scope)}</small><b>${(0, voyage_fits_1.modName)(c.start)} I</b><small>${(0, dom_1.esc)(info.summary)}</small></span>
        <span class="ic-goal-job">${(0, dom_1.esc)(c.goal)}</span>
        <span class="ic-pay-job"><b>${(0, voyage_art_1.icon)('scrap')} 2 scrap + ${(0, voyage_fits_1.modName)(c.reward)}</b>
        <small>${pair ? 'Together they add ' + (0, dom_1.esc)(pair.label.toLowerCase()) : 'Fitted on delivery'}</small></span>
    </button>`;
}
const leads = {
    bus: 'A school bus went missing nine years ago. The driver just called.',
    payroll: 'Bex stole a payroll vault. It talks to her in her dead father’s voice.',
    hold: 'The rescue station picked up every missing ship. Nobody got off.'
};
function jobBoard(p, s, seed, routes, id, veteran) {
    const hand = (0, voyage_contracts_1.contractOffers)(s, seed), h = (0, voyage_1.honors)(p), signed = voyage_contracts_1.contracts.find(c => c.id === id);
    const clients = (0, voyage_contracts_1.eligibleContracts)(s).filter(c => h.jobs.includes(c.id) && !hand.includes(c));
    if (signed && !hand.includes(signed))
        hand[hand.length - 1] = signed;
    return `<div class="ic-wrap ic-job-board">
        <div class="ic-spread ic-board-heading">
          <div class="ic-heading">
           <div class="ic-label">Route ${seed} &nbsp; / &nbsp; ${(0, dom_1.esc)((0, voyage_arcs_1.arcTitle)((0, voyage_arcs_1.idForSeed)(seed)))}</div>
           <h2>Choose your voyage</h2>
           <p>${leads[(0, voyage_arcs_1.idForSeed)(seed)]}</p>
          </div>
          <div class="ic-ship-stamp">${(0, voyage_diagrams_1.diagram)(s.fleet[0])}<small>${(0, dom_1.esc)(s.name)} · ${(0, voyage_1.title)(s.mode)}</small></div>
        </div>
        <div class="ic-route-radio" role="group" aria-label="Choose a story, its guardians and job offers">
          ${routes.map(q => {
        const heard = h.broadcasts.filter(b => (0, voyage_arcs_1.idForSeed)(b.seed) === q.arc).length;
        return `<button data-action="itinerary:${q.arc}" aria-pressed="${q.seed === seed}" title="Guardians · ${(0, dom_1.esc)(q.guardians.join(' → '))}">
                <span>${(0, voyage_art_1.icon)('signal')}<b>${(0, dom_1.esc)((0, voyage_arcs_1.arcTitle)(q.arc))}</b><small>${heard} / 3 endings</small></span>
                <small>${(0, dom_1.esc)(q.guardians.join(' → '))}</small>
              </button>`;
    }).join('')}
        </div>
        <div class="ic-job-intro"><b>Optional contract</b> &nbsp; Take the gear now. Finish the job for a bonus.</div>
        <div class="ic-contracts" aria-label="Available jobs">${hand.map(c => card(s, c, c.id === id, h.jobs.includes(c.id))).join('')}</div>
        <div class="ic-job-foot">
          <div class="ic-clients">
           <button class="ic-free" aria-pressed="${!id}" data-action="contract:free">${tick(!id)} Fly independent</button>
           ${clients.length ? `<select id="ic-repeat-job" aria-label="Repeat a completed contract">
                 <option value="">Returning clients · ${clients.length}</option>${clients.map(c => `<option value="${c.id}" ${c === signed ? 'selected' : ''}>${jobTitle(c)}</option>`).join('')}</select>` : ''}
          </div>
          <button class="ic-hunted" data-action="veteran" aria-pressed="${veteran}">
            <span class="ic-toggle-mark">${tick(veteran)}</span><span><b>Veteran hunt</b><small>Stop each hunter or face it with the boss.</small></span>
          </button>
          <button class="ic-btn ic-main" data-action="cast-off"><span>${signed ? 'Take the job' : 'Set out'}<small>${signed ? jobTitle(signed) : 'Original fitting'}${veteran ? ' · Veteran' : ''}</small></span>${(0, voyage_art_1.icon)('arrow')}</button>
        </div>
        <small class="ic-job-info">Each eligible ship gets the gear, up to rank II. Finish a job to call that client again on future voyages.</small>
    </div>`;
}
function jobProgress(r) {
    const c = (0, voyage_1.contractOf)(r);
    if (!c)
        return '';
    const done = (0, voyage_1.completedJob)(r);
    return `<div class="ic-job-progress${done ? ' is-done' : ''}">${(0, voyage_art_1.icon)(done ? 'check' : glyph(c))}
      <div><b>${jobTitle(c)} · ${done ? 'Complete' : r.progress + ' / ' + c.target}</b>
       <small>${done ? 'Returning client unlocked' : (0, dom_1.esc)(c.goal) + ' Earn 2 scrap + ' + (0, voyage_fits_1.modName)(c.reward) + '.'}</small></div></div>`;
}
function voyageNews(r) {
    const last = r.last, job = (0, voyage_1.contractOf)(r);
    if (!last || !r.remix)
        return '';
    const messages = [];
    const rival = last.encounter.hunter;
    if (rival && r.hunterWins?.includes(r.depth - 1))
        messages.push((0, dom_1.esc)(rival) + ' disabled · Bounty cleared');
    else if (rival && r.depth % 3)
        messages.push((0, dom_1.esc)(rival) + ' escaped · Expect pursuit next jump');
    if (last.recovery)
        messages.push(`Recovered by ${(0, dom_1.esc)(last.recovery)} · +1 scrap`);
    if (last.paidJob && job) {
        const { ships, mod } = last.paidJob;
        const gear = ships.length ? (0, voyage_fits_1.modName)(mod) + ' on ' + ships.map(dom_1.esc).join(', ') : 'No compatible slots left for ' + (0, voyage_fits_1.modName)(mod);
        messages.push(`${jobTitle(job)} complete · +2 scrap · ${gear}`);
    }
    return messages.length ? `<div class="ic-voyage-news" role="status">${(0, voyage_art_1.icon)('check')}<span>${messages.join('<br>')}</span></div>` : '';
}
function honorsPage(p) {
    const h = (0, voyage_1.honors)(p);
    return `<div class="ic-trophies">
      <div class="ic-spread"><h3>Crossings</h3><b>${h.wins.length} / ${voyage_fits_1.starters.length} cleared &nbsp; · &nbsp; ${h.veterans.length} Veteran</b></div>
      <div class="ic-honor-group">${voyage_fits_1.starters.map(s => {
        const won = h.wins.includes(s.id), veteran = h.veterans.includes(s.id);
        return `<div data-starter="${s.id}" data-clear="${won}" class="ic-honor-row">
          ${(0, voyage_art_1.icon)(s.mode)} <span>${(0, dom_1.esc)(s.name)}</span><small>${veteran ? 'Cleared · Veteran' : won ? 'Cleared' : 'Open'}</small></div>`;
    }).join('')}</div>
      <div class="ic-spread"><h3>Returning clients</h3><b>${h.jobs.length} / ${voyage_contracts_1.contracts.length} jobs</b></div>
      <p>Complete a contract once to request it again with any compatible crew.</p>
      <div class="ic-honor-group ic-customers">${voyage_contracts_1.contracts.map(c => `<div class="ic-honor-row" data-clear="${h.jobs.includes(c.id)}">
        ${(0, voyage_art_1.icon)(glyph(c))}<span>${jobTitle(c)}<small>${(0, dom_1.esc)(c.goal)}</small></span>${tick(h.jobs.includes(c.id))}</div>`).join('')}</div>
    </div>`;
}
function broadcastShelf(p) {
    const h = (0, voyage_1.honors)(p);
    return `<div class="ic-broadcasts">${voyage_arcs_1.arcIds.map(id => {
        const found = h.broadcasts.filter(b => (0, voyage_arcs_1.idForSeed)(b.seed) === id);
        return `<article>${(0, voyage_art_1.icon)('signal')}<h3>${(0, dom_1.esc)((0, voyage_arcs_1.arcTitle)(id))}</h3><small>${found.length} / 3 endings</small>
          ${found.map(b => {
            const f = (0, voyage_arcs_1.archiveArc)(id, b.signals, b.ending);
            return `<details><summary>${(0, dom_1.esc)(f.name)}</summary><p>${(0, dom_1.esc)(f.story)}</p></details>`;
        }).join('')}
          ${!found.length ? '<p>Look for this call on the contract board.</p>' : ''}</article>`;
    }).join('')}</div>`;
}
