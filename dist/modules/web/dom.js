"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clock = exports.esc = exports.$ = void 0;
exports.download = download;
exports.toast = toast;
const $ = (id) => {
    const e = document.getElementById(id);
    if (!e)
        throw Error(`Missing UI element #${id}`);
    return e;
};
exports.$ = $;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
exports.esc = esc;
const clock = (time) => `${Math.floor(time / 60).toString().padStart(2, '0')}:${Math.floor(time % 60).toString().padStart(2, '0')}`;
exports.clock = clock;
function download(name, data) { const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: name.endsWith('.json') ? 'application/json' : 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function toast(message) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = message; (0, exports.$)('toasts').appendChild(el); setTimeout(() => el.remove(), 4700); }
