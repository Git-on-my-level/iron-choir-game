/** A job is an offer before cast-off and an earned fitting after a real objective.
 * Only the journal grants parts, scrap and returning clients. */
import {completedJob,contractOf,honors,title,type Profile,type Run} from '../core/voyage';
import {contractOffers,contracts,eligibleContracts,type Contract} from '../core/voyage-contracts';
import {arcIds,arcTitle,idForSeed,archiveArc} from '../core/voyage-arcs';
import {modName,starters,nextUpgrade,enhancements,type Starter} from '../core/voyage-fits';
import {pairs} from '../core/hull-mods';
import {esc} from './dom';
import {icon} from './voyage-art';
import {diagram} from './voyage-diagrams';
import type {Itinerary} from '../core/voyage-routes';

const groups:Record<string,string>={salvage:'scrap',hazard:'hunt',survey:'control',yard:'sandbox',clean:'armor',reserve:'tech',
    shelter:'survive',courier:'convoy',formation:'admiral',crew:'admiral',carrier:'wing',airmail:'wing'};
const tick=(on:boolean)=>on?icon('check'):'';
const jobTitle=(c:Contract)=>esc(c.name);
const glyph=(c:Contract)=>groups[c.id]??'mark';
function card(s:Starter,c:Contract,selected:boolean,done:boolean){
    const ships=s.fleet.filter(b=>nextUpgrade(b,c.start));
    const pair=pairs.find(p=>p.a===c.start&&p.b===c.reward||p.b===c.start&&p.a===c.reward);
    const info=enhancements.find(u=>u.mod===c.start)!;
    const scope=ships.length===s.fleet.length?(s.mode==='admiral'?'All '+ships.length+' ships':'Your ship'):ships.map(b=>b.name).join(' · ');
    return `<button class="ic-contract-btn" data-action="contract:${c.id}" aria-pressed="${selected}">
        <span class="ic-client"><span class="ic-job-mark">${icon(glyph(c))}</span><span class="ic-label">${esc(c.client)}</span>
          ${selected?icon('check'):done?'<small>Done</small>':''}</span>
        <span class="ic-job-name">${jobTitle(c)}</span>
        <span class="ic-quip">“${esc(c.quote)}”</span>
        <span class="ic-kit"><small>On departure · ${esc(scope)}</small><b>${modName(c.start)} I</b><small>${esc(info.summary)}</small></span>
        <span class="ic-goal-job">${esc(c.goal)}</span>
        <span class="ic-pay-job"><b>${icon('scrap')} 2 scrap + ${modName(c.reward)}</b>
        <small>${pair?'Together they add '+esc(pair.label.toLowerCase()):'Fitted on delivery'}</small></span>
    </button>`;
}
const leads={
    bus:'A school bus went missing nine years ago. The driver just called.',
    payroll:'Bex stole a payroll vault. It talks to her in her dead father’s voice.',
    hold:'The rescue station picked up every missing ship. Nobody got off.'
};

export function jobBoard(p:Profile,s:Starter,seed:number,routes:Itinerary[],id:string|undefined,veteran:boolean){
    const hand=contractOffers(s,seed),h=honors(p),signed=contracts.find(c=>c.id===id);
    const clients=eligibleContracts(s).filter(c=>h.jobs.includes(c.id)&&!hand.includes(c));
    if(signed&&!hand.includes(signed))hand[hand.length-1]=signed;
    return `<div class="ic-wrap ic-job-board">
        <div class="ic-spread ic-board-heading">
          <div class="ic-heading">
           <div class="ic-label">Route ${seed} &nbsp; / &nbsp; ${esc(arcTitle(idForSeed(seed)))}</div>
           <h2>Choose your voyage</h2>
           <p>${leads[idForSeed(seed)]}</p>
          </div>
          <div class="ic-ship-stamp">${diagram(s.fleet[0])}<small>${esc(s.name)} · ${title(s.mode)}</small></div>
        </div>
        <div class="ic-route-radio" role="group" aria-label="Choose a story, its guardians and job offers">
          ${routes.map(q=>{
              const heard=h.broadcasts.filter(b=>idForSeed(b.seed)===q.arc).length;
              return `<button data-action="itinerary:${q.arc}" aria-pressed="${q.seed===seed}" title="Guardians · ${esc(q.guardians.join(' → '))}">
                <span>${icon('signal')}<b>${esc(arcTitle(q.arc))}</b><small>${heard} / 3 endings</small></span>
                <small>${esc(q.guardians.join(' → '))}</small>
              </button>`;
          }).join('')}
        </div>
        <div class="ic-job-intro"><b>Optional contract</b> &nbsp; Take the gear now. Finish the job for a bonus.</div>
        <div class="ic-contracts" aria-label="Available jobs">${hand.map(c=>card(s,c,c.id===id,h.jobs.includes(c.id))).join('')}</div>
        <div class="ic-job-foot">
          <div class="ic-clients">
           <button class="ic-free" aria-pressed="${!id}" data-action="contract:free">${tick(!id)} Fly independent</button>
           ${clients.length?`<select id="ic-repeat-job" aria-label="Repeat a completed contract">
                 <option value="">Returning clients · ${clients.length}</option>${clients.map(c=>`<option value="${c.id}" ${c===signed?'selected':''}>${jobTitle(c)}</option>`).join('')}</select>`:''}
          </div>
          <button class="ic-hunted" data-action="veteran" aria-pressed="${veteran}">
            <span class="ic-toggle-mark">${tick(veteran)}</span><span><b>Veteran hunt</b><small>Stop each hunter or face it with the boss.</small></span>
          </button>
          <button class="ic-btn ic-main" data-action="cast-off"><span>${signed?'Take the job':'Set out'}<small>${signed?jobTitle(signed):'Original fitting'}${veteran?' · Veteran':''}</small></span>${icon('arrow')}</button>
        </div>
        <small class="ic-job-info">Each eligible ship gets the gear, up to rank II. Finish a job to call that client again on future voyages.</small>
    </div>`;
}

