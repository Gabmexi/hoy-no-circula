import { HOLOGRAMAS, SITUACIONES, consultar, reglaNormal, fechaCDMX, fechaLarga, tema, DIAS, CALENDARIO, hologramaEfectivo, digitoEfectivo } from './reglas.js?v=5';

const CLAVE = 'hnc-auto';
const $ = id => document.getElementById(id);
let auto = JSON.parse(localStorage.getItem(CLAVE) || 'null') || { digito: null, holograma: null };
auto.situacion ||= 'verificado';
let contingencia = { activa: false };
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);
const sit = () => auto.situacion;
const pideDigito = () => sit() !== 'permiso' && sit() !== 'pase';
const listo = () => (!pideDigito() || auto.digito != null) && (sit() !== 'verificado' || !!auto.holograma);
const holo = () => hologramaEfectivo(sit(), auto.holograma);
const dig = () => digitoEfectivo(sit(), auto.digito);
const cons = f => consultar(f, auto.holograma, auto.digito, contingencia, sit());
const etiquetaAuto = () => sit() === 'verificado' ? (auto.holograma === 'exento' ? 'Exento' : `Holograma ${auto.holograma}`) : SITUACIONES.find(x => x.id === sit()).nombre;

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
  $('situaciones').replaceChildren(...SITUACIONES.map(x =>
    el('button', { type: 'button', class: 'sit', 'aria-pressed': String(sit() === x.id), onclick: () => { auto.situacion = x.id; guardar(); } },
      el('b', {}, x.nombre), el('small', {}, x.desc))));
  $('digitosBox').hidden = !pideDigito();
  $('hologramasBox').hidden = sit() !== 'verificado';
  $('digitos').replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d =>
    el('button', { type: 'button', class: 'dig', 'aria-pressed': String(auto.digito === d), 'aria-label': `Terminación ${d}, engomado ${engomado(d)}`, onclick: () => { auto.digito = d; guardar(); } },
      String(d), el('i', { class: `c-${engomado(d)}` }))));
  const corto = { '00': '00', '0': '0', '1': '1', '2': '2', exento: 'E' };
  const nombre = { '00': 'Doble cero', '0': 'Cero', '1': 'Uno', '2': 'Dos', exento: 'Exento' };
  $('hologramas').replaceChildren(...HOLOGRAMAS.map(h =>
    el('button', { type: 'button', class: `holo ${h.id === 'exento' ? 'exento' : ''}`, 'aria-pressed': String(auto.holograma === h.id), 'aria-label': h.nombre, onclick: () => { auto.holograma = h.id; guardar(); } },
      el('b', {}, corto[h.id]), nombre[h.id])));
  const d = pideDigito() ? auto.digito : null;
  if (!pideDigito()) { $('placa').replaceChildren(el('span', {}, sit() === 'permiso' ? 'PERMISO' : 'PASE')); return; }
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
      c.fuente && c.fuente.startsWith('https://') ? el('a', { href: c.fuente, target: '_blank', rel: 'noopener' }, 'Ver boletín') : null));
  } else {
    $('banner').replaceChildren();
  }
}

function pintarEstado() {
  const man = fechaCDMX(1), hoy = fechaCDMX(0);
  const r = cons(man);
  const h = cons(hoy);
  const box = $('estado');
  box.className = `estado ${!r.circula ? 'no' : r.parcial ? 'parcial' : 'si'}`;
  const tags = [el('span', { class: 'tag' }, r.tipo === 'contingencia' ? '⚠️ Contingencia' : '📅 Calendario'),
    el('span', { class: 'tag' }, etiquetaAuto())];
  if (pideDigito()) tags.push(el('span', { class: 'tag' }, `Terminación ${auto.digito}`));
  if (!r.circula) tags.push(el('span', { class: 'tag' }, '5:00 a 22:00 h'));
  else if (r.parcial) tags.push(el('span', { class: 'tag' }, 'Sin restricción desde las 11:00'));
  const texto = x => !x.circula ? '✕ No circulas' : x.parcial ? '⏰ Desde las 11:00' : '✓ Circulas';
  box.replaceChildren(
    el('div', { class: 'fila' },
      el('div', { class: 'icono', 'aria-hidden': 'true' }, !r.circula ? '✕' : r.parcial ? '11' : '✓'),
      el('div', {},
        el('p', { class: 'cuando' }, `Mañana · ${fechaLarga(man)}`),
        el('p', { class: 'grande' }, !r.circula ? 'No circulas' : r.parcial ? 'Circulas desde las 11:00' : 'Sí circulas'))),
    el('p', { class: 'motivo' }, r.motivo),
    el('div', { class: 'etiquetas' }, tags),
    el('div', { class: 'hoy' }, el('span', {}, `Hoy, ${fechaLarga(hoy)}`), el('b', {}, texto(h))));
  box.hidden = false;
  box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
}

