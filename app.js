import { HOLOGRAMAS, regionalVigente, textoMedidas, consultar, reglaNormal, fechaCDMX, fechaLarga, tema, DIAS, CALENDARIO } from './reglas.js?v=9';

const CLAVE = 'hnc-auto';
const $ = id => document.getElementById(id);
let auto = JSON.parse(localStorage.getItem(CLAVE) || 'null') || { digito: null, holograma: null };
let contingencia = { activa: false };
let regional = { activa: false };
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);
const listo = () => auto.digito != null && !!auto.holograma;

function el(tag, attrs = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat()) if (h != null) e.append(h);
  return e;
}

// Color de engomado según la terminación.
function engomado(d) {
  const e = Object.values(CALENDARIO).find(c => c.digitos.includes(d));
  return e ? e.engomado : null;
}

function guardar() { localStorage.setItem(CLAVE, JSON.stringify(auto)); pintar(); }

function pintarConfig() {
  $('configTitulo').textContent = listo() ? 'Tu auto' : 'Empieza aquí: tu auto';
  $('digitos').replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d =>
    el('button', { type: 'button', class: 'dig', 'aria-pressed': String(auto.digito === d), 'aria-label': `Terminación ${d}, engomado ${engomado(d)}`, onclick: () => { auto.digito = d; guardar(); } },
      String(d), el('i', { class: `c-${engomado(d)}` }))));
  const corto = { '00': '00', '0': '0', '1': '1', '2': '2', exento: 'E' };
  const nombre = { '00': 'Doble cero', '0': 'Cero', '1': 'Uno', '2': 'Dos', exento: 'Exento' };
  $('hologramas').replaceChildren(...HOLOGRAMAS.map(h =>
    el('button', { type: 'button', class: `holo ${h.id === 'exento' ? 'exento' : ''}`, 'aria-pressed': String(auto.holograma === h.id), 'aria-label': h.nombre, onclick: () => { auto.holograma = h.id; guardar(); } },
      el('b', {}, corto[h.id]), nombre[h.id])));
  const d = auto.digito;
  $('placa').replaceChildren(
    el('span', { class: `eng ${d != null ? 'c-' + engomado(d) : ''}` }),
    el('span', {}, 'ABC·12'), el('span', { class: 'ult' }, d != null ? String(d) : '?'));
}

function pintarBanner() {
  const c = contingencia;
  const hoy = fechaCDMX(0), man = fechaCDMX(1);
  if (c.activa && (c.fecha === hoy || c.fecha === man)) {
    $('banner').replaceChildren(el('div', { class: 'aviso' },
      el('strong', {}, `⚠️ Contingencia ambiental Fase ${c.fase || 'I'}`),
      ` para el ${fechaLarga(c.fecha)}. `,
      el('ul', {},
        el('li', {}, 'Holograma 2: no circula ninguno.'),
        el('li', {}, Array.isArray(c.h1) ? `Holograma 1: ${descansan(c.h1)}` : 'Holograma 1: revisa las terminaciones en el boletín.'),
        el('li', {}, Array.isArray(c.h0) ? `Holograma 0 y 00: ${descansan(c.h0)}` : 'Holograma 0 y 00: revisa las terminaciones en el boletín.')),
      c.medidas?.length ? el('details', {}, el('summary', {}, 'Otras restricciones'), el('ul', {}, textoMedidas(c).map(m => el('li', {}, m)))) : null,
      el('p', { class: 'dato' }, 'De 5:00 a 22:00 h. ', boletin(c.fuente))));
  } else {
    $('banner').replaceChildren();
  }
  pintarRegional(hoy);
}

const descansan = ds => ds.length === 10 ? 'no circula ninguno.' : `no circulan terminación ${ds.join(', ')}.`;
const boletin = url => url && url.startsWith('https://') ? el('a', { href: url, target: '_blank', rel: 'noopener' }, url.endsWith('/archivo/prensa') ? 'Ver boletines de la CAMe' : 'Ver boletín') : null;

