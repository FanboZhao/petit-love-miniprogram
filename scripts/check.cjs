const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cp = require('node:child_process');
const root = path.resolve(__dirname,'..');
const files=[];
function walk(dir) { for (const entry of fs.readdirSync(dir,{withFileTypes:true})) { if (entry.name.startsWith('.') || ['node_modules','artifacts'].includes(entry.name)) continue; const full=path.join(dir,entry.name); if(entry.isDirectory())walk(full);else files.push(full); } }
for (const folder of ['miniprogram', 'cloudfunctions', 'preview', 'tests', 'scripts', 'config']) {
  walk(path.join(root, folder));
}
for (const file of ['package.json', 'project.config.json']) {
  const full = path.join(root, file);
  if (fs.existsSync(full)) files.push(full);
}
for(const file of files) {
  if(/\.(js|cjs)$/.test(file)) cp.execFileSync(process.execPath,['--check',file]);
  if(file.endsWith('.json')) JSON.parse(fs.readFileSync(file,'utf8'));
}
const wxml=fs.readFileSync(path.join(root,'miniprogram/pages/index/index.wxml'),'utf8');
for(const match of wxml.matchAll(/{{([\s\S]*?)}}/g)) {
  // Template data is a WXML object literal without its outer braces.
  let expression=match[1].replace(/&amp;/g,'&').trim();
  if(/^(order|nickname):/.test(expression))expression='{'+expression+'}';
  new vm.Script('('+expression+')');
}
const core=fs.readFileSync(path.join(root,'miniprogram/lib/core.js'),'utf8');
if(core!==fs.readFileSync(path.join(root,'cloudfunctions/loveApi/core.js'),'utf8')) throw new Error('Run python3 scripts/sync-core.py before deploying.');
const art=require('../miniprogram/lib/art');
for(const file of Object.values(art.images)) if(!fs.existsSync(path.join(root,'miniprogram/assets/post',file)))throw new Error('Missing art: '+file);
console.log('Checked JS syntax, JSON, WXML expressions, illustration files and shared cloud core.');
