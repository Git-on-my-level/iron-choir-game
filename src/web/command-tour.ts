import { Deployment, endTick } from '../core/voyage';
import { Passage } from './passage';
import type { GameApp } from './main';
import { $, clock, esc } from './dom';
import { DOCTRINES, cost, isWeapon } from '../core/content';
import { makeShip } from '../core/ships';
import { ActionReview } from '../core/action-review';
import { escortOptions, findFlagship, missions } from '../core/first-command';
import { advance, captains, deploy, Expedition, finalStage, fits, fitted, fleetCost,
    newExpedition, outcome, readiness, restoreExpedition } from '../core/expedition';
import { step } from '../core/simulation';
import type { World, Vec } from '../core/types';
import { buildBlackwake, BlackwakePlan } from '../core/blackwake';
import { blackwake, Campaign } from './campaign';
import { Aftermath, vaultPosition } from './aftermath';

const storageKey='iron-choir.first-command.v1';
const number=(i:number)=>String(i+1).padStart(2,'0');
const time=(seconds:number)=>seconds.toFixed(1)+' s';
type Report=ReturnType<ActionReview['finish']>;
type Sortie = {
    passage?:boolean;
    voyage?:Deployment;
    world:World;
    review:ActionReview;
    root:string;
    vault?:Vec;
    aftermath?:Aftermath;
    report?:Report;
} & ({start:Expedition,plan?:undefined}|{plan:BlackwakePlan,start?:undefined});

// Draw the actual fitting, including worn plating, using only friendly construction data.
function schematic(s:Expedition) {
    const ship=makeShip(fitted(s),'preview',0,0,0);
    const plates=ship.parts.filter(p=>p.kind==='armor').sort((a,b)=>a.id-b.id);
    const tiles=ship.parts.map(p=>{
        const worn = !s.repair && (s.plates[plates.indexOf(p)]??1)<.99;
        const fill=worn?'#e17f66':p.kind==='armor'?'#9aafbd':isWeapon(p.kind)?'#ffcd83':
            p.kind==='reactor'?'#fcf2cd':p.kind==='engine'?'#88f5ff':p.kind==='structure'?'#3f596d':'#62879a';
        const w=(p.width||7)-.5,h=(p.height||7)-.5;
        const plume=p.kind==='engine'?`<path d="M ${p.x} ${p.y-2.5} l -58 2.5 58 2.5 Z" fill="url(#fc-exhaust)"/>`:'';
        return plume+`<rect x="${p.x-w/2}" y="${p.y-h/2}" width="${w}" height="${h}" fill="${fill}" rx=".6"/>`;
    }).join('');
    return `<svg class="fc-ship" viewBox="0 0 420 212" role="img" aria-label="Resolute, top down. Gold marks weapons and coral marks worn armor.">
      <defs><linearGradient id="fc-exhaust"><stop stop-color="#5ae1f8" stop-opacity="0"/><stop offset="1" stop-color="#63e9ff"/></linearGradient></defs>
      <g transform="translate(222 109)" fill="none" stroke="#98cfe2" stroke-opacity=".22">
        <circle r="92" stroke-dasharray="1 5"/><circle r="82"/><circle r="63" stroke-dasharray="17 6 2 6"/>
        <path d="M-207 0h402 M0 -102v204 M-192 -88h16m-16 0v14 M174 88h-16m16 0v-14"/>
        <g transform="rotate(-15) scale(1.27)" stroke="none">${tiles}</g>
      </g></svg>`;
}