// Contingencia de una sola zona: se informa con sus restricciones y se aclara si le toca a tu auto.
function pintarRegional(hoy) {
  const r = regionalVigente(regional, hoy);
  if (!r) { $('regional').replaceChildren(); return; }
  const lugares = r.lugares && [...r.lugares.alcaldias, ...r.lugares.municipios];
  $('regional').replaceChildren(el('div', { class: 'aviso' },
    el('strong', {}, `⚠️ Contingencia regional Fase ${r.fase}${r.contaminante ? ` por ${r.contaminante}` : ''}`),
    r.zona ? ` en la zona ${r.zona} del Valle de México.` : ' en una zona del Valle de México.',
    el('p', { class: 'afecta' }, r.revisar
      ? '❗ El boletín menciona autos particulares: revísalo antes de salir.'
      : '🚗 A los autos particulares no les agrega restricciones. Aplica tu Hoy No Circula normal.'),
    r.medidas.length ? [el('b', {}, 'Restricciones en la zona'), el('ul', {}, r.medidas.map(m => el('li', {}, m)))] : null,
    lugares ? el('details', {}, el('summary', {}, `Dónde aplica (${lugares.length} alcaldías y municipios)`), el('p', {}, lugares.join(', ') + '.')) : null,
    el('p', { class: 'dato' }, `Según el boletín del ${fechaLarga(r.fecha)}. `, boletin(r.fuente))));
}

function pintarEstado() {
  const man = fechaCDMX(1), hoy = fechaCDMX(0);
  const r = consultar(man, auto.holograma, auto.digito, contingencia);
  const h = consultar(hoy, auto.holograma, auto.digito, contingencia);
  const box = $('estado');
  box.className = `estado ${r.circula ? 'si' : 'no'}`;
  const tags = [el('span', { class: 'tag' }, r.tipo === 'contingencia' ? '⚠️ Contingencia' : '📅 Calendario'),
    el('span', { class: 'tag' }, auto.holograma === 'exento' ? 'Exento' : `Holograma ${auto.holograma}`),
    el('span', { class: 'tag' }, `Terminación ${auto.digito}`)];
  if (!r.circula) tags.push(el('span', { class: 'tag' }, '5:00 a 22:00 h'));
  box.replaceChildren(
    el('div', { class: 'fila' },
      el('div', { class: 'icono', 'aria-hidden': 'true' }, r.circula ? '✓' : '✕'),
      el('div', {},
        el('p', { class: 'cuando' }, `Mañana · ${fechaLarga(man)}`),
        el('p', { class: 'grande' }, r.circula ? 'Sí circulas' : 'No circulas'))),
    el('p', { class: 'motivo' }, r.motivo),
    el('div', { class: 'etiquetas' }, tags),
    el('div', { class: 'hoy' }, el('span', {}, `Hoy, ${fechaLarga(hoy)}`), el('b', {}, h.circula ? '✓ Circulas' : '✕ No circulas')));
  box.hidden = false;
  box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
}

function pintarSemana() {
  const corto = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const items = [];
  for (let i = 0; i < 7; i++) {
    const f = fechaCDMX(i);
    const r = consultar(f, auto.holograma, auto.digito, contingencia);
    const d = new Date(f + 'T12:00:00Z');
    items.push(el('div', { class: `dia ${r.circula ? 'si' : 'no'}`, title: `${mayus(fechaLarga(f))}: ${r.circula ? 'circulas' : 'no circulas'}` },
      el('small', {}, i === 0 ? 'Hoy' : corto[d.getUTCDay()]),
      el('strong', {}, String(d.getUTCDate())),
      el('span', { 'aria-label': r.circula ? 'circulas' : 'no circulas' }, r.circula ? '✓' : '✕')));
  }
  $('semana').replaceChildren(...items);
}

// Archivo de calendario con los días que no circula por la regla normal.
function ics() {
  const d = auto.digito, h = auto.holograma;
  const reglas = [];
  const diaSemana = Object.entries(CALENDARIO).find(([, c]) => c.digitos.includes(d))?.[0];
  const codigos = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  if (h === '1' || h === '2') reglas.push([`No circulo (${DIAS[diaSemana]})`, `FREQ=WEEKLY;BYDAY=${codigos[diaSemana]}`, Number(diaSemana)]);
  if (h === '2') reglas.push(['No circulo (sábado)', 'FREQ=WEEKLY;BYDAY=SA', 6]);
  if (h === '1') reglas.push(['No circulo (sábado)', d % 2 ? 'FREQ=MONTHLY;BYDAY=1SA,3SA' : 'FREQ=MONTHLY;BYDAY=2SA,4SA', 6]);
  const inicio = fechaCDMX(0).replace(/-/g, '');
  // El primer evento (DTSTART) debe ser un día que cumpla la regla.
  const primerDia = dia => {
    for (let i = 0; i < 70; i++) {
      const f = fechaCDMX(i);
      if (new Date(f + 'T12:00:00Z').getUTCDay() === dia && !reglaNormal(f, h, d).circula) return f.replace(/-/g, '');
    }
    return inicio;
  };
  const sello = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const eventos = reglas.map(([titulo, rrule, dia], i) => [
    'BEGIN:VEVENT',
    `UID:hnc-${h}-${d}-${i}-${inicio}@gabmexi.github.io`,
    `DTSTAMP:${sello}`,
    `DTSTART;VALUE=DATE:${primerDia(dia)}`,
    `RRULE:${rrule}`,
    `SUMMARY:🚗 ${titulo}`,
    'DESCRIPTION:Hoy No Circula CDMX de 5:00 a 22:00 h. Revisa también si hay contingencia ambiental.',
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Mañana no circulas', 'TRIGGER:-PT4H', 'END:VALARM',
    'END:VEVENT'].join('\r\n'));
  const texto = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//hoy-no-circula//ES', 'CALSCALE:GREGORIAN', ...eventos, 'END:VCALENDAR'].join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: 'text/calendar' })), download: 'hoy-no-circula.ics' });
  document.body.append(a); a.click(); a.remove();
}

