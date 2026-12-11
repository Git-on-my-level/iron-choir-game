'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function sourceHash(){const root=path.resolve(__dirname,'..'),h=crypto.createHash('sha256');
 function walk(dir){for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){const rel=dir+'/'+e.name;if(e.isDirectory())walk(rel);else{h.update(rel+'\0');h.update(fs.readFileSync(path.join(root,rel)));}}}
 for(const dir of ['src','public','server','vendor'])walk(dir);for(const file of ['package.json','tsconfig.json','scripts/build.cjs','scripts/fingerprint.cjs']){h.update(file+'\0');h.update(fs.readFileSync(path.join(root,file)));}return h.digest('hex');}
const sha256=value=>crypto.createHash('sha256').update(value).digest('hex');
module.exports={sourceHash,sha256};if(require.main===module)console.log(sourceHash());
