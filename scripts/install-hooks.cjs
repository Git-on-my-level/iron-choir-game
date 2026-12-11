'use strict';
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');process.chdir(root);
const probe=spawnSync('git',['rev-parse','--is-inside-work-tree'],{encoding:'utf8'});
if(probe.error||probe.status!==0){console.error('Run this installer from an extracted source tree initialized as a Git repository. No configuration changed.');process.exit(1);}
const q=spawnSync('git',['config','--local','--get','core.hooksPath'],{encoding:'utf8'});
if(q.stdout.trim()&&q.stdout.trim()!=='.githooks'){console.error('Existing local core.hooksPath retained. Manually chain .githooks/pre-push into your hooks.');process.exit(1);}
// Archives/filesystems can discard executable flags. Git silently ignores non-executable hooks.
if(process.platform!=='win32')fs.chmodSync(path.join(root,'.githooks/pre-push'),0o755);
const r=spawnSync('git',['config','--local','core.hooksPath','.githooks'],{stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);
console.log('Installed executable repository-local pre-push hook. No global Git configuration changed.');
