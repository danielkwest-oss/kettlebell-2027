// Run `node stamp.js` after changing any app file. Phones only pick up an update when VERSION in sw.js changes.
const fs = require('fs'), h = require('crypto').createHash('sha256');
for (const f of ['sw.js', 'index.html', 'engine.js', 'figure.js', 'app.js', 'fonts.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'badge-96.png']) h.update(f === 'sw.js' ? fs.readFileSync(f, 'utf8').replace(/const VERSION = .*/, '') : fs.readFileSync(f));
const v = new Date().toISOString().slice(0, 10) + '-' + h.digest('hex').slice(0, 8);
fs.writeFileSync('sw.js', fs.readFileSync('sw.js', 'utf8').replace(/const VERSION = '.*?'/, `const VERSION = '${v}'`)); console.log(v);
