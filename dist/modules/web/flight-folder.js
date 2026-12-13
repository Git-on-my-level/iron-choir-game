"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FlightFolder = exports.flightStamp = void 0;
const picker = () => typeof window === 'undefined' ? undefined : window.showDirectoryPicker;
const flightStamp = () => new Date().toISOString().replace(/[:.]/g, '-');
exports.flightStamp = flightStamp;
class FlightFolder {
    get supported() { return !!picker(); }
    get name() { return this.folder?.name; }
    disconnect() { this.folder = undefined; }
    async choose() {
        const pick = picker();
        if (!pick)
            return;
        this.folder = await pick.call(window, { mode: 'readwrite' });
    }
    async save(log) {
        const folder = this.folder;
        if (!folder)
            return;
        // Avoid stale names and collisions between simultaneously open games.
        const name = 'iron-choir-flight-' + (0, exports.flightStamp)() + '-' + crypto.randomUUID() + '.json';
        const file = await folder.getFileHandle(name, { create: true });
        const stream = await file.createWritable();
        await stream.write(log);
        await stream.close();
    }
}
exports.FlightFolder = FlightFolder;
