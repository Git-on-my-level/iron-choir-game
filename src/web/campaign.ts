import type {GameApp} from './main';
import type {World} from '../core/types';
import type {ActionReview} from '../core/action-review';
import {blackwakePositions, blackwakeRules as rules, flagshipOperational, BlackwakePlan} from '../core/blackwake';
import {$, clock, esc} from './dom';

export const blackwake = {
    title:'Blackwake', objective:`Hold the relay for ${rules.duration} uncontested seconds.`,
    hint:'Only powered ships with sensors or weapons count. Both fleets inside stop the clock. Each second held alone erases half a second of rival progress.'
};
const planName = (p:BlackwakePlan) => p==='line'?'Western line':'Split approach';
const recordKey = 'iron-choir.blackwake.v1';
type RecordEntry = {plan:BlackwakePlan, time:number, intact:boolean};
function readRecord():RecordEntry|undefined {
    try {
        const r=JSON.parse(localStorage.getItem(recordKey)||'null');
        if(r && ['line','flank'].includes(r.plan) && Number.isFinite(r.time) && r.time>0 &&
            r.time<=rules.deadline+rules.rendezvous.seconds+1 && typeof r.intact==='boolean')return r;
    } catch { /* Storage is optional when playing a local file. */ }
}

// The briefing plots only friendly launch positions and public objectives.
function chart(plan:BlackwakePlan) {
    const scale=.158, x0=267, y0=111;
    const ships=blackwakePositions(plan).map(({name,x,y})=>{
        const a=Math.atan2(-y,-x)*180/Math.PI;
        return `<g transform="translate(${x0+x*scale} ${y0+y*scale})">
            <path d="M-7-5 9 0 -7 5 -4 0Z" fill="#85eced" transform="rotate(${a})"/>
            <text x="-13" y="4" text-anchor="end" fill="#c8f4ef">${esc(name)}</text></g>`;
    }).join('');
    return `<svg class="bw-map" viewBox="0 0 430 285" role="img" aria-label="${planName(plan)} deployment at Blackwake relay">
      <defs><pattern id="bw-grid" width="31.6" height="31.6" patternUnits="userSpaceOnUse" x="${x0}" y="${y0}">
      <path d="M31.6 0H0V31.6" fill="none" stroke="#76bdd8" stroke-opacity=".16"/></pattern>
      <radialGradient id="bw-glow"><stop stop-color="#ffc273" stop-opacity=".23"/><stop offset="1" stop-color="#ffc273" stop-opacity="0"/></radialGradient></defs>
      <rect width="430" height="285" fill="url(#bw-grid)"/>
      <g transform="translate(${x0+rules.rendezvous.point.x*scale} ${y0+rules.rendezvous.point.y*scale})" stroke="#92c9dd" fill="none">
        <circle r="${rules.rendezvous.radius*scale}" stroke-dasharray="4 5" opacity=".45"/>
        <path d="M-6 0H6M0-6V6M0 57V82" opacity=".7"/>
        <text y="98" stroke="none" fill="#a3d3e6" text-anchor="middle" letter-spacing="2">CONVOY</text>
      </g>
      <g transform="translate(${x0} ${y0})" stroke="#ebc584" fill="none">
        <circle r="98" stroke="none" fill="url(#bw-glow)"/><circle r="${scale*rules.radius}" stroke-width="1.5"/>
        <circle r="${scale*rules.radius+6}" opacity=".45" stroke-dasharray="2 5"/>
        <path d="M0-15V15M-15 0H15" opacity=".5"/><path d="M0-7 7 0 0 7 -7 0Z" fill="#ebc584"/>
        <text y="30" fill="#ffdfaa" stroke="none" text-anchor="middle" letter-spacing="2">RELAY</text>
      </g>
      <path d="M419 82h-44l8-5m-8 5 8 5m36 24h-44l8-5m-8 5 8 5m36 24h-44l8-5m-8 5 8 5" stroke="#e58e74" stroke-width="1.4" fill="none"/>
      <text x="416" y="164" text-anchor="end" fill="#f4ab90">PICKETS</text>
      <path d="M18 252v5h79v-5" stroke="#86a4b7" fill="none"/><text x="18" y="272" fill="#86a4b7">500 m</text>${ships}</svg>`;
}

