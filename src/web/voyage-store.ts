type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
type SaveStatus = 'saved' | 'temporary' | 'conflict' | 'unreadable';
const key = 'iron-choir.profile.v1';

/** One tab owns a local draft. Never silently adopt a different tab's checkpoint. */
export class VoyageStore<T> {
    private draft: T;
    private result: SaveStatus = 'saved';
    private snapshot: string | null = null;
    private damaged: string | null = null;
    // A write can succeed even if setItem throws or the verification read is denied.
    private pending?: string;

    constructor(private parse: (raw: string) => T, fresh: () => T, private storage?: StoragePort) {
        this.draft = fresh();
        try {
            this.snapshot = this.port.getItem(key);
        } catch {
            this.result = 'temporary';
            return;
        }
        if (this.snapshot !== null) {
            try { this.draft = parse(this.snapshot); }
            catch {
                this.damaged = this.snapshot;
                this.result = 'unreadable';
            }
        }
    }

    private get port(): StoragePort { return this.storage ?? localStorage; }
    get data(): T { return this.draft; }
    get status(): SaveStatus { return this.result; }
    backup(): string { return JSON.stringify(this.draft); }
    original(): string | null { return this.damaged; }

    save(next: T): boolean {
        this.draft = next;
        return this.persist(false);
    }

    /** The caller must confirm replacement with the player before calling import. */
    import(raw: string): boolean {
        if (this.result === 'conflict') return false;
        let restored: T;
        try { restored = this.parse(raw); }
        catch { return false; }
        const before = this.draft;
        this.draft = restored;
        const saved = this.persist(true);
        if (this.status === 'conflict') this.draft = before;
        return saved;
    }

    private fail(status: SaveStatus): false {
        this.result = status;
        return false;
    }

    private accept(raw: string) {
        this.snapshot = raw;
        this.damaged = null;
        this.pending = undefined;
        this.result = 'saved';
    }

    private persist(confirmed: boolean): boolean {
        if (this.result === 'conflict') return false;
        let raw: string, current: string | null;
        try {
            raw = this.backup();
            this.parse(raw);
            current = this.port.getItem(key);
        } catch { return this.fail('temporary'); }

        // Synchronous localStorage has no atomic compare-and-swap. Check on both sides.
        if (current === this.pending) this.accept(current);
        else if (current !== this.snapshot) return this.fail('conflict');
        this.pending = undefined;
        if (this.damaged !== null && !confirmed) return this.fail('unreadable');
        if (raw === current) {
            this.accept(raw);
            return true;
        }

        this.pending = raw;
        try { this.port.setItem(key, raw); }
        catch { /* Inspect what actually survived before retrying or reporting failure. */ }
        let observed: string | null;
        try { observed = this.port.getItem(key); }
        catch { return this.fail('temporary'); }
        this.pending = undefined;
        if (observed !== raw) return this.fail(observed === this.snapshot ? 'temporary' : 'conflict');
        this.accept(raw);
        return true;
    }
}
