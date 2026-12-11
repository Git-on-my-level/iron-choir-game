"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaptainRunner = void 0;
/** Responsiveness isolation, NOT a security certification for hostile Workshop code.
 * Opaque-origin iframe + CSP; a worker executes code with a wall-time budget.
 * Only serialized perception enters. Outputs are validated by the game command bus.
 */
class CaptainRunner {
    constructor(code, onError) {
        this.ready = false;
        this.pending = new Map();
        this.sequence = 0;
        this.frame = document.createElement('iframe');
        this.frame.sandbox.add('allow-scripts');
        this.frame.style.display = 'none';
        const workerBody = `"use strict";const exports={};const module={exports};let __seed=1;Math.random=()=>{__seed=(Math.imul(__seed,1664525)+1013904223)>>>0;return __seed/4294967296};self.Date=undefined;self.onmessage=(e)=>{const {id,context}=e.data;try{__seed=(context.tick+1)*73856093;const fn=module.exports.decide||module.exports.default||exports.decide||exports.default;if(typeof fn!=="function")throw Error("Export a decide(context) function");const result=fn(context);const text=JSON.stringify(result);if(!text||text.length>24000)throw Error("Decision exceeds 24 KB");postMessage({id,result:JSON.parse(text)})}catch(err){postMessage({id,error:String(err&&err.message||err)})}};\n${code}`;
        const html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; connect-src 'none'; img-src 'none'"><script>let worker;try{worker=new Worker(URL.createObjectURL(new Blob([${JSON.stringify(workerBody).replace(/</g, '\\u003c')}],{type:'text/javascript'})));worker.onmessage=e=>parent.postMessage(e.data,'*');worker.onerror=e=>parent.postMessage({fatal:'Captain worker error'},'*');onmessage=e=>{if(e.source===parent)worker.postMessage(e.data)};parent.postMessage({ready:true},'*')}catch(e){parent.postMessage({fatal:String(e)},'*')}<\/script>`;
        this.listener = e => {
            if (e.source !== this.frame.contentWindow)
                return;
            const d = e.data;
            if (d?.ready) {
                this.ready = true;
                return;
            }
            if (d?.fatal) {
                onError(String(d.fatal));
                this.dispose();
                return;
            }
            const p = this.pending.get(d?.id);
            if (!p)
                return;
            clearTimeout(p.timer);
            this.pending.delete(d.id);
            if (d.error)
                p.reject(new Error(String(d.error)));
            else if (!d.result || typeof d.result !== 'object')
                p.reject(new Error('Decision must be an object'));
            else
                p.resolve(d.result);
        };
        window.addEventListener('message', this.listener);
        this.frame.srcdoc = html;
        document.body.appendChild(this.frame);
    }
    decide(context) {
        return new Promise((resolve, reject) => {
            if (!this.ready) {
                reject(new Error('Captain warming up'));
                return;
            }
            const id = ++this.sequence;
            const timer = window.setTimeout(() => { this.pending.delete(id); reject(new Error('Captain exceeded 100 ms; fallback active')); this.dispose(); }, 100);
            this.pending.set(id, { resolve, reject, timer });
            this.frame.contentWindow.postMessage({ id, context }, '*');
        });
    }
    dispose() {
        this.ready = false;
        window.removeEventListener('message', this.listener);
        this.frame.remove();
        for (const p of this.pending.values()) {
            clearTimeout(p.timer);
            p.reject(new Error('Captain stopped'));
        }
        this.pending.clear();
    }
}
exports.CaptainRunner = CaptainRunner;
