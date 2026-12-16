
/*BUILD-INI*/
var CABEZA = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
  '<title>Lactancia Fili</title>\n' +
  '<meta name="claude:search" content="Registro de lactancia para el celular. Se toca el pecho izquierdo o el derecho para cronometrar la toma, se anotan mamaderas en mililitros y se ve hace cuánto fue la última toma, el resumen de hoy y el historial por día. Seguimiento de tomas del bebé, diario de lactancia.">\n' +
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Lora:wght@600&display=swap">\n';
var CUERPO = '<main>\n<header><h1>Lactancia Fili</h1><span id="aviso" role="status"></span></header>\n' +
  '<div id="vista"></div>\n<footer>Lactancia Fili</footer>\n</main>\n' +
  '<dialog id="dlg"><form id="frm" novalidate>\n<h2 id="dlgTitulo">Toma</h2>\n' +
  '<label for="fCuando">Empezó<input id="fCuando" type="datetime-local" required></label>\n' +
  '<div class="dos"><label for="fIzq">Izquierdo (min)<input id="fIzq" type="number" inputmode="numeric" min="0" max="240" step="1"></label>\n' +
  '<label for="fDer">Derecho (min)<input id="fDer" type="number" inputmode="numeric" min="0" max="240" step="1"></label></div>\n' +
  '<label for="fMl">Mamadera (ml)<input id="fMl" type="number" inputmode="numeric" min="0" max="500" step="5"></label>\n' +
  '<p id="error" role="alert"></p>\n' +
  '<div class="fila"><button type="submit" class="principal" id="bGuardar">Guardar</button><button type="button" id="bCancelar">Cancelar</button></div>\n' +
  '<button type="button" class="peligro" id="bBorrar">Borrar esta toma</button>\n</form></dialog>\n';
