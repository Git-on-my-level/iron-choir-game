"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Firmament = void 0;
exports.ejecta = ejecta;
const math_1 = require("../core/math");
const skies = [
    { key: 'wake', ink: '#170e17', luminous: '#ff965b', star: '#ffd1a3', stone: '#79514b' },
    { key: 'glass', ink: '#061421', luminous: '#67e9ef', star: '#bdefff', stone: '#435f70' },
    { key: 'throat', ink: '#120c20', luminous: '#dc81fb', star: '#f6beff', stone: '#5e4a69' },
];
const wrap = (n, range) => n - Math.floor(n / range) * range;
// Use the very same offline artwork as the voyage chart. Decode outside the
// render loop. A missing or undecodable plate still leaves a complete starfield.
function panorama(canvas, key) {
    const css = getComputedStyle(canvas).getPropertyValue('--art-' + key).trim();
    if (!css.startsWith('url(') || !css.endsWith(')'))
        return;
    const src = css.slice(4, -1).trim().replace(/^['"]|['"]$/g, '');
    if (!src.startsWith('data:image/'))
        return;
    const image = new Image();
    image.src = src;
    return image;
}
class Firmament {
    constructor(canvas, depth, guardianRoot) {
        this.depth = depth;
        this.guardianRoot = guardianRoot;
        this.cached = '';
        this.markedId = guardianRoot;
        this.sky = skies[Math.floor(depth / 3)];
        this.stage = depth % 3;
        this.art = panorama(canvas, this.sky.key);
    }
    invalidate() { this.cached = ''; }
    // The distant layer has overscan on all sides. Camera movement only changes
    // the blit offset, even when the helm follows a ship on every frame.
    draw(c, plate, w, h, camera, seconds) {
        const image = this.art?.complete && this.art.naturalWidth ? this.art : undefined;
        const key = w + '/' + h + '/' + (image?.naturalWidth || 0);
        if (key !== this.cached) {
            const scale = Math.min(1, 2048 / w, 1280 / h);
            plate.width = Math.ceil(w * 1.08 * scale);
            plate.height = Math.ceil(h * 1.08 * scale);
            this.paint(plate.getContext('2d'), plate.width, plate.height, image);
            this.cached = key;
        }
        const still = camera.reducedMotion;
        const x = still ? 0 : Math.tanh(camera.x / 4600), y = still ? 0 : Math.tanh(camera.y / 4600);
        c.drawImage(plate, -w * (.04 + .038 * x), -h * (.04 + .038 * y), w * 1.08, h * 1.08);
        const entry = still || seconds >= 1.25 ? 0 : Math.sin(Math.PI * seconds / 1.25) ** 2;
        c.save();
        c.fillStyle = this.sky.star;
        c.strokeStyle = this.sky.star;
        c.lineWidth = .85;
        c.beginPath();
        for (let i = 1; i <= 104; i++) {
            const k = (0, math_1.hash)(i + 174), speed = .07 + .09 * k;
            const px = wrap((0, math_1.hash)(383 * i) - x * speed, 1) * w;
            const py = wrap((0, math_1.hash)(43 * i) - y * speed, 1) * h;
            const size = .65 + .85 * k;
            c.globalAlpha = .23 + k * .36;
            c.fillRect(px, py, size, size);
            if (entry > 0) {
                // Trails settle into the exact lights left in the sky.
                c.moveTo(px, py);
                c.lineTo(px + (px - w * .5) * entry * k * .27, py + (py - h * .5) * entry * k * .27);
            }
        }
        if (entry > 0) {
            c.globalAlpha = .32 * Math.sqrt(entry);
            c.stroke();
        }
        c.restore();
    }
    paint(c, w, h, image) {
        const { ink, luminous, star } = this.sky;
        c.fillStyle = ink;
        c.fillRect(0, 0, w, h);
        if (image) {
            const fit = Math.max(w / image.naturalWidth, h / image.naturalHeight) * (1 + .07 * this.stage);
            const iw = image.naturalWidth * fit, ih = image.naturalHeight * fit;
            c.globalAlpha = .48;
            c.drawImage(image, (w - iw) * (.34 + .16 * this.stage), (h - ih) * .5, iw, ih);
            c.globalAlpha = 1;
        }
        // Keep the central engagement area in shadow and let the painting
        // breathe along the flanks. Each encounter pushes deeper into the plate.
        const r = Math.min(w, h);
        const shade = c.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, Math.max(w, h) * .64);
        shade.addColorStop(0, '#02081395');
        shade.addColorStop(.62, '#04091632');
        shade.addColorStop(1, '#04081195');
        c.fillStyle = shade;
        c.fillRect(0, 0, w, h);
        c.save();
        c.translate(w * (.78 - .055 * this.stage), h * (.24 + .045 * this.stage));
        c.rotate(-.32);
        const unit = r * (.15 + .054 * this.stage);
        const bloom = c.createRadialGradient(0, 0, 0, 0, 0, unit * 1.9);
        bloom.addColorStop(0, luminous + '30');
        bloom.addColorStop(1, luminous + '00');
        c.fillStyle = bloom;
        c.fillRect(-2 * unit, -2 * unit, 4 * unit, 4 * unit);
        if (this.sky.key === 'wake') {
            // The long, broken lanes of an accretion disc.
            for (let i = 1; i <= 46; i++) {
                const a = (0, math_1.hash)(i * 57) * math_1.TAU, radius = unit * (.48 + (0, math_1.hash)(i) * 1.8);
                c.strokeStyle = luminous + (i % 7 ? '20' : '36');
                c.lineWidth = (0, math_1.hash)(i * 7) * 1.5 + .4;
                c.beginPath();
                c.ellipse(0, 0, radius, radius * .25, 0, a, a + (0, math_1.hash)(17 * i) * 1.6);
                c.stroke();
            }
        }
        else if (this.sky.key === 'glass') {
            // Splinters of a crystalline orbital ring, lit on a single facet.
            for (let i = 1; i <= 57; i++) {
                const x = ((0, math_1.hash)(i * 113) - .5) * w * 1.6, y = ((0, math_1.hash)(i * 19) - .5) * unit;
                const size = unit * (.015 + (0, math_1.hash)(i) * .13);
                c.fillStyle = luminous + '15';
                c.strokeStyle = star + '25';
                c.lineWidth = .8;
                c.beginPath();
                c.moveTo(x, y - size);
                c.lineTo(x + size * .31, y);
                c.lineTo(x - size * .2, y + size * 1.6);
                c.stroke();
                c.lineTo(x - size * .35, y + size * .23);
                c.fill();
            }
        }
        else {
            // Nested tidal folds around a dark pupil.
            for (let i = 0; i < 23; i++) {
                const a = i * .114, radius = unit * (.24 + i * .064);
                c.lineWidth = i % 4 ? 1 : 3;
                c.strokeStyle = luminous + (i % 4 ? '18' : '10');
                c.beginPath();
                c.ellipse(0, 0, radius, radius * .56, a, a, a + 4.8);
                c.stroke();
            }
            c.fillStyle = '#070715a0';
            c.beginPath();
            c.ellipse(0, 0, unit * .23, unit * .12, 0, 0, math_1.TAU);
            c.fill();
        }
        c.restore();
        c.fillStyle = star;
        for (let i = 1; i <= 560; i++) {
            c.globalAlpha = .09 + (0, math_1.hash)(i * 173) * .38;
            const size = .55 + (0, math_1.hash)(i * 17) * .7;
            c.fillRect((0, math_1.hash)(i * 59) * w, (0, math_1.hash)(i * 73) * h, size, size);
        }
        c.globalAlpha = 1;
    }
    // Called only on a transparent, isolated ship sprite. Source-atop preserves
    // every hole, including missing tiles after a fracture. No masks survive a split.
    enamel(c, r) {
        c.save();
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = this.sky.luminous + '36';
        c.fillRect(-r, -r, 2 * r, 2 * r);
        c.strokeStyle = this.sky.star + 'aa';
        c.lineWidth = r * .035;
        for (const side of [-1, 1]) {
            c.save();
            c.scale(1, side);
            c.beginPath();
            if (this.sky.key === 'wake') {
                for (let i = 0; i < 3; i++) {
                    const x = r * (.18 + i * .12);
                    c.moveTo(x, 0);
                    c.lineTo(x - r * .55, r);
                }
            }
            else if (this.sky.key === 'glass') {
                c.moveTo(-r, r * .65);
                c.lineTo(-r * .28, 0);
                c.lineTo(r * .92, r * .84);
                c.moveTo(-r, r * .83);
                c.lineTo(-r * .28, r * .18);
                c.lineTo(r * .92, r);
            }
            else {
                for (let i = 0; i < 5; i++) {
                    const x = r * (.5 - i * .21);
                    c.moveTo(x, 0);
                    c.bezierCurveTo(x - r * .65, r * .23, x + r * .1, r * .49, x - r * .42, r);
                }
            }
            c.stroke();
            c.restore();
        }
        c.restore();
    }
    // A heraldic marker sits outside the reported body. It never outlines a
    // supposed collision or shield surface. Only one current track gets the crest.
    crest(c, id, x, y, radius, z, alpha) {
        if (id !== this.markedId || alpha <= 0)
            return;
        c.save();
        c.translate(x, y - radius - 21 / z);
        c.scale(1 / z, 1 / z);
        c.globalAlpha = alpha;
        c.strokeStyle = this.sky.star;
        c.fillStyle = this.sky.luminous;
        c.lineWidth = 1.35;
        c.lineJoin = 'round';
        c.beginPath();
        for (const side of [-1, 1]) {
            c.moveTo(side * 7, 3);
            c.lineTo(side * 15, -2);
            c.lineTo(side * 26, -2);
            c.moveTo(side * 10, 5);
            c.lineTo(side * 17, 1);
        }
        c.stroke();
        c.beginPath();
        if (this.sky.key === 'wake') {
            c.moveTo(-6, -5);
            c.lineTo(-3, 0);
            c.lineTo(0, -9);
            c.lineTo(3, 0);
            c.lineTo(6, -5);
            c.lineTo(4, 4);
            c.lineTo(0, 7);
            c.lineTo(-4, 4);
            c.closePath();
            c.fill();
        }
        else if (this.sky.key === 'glass') {
            c.moveTo(0, -9);
            c.lineTo(5, 0);
            c.lineTo(0, 9);
            c.lineTo(-5, 0);
            c.closePath();
            c.stroke();
            c.fillRect(-1, -3, 2, 6);
        }
        else {
            c.moveTo(-8, 0);
            c.quadraticCurveTo(0, -10, 8, 0);
            c.quadraticCurveTo(0, 10, -8, 0);
            c.stroke();
            c.beginPath();
            c.ellipse(0, 0, 1.6, 4, 0, 0, math_1.TAU);
            c.fill();
        }
        c.restore();
    }
}
exports.Firmament = Firmament;
// Draw only after the normal sensor and viewport gates. The same event always
// produces the same spray, including on tactical pause and in the aftermath.
function ejecta(c, x, y, size, life, z) {
    const radius = Math.min(130, size * z), age = 1 - life;
    const seed = Math.floor(size * 73);
    c.save();
    c.translate(x, y);
    c.scale(1 / z, 1 / z);
    c.globalAlpha = life * .85;
    c.strokeStyle = '#ffd6a0';
    c.lineWidth = 1.15;
    c.beginPath();
    for (let i = 0; i < 18; i++) {
        const a = (0, math_1.hash)(seed + 17 * i) * math_1.TAU, dx = Math.cos(a), dy = Math.sin(a);
        const d = radius * (.24 + 1.58 * Math.sqrt(age)) * (.4 + (0, math_1.hash)(seed + 37 * i) * .84);
        const trail = d * (.68 + age * .29);
        c.moveTo(dx * trail, dy * trail);
        c.lineTo(dx * d, dy * d);
    }
    c.stroke();
    if (age < .48) {
        const width = radius * (1 + age * 2.5);
        c.globalAlpha = (1 - age / .48) * .76;
        const g = c.createLinearGradient(-width, 0, width, 0);
        g.addColorStop(0, '#ff712100');
        g.addColorStop(.5, '#fff7d4');
        g.addColorStop(1, '#ff712100');
        c.fillStyle = g;
        c.fillRect(-width, -1, width * 2, 2);
    }
    c.restore();
}
