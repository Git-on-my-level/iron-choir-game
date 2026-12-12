'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync, spawnSync} = require('node:child_process');
const {sha256} = require('../scripts/fingerprint.cjs');

const root = path.resolve(__dirname, '..');
const cwd = fs.mkdtempSync(path.join(root, '.build-packaging-'));
const file = name => path.join(cwd, name);
const write = (name, data) => fs.writeFileSync(file(name), data);
const read = name => fs.readFileSync(file(name));
const run = () => execFileSync(process.execPath, ['scripts/package-game.cjs'], {cwd});
try {
    for (const dir of ['src', 'public', 'server', 'vendor', 'scripts', 'dist']) fs.mkdirSync(file(dir));
    for (const name of ['scripts/package-game.cjs', 'scripts/fingerprint.cjs']) {
        fs.copyFileSync(path.join(root, name), file(name));
    }
    write('package.json', '{"version":"1.0.0"}');
    write('tsconfig.json', '{}');
    write('scripts/build.cjs', '');
    const sourceHash = require(file('scripts/fingerprint.cjs')).sourceHash();
    const html = `<!DOCTYPE html><meta name="iron-choir-version" content="1.0.0"><meta name="iron-choir-source" content="${sourceHash}">◈\r\n`;
    const build = {version: '1.0.0', sourceHash, artifactHash: sha256(html)};
    write('dist/build.json', JSON.stringify(build));
    write('PLAY.html', html);
    write('dist/index.html', html);
    write('dist/extra.txt', 'never ship');
    run();
    const names = ['IRON-CHOIR-web.zip', 'IRON-CHOIR-offline.zip'];
    const outputs = () => [...names, 'receipt.json'].map(name => read('release/' + name));
    const first = outputs();
    const archives = Object.fromEntries(names.map((name, i) => [name, {bytes: first[i].length, sha256: sha256(first[i])}]));
    assert.deepEqual(JSON.parse(first[2]), {...build, archives});
    execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-I', '-c', `
from pathlib import Path
import zipfile
for kind, expected in [('web', ['index.html']), ('offline', ['PLAY.html', 'HOW-TO-PLAY.txt'])]:
    with zipfile.ZipFile('release/IRON-CHOIR-' + kind + '.zip') as archive:
        assert archive.namelist() == expected
        assert archive.read(expected[0]) == Path('PLAY.html').read_bytes()
        if kind == 'offline':
            guide = archive.read(expected[1]).decode()
            assert all(word in guide for word in ['Pilot', 'Admiral', 'Space', '1.0.0', 'local', 'Credits'])
`], {cwd});
    fs.utimesSync(file('PLAY.html'), 123, 456);
    run();
    assert.deepEqual(outputs(), first);

    function reject(name, data, expected) {
        const before = fs.existsSync(file(name)) ? read(name) : null;
        write(name, data);
        const result = spawnSync(process.execPath, ['scripts/package-game.cjs'], {cwd, encoding: 'utf8'});
        assert.equal(result.status, 1);
        assert.match(result.stderr, expected);
        assert.deepEqual(outputs(), first);
        if (before !== null) write(name, before);
    }
    reject('PLAY.html', html + '!', /differs/);
    reject('dist/build.json', JSON.stringify({...build, version:'0.1.0'}), /release build/);
    reject('dist/build.json', JSON.stringify({...build, artifactHash:'bad'}), /Artifact hash mismatch/);
    reject('src/changed.ts', 'changed', /Source hash mismatch/);
    console.log('Packaging fixtures passed');
} finally {
    fs.rmSync(cwd, {recursive:true, force:true});
}