function armarDocumento(css, estadoJson, js) {
  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n' + CABEZA + '<style id="css">' + css + '</style>\n</head>\n<body>\n' + CUERPO +
    '<script type="application/json" id="estado">' + estadoJson.replace(/</g, '\\u003c') + '<\/script>\n' +
    '<script id="app">' + js + '<\/script>\n</body>\n</html>\n';
}
/*BUILD-FIN*/
(function () {
  'use strict';
  var CLAVE = 'lactancia_fili_v1';           // no cambiar: es donde queda lo guardado en el celular
  var CSS = document.getElementById('css').textContent;
  var JS = document.getElementById('app').textContent;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- estado ----------
  function limpio(e) {
    e = e && typeof e === 'object' ? e : {};
    return { v: 1, rev: +e.rev || 0, tomas: Array.isArray(e.tomas) ? e.tomas : [], curso: e.curso || null };
  }
  var publicado = limpio(JSON.parse($('estado').textContent || '{}'));
  var E = publicado, pendiente = false;
  try {
    var g = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (g && g.estado && (publicado.rev === 0 || (g.pend && g.base === publicado.rev))) { E = limpio(g.estado); pendiente = !!g.pend; }
  } catch (x) {}
  var base = publicado.rev;

  function guardarLocal() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ estado: E, pend: pendiente, base: base })); } catch (x) {}
  }

  // ---------- guardado compartido (se publica la página con los datos adentro) ----------
  var art = null, reloj = null, publicando = false, soloLectura = false;
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('artifact').then(function (a) { art = a || null; aviso(); }, function () {});
  }
  function aviso(txt, mal) {
    var el = $('aviso');
    if (txt === undefined) {
      if (soloLectura) { txt = 'Guardado solo en este celular'; }
      else if (pendiente && art) { txt = 'Sin sincronizar'; }
      else { txt = ''; }
    }
    el.textContent = txt; el.className = mal ? 'mal' : '';
  }
  function publicar() {
    clearTimeout(reloj); reloj = null;
    if (!art || publicando || !pendiente) { return; }
    publicando = true; aviso('Guardando');
    var rev = E.rev;
    art.publish(armarDocumento(CSS, JSON.stringify(E), JS)).then(function () {
      publicando = false; base = rev;
      if (E.rev === rev) { pendiente = false; guardarLocal(); aviso('Guardado'); } else { publicar(); }
    }, function (err) {
      publicando = false;
      var c = String((err && (err.code || err.message)) || err);
      if (/conflict/i.test(c)) { aviso('Otro celular guardó antes, se recarga', true); return; }
      if (/not_granted|not_writer/i.test(c)) { soloLectura = true; aviso(undefined, true); return; }
      aviso('No se pudo guardar, se reintenta con el próximo cambio', true);
    });
  }
  function cambiar(fn) {
    fn(E); E.rev = Math.max(Date.now(), E.rev + 1); pendiente = true;
    guardarLocal(); pintar();
    clearTimeout(reloj); reloj = setTimeout(publicar, 700);
    aviso();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && reloj) { publicar(); } });

  // ---------- cuentas ----------
  var LADO = { I: 'izquierdo', D: 'derecho' };
  function segundosPorLado(curso, hasta) {
    var r = { I: 0, D: 0 };
    curso.tramos.forEach(function (t, k) {
      var fin = k + 1 < curso.tramos.length ? curso.tramos[k + 1].t : hasta;
      r[t.l] += Math.max(0, Math.round((fin - t.t) / 1000));
    });
    return r;
  }
  function minutos(seg) { return seg > 0 ? Math.max(1, Math.round(seg / 60)) : 0; }
  function dosDig(n) { return (n < 10 ? '0' : '') + n; }
  function hora(ms) { var d = new Date(ms); return dosDig(d.getHours()) + ':' + dosDig(d.getMinutes()); }
  function claveDia(ms) { var d = new Date(ms); return d.getFullYear() + '-' + dosDig(d.getMonth() + 1) + '-' + dosDig(d.getDate()); }
  function haceCuanto(ms) {
    var m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (m < 1) { return 'recién'; }
    if (m < 60) { return 'hace ' + m + ' min'; }
    var h = Math.floor(m / 60);
    if (h < 48) { return 'hace ' + h + ' h ' + dosDig(m % 60) + ' min'; }
    return 'hace ' + Math.floor(h / 24) + ' días';
  }
  function cronometro(seg) {
    var h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
    return (h ? h + ':' + dosDig(m) : m) + ':' + dosDig(s);
  }
  function describir(t) {
    var p = [];
    if (t.i) { p.push('Izquierdo ' + minutos(t.i) + ' min'); }
    if (t.d) { p.push('Derecho ' + minutos(t.d) + ' min'); }
    if (t.ml) { p.push('Mamadera ' + t.ml + ' ml'); }
    return p.length ? p.join(' · ') : 'Sin detalle';
  }
  function ultimoLado(t) { return t.ul || (t.d && !t.i ? 'D' : t.i && !t.d ? 'I' : null); }
  function sumar(lista) {
    var r = { n: lista.length, seg: 0, ml: 0 };
    lista.forEach(function (t) { r.seg += (t.i || 0) + (t.d || 0); r.ml += t.ml || 0; });
    r.min = lista.reduce(function (a, t) { return a + minutos(t.i || 0) + minutos(t.d || 0); }, 0);
    return r;
  }
  function nombreDia(clave) {
    var hoy = claveDia(Date.now()), ayer = claveDia(Date.now() - 86400000);
    if (clave === hoy) { return 'Hoy'; }
    if (clave === ayer) { return 'Ayer'; }
    var p = clave.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    var n = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  // ---------- pantalla ----------
  function h(tag, attrs) {
    var el = document.createElement(tag), k;
    for (k in (attrs || {})) {
      if (k === 'onclick') { el.addEventListener('click', attrs[k]); }
      else if (k === 'class') { el.className = attrs[k]; }
      else { el.setAttribute(k, attrs[k]); }
    }
    for (var n = 2; n < arguments.length; n++) {
      var c = arguments[n];
      if (c === null || c === undefined || c === false) { continue; }
      el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  var diasVisibles = 7, confirmaDescartar = false, borrarId = null, borrarReloj = null;
  function borrarFila(id) {
    clearTimeout(borrarReloj);
    if (borrarId !== id) {            // primer toque: pide confirmar, y se desarma solo a los 5 segundos
      borrarId = id; pintar();
      borrarReloj = setTimeout(function () { borrarId = null; pintar(); }, 5000);
      return;
    }
    borrarId = null;
    cambiar(function (e) { e.tomas = e.tomas.filter(function (x) { return x.id !== id; }); });
  }

  function pintar() {
    var v = $('vista'), cont = h('div', { style: 'display:flex;flex-direction:column;gap:16px' });
    var tomas = E.tomas.slice().sort(function (a, b) { return b.ini - a.ini; });
    var ult = tomas[0];

    // última toma
    var ultima = h('section', { class: 'panel ultima', 'aria-label': 'Última toma' }, h('div', { class: 'etiqueta' }, 'Última toma'));
    if (ult) {
      ultima.appendChild(h('div', { class: 'cuando', id: 'haceCuanto' }, haceCuanto(ult.ini)));
      ultima.appendChild(h('div', { class: 'detalle' }, 'Empezó ' + (claveDia(ult.ini) === claveDia(Date.now()) ? '' : nombreDia(claveDia(ult.ini)).toLowerCase() + ' ') + 'a las ' + hora(ult.ini) + ' · ' + describir(ult)));
      var ul = ultimoLado(ult);
      if (ul) { ultima.appendChild(h('span', { class: 'chip' }, 'Terminó en el ' + LADO[ul])); }
    } else {
      ultima.appendChild(h('div', { class: 'vacio' }, 'Todavía no hay tomas cargadas. Tocá un pecho para empezar a cronometrar.'));
    }
    cont.appendChild(ultima);

    // toma en curso o botones para empezar
    if (E.curso) {
      var c = E.curso, actual = c.tramos[c.tramos.length - 1].l, otro = actual === 'I' ? 'D' : 'I';
      cont.appendChild(h('section', { class: 'panel curso', 'aria-label': 'Toma en curso' },
        h('div', { class: 'etiqueta' }, 'Tomando del ' + LADO[actual] + ' desde las ' + hora(c.ini)),
        h('div', { class: 'reloj', id: 'reloj' }, '0:00'),
        h('div', { class: 'lados' }, h('span', null, 'Izq ', h('b', { id: 'segI' }, '0:00')), h('span', null, 'Der ', h('b', { id: 'segD' }, '0:00'))),
        h('div', { class: 'botones' },
          h('button', { type: 'button', onclick: function () { cambiar(function (e) { e.curso.tramos.push({ l: otro, t: Date.now() }); }); } }, 'Cambiar al ' + LADO[otro]),
          h('button', { type: 'button', class: 'principal', onclick: terminar }, 'Terminar')),
        h('button', { type: 'button', class: 'texto peligro', style: 'margin-top:8px', onclick: function () {
          if (!confirmaDescartar) { confirmaDescartar = true; pintar(); return; }
          confirmaDescartar = false; cambiar(function (e) { e.curso = null; });
        } }, confirmaDescartar ? 'Tocá de nuevo para descartar' : 'Descartar esta toma')));
    } else {
      confirmaDescartar = false;
      cont.appendChild(h('section', { class: 'botones', 'aria-label': 'Empezar una toma' },
        h('button', { type: 'button', class: 'grande', onclick: function () { empezar('I'); } }, 'Pecho izquierdo', h('small', null, 'Empezar')),
        h('button', { type: 'button', class: 'grande', onclick: function () { empezar('D'); } }, 'Pecho derecho', h('small', null, 'Empezar')),
        h('button', { type: 'button', onclick: function () { abrir(null, true); } }, 'Mamadera'),
        h('button', { type: 'button', onclick: function () { abrir(null, false); } }, 'Cargar a mano')));
    }

    // resumen de hoy
    var hoy = claveDia(Date.now()), sHoy = sumar(tomas.filter(function (t) { return claveDia(t.ini) === hoy; }));
    cont.appendChild(h('section', { class: 'resumen', 'aria-label': 'Resumen de hoy' },
      h('div', { class: 'dato' }, h('div', { class: 'etiqueta' }, 'Tomas hoy'), h('div', { class: 'n' }, sHoy.n)),
      h('div', { class: 'dato' }, h('div', { class: 'etiqueta' }, 'Min de pecho'), h('div', { class: 'n' }, sHoy.min)),
      sHoy.ml ? h('div', { class: 'dato' }, h('div', { class: 'etiqueta' }, 'Mamadera ml'), h('div', { class: 'n' }, sHoy.ml)) : null));

    // historial por día
    var dias = [], porDia = {};
    tomas.forEach(function (t) { var k = claveDia(t.ini); if (!porDia[k]) { porDia[k] = []; dias.push(k); } porDia[k].push(t); });
    dias.slice(0, diasVisibles).forEach(function (k) {
      var s = sumar(porDia[k]);
      var sec = h('section', { class: 'panel dia' }, h('div', { class: 'cab' }, h('h2', null, nombreDia(k)),
        h('span', null, s.n + (s.n === 1 ? ' toma' : ' tomas') + ' · ' + s.min + ' min' + (s.ml ? ' · ' + s.ml + ' ml' : ''))));
      porDia[k].forEach(function (t) {
        var porBorrar = borrarId === t.id;
        sec.appendChild(h('div', { class: 'toma' },
          h('span', { class: 'h' }, hora(t.ini)), h('span', { class: 'q' }, describir(t)),
          h('button', { type: 'button', class: 'mini', 'aria-label': 'Editar la toma de las ' + hora(t.ini), onclick: function () { abrir(t, false); } }, 'Editar'),
          h('button', { type: 'button', class: 'mini peligro' + (porBorrar ? ' confirma' : ''), 'aria-label': (porBorrar ? 'Confirmar el borrado de la toma de las ' : 'Borrar la toma de las ') + hora(t.ini),
            onclick: function () { borrarFila(t.id); } }, porBorrar ? 'Confirmar' : 'Borrar')));
      });
      cont.appendChild(sec);
    });
    var pie = h('div', { class: 'pie' });
    if (dias.length > diasVisibles) { pie.appendChild(h('button', { type: 'button', onclick: function () { diasVisibles += 14; pintar(); } }, 'Ver días anteriores')); }
    if (tomas.length) { pie.appendChild(h('button', { type: 'button', id: 'bCopiar', onclick: copiar }, 'Copiar historial')); }
    cont.appendChild(pie);

    v.replaceChildren(cont);
    tic();
  }
  function tic() {
    if (E.curso && $('reloj')) {
      var ahora = Date.now(), s = segundosPorLado(E.curso, ahora);
      $('reloj').textContent = cronometro(Math.max(0, Math.round((ahora - E.curso.ini) / 1000)));
      $('segI').textContent = cronometro(s.I); $('segD').textContent = cronometro(s.D);
    }
    var ult = E.tomas.reduce(function (a, t) { return !a || t.ini > a.ini ? t : a; }, null);
    if (ult && $('haceCuanto')) { $('haceCuanto').textContent = haceCuanto(ult.ini); }
  }
  setInterval(tic, 1000);
  var diaPintado = claveDia(Date.now());
  setInterval(function () { var d = claveDia(Date.now()); if (d !== diaPintado) { diaPintado = d; pintar(); } }, 30000);

  // ---------- acciones ----------
  function nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function empezar(lado) { var t = Date.now(); cambiar(function (e) { e.curso = { ini: t, tramos: [{ l: lado, t: t }] }; }); }
  function terminar() {
    var fin = Date.now();
    cambiar(function (e) {
      var c = e.curso, s = segundosPorLado(c, fin);
      e.tomas.push({ id: nuevoId(), ini: c.ini, fin: fin, i: s.I, d: s.D, ml: 0, ul: c.tramos[c.tramos.length - 1].l });
      e.curso = null;
    });
  }
  var editando = null, confirmaBorrar = false;
  function paraInput(ms) { var d = new Date(ms); return claveDia(ms) + 'T' + dosDig(d.getHours()) + ':' + dosDig(d.getMinutes()); }
  function abrir(t, mamadera) {
    editando = t; confirmaBorrar = false;
    $('dlgTitulo').textContent = t ? 'Editar toma' : (mamadera ? 'Mamadera' : 'Cargar una toma');
    $('fCuando').value = paraInput(t ? t.ini : Date.now());
    $('fIzq').value = t && t.i ? minutos(t.i) : '';
    $('fDer').value = t && t.d ? minutos(t.d) : '';
    $('fMl').value = t && t.ml ? t.ml : '';
    $('error').textContent = '';
    $('bBorrar').hidden = !t; $('bBorrar').textContent = 'Borrar esta toma';
    $('dlg').showModal();
    if (mamadera) { $('fMl').focus(); }
  }
  function entero(id, max) {
    var s = $(id).value.trim(); if (s === '') { return 0; }
    var n = Number(s); return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n) : NaN;
  }
  $('frm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ini = new Date($('fCuando').value).getTime(), mi = entero('fIzq', 240), md = entero('fDer', 240), ml = entero('fMl', 500);
    if (!Number.isFinite(ini)) { $('error').textContent = 'Falta la fecha y la hora en que empezó.'; return; }
    if (ini > Date.now() + 60000) { $('error').textContent = 'La hora de inicio está en el futuro. Corregila.'; return; }
    if ([mi, md, ml].some(Number.isNaN)) { $('error').textContent = 'Los minutos van de 0 a 240 y los ml de 0 a 500.'; return; }
    if (!mi && !md && !ml) { $('error').textContent = 'Cargá los minutos de al menos un pecho o los ml de la mamadera.'; return; }
    var id = editando ? editando.id : null;
    cambiar(function (e) {
      var t = id ? e.tomas.filter(function (x) { return x.id === id; })[0] : null;
      if (!t) { t = { id: nuevoId() }; e.tomas.push(t); }
      // si no se tocaron los minutos, se conservan los segundos cronometrados
      var i = t.i && minutos(t.i) === mi ? t.i : mi * 60, d = t.d && minutos(t.d) === md ? t.d : md * 60;
      if (t.ul && ((t.ul === 'I' && !i) || (t.ul === 'D' && !d))) { delete t.ul; }
      t.ini = ini; t.i = i; t.d = d; t.ml = ml; t.fin = ini + (i + d) * 1000;
    });
    $('dlg').close();
  });
  $('bCancelar').addEventListener('click', function () { $('dlg').close(); });
  $('bBorrar').addEventListener('click', function () {
    if (!editando) { return; }
    if (!confirmaBorrar) { confirmaBorrar = true; $('bBorrar').textContent = 'Tocá de nuevo para borrarla'; return; }
    var id = editando.id;
    cambiar(function (e) { e.tomas = e.tomas.filter(function (x) { return x.id !== id; }); });
    $('dlg').close();
  });
  function copiar() {
    var filas = ['Fecha;Hora;Izquierdo (min);Derecho (min);Mamadera (ml)'];
    E.tomas.slice().sort(function (a, b) { return a.ini - b.ini; }).forEach(function (t) {
      var p = claveDia(t.ini).split('-');
      filas.push([p[2] + '/' + p[1] + '/' + p[0], hora(t.ini), minutos(t.i || 0), minutos(t.d || 0), t.ml || 0].join(';'));
    });
    var b = $('bCopiar');
    navigator.clipboard.writeText(filas.join('\n')).then(function () { b.textContent = 'Historial copiado'; },
      function () { b.textContent = 'No se pudo copiar'; });
  }

  pintar(); aviso();
})();
