"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoyageStore = void 0;
const key = 'iron-choir.profile.v1';
/** One tab owns a local draft. Never silently adopt a different tab's checkpoint. */
class VoyageStore {
    constructor(parse, fresh, storage) {
        this.parse = parse;
        this.storage = storage;
        this.result = 'saved';
        this.snapshot = null;
        this.damaged = null;
        this.draft = fresh();
        try {
            this.snapshot = this.port.getItem(key);
        }
        catch {
            this.result = 'temporary';
            return;
        }
        if (this.snapshot !== null) {
            try {
                this.draft = parse(this.snapshot);
            }
            catch {
                this.damaged = this.snapshot;
                this.result = 'unreadable';
            }
        }
    }
    get port() { return this.storage ?? localStorage; }
    get data() { return this.draft; }
    get status() { return this.result; }
    backup() { return JSON.stringify(this.draft); }
    original() { return this.damaged; }
    save(next) {
        this.draft = next;
        return this.persist(false);
    }
    /** The caller must confirm replacement with the player before calling import. */
    import(raw) {
        if (this.result === 'conflict')
            return false;
        let restored;
        try {
            restored = this.parse(raw);
        }
        catch {
            return false;
        }
        const before = this.draft;
        this.draft = restored;
        const saved = this.persist(true);
        if (this.status === 'conflict')
            this.draft = before;
        return saved;
    }
    fail(status) {
        this.result = status;
        return false;
    }
    accept(raw) {
        this.snapshot = raw;
        this.damaged = null;
        this.pending = undefined;
        this.result = 'saved';
    }
    persist(confirmed) {
        if (this.result === 'conflict')
            return false;
        let raw, current;
        try {
            raw = this.backup();
            this.parse(raw);
            current = this.port.getItem(key);
        }
        catch {
            return this.fail('temporary');
        }
        // Synchronous localStorage has no atomic compare-and-swap. Check on both sides.
        if (current === this.pending)
            this.accept(current);
        else if (current !== this.snapshot)
            return this.fail('conflict');
        this.pending = undefined;
        if (this.damaged !== null && !confirmed)
            return this.fail('unreadable');
        if (raw === current) {
            this.accept(raw);
            return true;
        }
        this.pending = raw;
        try {
            this.port.setItem(key, raw);
        }
        catch { /* Inspect what actually survived before retrying or reporting failure. */ }
        let observed;
        try {
            observed = this.port.getItem(key);
        }
        catch {
            return this.fail('temporary');
        }
        this.pending = undefined;
        if (observed !== raw)
            return this.fail(observed === this.snapshot ? 'temporary' : 'conflict');
        this.accept(raw);
        return true;
    }
}
exports.VoyageStore = VoyageStore;