export function jobProgress(r:Run){
    const c=contractOf(r);
    if(!c)return '';
    const done=completedJob(r);
    return `<div class="ic-job-progress${done?' is-done':''}">${icon(done?'check':glyph(c))}
      <div><b>${jobTitle(c)} · ${done?'Complete':r.progress+' / '+c.target}</b>
       <small>${done?'Returning client unlocked':esc(c.goal)+' Earn 2 scrap + '+modName(c.reward)+'.'}</small></div></div>`;
}
export function voyageNews(r:Run){
    const last=r.last,job=contractOf(r);
    if(!last||!r.remix)return '';
    const messages:string[]=[];
    const rival=last.encounter.hunter;
    if(rival&&r.hunterWins?.includes(r.depth-1))messages.push(esc(rival)+' disabled · Bounty cleared');
    else if(rival&&r.depth%3)messages.push(esc(rival)+' escaped · Expect pursuit next jump');
    if(last.recovery)messages.push(`Recovered by ${esc(last.recovery)} · +1 scrap`);
    if(last.paidJob&&job){
        const {ships,mod}=last.paidJob;
        const gear=ships.length?modName(mod)+' on '+ships.map(esc).join(', '):'No compatible slots left for '+modName(mod);
        messages.push(`${jobTitle(job)} complete · +2 scrap · ${gear}`);
    }
    return messages.length?`<div class="ic-voyage-news" role="status">${icon('check')}<span>${messages.join('<br>')}</span></div>`:'';
}

export function honorsPage(p:Profile) {
    const h=honors(p);
    return `<div class="ic-trophies">
      <div class="ic-spread"><h3>Crossings</h3><b>${h.wins.length} / ${starters.length} cleared &nbsp; · &nbsp; ${h.veterans.length} Veteran</b></div>
      <div class="ic-honor-group">${starters.map(s=>{
        const won=h.wins.includes(s.id),veteran=h.veterans.includes(s.id);
        return `<div data-starter="${s.id}" data-clear="${won}" class="ic-honor-row">
          ${icon(s.mode)} <span>${esc(s.name)}</span><small>${veteran?'Cleared · Veteran':won?'Cleared':'Open'}</small></div>`;
      }).join('')}</div>
      <div class="ic-spread"><h3>Returning clients</h3><b>${h.jobs.length} / ${contracts.length} jobs</b></div>
      <p>Complete a contract once to request it again with any compatible crew.</p>
      <div class="ic-honor-group ic-customers">${contracts.map(c=>`<div class="ic-honor-row" data-clear="${h.jobs.includes(c.id)}">
        ${icon(glyph(c))}<span>${jobTitle(c)}<small>${esc(c.goal)}</small></span>${tick(h.jobs.includes(c.id))}</div>`).join('')}</div>
    </div>`;
}

export function broadcastShelf(p:Profile){
    const h=honors(p);
    return `<div class="ic-broadcasts">${arcIds.map(id=>{
        const found=h.broadcasts.filter(b=>idForSeed(b.seed)===id);
        return `<article>${icon('signal')}<h3>${esc(arcTitle(id))}</h3><small>${found.length} / 3 endings</small>
          ${found.map(b=>{const f=archiveArc(id,b.signals,b.ending);
            return `<details><summary>${esc(f.name)}</summary><p>${esc(f.story)}</p></details>`;}).join('')}
          ${!found.length?'<p>Look for this call on the contract board.</p>':''}</article>`;
    }).join('')}</div>`;
}