export class Campaign {
    best = readRecord();
    private plan:BlackwakePlan='line';
    constructor(private app:GameApp){}
    private panel(content:string) {
        this.app.panels.open('blackwake',`<div class="fc bw"><div class="fc-mast"><span class="eyebrow">IRON CHOIR &nbsp; / &nbsp; BLACKWAKE</span><strong>The Evacuation</strong></div>${content}</div>`);
    }
    brief(plan:BlackwakePlan=this.plan) {
        const best=this.best;
        const restarting=this.app.tour.active && !this.app.tour.active.report;
        this.panel(`<div class="fc-columns" id="bw-brief">
         <section class="fc-brief"><div class="eyebrow">CAMPAIGN &nbsp; / &nbsp; 01</div>
          <h2>Blackwake</h2>
          <p class="fc-goal">Open a corridor for the last civilian convoy.</p>
          <p>The eastern pickets are closing on the relay. Get a powered ship inside the gold ring and hold it for ${rules.duration} uncontested seconds. Beat the enemy to full control within ${rules.deadline} seconds.</p><p>Then bring two powered ships to the western beacon together. You have ${rules.rendezvous.seconds} seconds once the relay opens.</p>
          <div class="fc-hint"><b>Secondary objective</b>Keep Resolute mobile and armed for the return trip.</div>
          <p class="fc-small">${best?`Best victory · ${planName(best.plan)} · ${best.time.toFixed(1)} s · ${best.intact?'Both objectives':'Convoy escorted'}`:'Resolute and Ember carry the heavy guns. Kestrel delivers torpedoes. Wisp scouts with a beam battery.'}</p>
         </section>
         <section class="fc-dock"><div class="fc-id"><b>DEPLOYMENT</b><span>4 SHIPS &nbsp; / &nbsp; SEED ${rules.seed}</span></div>
          <div id="bw-chart"></div>
          <div class="bw-plans">${(['line','flank'] as const).map(p=>`<button id="bw-${p}" class="secondary">${planName(p)}</button>`).join('')}</div>
          <p class="fc-small" id="bw-choice" aria-live="polite"></p></section>
          </div><footer class="fc-footer"><button id="bw-back" class="secondary">← First Command</button>
          <span class="fc-small">${restarting?'Deploying replaces the current battle.':'Starts paused · Right-click to move or attack'}</span>
          <button class="primary" id="bw-deploy">${restarting?'Redeploy':'Deploy fleet'} &nbsp; ↗</button></footer>`);
        const choose=(p:BlackwakePlan)=>{
            plan=p;
            $('bw-line').setAttribute('aria-pressed',String(p==='line'));
            $('bw-flank').setAttribute('aria-pressed',String(p==='flank'));
            $('bw-chart').innerHTML=chart(p);
            $('bw-choice').textContent=p==='line'?'Keep all four ships together for mutual support. The enemy has a shorter run to the relay.':
                'Bring Ember and Wisp in from the south. They can contest early, beyond the cover of your main line.';
        };
        choose(plan);
        $('bw-line').onclick=()=>choose('line');
        $('bw-flank').onclick=()=>choose('flank');
        $('bw-back').onclick=()=>this.app.tour.brief();
        $('bw-deploy').onclick=()=>{this.plan=plan; this.app.tour.launch(plan);};
    }
    record(w:World,plan:BlackwakePlan) {
        if(w.winner!==0)return;
        const intact=flagshipOperational(w), best=this.best;
        if(best && (best.intact && !intact || best.intact===intact && best.time<=w.time))return;
        this.best={plan,time:w.time,intact};
        try {localStorage.setItem(recordKey,JSON.stringify(this.best));} catch { /* session only */ }
    }
    results(w:World,plan:BlackwakePlan,r:ReturnType<ActionReview['finish']>) {
        const won=w.winner===0, o=w.objective!, intact=flagshipOperational(w);
        this.panel(`<div class="fc-columns" id="bw-result"><section class="fc-brief">
        <div class="eyebrow">BLACKWAKE &nbsp; / &nbsp; ${won?'VICTORY':'DEFEAT'}</div>
        <h2>${won?'Convoy escorted':o.kind==='rendezvous'?'Convoy stranded':o.progress[1]>=o.duration-1e-8?'Relay lost':'Time ran out'}</h2>
        <p class="fc-goal">${won?'The convoy has a clear route through Blackwake.':'The civilians are stranded beyond the relay.'}</p>
        <p>${planName(plan)} · ${w.time.toFixed(1)} s elapsed<br>${o.kind==='rendezvous'?'At the convoy · '+o.arrived+' of '+o.required+' required<br>':''}Relay control &nbsp; ${o.progress[0].toFixed(1)} s friendly / ${o.progress[1].toFixed(1)} s enemy</p>
        <div class="fc-hint"><b>${intact?'Resolute ready':'Resolute disabled'}</b>${intact?'The flagship can still maneuver and fire.':'The flagship needs both drive and weapon capability on the same hull.'}</div>
        <p class="fc-small">${r.surviving} of ${r.deployed} starting ships active · ${won&&intact?'Both objectives met':won?'Primary objective met':'Primary objective failed'}</p></section>
        <section class="fc-dock"><div class="fc-id"><b>FLIGHT RECORD</b><span>SEED ${w.seed}</span></div>
        ${r.moments.map(m=>`<div class="fc-event"><time>${clock(m.time)}</time>${esc(m.text)}</div>`).join('')}
        <p class="fc-small">${won?esc(r.summary):o.kind==='rendezvous'?'Bring two powered ships to the western beacon at the same time. Leave a reserve near the escape route.':o.progress[0]===0?'Move a ship into the ring. Orbiting a contact can carry you outside the boundary.':'A contested relay stops scoring. Use a second ship to draw defenders off the ring.'}</p>
        <button id="bw-analysis" class="secondary">Full telemetry</button></section></div>
        <footer class="fc-footer"><button id="bw-home" class="secondary">First Command</button><button id="bw-retry" class="primary">Plan another attempt →</button></footer>`);
        $('bw-retry').onclick=()=>this.brief(plan);
        $('bw-home').onclick=()=>this.app.tour.brief();
        $('bw-analysis').onclick=()=>this.app.panels.analysis();
    }
}
