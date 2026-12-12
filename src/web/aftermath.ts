import type {Vec, World} from '../core/types';
import {rotate} from '../core/math';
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

// Keep the committed World intact. Only copies of the effects have a post-battle clock.
export class Aftermath {
    private scene:World;
    private marker?:Vec;
    private first=true;
    constructor(private app:GameApp,w:World,headline:string,lastVault?:Vec) {
        this.scene={...w,effects:w.effects.map(e=>({...e}))};
        if(w.objective?.kind==='extract' && lastVault && !vaultPosition(w)) {
            this.marker=lastVault;
            const p=app.renderer.toScreen(lastVault.x,lastVault.y);
            if(p.x<100||p.x>app.renderer.width-100||p.y<80||p.y>app.renderer.height-140) {
                app.view.x=lastVault.x; app.view.y=lastVault.y;
            }
        }
        if(app.view.hero)app.pilot.exit(false);
        app.view.pending=undefined;
        $('outcome-title').textContent=headline;
        $('outcome-time').textContent=`${w.time.toFixed(1)} s · ${w.winner===0?'Victory':w.winner===1?'Defeat':'Draw'}`;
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
