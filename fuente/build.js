// Arma index.html con la misma función que usa la app para volver a publicarse.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('cierre de etiqueta literal en la fuente');
const bloque = js.split('/*BUILD-INI*/')[1].split('/*BUILD-FIN*/')[0];
const armarDocumento = new Function(bloque + '; return armarDocumento;')();
const estado = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : JSON.stringify({ v: 1, rev: 0, tomas: [], curso: null });
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), armarDocumento(css, estado, js));
console.log('index.html listo');
