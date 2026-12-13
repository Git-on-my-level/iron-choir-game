"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Renderer = void 0;
const firmament_1 = require("./firmament");
const voyage_shields_1 = require("./voyage-shields");
const outskirts_1 = require("./outskirts");
const order_preview_1 = require("./order-preview");
const organic_renderer_1 = require("./organic-renderer");
const assault_navigation_1 = require("../core/assault-navigation");
const observation_1 = require("../core/observation");
const fire_control_1 = require("../core/fire-control");
const hull_mods_1 = require("../core/hull-mods");
const carriers_1 = require("../core/carriers");
const tiles_1 = require("../core/tiles");
const contact_model_1 = require("./contact-model");
const observation_2 = require("../core/observation");
const math_1 = require("../core/math");
const content_1 = require("../core/content");
const simulation_1 = require("../core/simulation");
const BLUE = '#79d9df', RED = '#eb9680', GOLD = '#d6b580';
class Renderer {
    voyageScene(depth, guardianRoot) {
        this.firmament = depth !== undefined && Number.isInteger(depth) && depth >= 0 && depth <= 8
            ? new firmament_1.Firmament(this.canvas, depth, guardianRoot) : undefined;
        this.backgroundKey = '';
        this.cache.clear();
    }
    constructor(canvas, view) {
        this.renderedFrames = 0;
        this.drawnShips = 0;
        this.status = 'waiting-layout';
        this.width = 100;
        this.height = 100;
        this.dpr = 1;
        this.cache = new Map();
        this.contactVisuals = new Map();
        this.fogCanvas = document.createElement('canvas');
        this.backgroundCanvas = document.createElement('canvas');
        this.backgroundKey = '';
        this.lastFogTick = -1;
        this.fogKey = '';
        this.lastFog = -1;
        this.lastRenderTime = 0;
        this.collisionFlash = 0;
        this.width = 0;
        this.height = 0;
        this.renderedFrames = 0;
        this.drawnShips = 0;
        this.status = 'waiting-layout';
        this.dpr = 1;
        this.cache = new Map();
        this.contactVisuals = new Map();
        this.fogCanvas = document.createElement('canvas');
        this.fogKey = '';
        this.lastFog = -1;
        this.lastRenderTime = 0;
        this.collisionFlash = 0;
        this.canvas = canvas;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx)
            throw Error('Canvas 2D is unavailable. Try another browser or enable graphics support.');
        this.ctx = ctx;
        this.view = view;
        this.resize();
        // An embedded/hidden canvas may become visible without a window resize event.
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(canvas);
        }
        canvas.addEventListener('contextlost', e => { e.preventDefault(); this.status = 'context-lost'; });
        canvas.addEventListener('contextrestored', () => { this.recover(); });
    }
    resize() {
        const rect = this.canvas.getBoundingClientRect();
        if (!Number.isFinite(rect.width + rect.height) || rect.width < 2 || rect.height < 2) {
            if (this.status !== 'context-lost')
                this.status = 'waiting-layout';
            return false; // Never allocate/draw a zero-sized backing surface.
        }
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(rect.width * dpr)), height = Math.max(1, Math.round(rect.height * dpr));
        const changed = width !== this.canvas.width || height !== this.canvas.height || dpr !== this.dpr;
        this.width = rect.width;
        this.height = rect.height;
        this.dpr = dpr;
        if (changed) {
            this.canvas.width = width;
            this.canvas.height = height;
            this.fogKey = '';
            this.lastFog = -1;
        }
        if (this.status !== 'context-lost')
            this.status = 'ready';
        if (this.pendingFrame) {
            const ships = this.pendingFrame;
            this.pendingFrame = undefined;
            this.frame(ships);
        }
        return this.status === 'ready';
    }
    recover() {
        // Reset the drawing stack too: a throw between save/restore must not leak a clip.
        this.canvas.width = Math.max(1, this.canvas.width);
        this.status = 'waiting-layout';
        this.reset();
        this.resize();
    }
    toWorld(x, y) { return { x: (x - this.width / 2) / this.view.zoom + this.view.x, y: (y - this.height / 2) / this.view.zoom + this.view.y }; }
    toScreen(x, y) { return { x: (x - this.view.x) * this.view.zoom + this.width / 2, y: (y - this.view.y) * this.view.zoom + this.height / 2 }; }
    frame(ships) {
        if (this.width < 2 || this.height < 2 || this.status !== 'ready') {
            this.pendingFrame = ships;
            return;
        }
        if (!ships.length)
            return;
        const minX = Math.min(...ships.map(s => s.x - s.radius)), maxX = Math.max(...ships.map(s => s.x + s.radius)), minY = Math.min(...ships.map(s => s.y - s.radius)), maxY = Math.max(...ships.map(s => s.y + s.radius));
        this.view.x = (minX + maxX) / 2;
        this.view.y = (minY + maxY) / 2;
        const availableW = Math.max(260, this.width - (this.width > 1500 ? 560 : 100)), availableH = Math.max(220, this.height - 240);
        this.view.zoom = (0, math_1.clamp)(Math.min(availableW / Math.max(750, maxX - minX), availableH / Math.max(450, maxY - minY)), .002, 1.7);
    }
    zoomAt(factor, px = this.width / 2, py = this.height / 2) { const before = this.toWorld(px, py); this.view.zoom = (0, math_1.clamp)(this.view.zoom * factor, .002, 8); const after = this.toWorld(px, py); this.view.x += before.x - after.x; this.view.y += before.y - after.y; }
    background(time) {
        // The distant backdrop is static for a camera position. Reuse pixels, never physics.
        const key = `${this.width}:${this.height}:${this.view.x}:${this.view.y}`;
        if (this.backgroundKey !== key) {
            this.backgroundCanvas.width = Math.max(1, Math.ceil(this.width));
            this.backgroundCanvas.height = Math.max(1, Math.ceil(this.height));
            const target = this.backgroundCanvas.getContext('2d');
            const original = this.ctx;
            try {
                this.ctx = target;
                this.paintBackground(time);
                this.backgroundKey = key;
            }
            finally {
                this.ctx = original;
            }
        }
        this.ctx.drawImage(this.backgroundCanvas, 0, 0, this.width, this.height);
    }
    paintBackground(time) {
        const c = this.ctx, W = this.width, H = this.height;
        c.fillStyle = '#080f1b';
        c.fillRect(0, 0, W, H);
        const haze = c.createRadialGradient(W * .62, H * .45, 20, W * .62, H * .45, W * .7);
        haze.addColorStop(0, '#203344');
        haze.addColorStop(.42, '#121e31');
        haze.addColorStop(1, '#080e19');
        c.fillStyle = haze;
        c.fillRect(0, 0, W, H);
        const violet = c.createRadialGradient(W * .28, H * .7, 0, W * .28, H * .7, W * .48);
        violet.addColorStop(0, '#42324928');
        violet.addColorStop(1, '#42324900');
        c.fillStyle = violet;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 620; i++) {
            const par = .025 + (0, math_1.hash)(i + 73) * .03;
            const x = (((0, math_1.hash)(i * 7 + 1) * W - this.view.x * par) % W + W) % W, y = (((0, math_1.hash)(i * 13 + 2) * H - this.view.y * par) % H + H) % H;
            const b = .15 + (0, math_1.hash)(i + 600) * .55;
            c.fillStyle = `rgba(185,211,228,${b})`;
            const sz = (0, math_1.hash)(i + 190) > .987 ? 1.7 : .5 + (0, math_1.hash)(i + 811) * .55;
            c.fillRect(x, y, sz, sz);
            if (sz > 1.6) {
                c.fillStyle = '#b2d3e321';
                c.fillRect(x - 3, y, 7, .7);
                c.fillRect(x, y - 3, .7, 7);
            }
        }
        // Atmospheric, non-collidable distant world; gameplay terrain is separately simulated.
        const px = W * .7 - this.view.x * .012, py = H * .1 - this.view.y * .012, r = Math.min(220, W * .16);
        c.save();
        c.translate(px, py);
        c.rotate(-.28);
        c.strokeStyle = '#9aabb519';
        c.lineWidth = 13;
        c.beginPath();
        c.ellipse(0, 0, r * 1.8, r * .31, 0, 0, math_1.TAU);
        c.stroke();
        const planet = c.createRadialGradient(-r * .45, -r * .4, 0, 0, 0, r);
        planet.addColorStop(0, '#273a49');
        planet.addColorStop(.45, '#172736');
        planet.addColorStop(.83, '#0b1522');
        planet.addColorStop(1, '#070e18');
        c.fillStyle = planet;
        c.beginPath();
        c.arc(0, 0, r, 0, math_1.TAU);
        c.fill();
        c.strokeStyle = '#80929f13';
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = '#aec0c118';
        c.lineWidth = 7;
        c.beginPath();
        c.ellipse(0, 0, r * 1.8, r * .31, 0, 0, Math.PI);
        c.stroke();
        c.restore();
    }
    reset() { this.firmament?.invalidate(); this.cache.clear(); this.contactVisuals.clear(); this.fogKey = ''; this.backgroundKey = ''; this.lastFog = -1; this.lastFogTick = -1; this.lastRenderTime = 0; }
    sensorPolygon(w, s) {
        const range = s.cap.sensors * (0, observation_2.sensorFactor)(w, s), angles = [];
        const blockers = w.terrain.filter(t => t.kind === 'asteroid' && (0, math_1.dist)(s, t) <= range + t.radius);
        for (let i = 0; i < 80; i++)
            angles.push(i / 80 * math_1.TAU);
        for (const t of blockers) {
            if (t.kind !== 'asteroid')
                continue;
            const d = (0, math_1.dist)(s, t);
            if (d > range + t.radius || d < t.radius)
                continue;
            const a = Math.atan2(t.y - s.y, t.x - s.x), spread = Math.asin(Math.min(.99, t.radius * .93 / d));
            for (const edge of [a - spread, a + spread])
                angles.push(edge - .002, edge, edge + .002);
        }
        for (let i = 0; i < angles.length; i++)
            angles[i] = (angles[i] % math_1.TAU + math_1.TAU) % math_1.TAU;
        angles.sort((a, b) => a - b);
        return angles.map(a => {
            const end = { x: s.x + Math.cos(a) * range, y: s.y + Math.sin(a) * range };
            let scale = 1;
            for (const t of blockers) {
                if (t.kind !== 'asteroid')
                    continue;
                const v = (0, math_1.segmentCircle)(s, end, t, t.radius * .93);
                if (v !== null)
                    scale = Math.min(scale, v);
            }
            return { x: s.x + (end.x - s.x) * scale, y: s.y + (end.y - s.y) * scale };
        });
    }
    sensorFog(w, time) {
        if ((0, observation_2.fullView)(w) || this.view.sensorWash === false)
            return;
        const scale = .35, W = Math.ceil(this.width * scale), H = Math.ceil(this.height * scale);
        const signature = `${Math.round(this.view.x / 3)}:${Math.round(this.view.y / 3)}:${this.view.zoom.toFixed(3)}:${W}:${H}`;
        if (w.tick !== this.lastFogTick && time - this.lastFog > .16 || signature !== this.fogKey) {
            this.lastFog = time;
            this.lastFogTick = w.tick;
            this.fogKey = signature;
            if (this.fogCanvas.width !== W)
                this.fogCanvas.width = W;
            if (this.fogCanvas.height !== H)
                this.fogCanvas.height = H;
            const c = this.fogCanvas.getContext('2d');
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, W, H);
            c.fillStyle = 'rgba(2,7,17,.63)';
            c.fillRect(0, 0, W, H);
            c.globalCompositeOperation = 'destination-out';
            for (const s of w.ships) {
                if (!(s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) || !s.parts.length || s.cap.sensors < 1)
                    continue;
                const p = this.toScreen(s.x, s.y), r = s.cap.sensors * (0, observation_2.sensorFactor)(w, s) * this.view.zoom;
                if (p.x + r < 0 || p.y + r < 0 || p.x - r > this.width || p.y - r > this.height)
                    continue;
                c.save();
                c.beginPath();
                this.sensorPolygon(w, s).forEach((v, i) => { const q = this.toScreen(v.x, v.y); if (i)
                    c.lineTo(q.x * scale, q.y * scale);
                else
                    c.moveTo(q.x * scale, q.y * scale); });
                c.closePath();
                c.clip();
                const g = c.createRadialGradient(p.x * scale, p.y * scale, r * .67 * scale, p.x * scale, p.y * scale, r * scale);
                g.addColorStop(0, 'rgba(0,0,0,1)');
                g.addColorStop(.7, 'rgba(0,0,0,.8)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = g;
                const x = Math.max(0, (p.x - r) * scale), y = Math.max(0, (p.y - r) * scale), right = Math.min(W, (p.x + r) * scale), bottom = Math.min(H, (p.y + r) * scale);
                if (right > x && bottom > y)
                    c.fillRect(x, y, right - x, bottom - y);
                c.restore();
            }
        }
        this.ctx.save();
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.drawImage(this.fogCanvas, 0, 0, this.width, this.height);
        this.ctx.restore();
    }
    drawContacts(w, time, z) {
        const c = this.ctx, dt = (0, math_1.clamp)(time - this.lastRenderTime, 0, .1);
        // Iterate remembered REPORTS, not enemy bodies. Unseen death/motion must not erase memory.
        for (const t of w.contacts[0].values()) {
            const d = (0, contact_model_1.contactDisplay)(t, w.time);
            if (d.expiry <= 0)
                continue;
            let v = this.contactVisuals.get(t.id);
            if (!v) {
                v = { seen: -1, born: time, x: t.x, y: t.y, angle: t.bearing, mix: 0, radius: t.radius, hull: [], shields: [], flashes: [] };
                this.contactVisuals.set(t.id, v);
            }
            if (t.seen !== v.seen) {
                v.seen = t.seen;
                if (t.snapshot && t.quality > .34) {
                    const snap = t.snapshot;
                    if (!v.image || v.revision !== t.revision) {
                        const r = Math.ceil(snap.radius + 6), image = document.createElement('canvas'), pixels = Math.min(768, Math.ceil(r * 2));
                        image.width = image.height = pixels;
                        const ctx = image.getContext('2d');
                        ctx.translate(pixels / 2, pixels / 2);
                        ctx.scale(pixels / (r * 2), pixels / (r * 2));
                        // Only geometry copied into this report is used, never a live enemy body.
                        if (snap.organic)
                            (0, organic_renderer_1.tissue)(ctx, snap.tiles);
                        else
                            for (const p of snap.tiles) {
                                ctx.fillStyle = p.kind === 'armor' ? (t.neutral ? '#879597' : t.hull !== 'unknown' && content_1.HULLS[t.hull]?.shape ? '#b8a375' : '#897363') : p.kind === 'structure' ? (t.neutral ? '#394749' : '#403831') : content_1.PARTS[p.kind].color;
                                ctx.globalAlpha = .4 + p.health * .6;
                                const poly = (0, tiles_1.tilePolygon)(p);
                                ctx.beginPath();
                                poly.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
                                ctx.closePath();
                                ctx.fill();
                                ctx.strokeStyle = '#19222bbb';
                                ctx.lineWidth = Math.max(.5, Math.min(p.width, p.height) * .025);
                                ctx.stroke();
                            }
                        ctx.globalAlpha = 1;
                        v.image = image;
                        v.radius = r;
                        v.hull = snap.hull.map(p => ({ ...p }));
                        v.revision = t.revision;
                    }
                    v.shields = snap.shields.slice();
                    v.flashes = [];
                    v.shieldRadius = snap.shieldRadius;
                }
            }
            const blend = 1 - Math.exp(-dt * 10);
            v.x += (t.x - v.x) * blend;
            v.y += (t.y - v.y) * blend;
            v.angle += (0, math_1.normAngle)(t.bearing - v.angle) * blend;
            v.mix += (d.body - v.mix) * (1 - Math.exp(-dt * 5));
            const acquisition = (0, contact_model_1.smooth)(0, .65, time - v.born);
            const x = v.x * (1 - d.stale) + t.x * d.stale, y = v.y * (1 - d.stale) + t.y * d.stale;
            const screen = this.toScreen(x, y), radius = (v.radius + d.uncertainty) * z;
            if (screen.x + radius < 0 || screen.y + radius < 0 || screen.x - radius > this.width || screen.y - radius > this.height)
                continue;
            if (t.snapshot && t.quality > .65 && d.age <= .5)
                this.firmament?.crest(c, t.id, x, y, v.radius, z, acquisition * v.mix * (1 - d.stale));
            c.save();
            c.translate(x, y);
            c.rotate(v.angle);
            if (v.image) {
                c.globalAlpha = acquisition * d.expiry * v.mix * (1 - d.stale * .85);
                c.drawImage(v.image, -v.radius, -v.radius, v.radius * 2, v.radius * 2);
            }
            if (t.snapshot?.organic && d.age < .65) {
                c.globalAlpha = acquisition * d.expiry * v.mix;
                (0, organic_renderer_1.pulse)(c, t.snapshot.tiles, w.time, !!t.snapshot.pulse, 1 - d.stale);
            }
            if (d.stale < 1) {
                for (let i = 0; i < 4; i++) {
                    if ((v.shields[i] || 0) < .01)
                        continue;
                    c.globalAlpha = acquisition * d.expiry * v.mix * (1 - d.stale);
                    c.strokeStyle = `rgba(236,162,123,${.12 + v.shields[i] * .15 + (v.flashes[i] || 0) * .6})`;
                    c.lineWidth = ((v.flashes[i] || 0) > .1 ? 2.5 : 1) / z;
                    c.beginPath();
                    c.arc(0, 0, (v.shieldRadius || v.radius * 1.08), i * Math.PI / 2 - Math.PI / 4 + .03, i * Math.PI / 2 + Math.PI / 4 - .03);
                    c.stroke();
                }
            }
            if (d.stale > .05 && v.hull.length) {
                c.globalAlpha = d.expiry * d.stale * .52;
                c.strokeStyle = '#c5a18d';
                c.lineWidth = 1 / z;
                c.setLineDash([3 / z, 5 / z]);
                c.beginPath();
                v.hull.forEach((p, i) => { if (i)
                    c.lineTo(p.x, p.y);
                else
                    c.moveTo(p.x, p.y); });
                c.closePath();
                c.stroke();
                c.setLineDash([]);
            }
            c.restore();
            c.save();
            c.globalAlpha = d.expiry * acquisition;
            const icon = 1 - v.mix * (1 - d.stale * .65);
            c.strokeStyle = t.neutral ? '#a6c3ba' : d.stale > .5 ? '#bb9a87' : RED;
            c.lineWidth = 1 / z;
            if (icon > .02) {
                c.globalAlpha *= icon;
                this.contactIcon(c, { ...t, x, y }, z);
                c.globalAlpha = d.expiry * acquisition;
            }
            if (d.stale > .05 || t.quality < .55) {
                c.globalAlpha *= .2 + d.stale * .45;
                c.setLineDash([3 / z, 5 / z]);
                c.beginPath();
                c.arc(t.x, t.y, t.radius + d.uncertainty, 0, math_1.TAU);
                c.stroke();
                if (d.age > .5) {
                    c.beginPath();
                    c.moveTo(t.x, t.y);
                    c.lineTo(d.forecast.x, d.forecast.y);
                    c.stroke();
                }
                c.setLineDash([]);
                c.globalAlpha = d.expiry * acquisition;
            }
            const priority = this.view.hover === t.id || this.view.selected.size <= 3 && w.ships.some(s => this.view.selected.has(s.id) && s.aim === t.id);
            if (z > .65 || t.radius * z > 43 || priority) {
                c.font = `${9 / z}px ui-monospace,monospace`;
                c.textAlign = 'center';
                c.fillStyle = t.neutral ? '#a6c3ba' : d.stale > .5 ? '#b39b90' : RED;
                c.fillText(t.neutral && t.quality > .34 ? `${t.name.toUpperCase()} · NEUTRAL` : d.age > .5 ? `${t.name.toUpperCase()} · ${d.label}` : t.quality > .65 ? t.name.toUpperCase() : `${d.label} · ${Math.round(d.confidence * 100)}%`, x, y + v.radius + 18 / z);
            }
            c.restore();
        }
        for (const [id] of this.contactVisuals)
            if (!w.contacts[0].has(id))
                this.contactVisuals.delete(id);
    }
    render(w, time) {
        if (!this.resize())
            return;
        this.drawnShips = 0;
        if (this.firmament?.guardianRoot)
            this.firmament.markedId = (0, observation_1.trackForRoot)(w.contacts[0].values(), this.firmament.guardianRoot, w.time)?.id;
        const c = this.ctx;
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.setLineDash([]);
        if (this.firmament)
            this.firmament.draw(c, this.backgroundCanvas, this.width, this.height, this.view, w.time);
        else
            this.background(time);
        const z = this.view.zoom;
        c.save();
        c.translate(this.width / 2, this.height / 2);
        c.scale(z, z);
        c.translate(-this.view.x, -this.view.y);
        const left = this.view.x - this.width / 2 / z, right = this.view.x + this.width / 2 / z, top = this.view.y - this.height / 2 / z, bottom = this.view.y + this.height / 2 / z;
        const grid = Math.pow(10, Math.floor(Math.log10(150 / z)));
        c.strokeStyle = '#98bfce0b';
        c.lineWidth = 1 / z;
        c.beginPath();
        for (let x = Math.floor(left / grid) * grid; x < right; x += grid) {
            c.moveTo(x, top);
            c.lineTo(x, bottom);
        }
        for (let y = Math.floor(top / grid) * grid; y < bottom; y += grid) {
            c.moveTo(left, y);
            c.lineTo(right, y);
        }
        c.stroke();
        for (const t of w.terrain) {
            if (t.kind === 'nebula') {
                const g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.radius);
                g.addColorStop(0, '#83639732');
                g.addColorStop(.5, '#8065a91e');
                g.addColorStop(1, '#83639700');
                c.fillStyle = g;
                c.beginPath();
                c.arc(t.x, t.y, t.radius, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#b89cdd25';
                c.setLineDash([8 / z, 16 / z]);
                c.lineWidth = 1 / z;
                c.stroke();
                c.setLineDash([]);
                if (z > .22) {
                    c.font = `${9 / z}px ui-monospace,monospace`;
                    c.fillStyle = '#b89dcf75';
                    c.textAlign = 'center';
                    c.fillText('SENSOR INTERFERENCE', t.x, t.y + t.radius * .6);
                }
            }
            else {
                if ((t.hp ?? 1) <= 0)
                    continue;
                c.save();
                // Cull offscreen rocks before creating gradients. Dense outskirts need not tax close combat.
                const screen = { x: (t.x - this.view.x) * z + this.width / 2, y: (t.y - this.view.y) * z + this.height / 2 };
                if (screen.x + t.radius * z < 0 || screen.x - t.radius * z > this.width || screen.y + t.radius * z < 0 || screen.y - t.radius * z > this.height) {
                    c.restore();
                    continue;
                }
                c.translate(t.x, t.y);
                c.rotate(t.angle || 0);
                const g = c.createRadialGradient(-t.radius * .4, -t.radius * .5, 0, 0, 0, t.radius);
                g.addColorStop(0, this.firmament?.sky.stone ?? '#495059');
                g.addColorStop(1, '#171e29');
                c.fillStyle = g;
                c.strokeStyle = '#87918e55';
                c.lineWidth = 1 / z;
                c.beginPath();
                for (let i = 0; i < 12; i++) {
                    const a = i / 12 * math_1.TAU, r = t.radius * (.88 + (0, math_1.hash)(t.seed + i) * .12);
                    if (!i)
                        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                    else
                        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                }
                c.closePath();
                c.fill();
                c.stroke();
                for (let i = 0; i < 7; i++) {
                    const px = ((0, math_1.hash)(i + t.seed + 4) - .5) * t.radius * 1.15, py = ((0, math_1.hash)(i + t.seed + 9) - .5) * t.radius * 1.1, r = t.radius * (.04 + (0, math_1.hash)(i + t.seed + 33) * .1);
                    c.fillStyle = '#101b266b';
                    c.beginPath();
                    c.ellipse(px, py, r, r * .7, .2, 0, math_1.TAU);
                    c.fill();
                }
                (0, outskirts_1.drawFissures)(c, t, z);
                c.restore();
            }
        }
        this.sensorFog(w, time);
        (0, outskirts_1.drawDrift)(c, w, z, left, top, right, bottom);
        if (w.chart) {
            c.save();
            for (const st of w.chart.structures) {
                if (st.x + st.radius < left || st.x - st.radius > right || st.y + st.radius < top || st.y - st.radius > bottom)
                    continue;
                c.save();
                c.translate(st.x, st.y);
                c.rotate(st.angle);
                c.beginPath();
                for (const wall of st.walls)
                    c.rect(wall.x - wall.width / 2, wall.y - wall.height / 2, wall.width, wall.height);
                c.fillStyle = '#76909725';
                c.fill();
                c.strokeStyle = '#829ba333';
                c.lineWidth = .65 / z;
                c.stroke();
                c.restore();
            }
            c.font = `${10 / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.fillStyle = '#a7b6b47a';
            for (const label of w.chart.labels)
                c.fillText(label.text, label.point.x, label.point.y);
            // Traffic beacons mark the navigable centerline, not an invisible collision boundary.
            c.strokeStyle = '#9fbba321';
            c.lineWidth = 1 / z;
            c.setLineDash([4 / z, 18 / z]);
            for (const n of w.chart.nodes) {
                c.beginPath();
                c.arc(n.x, n.y, 45, 0, math_1.TAU);
                c.stroke();
            }
            c.restore();
        }
        if (w.objective) {
            const o = w.objective;
            c.save();
            c.strokeStyle = o.outcome === 'failure' ? '#ee9b82' : '#d9c28a';
            c.fillStyle = '#d9c28a08';
            c.lineWidth = 1.4 / z;
            c.setLineDash([10 / z, 8 / z]);
            c.beginPath();
            c.arc(o.point.x, o.point.y, o.radius, 0, math_1.TAU);
            c.fill();
            c.stroke();
            c.setLineDash([]);
            c.fillStyle = '#ecd7a6';
            c.font = `${10 / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.fillText(o.kind === 'rendezvous' ? o.beacon ?? 'CONVOY BEACON' : o.kind === 'extract' ? 'EXTRACTION BEACON' : o.kind === 'survival' ? 'LASTLIGHT CORE' : o.kind === 'reactor' ? 'CONTAINMENT CORE' : 'CONTROL RELAY', o.point.x, o.point.y - o.radius - 18 / z);
            c.beginPath();
            c.moveTo(o.point.x - 12 / z, o.point.y);
            c.lineTo(o.point.x + 12 / z, o.point.y);
            c.moveTo(o.point.x, o.point.y - 12 / z);
            c.lineTo(o.point.x, o.point.y + 12 / z);
            c.stroke();
            c.restore();
        }
        // Desired motion still belongs to the previous tick until the captain replans.
        if (!w.paused && (this.view.traces || this.view.selected.size)) {
            for (const s of w.ships) {
                if (s.team !== 0 || !this.view.selected.has(s.id) && !this.view.traces)
                    continue;
                if (!s.parts.length)
                    continue;
                c.lineWidth = 1 / z;
                c.setLineDash([4 / z, 6 / z]);
                c.strokeStyle = this.view.selected.has(s.id) ? '#d5b27880' : '#75adbc25';
                c.beginPath();
                c.moveTo(s.x, s.y);
                c.lineTo(s.desired.x, s.desired.y);
                c.stroke();
                c.setLineDash([]);
                c.strokeStyle = '#d5b27877';
                c.beginPath();
                c.arc(s.desired.x, s.desired.y, 6 / z, 0, math_1.TAU);
                c.stroke();
                if (s.pushPlan && this.view.selected.has(s.id)) {
                    const plan = s.pushPlan, report = (0, observation_1.contactsForShip)(w, s).find(t => t.id === plan.wreck && w.time - t.seen < 1);
                    if (report) {
                        c.save();
                        c.lineWidth = 1.5 / z;
                        c.strokeStyle = '#dfc28999';
                        c.setLineDash([10 / z, 8 / z]);
                        c.beginPath();
                        c.moveTo(report.x, report.y);
                        c.lineTo(plan.goal.x, plan.goal.y);
                        c.stroke();
                        c.setLineDash([]);
                        c.beginPath();
                        c.arc(plan.goal.x, plan.goal.y, 8 / z, 0, math_1.TAU);
                        c.stroke();
                        c.font = `${10 / z}px ui-monospace,monospace`;
                        c.fillStyle = '#dec48f';
                        c.textAlign = 'left';
                        c.fillText(`${plan.phase.toUpperCase()} · ${Math.round(plan.plannedSpeed || 0)} m/s release`, report.x + 20 / z, report.y - (report.radius || 50) - 20 / z);
                        c.restore();
                    }
                }
                if (s.assault && this.view.selected.has(s.id)) {
                    const a = s.assault, contact = (0, observation_1.contactsForShip)(w, s).find(t => t.id === a.target && w.time - t.seen < 2);
                    if (contact) {
                        c.save();
                        c.strokeStyle = '#77cedb99';
                        c.lineWidth = 1.5 / z;
                        c.setLineDash([8 / z, 5 / z]);
                        c.beginPath();
                        a.path.forEach((p, i) => { const q = (0, assault_navigation_1.toObservedWorld)(p, contact); if (i)
                            c.lineTo(q.x, q.y);
                        else
                            c.moveTo(q.x, q.y); });
                        c.stroke();
                        const q = (0, assault_navigation_1.toObservedWorld)(a.aim, contact);
                        c.setLineDash([]);
                        c.strokeStyle = '#e2b672';
                        c.beginPath();
                        c.arc(q.x, q.y, 9 / z, 0, math_1.TAU);
                        c.stroke();
                        c.restore();
                    }
                }
            }
        }
        if (this.view.internals && this.view.selected.size === 1) {
            const s = w.ships.find(s => this.view.selected.has(s.id));
            if (s) {
                c.strokeStyle = '#719dab33';
                c.lineWidth = 1 / z;
                c.setLineDash([7 / z, 8 / z]);
                c.beginPath();
                c.arc(s.x, s.y, (0, simulation_1.weaponRange)(s), 0, math_1.TAU);
                c.stroke();
                c.strokeStyle = '#a798cb30';
                c.beginPath();
                c.arc(s.x, s.y, s.cap.sensors, 0, math_1.TAU);
                c.stroke();
                c.setLineDash([]);
                for (const side of [-1, 1]) {
                    const guns = s.parts.filter(p => p.hp > 0 && p.primary && (0, content_1.isWeapon)(p.kind) && Math.sign(p.mountHeading || 0) === side);
                    if (!guns.length || s.initial.batteryLayout !== 'broadside')
                        continue;
                    const gun = guns[0], r = (0, fire_control_1.mountStats)(gun).range, heading = s.angle + (gun.mountHeading || 0), arc = (0, fire_control_1.mountStats)(gun).arc;
                    c.strokeStyle = '#d9b88448';
                    c.beginPath();
                    c.moveTo(s.x, s.y);
                    c.arc(s.x, s.y, r, heading - arc, heading + arc);
                    c.closePath();
                    c.stroke();
                }
            }
        }
        for (const s of w.ships) {
            if (!s.parts.length || (s.team !== 0 || s.neutral) && !(0, observation_2.fullView)(w) || s.x + s.radius < left || s.x - s.radius > right || s.y + s.radius < top || s.y - s.radius > bottom)
                continue;
            this.drawVessel(c, s, z, this.view.internals && (s.team === 0 || (0, observation_2.fullView)(w)), this.view.selected.has(s.id), time, w.tick);
            // A small pair of gold chevrons follows only the craft actually
            // receiving Scramble. The carrier can lose its link mid-burn.
            if (this.firmament && s.team === 0 && s.sortie && (0, carriers_1.wingReload)(w, s) > 1) {
                c.save();
                c.translate(s.x, s.y);
                c.rotate(s.angle);
                c.scale(1 / z, 1 / z);
                c.translate(-Math.max(7, s.radius * z), 0);
                c.strokeStyle = '#ffcf78';
                c.lineWidth = 1.7;
                c.beginPath();
                c.moveTo(-5, -4);
                c.lineTo(0, 0);
                c.lineTo(-5, 4);
                c.moveTo(-10, -4);
                c.lineTo(-5, 0);
                c.lineTo(-10, 4);
                c.stroke();
                c.restore();
            }
            for (const part of s.staticParts?.modules || s.parts)
                if (part.hp > 0 && part.fireWarmup && w.time - part.fireWarmup.lastValid < .09) {
                    const p = (0, math_1.rotate)(part.x, part.y, s.angle), fraction = (0, math_1.clamp)(part.fireWarmup.progress / ((0, content_1.isWeapon)(part.kind) ? content_1.WEAPONS[part.kind].windup || 1 : 1), 0, 1);
                    c.save();
                    c.strokeStyle = (0, content_1.isWeapon)(part.kind) ? content_1.WEAPONS[part.kind].color : '#c6f1ff';
                    c.lineWidth = 1.5 / z;
                    c.beginPath();
                    c.arc(s.x + p.x, s.y + p.y, Math.max(4 / z, (s.cellSize || 7) * .7), -Math.PI / 2, -Math.PI / 2 + math_1.TAU * fraction);
                    c.stroke();
                    c.restore();
                }
        }
        if (!(0, observation_2.fullView)(w))
            this.drawContacts(w, time, z);
        // Use the latest reported ganglion, never the live geometry underneath it.
        const marked = this.firmament?.markedId;
        const track = marked && w.contacts[0].get(marked);
        if (track && track.quality > .65 && w.time - track.seen <= .5) {
            const brain = track.snapshot?.tiles.find(p => p.kind === 'brain');
            if (brain) {
                const p = (0, assault_navigation_1.toObservedWorld)(brain, track);
                c.save();
                c.translate(p.x, p.y);
                c.scale(1 / z, 1 / z);
                const r = this.view.reducedMotion ? 11 : 10 + Math.sin(time * 4) * 1.8;
                c.strokeStyle = '#2a0d25';
                c.lineWidth = 4;
                c.beginPath();
                c.moveTo(0, -r);
                c.lineTo(r, 0);
                c.lineTo(0, r);
                c.lineTo(-r, 0);
                c.closePath();
                c.stroke();
                c.strokeStyle = '#ffdaee';
                c.lineWidth = 1.6;
                c.stroke();
                c.fillStyle = '#ff93cd';
                c.fillRect(-2, -2, 4, 4);
                c.restore();
            }
        }
        let extraSalvos = 0;
        for (const p of w.projectiles) {
            if (p.x < left || p.x > right || p.y < top || p.y > bottom)
                continue;
            if (!(0, observation_2.fullView)(w) && p.team !== 0 && !w.ships.some(s => (s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) && (0, math_1.dist)(s, p) < s.cap.sensors * (0, observation_2.sensorFactor)(w, s) * (0, observation_2.sensorFactor)(w, p) && !(0, observation_2.obscured)(w, s, p)))
                continue;
            if (p.salvo) {
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.scale(1 / z, 1 / z);
                const length = Math.min(94, 24 + Math.hypot(p.vx, p.vy) * z * .04);
                if (this.firmament && !this.view.reducedMotion && extraSalvos++ < 12) {
                    c.strokeStyle = '#ffb05f95';
                    c.lineWidth = 1;
                    c.beginPath();
                    for (const side of [-1, 1]) {
                        c.moveTo(-3, side * 2);
                        c.quadraticCurveTo(-13, side * 8, -length * .85, side * 4);
                    }
                    c.stroke();
                }
                const flare = c.createLinearGradient(-length, 0, 0, 0);
                const pulse = content_1.WEAPONS[p.kind].damageType === 'energy';
                flare.addColorStop(0, pulse ? '#55efff00' : '#ff904400');
                flare.addColorStop(.7, pulse ? '#63f6ffe0' : '#ff9e42a8');
                flare.addColorStop(1, pulse ? '#dcffff' : '#fff3cb');
                c.fillStyle = flare;
                c.beginPath();
                c.moveTo(-length, 0);
                c.lineTo(-4, -3);
                c.lineTo(3, 0);
                c.lineTo(-4, 3);
                c.fill();
                c.fillStyle = '#fffce8';
                c.fillRect(-11, -1, 14, 2);
                c.restore();
            }
            else if ((0, content_1.isGuided)(p.kind)) {
                c.strokeStyle = p.team === 0 ? (content_1.WEAPONS[p.kind].pattern ? content_1.WEAPONS[p.kind].color : '#e2c38a70') : '#e68b6c90';
                c.lineWidth = 1.4 / z;
                c.beginPath();
                p.trail.forEach((t, i) => {
                    if (!i)
                        c.moveTo(t.x, t.y);
                    else
                        c.lineTo(t.x, t.y);
                });
                c.lineTo(p.x, p.y);
                c.stroke();
                c.fillStyle = p.team === 0 ? '#fff1c9' : '#ffd4b5';
                c.beginPath();
                c.arc(p.x, p.y, (p.kind === 'torpedo' ? 3.5 : 2) / z, 0, math_1.TAU);
                c.fill();
            }
            else if (content_1.WEAPONS[p.kind].splashShare) {
                const r = (2.8 + Math.min(2, Math.sqrt(p.caliber || 1))) / z;
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.fillStyle = content_1.WEAPONS[p.kind].color;
                c.beginPath();
                c.moveTo(-r * 5, 0);
                c.lineTo(0, -r * .72);
                c.lineTo(r, 0);
                c.lineTo(0, r * .72);
                c.fill();
                c.fillStyle = '#fff5d6';
                c.fillRect(-r * .6, -r * .35, r, r * .7);
                c.restore();
            }
            else if (content_1.WEAPONS[p.kind].pattern && content_1.WEAPONS[p.kind].shieldDisruption) {
                // A short fork of light makes suppression fire legible beside long kinetic tracers.
                c.save();
                c.translate(p.x, p.y);
                c.rotate(Math.atan2(p.vy, p.vx));
                c.scale(1 / z, 1 / z);
                c.strokeStyle = content_1.WEAPONS[p.kind].color;
                c.lineWidth = 1.6;
                c.beginPath();
                c.moveTo(-14, 0);
                c.lineTo(-8, -2);
                c.lineTo(-6, 1.5);
                c.lineTo(0, 0);
                c.stroke();
                c.fillStyle = '#eef5ff';
                c.fillRect(-1, -1, 2, 2);
                c.restore();
            }
            else if (p.kind === 'bomb') {
                const r = (2.3 + Math.min(2, Math.sqrt(p.caliber || 1)) * .5) / z;
                c.fillStyle = '#ffb471';
                c.beginPath();
                c.arc(p.x, p.y, r, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#fff1c5';
                c.lineWidth = .7 / z;
                c.stroke();
            }
            else if (p.kind === 'plasma' || p.kind === 'ion') {
                const r = (2.2 + Math.sqrt(p.caliber || 1) * .8) / z;
                c.fillStyle = '#bf82ff38';
                c.beginPath();
                c.arc(p.x, p.y, r * 2, 0, math_1.TAU);
                c.fill();
                c.fillStyle = content_1.WEAPONS[p.kind].color;
                c.beginPath();
                c.arc(p.x, p.y, r * .55, 0, math_1.TAU);
                c.fill();
                c.fillStyle = '#f1e3ff';
                c.fillRect(p.x - 1 / z, p.y - 1 / z, 2 / z, 2 / z);
            }
            else {
                const v = (0, math_1.rotate)((9 + Math.sqrt(p.caliber || 1) * 6) / z, 0, Math.atan2(p.vy, p.vx));
                c.lineWidth = (1 + Math.min(2.4, Math.sqrt(p.caliber || 1) * .35)) / z;
                c.strokeStyle = p.team === 0 ? content_1.WEAPONS[p.kind].color : '#ffad7e';
                c.beginPath();
                c.moveTo(p.x - v.x, p.y - v.y);
                c.lineTo(p.x, p.y);
                c.stroke();
                c.fillStyle = '#edfaff';
                c.fillRect(p.x - 1 / z, p.y - 1 / z, 2 / z, 2 / z);
            }
        }
        let sprays = 0;
        for (const e of w.effects) {
            if (e.x + e.size < left || e.x - e.size > right || e.y + e.size < top || e.y - e.size > bottom)
                continue;
            if (!(0, observation_2.fullView)(w) && !w.ships.some(s => (s.team === 0 && !s.neutral || w.visibility === 'civic' && s.neutral && s.cap.comms > 100) && (0, math_1.dist)(s, e) < Math.max(s.cap.sensors, 180) * (0, observation_2.sensorFactor)(w, s) * (0, observation_2.sensorFactor)(w, e) && !(0, observation_2.obscured)(w, s, e)))
                continue;
            const a = (0, math_1.clamp)(e.life / e.maxLife, 0, 1);
            c.save();
            c.globalAlpha = a;
            if (e.kind === 'repair' && e.to) {
                c.strokeStyle = '#8af0c1';
                c.lineWidth = 1.7 / z;
                c.setLineDash([7 / z, 4 / z]);
                c.lineDashOffset = -w.time * 22 / z;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.setLineDash([]);
                c.beginPath();
                c.arc(e.to.x, e.to.y, 5 / z, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'grapple' && e.to) {
                c.strokeStyle = '#e6ce91';
                c.lineWidth = 2.2 / z;
                c.shadowColor = '#dcb55c';
                c.shadowBlur = 5;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.shadowBlur = 0;
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(e.to.x, e.to.y, 6 / z, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'bite' && e.to) {
                const dx = e.to.x - e.x, dy = e.to.y - e.y, angle = Math.atan2(dy, dx), reach = Math.hypot(dx, dy), spread = (.12 + .38 * a);
                c.strokeStyle = '#ecedb7';
                c.lineWidth = Math.max(1.5 / z, e.size * .22);
                c.lineCap = 'round';
                for (const side of [-1, 1]) {
                    c.beginPath();
                    c.moveTo(e.x, e.y);
                    c.quadraticCurveTo(e.x + dx * .55 - Math.sin(angle) * reach * spread * side, e.y + dy * .55 + Math.cos(angle) * reach * spread * side, e.to.x, e.to.y);
                    c.stroke();
                }
            }
            else if (e.kind === 'blood') {
                c.fillStyle = '#c483a0';
                c.globalAlpha = a * .7;
                c.beginPath();
                c.ellipse(e.x, e.y, e.size * (1.2 - a * .4), e.size * .55, e.angle || 0, 0, math_1.TAU);
                c.fill();
            }
            else if (e.kind === 'beam' && e.to) {
                c.strokeStyle = e.weapon ? content_1.WEAPONS[e.weapon].color : e.team === 0 ? '#74e4e3' : '#ffb289';
                c.lineWidth = e.size / z;
                c.shadowColor = c.strokeStyle;
                c.shadowBlur = 8;
                c.beginPath();
                c.moveTo(e.x, e.y);
                c.lineTo(e.to.x, e.to.y);
                c.stroke();
                c.shadowBlur = 0;
                c.strokeStyle = '#eefbff';
                c.lineWidth = .6 / z;
                c.stroke();
            }
            else if (e.kind === 'launch' || e.kind === 'ion') {
                c.strokeStyle = e.kind === 'launch' ? '#9ff4db' : '#d3a6ff';
                c.lineWidth = 1.6 / z;
                c.beginPath();
                c.arc(e.x, e.y, e.size * (1.1 - a * .7), 0, math_1.TAU);
                c.stroke();
                if (e.kind === 'launch') {
                    c.beginPath();
                    c.moveTo(e.x, e.y);
                    c.lineTo(e.x + Math.cos(e.angle || 0) * e.size, e.y + Math.sin(e.angle || 0) * e.size);
                    c.stroke();
                }
            }
            else if (e.kind === 'muzzle') {
                c.translate(e.x, e.y);
                c.rotate(e.angle || 0);
                const r = Math.max(2 / z, e.size * a);
                c.fillStyle = '#fff0c4';
                c.beginPath();
                c.moveTo(-r * .2, -r * .22);
                c.lineTo(r, 0);
                c.lineTo(-r * .2, r * .22);
                c.closePath();
                c.fill();
                c.strokeStyle = '#f5bc7a70';
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(0, 0, r * .6, 0, math_1.TAU);
                c.stroke();
            }
            else if (e.kind === 'impact') {
                c.translate(e.x, e.y);
                c.rotate(e.angle || 0);
                const r = e.size * (.25 + (1 - a) * 1.1);
                c.strokeStyle = '#ffbd82';
                c.lineWidth = (1 + a * 3) / z;
                c.beginPath();
                c.ellipse(0, 0, r * .38, r, 0, 0, math_1.TAU);
                c.stroke();
                c.fillStyle = '#fff0c5';
                c.globalAlpha *= Math.max(0, (a - .45) / .55);
                c.beginPath();
                c.ellipse(0, 0, Math.max(2, r * .1), r * .8, 0, 0, math_1.TAU);
                c.fill();
                c.globalAlpha = a;
                c.font = `${10 / z}px ui-monospace,monospace`;
                c.fillStyle = '#ffd3a2';
                c.textAlign = 'center';
                c.rotate(-(e.angle || 0));
            }
            else if (e.kind === 'flak') {
                c.strokeStyle = '#ffde9b';
                c.lineWidth = 1.5 / z;
                c.setLineDash([3 / z, 4 / z]);
                c.beginPath();
                c.arc(e.x, e.y, e.size * (1 - a * .7), 0, math_1.TAU);
                c.stroke();
                c.setLineDash([]);
            }
            else if (e.kind === 'repair') {
                c.strokeStyle = '#91e7b9';
                c.lineWidth = 1.6 / z;
                c.beginPath();
                c.moveTo(e.x - 5 / z, e.y);
                c.lineTo(e.x + 5 / z, e.y);
                c.moveTo(e.x, e.y - 5 / z);
                c.lineTo(e.x, e.y + 5 / z);
                c.stroke();
            }
            else if (e.kind === 'blast' || e.kind === 'breach') {
                const r = e.size * (.2 + (1 - a) * 1.4);
                const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
                g.addColorStop(0, '#fff4d1');
                g.addColorStop(.17, '#ffb067d0');
                g.addColorStop(.48, '#f06b2f80');
                g.addColorStop(1, '#b7492600');
                c.fillStyle = g;
                c.beginPath();
                c.arc(e.x, e.y, r, 0, math_1.TAU);
                c.fill();
                c.strokeStyle = '#c8d9e335';
                c.lineWidth = 1 / z;
                c.beginPath();
                c.arc(e.x, e.y, r * 1.5, 0, math_1.TAU);
                c.stroke();
                if (this.firmament && !this.view.reducedMotion && e.size * z >= 10 && sprays++ < 8)
                    (0, firmament_1.ejecta)(c, e.x, e.y, e.size, a, z);
            }
            else if (e.kind === 'debris') {
                c.translate(e.x, e.y);
                c.rotate((e.angle || 0) + (1 - a) * 2);
                c.fillStyle = '#78828b';
                c.fillRect(-e.size / 2, -e.size / 2, e.size, e.size * .6);
            }
            else {
                c.strokeStyle = '#ffd08e';
                c.lineWidth = 1 / z;
                for (let i = 0; i < 5; i++) {
                    const angle = i * 1.26 + e.x;
                    const r = e.size * (1 - a);
                    c.beginPath();
                    c.moveTo(e.x + Math.cos(angle) * r * .4, e.y + Math.sin(angle) * r * .4);
                    c.lineTo(e.x + Math.cos(angle) * r, e.y + Math.sin(angle) * r);
                    c.stroke();
                }
            }
            c.restore();
        }
        c.restore();
        if (w.paused && !w.ended) {
            const plans = (0, order_preview_1.orderPreviews)(w);
            if (plans.length)
                (0, order_preview_1.drawOrderPreviews)(c, plans, this.view.selected, (x, y) => this.toScreen(x, y), z, this.width, this.height);
        }
        const hero = this.view.hero && w.ships.find(s => s.id === this.view.hero);
        const impacted = !w.ended && w.ships.find(s => this.view.selected.has(s.id) && s.lastImpact && w.time - s.lastImpact.time < .6);
        if (impacted && this.view.reducedMotion !== true) {
            const age = w.time - impacted.lastImpact.time;
            c.strokeStyle = `rgba(241,151,92,${(1 - age / .6) * .42})`;
            c.lineWidth = 5;
            c.strokeRect(2, 2, this.width - 4, this.height - 4);
        }
        const meters = Math.pow(10, Math.floor(Math.log10(120 / z))), pixels = meters * z;
        c.strokeStyle = '#9baebc99';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(this.width / 2 - pixels / 2, 34);
        c.lineTo(this.width / 2 + pixels / 2, 34);
        c.stroke();
        c.fillStyle = '#93a9b9';
        c.textAlign = 'center';
        c.font = '10px ui-monospace,monospace';
        c.fillText(meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, this.width / 2, 27);
        this.lastRenderTime = time;
        this.renderedFrames++;
        if (this.view.drag) {
            const { a, b } = this.view.drag;
            c.fillStyle = '#88d9db0b';
            c.strokeStyle = '#a4dfe399';
            c.lineWidth = 1;
            c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
            c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
        }
        if (this.view.pending && this.view.pending !== 'ram') {
            c.fillStyle = '#e4c489';
            c.font = '11px ui-monospace,monospace';
            c.textAlign = 'center';
            c.fillText(`${this.view.pending.toUpperCase()} · CLICK ${this.view.pending === 'escort' ? 'A FRIENDLY SHIP' : 'DESTINATION / CONTACT'} · ESC TO CANCEL`, this.width / 2, this.height - 138);
        }
    }
    ghost(c, t, time, z) { c.save(); c.globalAlpha = (0, math_1.clamp)(1 - (time - t.seen) / 12, 0, .5); c.strokeStyle = RED; c.setLineDash([2 / z, 4 / z]); c.lineWidth = 1 / z; c.beginPath(); c.arc(t.x, t.y, (t.radius + 20 + (time - t.seen) * 8), 0, math_1.TAU); c.stroke(); c.setLineDash([]); c.font = `${8 / z}px ui-monospace,monospace`; c.fillStyle = RED; c.textAlign = 'center'; c.fillText('LAST CONTACT', t.x, t.y); c.restore(); }
    contactIcon(c, t, z) { c.strokeStyle = t.neutral ? '#a2afb8' : RED; c.lineWidth = 1 / z; c.beginPath(); c.moveTo(t.x, t.y - 7 / z); c.lineTo(t.x + 6 / z, t.y); c.lineTo(t.x, t.y + 7 / z); c.lineTo(t.x - 6 / z, t.y); c.closePath(); c.stroke(); }
    drawVessel(c, s, z, internals, selected, time, tick = Infinity) {
        this.drawnShips++;
        const color = s.neutral ? '#a2afb8' : s.team === 0 ? BLUE : RED;
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.angle);
        const organic = (0, organic_renderer_1.living)(s);
        const marked = !internals && s.id === this.firmament?.markedId;
        const burst = (s.boostUntil ?? 0) > tick, burn = s.driveBurn && s.driveBurn.until > tick ? s.driveBurn.id : undefined;
        // Burn timers select the accent. Actual local thrust determines which jets fire.
        const braking = burn === 'pounce' || burn === 'brake' || burn === 'breach';
        const dodging = burst && !!s.boostSide || burn === 'slide' || burn === 'brake';
        const boosting = (burst && !s.boostSide || braking) && (s.controlForce?.x ?? 0) > .08;
        const reversing = (s.reverseUntil ?? 0) > tick || braking;
        const hot = boosting && burn === 'breach';
        const trails = this.firmament && !this.view.reducedMotion && boosting && s.team === 0;
        const jets = (0, hull_mods_1.rankOf)(s.initial, 'vector'), field = (0, hull_mods_1.rankOf)(s.initial, 'field');
        let plumes = 0;
        if (s.cap.acceleration > 0) {
            for (const p of s.parts) {
                if (p.kind !== 'engine' || p.hp <= 0 || p.supplied < .03)
                    continue;
                const len = (2 + (boosting ? 115 : 28) * p.supplied * (boosting ? 1 : s.throttle) * (1 + .33 * jets)) * Math.sqrt((s.cellSize || math_1.CELL) / math_1.CELL) * (1 + .14 * Math.sin(time * 36 + p.id));
                const g = c.createLinearGradient(p.x, p.y, p.x - len, p.y);
                g.addColorStop(0, boosting ? '#ffffff' : organic ? '#c4e5b3' : s.team === 0 ? '#bdfff0' : '#ffd7a8');
                g.addColorStop(.25, hot ? '#ffab75ed' : organic ? '#a7c39699' : s.team === 0 ? '#5bc9e9cc' : '#eb874dcc');
                g.addColorStop(1, hot ? '#ff702600' : organic ? '#a7c39600' : s.team === 0 ? '#378cba00' : '#d3432400');
                c.fillStyle = g;
                c.beginPath();
                c.moveTo(p.x + 1, p.y - (0, tiles_1.tileHeight)(p) * .35);
                c.lineTo(p.x - len, p.y);
                c.lineTo(p.x + 1, p.y + (0, tiles_1.tileHeight)(p) * .35);
                c.fill();
                if (trails && p.connected && len * z > 7 && plumes++ < 8) {
                    const jet = Math.min(112 / z, len * 1.5), half = (0, tiles_1.tileHeight)(p) * .18;
                    c.strokeStyle = hot ? '#ffbd899c' : '#a2f5ff9c';
                    c.lineWidth = .85 / z;
                    c.beginPath();
                    c.moveTo(p.x, p.y);
                    c.lineTo(p.x - jet * .32, p.y - half);
                    c.lineTo(p.x - jet, p.y);
                    c.lineTo(p.x - jet * .32, p.y + half);
                    c.closePath();
                    c.stroke();
                }
            }
        }
        // A lateral stroke fans out from the flexing edge. Anchor each
        // filament to surviving outer tissue and follow the actual thrust.
        if (organic && s.controlForce && Math.abs(s.controlForce.y) > .08 && s.radius * z > 8) {
            const side = -Math.sign(s.controlForce.y);
            const length = (0, math_1.clamp)(s.radius * z * (burn === 'pounce' ? .65 : .23), 6, 74) / z * Math.abs(s.controlForce.y);
            const rays = s.collisionHull.filter(p => p.y * side > 0);
            c.lineWidth = 1.4 / z;
            for (const edge of rays) {
                const x = edge.x, y = edge.y, tail = y + length * side;
                const g = c.createLinearGradient(x, y, x, tail);
                g.addColorStop(0, '#dcffc9cd');
                g.addColorStop(1, '#6ac29e00');
                c.strokeStyle = g;
                c.beginPath();
                c.moveTo(x, y);
                c.quadraticCurveTo(x + length * .2, y + side * length * .5, x - length * .25, tail);
                c.stroke();
            }
        }
        // Pair the retro plumes with surviving bow material, including split spars.
        // With no actual reverse thrust there is no jet, even during the cooldown.
        if (reversing && s.cap.acceleration > 0 && (s.controlForce?.x ?? 0) < -.08) {
            for (const side of [-1, 1]) {
                let lip;
                for (const p of s.parts)
                    if (p.hp > 0 && p.y * side > 0 &&
                        (!lip || p.x > lip.x || p.x === lip.x && Math.abs(p.y) > Math.abs(lip.y)))
                        lip = p;
                if (!lip)
                    continue;
                const x = lip.x + (0, tiles_1.tileWidth)(lip) * .5, y = lip.y;
                const len = (0, math_1.clamp)(s.radius * z * .85, 26, 93) / z, half = (0, math_1.clamp)((0, tiles_1.tileHeight)(lip) * z * .58, 2, 7) / z;
                const plume = c.createLinearGradient(x, y, x + len, y);
                plume.addColorStop(0, '#f4ffff');
                plume.addColorStop(.22, organic ? '#c4e5b3' : braking ? '#a2d1ff' : '#73efff');
                plume.addColorStop(1, '#3398ff00');
                c.fillStyle = plume;
                c.beginPath();
                c.moveTo(x, y - half);
                c.lineTo(x + len, y + side * len * .12);
                c.lineTo(x, y + half);
                c.closePath();
                c.fill();
            }
        }
        if (!organic && s.team === 0 && s.controlForce && s.cap.acceleration > 0 && (z > .35 || dodging && s.radius * z >= 9)) {
            const force = s.controlForce;
            c.fillStyle = '#9dedf0b0';
            const jet = (x, y, dx, dy, f) => {
                if (f < .08)
                    return;
                const len = 3 + f * 14;
                c.beginPath();
                c.moveTo(x - dy * 2, y + dx * 2);
                c.lineTo(x + dx * len, y + dy * len);
                c.lineTo(x + dy * 2, y - dx * 2);
                c.closePath();
                c.fill();
            };
            if (force.x < -.08 && !reversing) {
                const front = Math.max(...s.collisionHull.map(p => p.x));
                jet(front, 0, 1, 0, -force.x);
            }
            if (Math.abs(force.y) > .08) {
                const sign = Math.sign(force.y), edge = s.collisionHull.reduce((a, b) => sign * b.y < sign * a.y ? b : a, s.collisionHull[0] || { x: 0, y: 0 });
                if (dodging) {
                    const len = (0, math_1.clamp)(s.radius * z * .84, 29, 74) / z;
                    const nozzle = c.createLinearGradient(edge.x, edge.y, edge.x, edge.y - sign * len);
                    nozzle.addColorStop(0, '#f4ffff');
                    nozzle.addColorStop(.25, burn === 'slide' ? '#76f3da' : burn === 'brake' ? '#a2d1ff' : '#70f2ff');
                    nozzle.addColorStop(1, '#3398ff00');
                    c.fillStyle = nozzle;
                    c.beginPath();
                    c.moveTo(edge.x - 5 / z, edge.y);
                    c.lineTo(edge.x, edge.y - sign * len);
                    c.lineTo(edge.x + 5 / z, edge.y);
                    c.closePath();
                    c.fill();
                }
                else
                    jet(edge.x, edge.y, 0, -sign, Math.abs(force.y));
            }
        }
        if (s.radius * z < 9) {
            c.fillStyle = color;
            c.beginPath();
            c.moveTo(7 / z, 0);
            c.lineTo(-4 / z, -3 / z);
            c.lineTo(-2 / z, 0);
            c.lineTo(-4 / z, 3 / z);
            c.closePath();
            c.fill();
        }
        else if (!marked && z > .7 && s.parts.length < 1300) {
            this.parts(c, s, internals);
        }
        else {
            const cacheKey = `${s.id}:${internals ? 1 : 0}`;
            let cache = this.cache.get(cacheKey);
            const visualRevision = s.revision * 2 + Number((s.cap.controlledFraction || 0) > 0);
            const materialRevision = s.materialRevision ?? s.revision, control = Number((s.cap.controlledFraction || 0) > 0);
            // Cosmetic health changes may coalesce; real missing material/control must
            // invalidate immediately. Repair should not repaint an entire hull every tick.
            const cosmeticDue = cache && cache.revision !== visualRevision && (time - cache.refreshed >= .15 || time < cache.refreshed);
            if (!cache || cache.materialRevision !== materialRevision || cache.control !== control || cosmeticDue) {
                const r = Math.ceil(s.radius + 5), image = document.createElement('canvas');
                image.width = image.height = Math.min(768, r * (marked ? 6 : 2));
                const ctx = image.getContext('2d');
                ctx.translate(image.width / 2, image.height / 2);
                ctx.scale(image.width / (r * 2), image.height / (r * 2));
                this.parts(ctx, s, internals);
                if (marked)
                    this.firmament?.enamel(ctx, r);
                cache = { revision: visualRevision, materialRevision, control, refreshed: time, image, radius: r };
                this.cache.set(cacheKey, cache);
                if (this.cache.size > 200)
                    this.cache.delete(this.cache.keys().next().value);
            }
            c.drawImage(cache.image, -cache.radius, -cache.radius, cache.radius * 2, cache.radius * 2);
        }
        if (organic && s.radius * z >= 9) {
            (0, organic_renderer_1.pulse)(c, s.staticParts?.modules || s.parts, time, (s.cap.controlledFraction || 0) > 0, s.regeneration?.active ? 1.8 : 1);
            (0, organic_renderer_1.budding)(c, s, time);
        }
        if (!organic && (s.cellSize || 7) * z > 1.1) {
            c.lineCap = 'round';
            for (const p of s.staticParts?.modules || s.parts) {
                if (p.hp <= 0 || !(0, content_1.isWeapon)(p.kind))
                    continue;
                const a = p.aimHeading ?? p.mountHeading ?? 0, len = (s.cellSize || 7) * (p.primary ? .8 : .45);
                c.strokeStyle = p.connected ? (p.cooldown < .1 ? '#e4ddba' : '#a4c1cb') : '#596572';
                c.lineWidth = Math.max(.6 / z, (s.cellSize || 7) * .13);
                c.beginPath();
                c.moveTo(p.x, p.y);
                c.lineTo(p.x + Math.cos(a) * len, p.y + Math.sin(a) * len);
                c.stroke();
            }
            c.lineCap = 'butt';
        }
        const focus = s.team === 0 && !s.neutral && (selected || this.view.hero === s.id) && s.radius * z >= 9;
        const shieldRadius = s.cap.shieldRadius || s.radius * 1.08;
        if (focus && burn === 'pivot' && s.cap.turn > 0 && Math.abs(s.omega) > .05) {
            // A short arc follows measured yaw even if the ship started counter-rotating.
            const sign = Math.sign(s.omega), r = Math.max(s.radius, shieldRadius) + 9 / z;
            c.save();
            c.scale(1, sign);
            c.rotate(-.23);
            c.strokeStyle = c.fillStyle = '#c8b1ff';
            c.lineWidth = 2 / z;
            c.beginPath();
            c.arc(0, 0, r, -1.05, 0);
            c.stroke();
            c.beginPath();
            c.moveTo(r, 5 / z);
            c.lineTo(r - 4 / z, -3 / z);
            c.lineTo(r + 4 / z, -3 / z);
            c.fill();
            c.restore();
        }
        for (let i = 0; i < 4; i++) {
            const max = s.cap.shieldMax[i];
            if (!max)
                continue;
            const state = (0, voyage_shields_1.shieldFaceState)(s.shields[i], max);
            const angle = i * Math.PI / 2, half = Math.PI / 4 - .035;
            if (state === 'down') {
                if (!focus)
                    continue;
                // Dashed shoulders leave a visible hole even without color.
                c.strokeStyle = '#ff917d';
                c.lineWidth = 2 / z;
                c.setLineDash([4 / z, 3 / z]);
                for (const side of [-1, 1]) {
                    c.beginPath();
                    c.arc(0, 0, shieldRadius, angle + side * .50 - .23, angle + side * .50 + .23);
                    c.stroke();
                }
                c.setLineDash([]);
                continue;
            }
            const ratio = s.shields[i] / max;
            const warning = focus && state === 'low';
            const flash = !this.view.reducedMotion && s.flash[i] > .01;
            c.strokeStyle = warning ? '#ffc067' : flash ? (s.team === 0 ? `rgba(154,237,255,${.5 + s.flash[i] * .5})` : `rgba(255,191,140,${.5 + s.flash[i] * .5})`) : (s.team === 0 ? `rgba(95,177,226,${(focus ? .22 : .07) + ratio * .14})` : `rgba(218,146,112,${.07 + ratio * .12})`);
            c.lineWidth = (flash ? 3 : warning ? 2 : 1) / z;
            c.beginPath();
            c.arc(0, 0, shieldRadius, angle - half, angle + half);
            c.stroke();
            if (warning) {
                // The pointer rotates with the weakened face, outside the impact surface.
                c.save();
                c.rotate(angle);
                c.translate(shieldRadius, 0);
                c.scale(1 / z, 1 / z);
                c.beginPath();
                c.moveTo(4, 0);
                c.lineTo(10, -4);
                c.lineTo(10, 4);
                c.closePath();
                c.fillStyle = '#ffc067';
                c.fill();
                c.restore();
            }
            if (field && s.radius * z > 14) {
                c.lineWidth = 1 / z;
                c.strokeStyle = `rgba(131,236,255,${.15 + ratio * .24 + s.flash[i] * .39})`;
                const span = ratio * .64;
                for (let j = 1; j <= field; j++) {
                    c.beginPath();
                    c.arc(0, 0, Math.max(1, (s.cap.shieldRadius || s.radius * 1.08) - j * 3 / z), angle - span, angle + span);
                    c.stroke();
                }
            }
        }
        c.restore();
        this.firmament?.crest(c, s.id, s.x, s.y, s.radius, z, 1);
        if (selected || this.view.hover === s.id) {
            const r = s.radius + 10 / z;
            c.strokeStyle = selected ? GOLD : color;
            c.lineWidth = 1 / z;
            const b = 10 / z;
            c.beginPath();
            for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                c.moveTo(s.x + dx * r, s.y + dy * (r - b));
                c.lineTo(s.x + dx * r, s.y + dy * r);
                c.lineTo(s.x + dx * (r - b), s.y + dy * r);
            }
            c.stroke();
        }
        if (selected || s.radius * z > 55) {
            c.fillStyle = selected ? GOLD : color;
            c.font = `${(selected ? 10 : 9) / z}px ui-monospace,monospace`;
            c.textAlign = 'center';
            c.globalAlpha = selected ? 1 : .75;
            c.fillText(s.name.toUpperCase(), s.x, s.y + s.radius + 18 / z);
            c.globalAlpha = 1;
            const width = (0, math_1.clamp)(s.radius * z * 1.4, 28, 74) / z;
            c.fillStyle = '#1a2d36';
            c.fillRect(s.x - width / 2, s.y + s.radius + 23 / z, width, 2 / z);
            c.fillStyle = color;
            c.fillRect(s.x - width / 2, s.y + s.radius + 23 / z, width * (0, math_1.clamp)(s.cap.integrity, 0, 1), 2 / z);
        }
    }
    parts(c, s, internals) {
        if ((0, organic_renderer_1.living)(s)) {
            (0, organic_renderer_1.tissue)(c, s.parts, internals);
            return;
        }
        const team = s.team === 0, baseAlpha = c.globalAlpha, u = s.cellSize || math_1.CELL, alien = !!content_1.HULLS[s.hull].shape;
        for (const p of s.parts) {
            if (p.hp <= 0)
                continue;
            const health = p.hp / p.maxHp, w = (0, tiles_1.tileWidth)(p), h = (0, tiles_1.tileHeight)(p), pad = Math.min(w, h) * .05;
            let color = p.kind === 'armor' ? (p.material === 'ceramic' ? '#999793' : p.material === 'ablative' ? '#967b63' : team ? '#74848f' : '#8f7968') : team ? '#30414d' : '#4e4139';
            if (p.kind === 'structure')
                color = team ? '#273944' : '#403930';
            if (alien)
                color = p.kind === 'armor' ? (p.material === 'ceramic' ? '#d4c6a0' : '#b7a06c') : '#454260';
            if (internals || !['armor', 'structure'].includes(p.kind))
                color = content_1.PARTS[p.kind].color;
            c.fillStyle = color;
            c.globalAlpha = baseAlpha * (.4 + health * .6);
            if (p.shape === 'wedge') {
                const poly = (0, tiles_1.tilePolygon)(p);
                c.beginPath();
                poly.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y));
                c.closePath();
                c.fill();
            }
            else if (p.shape === 'truss') {
                c.strokeStyle = color;
                c.lineWidth = Math.max(.8, u * .11);
                c.strokeRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2);
                c.beginPath();
                c.moveTo(p.x - w / 2 + pad, p.y - h / 2 + pad);
                c.lineTo(p.x + w / 2 - pad, p.y + h / 2 - pad);
                c.moveTo(p.x + w / 2 - pad, p.y - h / 2 + pad);
                c.lineTo(p.x - w / 2 + pad, p.y + h / 2 - pad);
                c.stroke();
            }
            else
                c.fillRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, h - pad * 2);
            c.globalAlpha = baseAlpha;
            if (p.kind === 'armor') {
                c.fillStyle = '#e0e8eb27';
                c.fillRect(p.x - w / 2 + pad, p.y - h / 2 + pad, w - pad * 2, Math.max(.6, u * .07));
                if ((p.layer || 0) > 0) {
                    c.fillStyle = '#11192155';
                    c.fillRect(p.x - w / 2 + pad, p.y + h / 2 - pad - u * .08, w - pad * 2, u * .08);
                }
                if (health < .7) {
                    c.strokeStyle = '#111921';
                    c.lineWidth = u * .08;
                    c.beginPath();
                    c.moveTo(p.x - u * .2, p.y - h * .22);
                    c.lineTo(p.x + u * .1, p.y);
                    c.lineTo(p.x - u * .1, p.y + h * .27);
                    c.stroke();
                }
            }
            else if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd') {
                c.save();
                c.translate(p.x, p.y);
                c.rotate(p.mountHeading || 0);
                c.fillStyle = p.supplied > .1 ? (team ? '#bfedf1' : '#f1c797') : '#464b50';
                c.fillRect(-u * .1, -u * .08, u * .75, u * .16);
                c.fillStyle = '#1b2831';
                c.fillRect(-u * .19, -u * .21, u * .38, u * .42);
                c.restore();
            }
            else if (p.kind === 'reactor') {
                c.fillStyle = p.connected ? (s.initial.reactorType === 'volatile' ? '#f6958e' : s.initial.reactorType === 'pulse' ? '#b4a3f2' : '#f5d691') : '#3c4449';
                c.beginPath();
                c.arc(p.x, p.y, u * .19, 0, math_1.TAU);
                c.fill();
            }
            else if (p.kind === 'hangar') {
                c.fillStyle = '#101d28';
                c.fillRect(p.x - u * .39, p.y - u * .35, u * .78, u * .70);
                const count = Math.min(4, p.deck?.stock || 0);
                c.fillStyle = p.supplied > .05 ? '#91e9cf' : '#59656d';
                for (let i = 0; i < count; i++)
                    c.fillRect(p.x - u * .28 + i * u * .15, p.y - u * .22, u * .09, u * .44);
            }
            else if (p.kind === 'nanoforge') {
                c.strokeStyle = p.supplied > .03 && p.charge > 0 ? '#91f1c4' : '#555e59';
                c.lineWidth = u * .14;
                c.beginPath();
                c.moveTo(p.x - u * .3, p.y);
                c.lineTo(p.x + u * .3, p.y);
                c.moveTo(p.x, p.y - u * .3);
                c.lineTo(p.x, p.y + u * .3);
                c.stroke();
            }
            else if (p.kind === 'firecontrol') {
                c.strokeStyle = '#a5cbff';
                c.lineWidth = u * .07;
                c.strokeRect(p.x - u * .28, p.y - u * .28, u * .56, u * .56);
                c.beginPath();
                c.arc(p.x, p.y, u * .13, 0, math_1.TAU);
                c.stroke();
            }
            else if (p.kind === 'heatsink') {
                c.fillStyle = '#84d1d3';
                for (let i = -1; i <= 1; i++)
                    c.fillRect(p.x + i * u * .2 - u * .05, p.y - u * .3, u * .1, u * .6);
            }
            else if (p.kind === 'relay') {
                c.strokeStyle = '#e9d79c';
                c.lineWidth = u * .09;
                c.beginPath();
                c.moveTo(p.x, p.y + u * .3);
                c.lineTo(p.x, p.y - u * .3);
                c.moveTo(p.x - u * .3, p.y - u * .2);
                c.lineTo(p.x, p.y - u * .05);
                c.lineTo(p.x + u * .3, p.y - u * .2);
                c.stroke();
            }
            else if (p.kind === 'grapple') {
                c.strokeStyle = p.supplied > .05 ? '#f1d18e' : '#565653';
                c.lineWidth = u * .12;
                c.beginPath();
                c.moveTo(p.x + u * .35, p.y - u * .27);
                c.lineTo(p.x - u * .24, p.y - u * .27);
                c.lineTo(p.x - u * .24, p.y + u * .27);
                c.lineTo(p.x + u * .35, p.y + u * .27);
                c.stroke();
            }
            else if (p.kind === 'resonator') {
                c.strokeStyle = p.supplied > .05 ? '#efcbff' : '#686273';
                c.lineWidth = u * .09;
                c.beginPath();
                c.moveTo(p.x, p.y - u * .37);
                c.lineTo(p.x + u * .25, p.y);
                c.lineTo(p.x, p.y + u * .37);
                c.lineTo(p.x - u * .25, p.y);
                c.closePath();
                c.stroke();
            }
            else if (p.kind === 'capacitor') {
                c.fillStyle = '#aeb0e299';
                c.fillRect(p.x - u * .2, p.y + u * .22 - u * .44 * (0, math_1.clamp)(p.charge / (180 * Math.pow(u / math_1.CELL, 1.25) * (s.initial.reactorType === 'pulse' ? 12 : 1)), 0, 1), u * .4, u * .44 * (0, math_1.clamp)(p.charge / 180, 0, 1));
            }
            else if (p.kind === 'engine') {
                c.fillStyle = team ? '#a8e7f0' : '#efc28c';
                c.fillRect(p.x - u * .5, p.y - u * .28, u * .15, u * .56);
            }
            else if (p.kind === 'sensor' || p.kind === 'scanner' || p.kind === 'anchor') {
                c.strokeStyle = '#d6d7e1';
                c.lineWidth = u * .09;
                c.beginPath();
                c.arc(p.x, p.y, u * .27, 0, math_1.TAU);
                c.stroke();
            }
            if (internals && p.demand > 0 && p.supplied < .02) {
                c.strokeStyle = '#f18876';
                c.lineWidth = u * .08;
                c.beginPath();
                c.moveTo(p.x - u * .27, p.y - u * .27);
                c.lineTo(p.x + u * .27, p.y + u * .27);
                c.moveTo(p.x + u * .27, p.y - u * .27);
                c.lineTo(p.x - u * .27, p.y + u * .27);
                c.stroke();
            }
        }
        if (internals) {
            c.strokeStyle = '#e2bb665c';
            c.lineWidth = u * .08;
            const map = new Map(s.parts.map(p => [p.id, p]));
            for (const p of s.parts) {
                if (p.hp <= 0 || p.kind === 'armor' || p.kind === 'structure')
                    continue;
                for (const id of p.links) {
                    const q = map.get(id);
                    if (q && q.hp > 0 && q.id > p.id) {
                        c.beginPath();
                        c.moveTo(p.x, p.y);
                        c.lineTo(q.x, q.y);
                        c.stroke();
                    }
                }
            }
        }
    }
    preview(canvas, s, internals = true) {
        const rect = canvas.getBoundingClientRect(), W = rect.width || 440, H = rect.height || 220;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const c = canvas.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = '#0a1620';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#263b4744';
        for (let x = 0; x < W; x += 24) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, H);
            c.stroke();
        }
        for (let y = 0; y < H; y += 24) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(W, y);
            c.stroke();
        }
        const maxX = Math.max(...s.parts.map(p => Math.abs(p.x) + (0, tiles_1.tileWidth)(p) / 2)) + 10, maxY = Math.max(...s.parts.map(p => Math.abs(p.y) + (0, tiles_1.tileHeight)(p) / 2)) + 10;
        const scale = Math.min((W - 50) / (2 * maxX), (H - 35) / (2 * maxY), 4);
        c.translate(W / 2, H / 2);
        c.scale(scale, scale);
        this.parts(c, s, internals);
        return { scale, cx: W / 2, cy: H / 2 };
    }
    minimap(canvas, w) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        c.fillStyle = '#0c1723';
        c.fillRect(0, 0, W, H);
        const sc = (0, outskirts_1.overviewScale)(w, W, H);
        const b = w.bounds;
        if (b?.stormRadius) {
            const r = b.stormRadius * sc;
            c.save();
            c.translate(W / 2 + b.center.x * sc, H / 2 + b.center.y * sc);
            c.beginPath();
            c.rect(-W, -H, W * 2, H * 2);
            c.arc(0, 0, r, 0, math_1.TAU, true);
            c.fillStyle = '#9c508944';
            c.fill('evenodd');
            c.beginPath();
            c.arc(0, 0, r, 0, math_1.TAU);
            c.strokeStyle = '#df95db99';
            c.lineWidth = 1;
            c.stroke();
            c.restore();
        }
        c.strokeStyle = '#20343f';
        c.lineWidth = .5;
        for (let x = 0; x < W; x += 26) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, H);
            c.stroke();
        }
        for (const t of w.terrain) {
            c.fillStyle = t.kind === 'asteroid' ? '#53636966' : '#8b70b638';
            c.beginPath();
            c.arc(W / 2 + t.x * sc, H / 2 + t.y * sc, t.radius * sc, 0, math_1.TAU);
            c.fill();
        }
        if (w.chart) {
            c.fillStyle = '#94a8a655';
            for (const st of w.chart.structures) {
                c.save();
                c.translate(W / 2 + st.x * sc, H / 2 + st.y * sc);
                c.rotate(st.angle);
                for (const wall of st.walls)
                    c.fillRect((wall.x - wall.width / 2) * sc, (wall.y - wall.height / 2) * sc, Math.max(.5, wall.width * sc), Math.max(.5, wall.height * sc));
                c.restore();
            }
        }
        for (const s of w.ships) {
            if (!s.parts.length || (s.team !== 0 || s.neutral) && !(0, observation_2.fullView)(w))
                continue;
            c.fillStyle = this.view.selected.has(s.id) ? GOLD : s.neutral ? '#96b1a8' : s.team === 0 ? BLUE : RED;
            const size = s.radius > 95 ? 3 : 2;
            c.fillRect(W / 2 + s.x * sc - size / 2, H / 2 + s.y * sc - size / 2, size, size);
        }
        if (!(0, observation_2.fullView)(w))
            for (const t of w.contacts[0].values()) {
                const d = (0, contact_model_1.contactDisplay)(t, w.time);
                c.globalAlpha = d.expiry * (1 - d.stale * .55);
                c.fillStyle = t.neutral ? '#96b1a8' : RED;
                if (d.stale > .5) {
                    c.strokeStyle = RED;
                    c.strokeRect(W / 2 + t.x * sc - 2, H / 2 + t.y * sc - 2, 4, 4);
                }
                else
                    c.fillRect(W / 2 + t.x * sc - 1, H / 2 + t.y * sc - 1, 2, 2);
                c.globalAlpha = 1;
            }
        c.strokeStyle = '#9eb9c179';
        c.strokeRect(W / 2 + (this.view.x - this.width / this.view.zoom / 2) * sc, H / 2 + (this.view.y - this.height / this.view.zoom / 2) * sc, this.width / this.view.zoom * sc, this.height / this.view.zoom * sc);
    }
}
exports.Renderer = Renderer;
