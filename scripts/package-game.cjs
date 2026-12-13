'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {sourceHash, sha256} = require('./fingerprint.cjs');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name));
const {version} = JSON.parse(read('package.json'));
const build = JSON.parse(read('dist/build.json'));
const html = read('PLAY.html');
if (!version || build.version !== version) throw Error('Expected the current release build');
if (!html.equals(read('dist/index.html'))) throw Error('PLAY.html differs from dist/index.html');
if (sha256(html) !== build.artifactHash) throw Error('Artifact hash mismatch');
if (sourceHash() !== build.sourceHash) throw Error('Source hash mismatch. Rebuild before packaging.');
for (const [name, value] of [['version', version], ['source', build.sourceHash]]) {
    if (!html.includes(`<meta name="iron-choir-${name}" content="${value}">`)) {
        throw Error(`Missing or stale HTML ${name} metadata`);
    }
}

const guide = `IRON CHOIR  /  ${version}

Extract the archive, then open PLAY.html in a current desktop Chromium
browser. Bring a keyboard and mouse. You can disconnect from the internet.

Your first battle
  Every battle starts paused. Press Space to start or pause again.
  Your crew fires automatically. Watch the heading of your ship as you
  turn. You can keep drifting sideways even when the bow points ahead.

Pilot  /  Fly one ship
  W/S      Thrust forward or reverse       A/D    Turn
  Q/E      Strafe left or right            Shift  Brake
  1        Drive skill                     2      Ship special
  T        Cycle targets                   C      Switch steering layout
  Press 1 for your fitted drive. Arc charges and brakes, Flint stops,
  Shrike turns about, Kite slides, Rook bursts and Tern reverses.
  Hold Q or E to choose a side for a turn, slide or burst. Shift cancels.
  Pass through a gold cache ring and win the fight for 1 extra scrap.

Admiral  /  Command the fleet
  Click a ship or drag a box around a group. Right-click open space to move
  or an enemy contact to attack. Pause to give orders, then press Space
  to watch them unfold. Select a ship and press P to fly it.
  Fire broadsides or bite with Thorn at triple speed for four seconds
  by pressing 2 at the helm. Bring the guns or jaws in range first.

After battle
  Each wreck gives one free pick. Upgrades strengthen current gear.
  Combine matching upgrades for extra modules. Refits change equipment
  or add crew. Click a card to preview, then use its install button.
  Spend 1 scrap to redraw or 2 to repair armor. Before you jump, a second
  pick costs 2 for an upgrade or 3 for a refit. Look for 1-scrap deals.
  Hover a part in Ship plans or select it by name to inspect the hardware.
  With both aircraft designs, use Edit wing to mix fighters and bombers.
  In Admiral, choose Fleet for a group upgrade or recruit. Group upgrades
  close the yard. Click a ship name to fit it without changing command.
  Pair a recruit with a single-ship upgrade for 1 scrap total.
  For free play, open Sandbox.

Keep your progress
  Saves are local to your browser. Keep PLAY.html in the same place and
  use the same browser profile. Moving the file, clearing site data or
  using private browsing can hide or erase progress. The web edition and
  this download use separate saves. On the main menu, open Settings to
  export your archive and restore it in a different copy of the game.
  Each role has one checkpoint. Resume restarts the current battle.

Credits
  An original game by David Zhang with Codex. Illustrations were created
  with OpenAI image generation. The game draws ships from their parts,
  synthesizes its music and sound locally, and uses system fonts.
  Built with Microsoft TypeScript. The compiler and browser are separate
  tools and are not bundled in this download.
`;

// Fixed order, permissions and DOS epoch. STORE avoids differences across zlib versions.
// Feed the checked bytes directly so a concurrent build cannot change the ZIP payload.
const zip = `
import base64, json, sys, zipfile
data = json.loads(sys.stdin.buffer.read())
html = base64.b64decode(data['html'])
for kind, files in [
    ('web', [('index.html', html)]),
    ('offline', [('PLAY.html', html), ('HOW-TO-PLAY.txt', data['guide'].encode('utf-8'))])
]:
    name = 'IRON-CHOIR-' + kind + '.zip'
    with zipfile.ZipFile(name, 'x') as archive:
        for filename, payload in files:
            info = zipfile.ZipInfo(filename, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, payload)
    with zipfile.ZipFile(name) as archive:
        if archive.namelist() != [n for n, _ in files] or any(archive.read(n) != b for n, b in files):
            raise ValueError('ZIP verification failed for ' + name)
`;

const out = path.join(root, 'release');
fs.mkdirSync(out, {recursive: true});
const stage = fs.mkdtempSync(path.join(out, '.package-'));
try {
    execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-I', '-c', zip], {
        cwd: stage, input: JSON.stringify({html: html.toString('base64'), guide})
    });
    const archives = {};
    for (const name of ['IRON-CHOIR-web.zip', 'IRON-CHOIR-offline.zip']) {
        const data = fs.readFileSync(path.join(stage, name));
        archives[name] = {bytes: data.length, sha256: sha256(data)};
    }
    const receipt = {version, sourceHash: build.sourceHash, artifactHash: build.artifactHash, archives};
    fs.writeFileSync(path.join(stage, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
    for (const name of [...Object.keys(archives), 'receipt.json']) {
        fs.renameSync(path.join(stage, name), path.join(out, name));
    }
    console.log('Packaged IRON CHOIR ' + version + ' · release/receipt.json');
} finally {
    fs.rmSync(stage, {recursive: true, force: true});
}
