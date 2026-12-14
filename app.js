import { HOLOGRAMAS, consultar, reglaNormal, fechaCDMX, fechaLarga, tema, DIAS, CALENDARIO } from './reglas.js';

const CLAVE = 'hnc-auto';
const $ = id => document.getElementById(id);
let auto = JSON.parse(localStorage.getItem(CLAVE) || 'null') || { digito: null, holograma: null };
let contingencia = { activa: false };
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);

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

function guardar() { localStorage.setItem(CLAVE, JSON.stringify(auto)); pintar(); }

function pintarConfig() {
  $('digitos').replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d =>
    el('button', { type: 'button', class: 'dig', 'aria-pressed': String(auto.digito === d), onclick: () => { auto.digito = d; guardar(); } }, String(d))));
  $('hologramas').replaceChildren(...HOLOGRAMAS.map(h =>
    el('button', { type: 'button', class: 'chip', 'aria-pressed': String(auto.holograma === h.id), onclick: () => { auto.holograma = h.id; guardar(); } }, h.nombre)));
}

function pintarBanner() {
  const c = contingencia;
  const hoy = fechaCDMX(0), man = fechaCDMX(1);
  if (c.activa && (c.fecha === hoy || c.fecha === man)) {
    $('banner').replaceChildren(el('div', { class: 'aviso alerta' },
      el('strong', {}, `Contingencia ambiental Fase ${c.fase || 'I'}`),
      ` para el ${fechaLarga(c.fecha)}. `,
      c.fuente && c.fuente.startsWith('https://') ? el('a', { href: c.fuente, target: '_blank', rel: 'noopener' }, 'Ver comunicado') : null));
  } else {
    $('banner').replaceChildren();
  }
}

function tarjetaDia(id, titulo, fecha) {
  const r = consultar(fecha, auto.holograma, auto.digito, contingencia);
  const box = $(id);
  box.className = `estado ${id === 'hoy' ? 'chico ' : ''}${r.circula ? 'si' : 'no'}`;
  box.replaceChildren(
    el('p', { class: 'cuando' }, `${titulo} · ${fechaLarga(fecha)}`),
    el('p', { class: 'grande' }, r.circula ? 'Sí circulas' : 'No circulas'),
    el('p', { class: 'motivo' }, r.motivo));
}

function pintarSemana() {
  const items = [];
  for (let i = 2; i <= 8; i++) {
    const f = fechaCDMX(i);
    const r = consultar(f, auto.holograma, auto.digito, contingencia);
    items.push(el('li', { class: r.circula ? 'si' : 'no' }, el('span', {}, mayus(fechaLarga(f))), el('b', {}, r.circula ? 'Circulas' : 'No circulas')));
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
    cuerpo.replaceChildren(el('p', {}, 'Con holograma Exento no tienes restricción, ni en contingencia. No necesitas avisos.'));
    return;
  }
  const copiar = el('button', { type: 'button', class: 'small', onclick: async () => {
    try { await navigator.clipboard.writeText(t); copiar.textContent = 'Copiado'; } catch { copiar.textContent = 'Cópialo a mano'; }
  } }, 'Copiar');
  const partes = [
    el('h3', {}, 'Notificación en tu celular (gratis)'),
    el('ol', {},
      el('li', {}, 'Instala la app ', el('b', {}, 'ntfy'), ' (', el('a', { href: 'https://play.google.com/store/apps/details?id=io.heckel.ntfy', target: '_blank', rel: 'noopener' }, 'Android'), ' · ', el('a', { href: 'https://apps.apple.com/app/ntfy/id1625396347', target: '_blank', rel: 'noopener' }, 'iPhone'), '). No pide cuenta.'),
      el('li', {}, 'Toca ', el('b', {}, '+'), ' y suscríbete a este tema:'),
    ),
    el('div', { class: 'tema' }, el('code', {}, t), copiar),
    el('p', { class: 'hint' }, 'Te llega la víspera a las 7 pm si no circulas por calendario, y en cuanto la CAMe anuncie una contingencia que te afecte. Si la suspenden, te avisa que sí circulas. ',
      'También puedes recibirlo en la computadora abriendo ', el('a', { href: `https://ntfy.sh/${t}`, target: '_blank', rel: 'noopener' }, `ntfy.sh/${t}`), ' y activando las notificaciones.'),
  ];
  if (auto.holograma === '1' || auto.holograma === '2') {
    partes.push(
      el('h3', {}, 'En tu calendario (o por correo)'),
      el('p', {}, 'Descarga tus días de descanso y ábrelos con tu calendario. En Google Calendar puedes poner que el recordatorio te llegue por correo.'),
      el('button', { type: 'button', class: 'small', onclick: ics }, 'Agregar a mi calendario'),
      el('p', { class: 'hint' }, 'El calendario solo trae la regla normal. Las contingencias llegan por la notificación.'));
  } else {
    partes.push(el('p', { class: 'hint' }, `Con holograma ${auto.holograma} solo descansas en contingencia, así que el aviso por notificación es el que te sirve.`));
  }
  cuerpo.replaceChildren(...partes);
}

function pintar() {
  pintarConfig();
  pintarBanner();
  const listo = auto.digito != null && auto.holograma;
  $('resultado').hidden = !listo;
  if (!listo) return;
  tarjetaDia('manana', 'Mañana', fechaCDMX(1));
  tarjetaDia('hoy', 'Hoy', fechaCDMX(0));
  pintarSemana();
  pintarAvisos();
}

async function cargarContingencia() {
  try {
    const r = await fetch('data/contingencia.json', { cache: 'no-store' });
    if (r.ok) contingencia = await r.json();
  } catch { /* sin conexión: se usa la última conocida */ }
  pintar();
}

pintar();
cargarContingencia();
document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarContingencia(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
