"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Aftermath = void 0;
exports.vaultPosition = vaultPosition;
const math_1 = require("../core/math");
const dom_1 = require("./dom");
// Capture the last known location on friendly hardware. A lost payload need not destroy its carrier.
function vaultPosition(w) {
    const o = w.objective;
    if (o?.kind !== 'extract')
        return;
    for (const ship of w.ships) {
        if (ship.team !== 0 || ship.root !== o.targetRoot)
            continue;
        const vault = ship.parts.find(p => p.id === o.payloadId && p.hp > 0);
        if (!vault)
            continue;
        const offset = (0, math_1.rotate)(vault.x, vault.y, ship.angle);
        return { x: ship.x + offset.x, y: ship.y + offset.y };
    }
}
// Keep the committed World intact. Only copies of the effects have a post-battle clock.
class Aftermath {
    constructor(app, w, headline, lastVault) {
        this.app = app;
        this.first = true;
        this.scene = { ...w, effects: w.effects.map(e => ({ ...e })) };
        if (w.objective?.kind === 'extract' && lastVault && !vaultPosition(w)) {
            this.marker = lastVault;
            const p = app.renderer.toScreen(lastVault.x, lastVault.y);
            if (p.x < 100 || p.x > app.renderer.width - 100 || p.y < 80 || p.y > app.renderer.height - 140) {
                app.view.x = lastVault.x;
                app.view.y = lastVault.y;
            }
        }
        if (app.view.hero)
            app.pilot.exit(false);
        app.view.pending = undefined;
        (0, dom_1.$)('outcome-title').textContent = headline;
        (0, dom_1.$)('outcome-time').textContent = `${w.time.toFixed(1)} s · ${w.winner === 0 ? 'Victory' : w.winner === 1 ? 'Defeat' : 'Draw'}`;
        (0, dom_1.$)('aftermath').classList.toggle('won', w.winner === 0);
        this.position();
    }
    position() {
        const el = (0, dom_1.$)('outcome-marker');
        el.classList.toggle('hidden', !this.marker);
        if (this.marker) {
            const p = this.app.renderer.toScreen(this.marker.x, this.marker.y);
            el.style.left = p.x + 'px';
            el.style.top = p.y + 'px';
        }
    }
    frame(dt) {
        this.position();
        if (!this.first && !this.app.modalOpen && !document.hidden && this.scene.effects.length) {
            // Ease short-lived impacts through the final frames even after a 10× battle.
            const delta = Math.min(.06, Math.max(0, dt)) * .38;
            for (const e of this.scene.effects) {
                e.life -= delta;
                e.x += e.vx * delta;
                e.y += e.vy * delta;
            }
            this.scene.effects = this.scene.effects.filter(e => e.life > 0);
        }
        this.first = false;
        return this.scene;
    }
}
exports.Aftermath = Aftermath;
