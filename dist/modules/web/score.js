"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Score = void 0;
const hz = (key) => 440 * 2 ** ((key - 69) / 12);
const level = (n) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
// D–A–E–F. The last semitone is the answer. Each column is a slowly moving
// voice over a changing bass. Keep the upper parts close even over large leaps.
const CALL = [62, 69, 64, 65];
const TIDE = [
    [38, 45, 53, 60, 64], [34, 46, 53, 57, 62], [41, 48, 55, 57, 60], [36, 43, 52, 55, 62],
    [38, 45, 53, 57, 64], [31, 43, 53, 58, 62], [34, 41, 53, 57, 64], [33, 45, 52, 55, 62],
];
const GATE = [[38, 45, 51, 57, 62], [35, 42, 50, 57, 63], [31, 43, 50, 58, 62], [33, 45, 51, 55, 61]];
const REST = {
    hover: .115, select: .06, back: .07, jump: .65, draft: .28, unlock: .5, order: .105,
    burst: .4, pounce: .4, reverse: .4, breach: .4, slide: .4, brake: .4, pivot: .4,
    connect: .28, salvo: .48, scramble: .42, barrage: .48, danger: 4, hit: .19, fire: .145, fracture: .6,
};
class Score {
    constructor() {
        this.playing = false;
        this.track = 'title';
        this.mix = [.65, .75];
        this.step = 0;
        this.next = 0;
        this.voices = new Set();
        this.until = new Map();
        this.variation = 0;
        this.visibility = () => {
            const ctx = this.ctx;
            if (!ctx)
                return;
            const active = this.playing && !document.hidden;
            if (!active) {
                this.music.gain.value = this.fx.gain.value = 0;
                this.release();
                this.until.clear();
                void ctx.suspend().catch(() => { });
            }
            else {
                this.setMix(this.mix[0], this.mix[1]);
                this.next = ctx.currentTime + .025;
                void ctx.resume().catch(() => { });
            }
        };
    }
    get enabled() { return this.playing; }
    enable(on) {
        if (on === this.playing && (!on || this.ctx?.state === 'running'))
            return;
        try {
            if (!this.ctx) {
                const ctx = new AudioContext();
                this.ctx = ctx;
                this.music = ctx.createGain();
                this.fx = ctx.createGain();
                this.music.connect(ctx.destination);
                this.fx.connect(ctx.destination);
                // Broad vowel with a second, airy peak above the fifth harmonic.
                const partials = Float32Array.of(0, 1, .38, .22, .06, .025, .09, .065, .02);
                this.choir = ctx.createPeriodicWave(new Float32Array(partials.length), partials);
                this.dust = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .85), ctx.sampleRate);
                const samples = this.dust.getChannelData(0);
                let seed = 481;
                for (let i = 0; i < samples.length; i++) {
                    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
                    samples[i] = seed / 2147483648;
                }
                document.addEventListener('visibilitychange', this.visibility);
            }
            this.playing = on;
            this.visibility();
        }
        catch {
            this.playing = false;
            void this.ctx?.close().catch(() => { });
            this.ctx = undefined;
        }
    }
    setMix(music, effects) {
        const wasSilent = !this.mix[0];
        this.mix = [level(music), level(effects)];
        if (!this.ctx || !this.playing || document.hidden)
            return;
        this.music.gain.value = this.mix[0];
        this.fx.gain.value = this.mix[1];
        if (!this.mix[0])
            this.release(this.music);
        else if (wasSilent)
            this.next = this.ctx.currentTime + .025;
        if (!this.mix[1])
            this.release(this.fx);
    }
    scene(name) {
        if (name === this.track)
            return;
        this.track = name;
        this.step = 0;
        if (!this.ctx)
            return;
        this.release(this.music, .32);
        this.next = this.ctx.currentTime + .035;
    }
    release(bus, fade = 0) {
        const now = this.ctx.currentTime;
        for (const voice of this.voices) {
            if (bus && bus !== voice.bus)
                continue;
            const gain = voice.volume.gain;
            const current = gain.value;
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(fade ? current : 0, now);
            if (fade)
                gain.linearRampToValueAtTime(0, now + fade);
            voice.source.stop(now + fade);
            if (!fade)
                this.voices.delete(voice);
        }
    }
    play(source, input, bus, at, length, peak, attack, pan) {
        const ctx = this.ctx;
        const volume = ctx.createGain();
        const voice = { source, volume, bus };
        // A new GainNode defaults to unity even before its first scheduled event.
        // Cancelling a future attack during a scene change must leave it silent.
        volume.gain.value = 0;
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(peak, at + attack);
        // Hold long vowels before their release. Transients decay immediately.
        if (attack > .35)
            volume.gain.linearRampToValueAtTime(peak * .66, at + length * .63);
        volume.gain.exponentialRampToValueAtTime(.00001, at + length);
        input.connect(volume);
        if (pan && ctx.createStereoPanner) {
            const stereo = ctx.createStereoPanner();
            stereo.pan.value = pan;
            volume.connect(stereo).connect(bus);
        }
        else
            volume.connect(bus);
        this.voices.add(voice);
        source.onended = () => { this.voices.delete(voice); volume.disconnect(); };
        source.start(at);
        source.stop(at + length + .01);
    }
    tone(bus, at, freq, length, peak, attack = .009, pan = 0, colour = 'sine', end = freq) {
        const osc = this.ctx.createOscillator();
        if (colour === 'choir')
            osc.setPeriodicWave(this.choir);
        else
            osc.type = colour;
        osc.frequency.setValueAtTime(freq, at);
        if (freq !== end)
            osc.frequency.exponentialRampToValueAtTime(end, at + length * .78);
        this.play(osc, osc, bus, at, length, peak, attack, pan);
    }
    breath(at, from, to, length, peak, attack = .006) {
        const ctx = this.ctx, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
        source.buffer = this.dust;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(from, at);
        filter.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(filter);
        this.play(source, filter, this.fx, at, length, peak, attack, 0);
    }
    // A short lookahead shields the music from irregular render intervals.
    // After a stall continue the phrase without replaying missed beats.
    frame(_t) {
        const ctx = this.ctx;
        if (!ctx || !this.playing || !this.mix[0] || document.hidden || ctx.state !== 'running')
            return;
        const now = ctx.currentTime;
        if (this.next > now + .16)
            return;
        const boss = this.track === 'guardian', combat = boss || this.track === 'battle';
        const beat = boss ? .335 : combat ? .4 : .64;
        const at = Math.max(now + .009, this.next);
        this.next = at + beat;
        const bar = Math.floor(this.step / 16), slot = this.step++ % 16;
        const won = this.track === 'victory', lost = this.track === 'defeat';
        const offset = this.track === 'map' ? 1 : won ? 2 : lost ? 7 : 0;
        const chords = boss ? GATE : TIDE;
        const chord = chords[(bar + offset) % chords.length];
        const bus = this.music;
        if (!slot) {
            chord.forEach((note, i) => {
                const pitch = hz(note), side = [0, -.22, .41, -.5, .25][i] * (bar % 2 ? -1 : 1);
                this.tone(bus, at + i * .071, pitch, beat * 23, [.061, .032, .023, .018, .014][i], beat * (2 + i * .56), side, i ? 'choir' : 'sine', pitch * (i % 2 ? 1.003 : .998));
                if (i === 2 || i === 3)
                    this.tone(bus, at + .21 * i, pitch * 1.0035, beat * 21, .012, beat * 4, -side, 'choir', pitch * .998);
            });
        }
        if (combat) {
            // A 3+3+2 figure, with occasional displaced answers from the gate.
            if ([0, 3, 6, 8, 11, 14].includes(slot) || (boss && (slot === 5 || slot === 15))) {
                const down = slot % 8 === 0;
                const pitch = hz(chord[down ? 0 : 1]);
                this.tone(bus, at, pitch * (down ? 1.55 : 1.1), beat * 2, down ? .085 : .041, .014, 0, 'triangle', pitch * .9);
                if (boss && down)
                    this.tone(bus, at, pitch * 2.03, beat * 5, .034, .2, -.28, 'choir', pitch * 1.91);
            }
        }
        // The map only hears fragments. The gate bends the answer down, while
        // victory allows the phrase to resolve to the high tonic.
        const index = (won || lost ? [0, 2, 4, 7] : [1, 5, 8, 10]).indexOf(slot);
        if (index < 0 || bar % 3 === 1 || (combat && bar % 2) || (this.track === 'map' && index === 1))
            return;
        const line = won ? [62, 69, 76, 74] : lost ? [62, 57, 52, 50] : boss ? [50, 57, 52, 51] : CALL;
        const pitch = hz(line[index] + (bar % 3 === 2 ? -12 : 0));
        const pan = index % 2 ? .3 : -.3;
        this.tone(bus, at, pitch, beat * 7, .037, .135, pan, 'choir');
        this.tone(bus, at + beat * .74, pitch * 2.001, beat * 5, .009, .18, -pan);
    }
    cue(name) {
        const ctx = this.ctx;
        if (!ctx || !this.playing || !this.mix[1] || document.hidden || ctx.state === 'closed')
            return;
        const now = ctx.currentTime;
        if (now < (this.until.get(name) ?? -1))
            return;
        this.until.set(name, now + REST[name]);
        const at = now + .005;
        const ring = (notes, spacing, length, gain) => notes.forEach((note, i) => this.tone(this.fx, at + i * spacing, hz(note), length, gain, .012, i % 2 ? .23 : -.23));
        const glide = (from, to, length, gain, delay = 0, attack = .007) => this.tone(this.fx, at + delay, from, length, gain, attack, 0, 'triangle', to);
        switch (name) {
            case 'hover':
                ring([81], 0, .095, .014);
                break;
            case 'select':
                ring([69, 76], .049, .32, .04);
                break;
            case 'back':
                ring([64, 57], .065, .29, .038);
                break;
            case 'order':
                ring([62, 69], .038, .24, .044);
                break;
            case 'draft':
                ring([62, 69, 76], .108, 1.12, .053);
                break;
            case 'unlock':
                ring(CALL, .155, 1.85, .052);
                ring([50, 74], .93, 2.5, .04);
                break;
            case 'jump':
                this.breath(at, 180, 1420, .8, .085, .43);
                glide(66, 370, .88, .068, 0, .42);
                glide(148, 39, 1.5, .1, .44);
                break;
            case 'burst':
                this.breath(at, 1180, 170, .65, .118);
                glide(85, 203, .43, .077);
                break;
            case 'pounce':
                glide(99, 331, .19, .066);
                glide(277, 82, .34, .057, .14);
                this.breath(at, 670, 128, .45, .085);
                break;
            case 'breach':
                glide(64, 252, .43, .078);
                this.breath(at, 185, 1240, .46, .082, .09);
                break;
            case 'slide':
                this.breath(at, 1620, 440, .38, .09);
                glide(275, 390, .21, .04);
                break;
            case 'brake':
                glide(370, 55, .31, .065);
                this.breath(at, 920, 90, .28, .074);
                break;
            case 'pivot':
                glide(147, 294, .2, .058);
                glide(294, 147, .24, .058, .16);
                break;
            case 'reverse':
                glide(203, 56, .26, .096);
                this.breath(at, 320, 1820, .58, .096, .13);
                glide(55, 99, .91, .065, .19);
                break;
            case 'connect':
                ring([74, 81], .048, .32, .036);
                glide(126, 60, .24, .062);
                break;
            case 'danger':
                glide(740, 610, .135, .048);
                glide(740, 610, .165, .048, .18);
                break;
            case 'salvo':
                for (let i = 0; i < 3; i++)
                    glide(285 - i * 28, 47, .37, .074, i * .088);
                break;
            case 'barrage':
                for (let i = 0; i < 5; i++)
                    glide(118 + i * 28, 52, .16, .063, i * .078);
                break;
            case 'scramble':
                ring([57, 64, 69, 76], .067, .51, .038);
                this.breath(at, 340, 1700, .45, .055, .18);
                break;
            case 'hit':
                this.breath(at, 1580, 280, .26, .09);
                glide(114, 41, .55, .093);
                break;
            case 'fire':
                glide([260, 210, 247, 195][this.variation++ % 4], 63, .19, .045);
                break;
            case 'fracture':
                this.breath(at, 2100, 140, .81, .127);
                glide(127, 34, 1.15, .118);
                glide(86, 39, .83, .077, .116);
                break;
        }
    }
}
exports.Score = Score;
