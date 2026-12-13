import type {Vec, World} from '../core/types';
import {dist, rotate} from '../core/math';
import {Encounter, guardianIntegrity, patrolDisabled} from '../core/voyage-encounters';
import {combatPower} from '../core/simulation';
import {fittingHighlight,volleyResult} from '../core/flight-recorder';
import {modName} from '../core/voyage-fits';
import {rankOf} from '../core/hull-mods';
import {volleyLine} from './pilot';
import type {GameApp} from './main';
import {$} from './dom';

// Capture the last known location on friendly hardware. A lost payload need not destroy its carrier.
export function vaultPosition(w:World):Vec|undefined {
    const o=w.objective;
    if(o?.kind!=='extract')return;
    for(const ship of w.ships) {
        if(ship.team!==0||ship.root!==o.targetRoot)continue;
        const vault=ship.parts.find(p=>p.id===o.payloadId && p.hp>0);
        if(!vault)continue;
        const offset=rotate(vault.x,vault.y,ship.angle);
        return {x:ship.x+offset.x,y:ship.y+offset.y};
    }
}

// Explain the result while the player can still see the field. Read the same
// public objectives and open-visibility meters as the live HUD, once at commit.
export function voyageResult(w:World,site:Encounter):string {
    const o=w.objective, won=w.winner===0;
    if(o?.kind==='control'){
        const [ours,rival]=o.progress.map(t=>t.toFixed(1));
        const tie=o.deadline!==undefined&&ours===rival&&w.time>=o.deadline;
        return (tie?'Relay tied':'Relay')+' · You '+ours+' s · Rival '+rival+' s';
    }
    if(o?.kind==='extract'){
        if(won)return 'Vault delivered';
        const body=w.ships.find(s=>s.team===0&&s.root===o.targetRoot&&s.parts.some(p=>p.id===o.payloadId&&p.hp>0));
        if(!body)return 'Vault destroyed';
        return 'Vault '+Math.max(0,Math.ceil(dist(body,o.point)-o.radius))+' m from safety';
    }
    if(o?.kind==='survival')return won?'Lastlight escaped':'Core defended for '+Math.floor(w.time)+' of '+o.duration+' s';
    if(o?.kind==='rendezvous'&&o.beacon&&won&&(o.arrived??0)>=(o.required??1))
        return 'Transmitter linked · '+o.arrived+(o.arrived===1?' ship':' ships')+' in range';
    if(w.visibility!=='open')return '';
    if(site.kind==='hunt'){
        const n=patrolDisabled(w,site);
        const count=site.enemies.length-Number(!!site.hunter);
        if(count===1)return site.enemies[0]+(n?' disabled':' still fighting');
        return n+' of '+count+' hostiles disabled';
    }
    if(site.target){
        if(!w.ships.some(s=>s.root==='r1'&&combatPower(s)>0))return site.target+' disabled';
        if(won&&site.kind==='guardian'&&site.quota&&patrolDisabled(w,site)>=site.quota)
            return 'Escorts routed · '+site.target+' withdrew';
        if(site.withdrawal){
            const left=Math.ceil(guardianIntegrity(w)*100);
            return won?site.target+' withdrew at '+left+'% hull':site.target+' at '+left+'% · Goal '+site.withdrawal+'%';
        }
        return site.target+' still fighting';
    }
    return '';
}

export function fittingLine(w:World){
    const moment=fittingHighlight(w);
    if(!moment)return '';
    const {hull,id,amount,pair}=moment,n=Math.round(amount).toLocaleString('en-US');
    if(pair){
        const work={
            main:`Dealt ${n} hull damage`,
            shield:`Forward arc absorbed ${n} MJ`,
            flak:`Stopped ${n} incoming round${amount===1?'':'s'}`,
            catapult:`Launched ${n} craft`
        };
        return `${hull.name} · ${pair.label}  /  ${work[pair.part]}`;
    }
    const work={
        relay:`Shortened ${n} skill cooldown${amount===1?'':'s'}`,
        caliber:`Main battery dealt ${n} hull damage`,
        deck:`Wing dealt ${n} hull damage`,
        field:`Shields absorbed ${n} MJ`,
        plating:`Armor took ${n} damage`,
        mender:`Repaired ${n} HP in flight`,
        screen:`Defense stopped ${n} incoming round${amount===1?'':'s'}`,
        vector:`Reached ${n} m/s`,
        dynamo:`Peak demand served · ${n} MW`
    };
    return `${hull.name} · ${modName(id)} ${rankOf(hull,id)>1?'II':'I'}  /  ${work[id]}`;
}

// Keep the committed World intact. Only copies of the effects have a post-battle clock.
export class Aftermath {
    private scene:World;
    private marker?:Vec;
    private first=true;
    constructor(private app:GameApp,w:World,headline:string,lastVault?:Vec,site?:Encounter) {
        this.scene={...w,effects:w.effects.map(e=>({...e}))};
        if(w.objective?.kind==='extract' && lastVault && !vaultPosition(w)) {
            this.marker=lastVault;
            const p=app.renderer.toScreen(lastVault.x,lastVault.y);
            if(p.x<100||p.x>app.renderer.width-100||p.y<80||p.y>app.renderer.height-140) {
                app.view.x=lastVault.x; app.view.y=lastVault.y;
            }
        }
        const pilot=site&&w.ships.find(s=>s.id===app.view.hero);
        const hit=pilot&&volleyResult(w,pilot.root);
        $('outcome-volley').textContent=hit&&w.tick-hit.tick<=90&&hit.hull+hit.shield>0?volleyLine(hit):'';
        $('outcome-fit').textContent=site&&w.winner===0?fittingLine(w):'';
        if(app.view.hero)app.pilot.exit(false);
        app.view.pending=undefined;
        $('outcome-title').textContent=headline;
        const detail=site?voyageResult(w,site):'';
        $('outcome-time').textContent=[w.time.toFixed(1)+' s',w.winner===0?'Victory':w.winner===1?'Defeat':'Draw',detail].filter(Boolean).join(' · ');
        $('aftermath').classList.toggle('won',w.winner===0);
        this.position();
    }
    private position(){
        const el=$('outcome-marker');
        el.classList.toggle('hidden',!this.marker);
        if(this.marker){
            const p=this.app.renderer.toScreen(this.marker.x,this.marker.y);
            el.style.left=p.x+'px';el.style.top=p.y+'px';
        }
    }
    frame(dt:number):World {
        this.position();
        if(!this.first && !this.app.modalOpen && !document.hidden && this.scene.effects.length) {
            // Ease short-lived impacts through the final frames even after a 10× battle.
            const delta=Math.min(.06,Math.max(0,dt))*.38;
            for(const e of this.scene.effects) {
                e.life-=delta;
                e.x+=e.vx*delta; e.y+=e.vy*delta;
            }
            this.scene.effects=this.scene.effects.filter(e=>e.life>0);
        }
        this.first=false;
        return this.scene;
    }
}
