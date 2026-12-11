"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Bridge = void 0;
const observation_1 = require("../core/observation");
const permissions_1 = require("../core/permissions");
class Bridge {
    constructor(getWorld, install) {
        this.getWorld = getWorld;
        this.install = install;
        this.session = '';
        this.token = '';
        this.active = false;
        this.status = 'LOCAL SIMULATION';
        this.pendingReceipts = [];
        this.busy = false;
        this.endpoint = '';
        if (location.protocol === 'http:' || location.protocol === 'https:') {
            const token = new URLSearchParams(location.hash.slice(1)).get('control');
            if (token) {
                this.token = token;
                this.endpoint = location.origin;
                history.replaceState(null, '', location.pathname + location.search);
            }
        }
    }
    async connect(token) { this.token = token; this.endpoint = location.origin; await this.sync(); }
    async request(path, data) {
        const r = await fetch(`${this.endpoint}${path}`, { method: data ? 'POST' : 'GET', headers: { Authorization: `Bearer ${this.token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data ? JSON.stringify(data) : undefined });
        const body = await r.json();
        if (!r.ok)
            throw Error(body.error || `Bridge error ${r.status}`);
        return body;
    }
    async sync() {
        if (!this.token || this.busy)
            return;
        this.busy = true;
        const w = this.getWorld();
        if (this.lastWorld !== w) {
            this.lastWorld = w;
            this.session = crypto.randomUUID();
        }
        try {
            const observations = {};
            for (const a of w.actors.filter(a => a.team === 0 && a.enabled)) {
                try {
                    observations[a.id] = (0, observation_1.observe)(w, a.id);
                }
                catch { }
            }
            const receipts = this.pendingReceipts.splice(0);
            let result;
            try {
                result = await this.request('/host/sync', { tick: w.tick, time: w.time, paused: w.paused, session: this.session, actors: w.actors.filter(a => a.team === 0), observations, receipts });
            }
            catch (e) {
                this.pendingReceipts.unshift(...receipts);
                throw e;
            }
            if (w !== this.getWorld())
                return;
            for (const req of result.commands || []) {
                let response;
                try {
                    if (req.kind === 'install') {
                        this.install(req.actor, req.ships, req.code, req.name);
                        response = { ok: true, message: 'Captain installed' };
                    }
                    else if (req.kind === 'delegate') {
                        const a = (0, permissions_1.createActor)(w, req.actor, req.grant);
                        response = { ok: true, actor: a.id };
                    }
                    else
                        response = (0, permissions_1.issue)(w, req.actor, req.order);
                }
                catch (e) {
                    response = { ok: false, message: String(e.message) };
                }
                this.pendingReceipts.push({ id: req.id, result: response });
            }
            this.active = true;
            this.status = 'AGENT BRIDGE CONNECTED';
        }
        catch (e) {
            this.active = false;
            this.status = 'BRIDGE DISCONNECTED';
        }
        finally {
            this.busy = false;
        }
    }
    async pair(actor) {
        if (!this.active)
            throw Error('Start the local server and open its printed URL first.');
        return this.request('/host/pair', { actor });
    }
    async compile(source) {
        if (!this.active)
            throw Error('TypeScript compilation needs the included local server. Or import a precompiled .captain.json file.');
        return this.request('/host/compile', { source });
    }
}
exports.Bridge = Bridge;