function pintarSemana() {
  const corto = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const items = [];
  for (let i = 0; i < 7; i++) {
    const f = fechaCDMX(i);
    const r = cons(f);
    const d = new Date(f + 'T12:00:00Z');
    const est = !r.circula ? 'no circulas' : r.parcial ? 'circulas desde las 11:00' : 'circulas';
    items.push(el('div', { class: `dia ${!r.circula ? 'no' : r.parcial ? 'parcial' : 'si'}`, title: `${mayus(fechaLarga(f))}: ${est}` },
      el('small', {}, i === 0 ? 'Hoy' : corto[d.getUTCDay()]),
      el('strong', {}, String(d.getUTCDate())),
      el('span', { 'aria-label': est }, !r.circula ? '✕' : r.parcial ? '11' : '✓')));
  }
  $('semana').replaceChildren(...items);
}

// Archivo de calendario con los días que no circula por la regla normal.
function ics() {
  const d = dig(), h = holo();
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
  const t = sit() === 'pase' ? null : tema(holo(), dig());
  const cuerpo = $('avisosCuerpo');
  if (sit() === 'pase') {
    cuerpo.replaceChildren(el('p', {}, 'Con Pase Turístico vigente circulas diario. Solo revisa esta página cuando haya contingencia ambiental: ese día no circulas. Recuerda que el pase dura 7 días (hasta 2 veces por semestre) o 14 días (1 vez).'));
    return;
  }
  if (!t) {
    cuerpo.replaceChildren(el('p', {}, 'Con holograma Exento no tienes restricción, ni en contingencia. No necesitas avisos. 🎉'));
    return;
  }
  const copiar = el('button', { type: 'button', class: 'btn', onclick: async () => {
    try { await navigator.clipboard.writeText(t); copiar.textContent = '✓ Copiado'; } catch { copiar.textContent = 'Cópialo a mano'; }
  } }, 'Copiar');
  const partes = [
    el('p', { class: 'hint' }, 'Te llega la víspera a las 8:15 pm si no circulas, ya con el boletín de contingencia de las 8 pm, y un recordatorio a las 11 pm. Si la CAMe cambia algo después, te avisa al momento.'),
    el('ol', { class: 'pasos' },
      el('li', {}, 'Instala ', el('b', {}, 'ntfy'), ', gratis y sin cuenta:',
        el('div', { class: 'tiendas' },
          el('a', { class: 'btn sec', href: 'https://play.google.com/store/apps/details?id=io.heckel.ntfy', target: '_blank', rel: 'noopener' }, 'Android'),
          el('a', { class: 'btn sec', href: 'https://apps.apple.com/app/ntfy/id1625396347', target: '_blank', rel: 'noopener' }, 'iPhone'))),
      el('li', {}, 'Toca ', el('b', {}, '+'), ' y suscríbete a tu tema:', el('div', { class: 'tema' }, el('code', {}, t), copiar)),
      el('li', {}, 'Listo. ¿En la compu? Abre ', el('a', { href: `https://ntfy.sh/${t}`, target: '_blank', rel: 'noopener' }, `ntfy.sh/${t}`), ' y activa la campanita.')),
  ];
  if (sit() !== 'verificado') partes.unshift(el('p', { class: 'hint' }, `Te suscribes a los avisos de holograma 2${sit() === 'permiso' ? ' (descanso en viernes)' : ''}. La restricción de 5:00 a 11:00 no se avisa porque es diaria.`));
  if (holo() === '1' || holo() === '2') {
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
  try {
    const r = await fetch('data/contingencia.json', { cache: 'no-store' });
    if (r.ok) contingencia = await r.json();
  } catch { /* sin conexión: se usa la última conocida */ }
  pintar();
}

pintar();
cargarContingencia();
document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarContingencia(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