function pintarAvisos() {
  const t = tema(auto.holograma, auto.digito);
  const cuerpo = $('avisosCuerpo');
  if (!t) {
    cuerpo.replaceChildren(el('p', {}, 'Con holograma Exento no tienes restricción, ni en contingencia. No necesitas avisos. 🎉'));
    return;
  }
  const copiar = el('button', { type: 'button', class: 'btn', onclick: async () => {
    try { await navigator.clipboard.writeText(t); copiar.textContent = '✓ Copiado'; } catch { copiar.textContent = 'Cópialo a mano'; }
  } }, 'Copiar');
  const partes = [
    el('p', { class: 'hint' }, 'Te avisa la víspera a las 8:15 pm si mañana no circulas, ya con el boletín de contingencia de las 8 pm, y te lo recuerda a las 11 pm. Si se levanta una contingencia o la CAMe tarda en confirmar, también te avisa.'),
    el('ol', { class: 'pasos' },
      el('li', {}, 'Instala ', el('b', {}, 'ntfy'), ', gratis y sin cuenta:',
        el('div', { class: 'tiendas' },
          el('a', { class: 'btn sec', href: 'https://play.google.com/store/apps/details?id=io.heckel.ntfy', target: '_blank', rel: 'noopener' }, 'Android'),
          el('a', { class: 'btn sec', href: 'https://apps.apple.com/app/ntfy/id1625396347', target: '_blank', rel: 'noopener' }, 'iPhone'))),
      el('li', {}, 'Toca ', el('b', {}, '+'), ' y suscríbete a tu tema:', el('div', { class: 'tema' }, el('code', {}, t), copiar)),
      el('li', {}, 'Listo. ¿En la compu? Abre ', el('a', { href: `https://ntfy.sh/${t}`, target: '_blank', rel: 'noopener' }, `ntfy.sh/${t}`), ' y activa la campanita.')),
    el('p', { class: 'hint' }, '¿Quieres saberlo todas las noches, también cuando sí circulas? Suscríbete además a ', el('code', {}, `${t}-diario`), '. Así también compruebas que los avisos siguen funcionando.'),
  ];
  if (auto.holograma === '1' || auto.holograma === '2') {
    partes.push(
      el('h3', {}, '📆 También en tu calendario'),
      el('p', { class: 'hint' }, 'Descarga tus días de descanso. En Google Calendar puedes pedir que el recordatorio te llegue por correo. Solo trae la regla normal; las contingencias llegan por ntfy.'),
      el('p', {}, el('button', { type: 'button', class: 'btn sec', onclick: ics }, 'Agregar a mi calendario')));
  }
  cuerpo.replaceChildren(...partes);
}

function pintar() {
  pintarConfig();
  pintarBanner();
  const ok = listo();
  $('estado').hidden = !ok;
  $('semanaBox').hidden = !ok;
  $('avisos').hidden = !ok;
  if (!ok) return;
  pintarEstado();
  pintarSemana();
  pintarAvisos();
}

async function cargarContingencia() {
  const traer = async (ruta, previo) => {
    try {
      const r = await fetch(ruta, { cache: 'no-store' });
      return r.ok ? await r.json() : previo;
    } catch { return previo; /* sin conexión: se usa la última conocida */ }
  };
  [contingencia, regional] = await Promise.all([traer('data/contingencia.json', contingencia), traer('data/regional.json', regional)]);
  pintar();
}

pintar();
cargarContingencia();
document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarContingencia(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
