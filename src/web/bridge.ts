import { World, OrderRequest } from '../core/types';
import { observe } from '../core/observation';
import { issue, createActor } from '../core/permissions';
export class Bridge {
    session = '';
    lastWorld?: World;
    token = '';
    active = false;
    status = 'LOCAL SIMULATION';
    pendingReceipts: {
        id: string;
        result: unknown;
    }[] = [];
    busy = false;
    endpoint = '';
    constructor(private getWorld: () => World, private install: (actor: string, shipIds: string[], code: string, name: string) => void) {
        if (location.protocol === 'http:' || location.protocol === 'https:') {
            const token = new URLSearchParams(location.hash.slice(1)).get('control');
            if (token) {
                this.token = token;
                this.endpoint = location.origin;
                history.replaceState(null, '', location.pathname + location.search);
            }
        }
    }
    async connect(token: string) { this.token = token; this.endpoint = location.origin; await this.sync(); }
    async request(path: string, data?: unknown) { const r = await fetch(`${this.endpoint}${path}`, { method: data ? 'POST' : 'GET', headers: { Authorization: `Bearer ${this.token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data ? JSON.stringify(data) : undefined }); const body = await r.json(); if (!r.ok)
        throw Error(body.error || `Bridge error ${r.status}`); return body; }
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
            const observations: Record<string, unknown> = {};
            for (const a of w.actors.filter(a => a.team === 0 && a.enabled)) {
                try {
                    observations[a.id] = observe(w, a.id);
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
                let response: unknown;
                try {
                    if (req.kind === 'install') {
                        this.install(req.actor, req.ships, req.code, req.name);
                        response = { ok: true, message: 'Captain installed' };
                    }
                    else if (req.kind === 'delegate') {
                        const a = createActor(w, req.actor, req.grant);
                        response = { ok: true, actor: a.id };
                    }
                    else
                        response = issue(w, req.actor, req.order as OrderRequest);
                }
                catch (e) {
                    response = { ok: false, message: String((e as Error).message) };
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
    async pair(actor: string) { if (!this.active)
        throw Error('Start the local server and open its printed URL first.'); return this.request('/host/pair', { actor }); }
    async compile(source: string) { if (!this.active)
        throw Error('TypeScript compilation needs the included local server. Or import a precompiled .captain.json file.'); return this.request('/host/compile', { source }); }
}
