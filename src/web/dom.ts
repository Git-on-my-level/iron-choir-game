export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e)
    throw Error(`Missing UI element #${id}`); return e as T; };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const clock = (time: number) => `${Math.floor(time / 60).toString().padStart(2, '0')}:${Math.floor(time % 60).toString().padStart(2, '0')}`;
export function download(name: string, data: unknown) { const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: name.endsWith('.json') ? 'application/json' : 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
export function toast(message: string) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = message; $('toasts').appendChild(el); setTimeout(() => el.remove(), 4700); }