export class CommandTour {
    campaign:Campaign;
    passage:Passage;
    state = newExpedition();
    active?:Sortie;
    private persistent=true;
    // A replay after a win must never overwrite the unlocked next mission with a defeat.
    private unlocked?:Expedition;
    constructor(private app:GameApp) {
        this.campaign=new Campaign(app);
        this.passage=new Passage(app);
        try { this.state=restoreExpedition(localStorage.getItem(storageKey)); }
        catch { this.persistent=false; }
    }
    private save() {
        if(this.unlocked && this.state.index<this.unlocked.index)return;
        try { localStorage.setItem(storageKey,JSON.stringify(this.state)); }
        catch { this.persistent=false; }
    }
    get mission() { return this.active?.voyage ? this.active.voyage.site : this.active?.passage ? this.passage.mission : this.active?.plan ? blackwake : this.active && missions[this.active.start.index]; }
    replan() { if(this.active?.voyage){this.app.voyage.pause();return;} if(this.active?.passage){this.passage.replan();return;} if(this.active?.plan)this.campaign.brief(this.active.plan);else this.brief(); }
    private route(index:number) {
        return `<ol id="fc-route" data-index="${index}">${missions.map((m,i)=>
            `<li class="${i<index?'done':i===index?'here':''}" ${i===index?'aria-current="step"':''}>
            <span>${i<index?'✓':number(i)}</span>${esc(m.title)}</li>`).join('')}</ol>`;
    }
    private show(content:string) {
        this.app.panels.open('command',`<div class="fc">
            <div class="fc-mast"><span class="eyebrow">IRON CHOIR &nbsp; / &nbsp; TRAINING</span><strong>The First Command</strong>
            <button id="fc-trials">Command Deck →</button><button class="secondary" id="bw-open">Campaign &nbsp; / &nbsp; Blackwake →</button></div>
            ${content}</div>`);
        $('fc-title').onclick=()=>this.app.voyage.home();
        $('fc-trials').onclick=()=>this.app.trials.open();
        $('bw-open').onclick=()=>this.campaign.brief();
        $('fc-sandbox').onclick=()=>this.app.panels.scenarios();
    }
    private footer(actions:string) {
        return `<footer class="fc-footer"><button class="secondary" id="fc-title">Main menu</button><button class="secondary" id="fc-sandbox">Sandbox</button>${actions}</footer>`;
    }
    private change(s:Expedition) {
        const focus=(document.activeElement as HTMLElement)?.id;
        const scroll=$('modal').scrollTop;
        if(s===this.state)this.save();
        this.brief(s);
        if(focus)document.getElementById(focus)?.focus({preventScroll:true});
        $('modal').scrollTop=scroll;
    }
    brief(draft?:Expedition) {
        // During a sortie, the panel is a preview. Closing it resumes the original deployment.
        const planning=this.active && !this.active.plan && !this.active.report;
        const s=draft ?? (planning ? structuredClone(this.state) : this.state);
        const m=missions[s.index];
        if(!m){this.completed();return;}
        const final=s.index===finalStage, total=fleetCost(s), over=final&&total>m.budget;
        const canRepair=s.kits>0 && s.plates.some(n=>n<1);
        const select=(id:string,label:string,opts:string)=>`<label>${label}<select id="fc-${id}">${opts}</select></label>`;
        const fit=select('fit','Main battery',fits.map((f,i)=>`<option value="${i}" ${s.fit===i?'selected':''}>${f.name}</option>`).join(''));
        const doctrine=select('doctrine','Captain',captains.map(d=>`<option value="${d}" ${s.doctrine===d?'selected':''}>${DOCTRINES[d].name}</option>`).join(''));
        const kits=s.kits-Number(s.repair);
        const torpedo=escortOptions.findIndex(e=>e.weapon==='torpedo');
        const hint=final && torpedo>=0 && !s.escorts.includes(torpedo) && total+cost(escortOptions[torpedo])<=m.budget
            ? 'You have room for a torpedo boat. Give it a clear lane while your other ships engage the vanguard.' : m.hint;
        this.show(`${this.route(s.index)}
        <div class="fc-columns">
          <section class="fc-brief"><div class="eyebrow">MISSION ${number(s.index)} &nbsp; / &nbsp; BRIEFING</div>
            <h2>${esc(m.title)}</h2><p class="fc-goal">${esc(m.objective)}</p>
            <p>${esc(m.briefing)}</p>
            <div class="fc-hint"><b>Orders</b>${esc(hint)}</div>
            ${s.index===0?'<p class="fc-small"><kbd>Space</kbd> Start or pause · Right-click to move or attack · <kbd>F</kbd> Focus</p>':''}
            ${s.previous?`<p class="fc-small">Last attempt &nbsp; ${s.previous.outcome} · ${time(s.previous.time)}</p>`:''}
          </section>
          <section class="fc-dock"><div class="fc-id"><b>RESOLUTE</b> <span>CORMORANT &nbsp; / &nbsp; ${cost(fitted(s))} PT</span></div>
            ${final?'':schematic(s)}
            <div class="fc-pair">${fit}${doctrine}</div>
            <p class="fc-small">${fits[s.fit].help}</p>
            ${s.index?`<div class="fc-service"><span>Armor ${s.repair?'100':readiness(s)}% · ${kits} kit${kits===1?'':'s'} left</span>
            <button class="secondary" id="fc-repair" aria-pressed="${s.repair}" ${canRepair?'':'disabled'}>${s.repair?'Undo repair':'Use repair kit'}</button></div>
            <p class="fc-small">Systems rebuilt. Worn plates carry over at 40% strength or better. One kit restores all armor.</p>`:''}
          </section>
        </div>
        ${final?`<section class="fc-fleet"><div class="fc-id"><b>CHOOSE ESCORTS</b><strong id="fc-cost" class="${over?'fc-over':''}" aria-live="polite">${total} / ${m.budget}</strong></div>
          <div class="fc-options">${escortOptions.map((e,i)=>`<button data-escort="${i}" id="fc-e${i}" aria-pressed="${s.escorts.includes(i)}">
          <b>${s.escorts.includes(i)?'✓':'+'} ${esc(e.name)}</b><span>${cost(e)} pt</span><small>${esc(e.hull)} · ${esc(e.weapon)} · ${esc(e.defense)}</small></button>`).join('')}</div></section>`:''}
        ${this.footer(`<span class="fc-small">${over?'Remove an escort to deploy.':planning?'Restart to apply changes · Close to discard':this.persistent?'Progress saves between missions · Start paused':'Session only · Keep this tab open'}</span><button class="primary" id="fc-deploy" ${over?'disabled':''}>${planning?'Restart with fleet':'Deploy fleet'} &nbsp; ↗</button>`)}`);
        $('fc-fit').onchange=()=>{s.fit=Number($<HTMLSelectElement>('fc-fit').value);this.change(s);};
        $('fc-doctrine').onchange=()=>{s.doctrine=captains[$<HTMLSelectElement>('fc-doctrine').selectedIndex];this.change(s);};
        if(s.index)$('fc-repair').onclick=()=>{if(canRepair){s.repair=!s.repair;this.change(s);}};
        if(final)escortOptions.forEach((_,i)=>$('fc-e'+i).onclick=()=>{
            s.escorts=s.escorts.includes(i)?s.escorts.filter(n=>n!==i):[...s.escorts,i].sort((a,b)=>a-b);
            this.change(s);
        });
        $('fc-deploy').onclick=()=>{this.state=s;this.save();this.launch();};
    }
    launch(plan?:BlackwakePlan) {
        const w=plan?buildBlackwake(plan):deploy(this.state),ship=findFlagship(w)!;
        this.app.panels.close(false);
        const battle={world:w,root:ship.root,review:new ActionReview(w,ship),vault:vaultPosition(w)};
        this.active=plan?{...battle,plan}:{...battle,start:structuredClone(this.state)};
        this.app.loadWorld(w,false);
        this.app.view.selected=new Set([ship.id]);
        document.body.classList.remove('clean-view');
        this.app.renderUI(true);
        if(plan)this.app.frameRelay();
    }
    restart() {
        if(!this.active)return;
        if(this.active.voyage){this.app.voyage.pause();return;}
        if(this.active.passage){this.passage.restart();return;}
        if(this.active.plan){this.launch(this.active.plan);return;}
        this.state=structuredClone(this.active.start);
        this.launch();
    }
    step(n:number) {
        const a=this.active;
        if(!a || !Number.isSafeInteger(n) || n<0) {step(this.app.world,n);return;}
        for(let i=0;i<n&&!a.world.ended;i++){
            if(a.world.objective?.kind==='extract')a.vault=vaultPosition(a.world)??a.vault;
            const before=a.world.objective?.kind;
            step(a.world);
            if(a.voyage){
                const ship=endTick(a.voyage);
                this.app.voyage.log.step(a.voyage,this.app.view.selected);
                if(ship&&!a.world.ended&&a.voyage.mode==='pilot'&&this.app.view.hero&&this.app.view.hero!==ship.id)
                    this.app.pilot.transfer(ship);
            }
            a.review.sample(a.world);
            if(before==='control' && a.world.objective?.kind==='rendezvous'){
                a.world.paused=true;
                if(this.app.view.hero)this.app.pilot.exit(false);
                this.app.view.pending=undefined;
                this.app.frameRelay();
                break;
            }
        }
        if(a.world.ended)a.world.paused=true;
    }
    finishIfNeeded() {
        const a=this.active;
        if (!a || a.report || !a.world.ended) return;
        a.world.paused=true;
        a.report=a.review.finish(a.world);
        const headline=a.voyage?this.app.voyage.settle(a.voyage):a.report.headline;
        a.aftermath=new Aftermath(this.app,a.world,headline,a.vault,a.voyage?.site);
        if(a.voyage)return;
        if(a.passage){this.passage.finish(a.world);return;}
        if(a.plan){this.campaign.record(a.world,a.plan);return;}
        this.state=a.world.winner===0 ? advance(a.start,a.world,a.root) : {...a.start,previous:outcome(a.world)};
        if(a.world.winner===0)this.unlocked=structuredClone(this.state);
        this.save();
    }
    results() {
        const a=this.active;
        if(!a?.report)return;
        if(a.voyage){this.app.voyage.results();return;}
        if(a.passage){this.passage.results();return;}
        if(a.plan){this.campaign.results(a.world,a.plan,a.report);return;}
        const w=a.world,r=a.report,won=w.winner===0,done=won&&a.start.index===finalStage;
        const prev=a.start.previous;
        const resume=!won && this.unlocked && this.unlocked.index>a.start.index;
        const spare=missions[finalStage].budget-fleetCost(a.start);
        const addEscort=a.start.index===finalStage && !won && escortOptions.some((e,i)=>!a.start.escorts.includes(i)&&cost(e)<=spare);
        this.show(`${this.route(a.start.index)}
        <section id="fc-result" class="fc-columns">
          <div class="fc-brief"><div class="eyebrow">${esc(missions[a.start.index].title.toUpperCase())} &nbsp; / &nbsp; ${outcome(w).outcome.toUpperCase()}</div>
          <h2 ${done?'id="fc-end"':''}>${done?'Tour complete':esc(r.headline)}</h2><p class="fc-goal">${esc(r.summary)}</p>
          <p>${time(w.time)} elapsed · ${r.surviving} of ${r.deployed} starting ship${r.deployed===1?'':'s'} active</p>
          ${prev?`<p class="fc-small">Previous attempt · ${prev.outcome} in ${time(prev.time)}</p>`:''}
          <div class="fc-hint"><b>Captain’s note</b>${esc(addEscort ? 'You left '+spare+' points unspent. Try adding another escort before the next sortie.' : r.tip)}</div></div>
          <div class="fc-dock"><div class="fc-id"><b>FLIGHT RECORD</b><span>SEED ${w.seed}</span></div>
          ${r.moments.map(t=>`<div class="fc-event"><time>${clock(t.time)}</time><span>${esc(t.text)}</span></div>`).join('')}
          <button id="fc-analysis" class="secondary">Full telemetry</button></div>
        </section>
        ${this.footer(`${resume?'<button class="secondary" id="fc-resume">Continue from last win</button>':''}<button id="fc-retry" class="secondary">Retry same seed</button>${won?`<button class="primary" id="fc-next">${done?'Tour record':'Next mission'} &nbsp; →</button>`:'<button class="primary" id="fc-plan">Refit &amp; retry &nbsp; →</button>'}`)}`);
        if(resume)$('fc-resume').onclick=()=>{this.state=structuredClone(this.unlocked!);this.brief();};
        $('fc-retry').onclick=()=>{this.state={...a.start,previous:outcome(w)};this.launch();};
        $(won?'fc-next':'fc-plan').onclick=()=>this.brief();
        $('fc-analysis').onclick=()=>this.app.panels.analysis();
    }
    private completed() {
        this.show(`${this.route(missions.length)}<div class="fc-columns">
          <section class="fc-brief"><div class="eyebrow">ALL FIVE MISSIONS COMPLETE</div><h2>The fleet holds.</h2>
          <p>Resolute is ready for Blackwake. Open the campaign above to command the evacuation, or fly the tour again.</p>
          <p class="fc-goal">${time(this.state.times.reduce((a,b)=>a+b,0))} across five victories</p></section>
          <section class="fc-dock">${missions.map((m,i)=>`<div class="fc-event"><time>${time(this.state.times[i])}</time>${esc(m.title)}</div>`).join('')}</section></div>
          ${this.footer('<button class="primary" id="fc-new">Start new tour</button>')}`);
        $('fc-new').onclick=()=>{this.unlocked=undefined;this.state=newExpedition();this.active=undefined;this.app.loadScenario({mode:'skirmish',seed:42},false);this.save();this.brief();};
    }
}
