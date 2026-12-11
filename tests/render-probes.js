/* Test-side pixel probes. They inspect the actual shipping canvas; no production success flags. */
window.renderProbe = {
    surface(selector = '#space') {
        const c = document.querySelector(selector), r = c.getBoundingClientRect();
        const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let lit = 0, colorful = 0, lo = 255, hi = 0;
        for (let i = 0; i < bytes.length; i += 16) {
            const m = Math.max(bytes[i], bytes[i + 1], bytes[i + 2]);
            if (m > 12) lit++;
            if (m - Math.min(bytes[i], bytes[i + 1], bytes[i + 2]) > 14 && m > 50) colorful++;
            lo = Math.min(lo, m); hi = Math.max(hi, m);
        }
        return { width: c.width, height: c.height, cssWidth: r.width, cssHeight: r.height, lit, colorful, range: hi - lo };
    },
    ships() {
        const a = ironChoir.app, r = a.renderer, c = r.ctx, w = ironChoir.world;
        const ship = w.ships.find(s => s.team === 0 && s.parts.length);
        const old = { x: a.view.x, y: a.view.y, zoom: a.view.zoom };
        a.view.x = ship.x; a.view.y = ship.y; a.view.zoom = Math.min(1.4, 70 / Math.max(1, ship.radius)); // Inspect the full material envelope, not a hollow capital's empty origin.
        const fn = r.drawVessel, time=performance.now()/1000;
        try {
            r.render(w, time); // Warm contact-transition/cache effects before comparing the same state.
            r.render(w, time);
            const rect = { x: Math.floor(c.canvas.width / 2 - 130 * r.dpr), y: Math.floor(c.canvas.height / 2 - 80 * r.dpr), width: Math.floor(260 * r.dpr), height: Math.floor(160 * r.dpr) };
            const actual = c.getImageData(rect.x, rect.y, rect.width, rect.height).data;
            r.drawVessel = () => {}; // Independent control: identical scene with vessel draw suppressed.
            r.render(w, time);
            const empty = c.getImageData(rect.x, rect.y, rect.width, rect.height).data;
            let changed = 0, energy = 0;
            for (let i = 0; i < actual.length; i += 4) {
                const d = Math.abs(actual[i] - empty[i]) + Math.abs(actual[i + 1] - empty[i + 1]) + Math.abs(actual[i + 2] - empty[i + 2]);
                if (d > 16) changed++;
                energy += d;
            }
            return { changed, energy, rect, ship: ship.id };
        } finally {
            r.drawVessel = fn; Object.assign(a.view, old); r.render(w, time);
        }
    },
    contacts() {
        const a=ironChoir.app,r=a.renderer,w=ironChoir.world,c=r.ctx,time=performance.now()/1000;
        const contact=[...w.contacts[0].values()].find(c=>c.snapshot);
        if(!contact)return {changed:0,reason:'no resolved report'};
        const old={x:a.view.x,y:a.view.y,zoom:a.view.zoom},fn=r.drawContacts,vesselFn=r.drawVessel;
        a.view.x=contact.x;a.view.y=contact.y;a.view.zoom=Math.min(1.4,220/contact.radius);
        try{r.render(w,time);r.render(w,time);const actual=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
            r.drawContacts=()=>{};r.drawVessel=function(ctx,s,...args){if(s.id!==contact.id)return vesselFn.call(this,ctx,s,...args);};r.render(w,time);const empty=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
            let changed=0;for(let i=0;i<actual.length;i+=4)if(Math.abs(actual[i]-empty[i])+Math.abs(actual[i+1]-empty[i+1])+Math.abs(actual[i+2]-empty[i+2])>16)changed++;
            return {changed,contact:contact.id};
        }finally{r.drawContacts=fn;r.drawVessel=vesselFn;Object.assign(a.view,old);r.render(w,time);}
    },
    minimap() {
        const a = ironChoir.app, w = ironChoir.world, c = document.querySelector('#minimap'), ctx = c.getContext('2d');
        a.renderer.minimap(c, w);
        const actual = ctx.getImageData(0, 0, c.width, c.height).data;
        a.renderer.minimap(c, { ...w, ships: [], contacts: [new Map(), new Map()] });
        const empty = ctx.getImageData(0, 0, c.width, c.height).data;
        let changed = 0;
        for (let i = 0; i < actual.length; i += 4) if (Math.abs(actual[i] - empty[i]) + Math.abs(actual[i + 1] - empty[i + 1]) + Math.abs(actual[i + 2] - empty[i + 2]) > 25) changed++;
        a.renderer.minimap(c, w);
        return changed;
    }
};
