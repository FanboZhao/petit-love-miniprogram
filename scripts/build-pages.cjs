// Publish only the browser app. Resolve paths relative to the Pages project root.
const fs = require('node:fs');
const path = require('node:path');
const { images } = require('../miniprogram/lib/art');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/pages');
const version = process.env.GITHUB_SHA?.slice(0, 12) || 'local';

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

function copy(source, target = source) {
  const dest = path.join(output, target);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, source), dest);
}

for (const file of ['core', 'art', 'presenter']) copy('miniprogram/lib/' + file + '.js');
for (const image of Object.values(images)) copy('miniprogram/assets/post/' + image);
copy('miniprogram/styles/ui.wxss', 'miniprogram/styles/ui.css');
copy('preview/style.css', 'style.css');

for (const file of ['index.html', 'app.js']) {
  let source = fs.readFileSync(path.join(root, 'preview', file), 'utf8')
    .replaceAll('../miniprogram/', './miniprogram/');
  if (file === 'index.html') {
    source = source.replace('ui.wxss', 'ui.css')
      .replace(/(\.(?:js|css))"/g, '$1?v=' + version + '"');
  }
  fs.writeFileSync(path.join(output, file), source);
}
console.log('Built static preview in artifacts/pages');
