// Lectura de los comunicados de la Comisión Ambiental de la Megalópolis (CAMe) en gob.mx.
// La CAMe publica boletines a las 10:00, 15:00 y 20:00 h mientras hay contingencia.
// Solo los que dicen "Mañana <día> <n> de <mes>, deberán suspender su circulación" (o "se suspende")
// definen qué pasa al día siguiente; los demás son de seguimiento y se ignoran.

export const LISTA_PRENSA = 'https://www.gob.mx/comisionambiental/archivo/prensa';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 hoy-no-circula';

const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const RE_MES = '(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)';
const ENTIDADES = { nbsp: ' ', amp: '&', quot: '"', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü' };

export function htmlATexto(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENTIDADES[n] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// "2, 4, 6, 7, 8 y 0" · "7 u 8" · "3 ó 4" → [dígitos]
function digitos(fragmento) {
  const m = fragmento.match(/^[\s:,]*((?:\d(?:\s*(?:,|y|u|e|ó|o)\s*(?=\d)|\s+(?=\d))?)+)/i);
  if (!m) return null;
  const ds = [...m[1].matchAll(/\d/g)].map(x => Number(x[0]));
  return ds.length ? [...new Set(ds)] : null;
}

function buscarTerminaciones(texto, patronHolograma) {
  const re = new RegExp(patronHolograma.source + '[^.;\\n]{0,160}?terminaci[oó]n(?:es)?\\s+de\\s+placas?\\s*(?:en\\s+)?', 'i');
  const m = re.exec(texto);
  if (!m) {
    // "Los vehículos de uso particular con holograma de verificación 1." sin terminaciones: descansan todos.
    const todos = new RegExp('uso\\s+particular\\s+con\\s+' + patronHolograma.source + '\\s*[.;]', 'i');
    return todos.test(texto) ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : null;
  }
  return digitos(texto.slice(m.index + m[0].length, m.index + m[0].length + 60));
}

const iso = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const sumarDia = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Fecha del comunicado: "| 08 de diciembre de 2026 |" (la primera fecha completa del texto).
export function fechaComunicado(texto) {
  const m = texto.match(new RegExp(`(\\d{1,2})\\s+de\\s+${RE_MES}\\s+de(?:l)?\\s+(\\d{4})`, 'i'));
  return m ? iso(m[3], MESES[m[2].toLowerCase()], m[1]) : null;
}

// Fecha a la que aplican las restricciones: "Mañana miércoles 9 de diciembre, deberán suspender su circulación".
function fechaRestriccion(texto, fechaCom) {
  const m = texto.match(new RegExp(`ma[ñn]ana,?\\s+(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\\s+(\\d{1,2})\\s+de\\s+${RE_MES}[^.]{0,80}?suspender\\s+su\\s+circulaci[oó]n`, 'i'));
  if (!m) return null;
  const mes = MESES[m[2].toLowerCase()];
  let anio = fechaCom ? Number(fechaCom.slice(0, 4)) : new Date().getUTCFullYear();
  if (fechaCom && mes < Number(fechaCom.slice(5, 7))) anio++; // 31 de dic → 1 de ene
  return iso(anio, mes, m[1]);
}

// ¿La contingencia es de una sola zona? Manda el nombre de la página; si no lo dice, lo primero que aparezca en el texto.
const RE_REGIONAL = /contingencia\s+ambiental\s+(?:atmosf[eé]rica\s+)?regional|fase\s+(?:i{1,2}|1|2)\s+regional|zona\s+(?:noreste|noroeste|sureste|suroeste|centro)\s+del?\s+/i;
const RE_GENERAL = /zona\s+metropolitana\s+del\s+valle|zmvm/i;
function esRegional(t, slug) {
  const s = slug.replace(/-/g, ' ');
  if (RE_REGIONAL.test(s)) return true;
  if (RE_GENERAL.test(s)) return false;
  const inicio = t.slice(0, 2500);
  const r = inicio.search(RE_REGIONAL), g = inicio.search(RE_GENERAL);
  return r >= 0 && (g < 0 || r < g);
}

// Otras restricciones que menciona el boletín (claves de MEDIDAS en reglas.js).
const MENCIONES = {
  foraneos: /no\s+porten\s+holograma[^.;]{0,300}misma\s+restricci[oó]n/i,
  taxis: /taxis\s+con\s+holograma[\s\S]{0,300}10:00\s+a\s+las\s+22:00/i,
  carga: /veh[ií]culos\s+de\s+carga[^.;]{0,120}6:00\s+y\s+las\s+10:00/i,
  gas: /50\s*%[^;]{0,80}reparto\s+de\s+gas/i,
  oficiales: /restring[^.;]{0,80}veh[ií]culos\s+oficiales/i,
  industria: /industria\s+manufacturera|fuentes\s+fijas/i,
  construccion: /demolici[oó]n/i,
  hornos: /hornos?\s+artesanales/i,
  quemas: /quema\s+de\s+materiales/i,
  exterior: /aire\s+libre/i,
};
function leerMedidas(t) {
  const placa = t.match(/veh[ií]culos\s+oficiales[^;]{0,200}?placa\s+(par|non|impar)/i)?.[1].toLowerCase();
  return {
    medidas: Object.keys(MENCIONES).filter(k => MENCIONES[k].test(t)),
    oficiales: placa ? (placa === 'par' ? 'par' : 'non') : null,
  };
}

// Contingencia regional según un comunicado. Devuelve null si el comunicado no es de contingencia;
// { activa: false } si se suspende o si es de todo el Valle (la general sustituye a la regional).
export function interpretarRegional(texto, url = '') {
  const t = texto.replace(/\s+/g, ' ');
  const slug = url.split('/').pop() || '';
  const titulo = slug.replace(/-/g, ' ');
  const encabezado = titulo + ' ' + t.slice(0, 2500);
  const ACTIVA = /se\s+activa|se\s+mantiene|contin[uú]a|activaci[oó]n/i;
  const SUSPENDE = /se\s+suspende\b|suspensi[oó]n\s+de\s+la\s+(?:fase|contingencia)|se\s+levanta\b/i;
  if (!/contingencia/i.test(titulo) && !/contingencia\s+ambiental/i.test(encabezado)) return null;
  // El título decide; el cuerpo de un boletín activo también dice "se suspende" al hablar de obras.
  const activa = ACTIVA.test(titulo) || (!SUSPENDE.test(titulo) && ACTIVA.test(encabezado));
  if (!activa && !SUSPENDE.test(encabezado)) return null;
  const fecha = fechaComunicado(t);
  if (!activa || !esRegional(t, slug)) return { activa: false, suspende: !activa, fecha };
  const busca = re => (titulo.match(re) || t.match(re))?.[1] ?? null;
  const contaminante = busca(/\b(PM\s?10|PM\s?2[.,\s]?5|ozono)\b/i)?.toUpperCase().replace(/\s/g, '') ?? null;
  return {
    activa: true,
    fase: /fase[\s-]*(ii|2)\b/i.test(encabezado) ? 'II' : 'I',
    contaminante: contaminante === 'PM25' || contaminante === 'PM2,5' ? 'PM2.5' : contaminante === 'OZONO' ? 'ozono' : contaminante,
    zona: busca(/\b(noreste|noroeste|sureste|suroeste|centro)\b/i)?.toLowerCase() ?? null,
    ...leerMedidas(t),
    // Por norma no debe pasar; si el boletín restringe hologramas, la app pide revisarlo.
    revisar: /suspender\s+su\s+circulaci[oó]n[\s\S]{0,400}uso\s+particular\s+con\s+holograma/i.test(t),
    fecha,
  };
}

// Interpreta un comunicado. `url` ayuda: el nombre de la página dice si se activa, continúa o se suspende.
// Devuelve { estado: 'activa'|'suspende', fase, fecha (día al que aplica), h1, h0 } o null si no decide nada para mañana.
export function interpretar(texto, url = '') {
  const t = texto.replace(/\s+/g, ' ');
  const slug = url.split('/').pop() || '';
  const encabezado = slug.replace(/-/g, ' ') + ' ' + t.slice(0, 2500);
  if (!/contingencia/i.test(encabezado)) return null;
  if (esRegional(t, slug)) return null; // no cambia qué autos particulares circulan: ver interpretarRegional
  const fase = /fase[\s-]*(ii|2)\b/i.test(encabezado) ? 'II' : 'I';
  const fechaCom = fechaComunicado(t);
  if (/se\s+suspende|suspensi[oó]n\s+de\s+la\s+(fase|contingencia)|se\s+levanta/i.test(encabezado)) {
    return { estado: 'suspende', fase, fecha: fechaCom ? sumarDia(fechaCom, 1) : null, h1: null, h0: null };
  }
  if (!/se\s+activa|se\s+mantiene|contin[uú]a|activaci[oó]n/i.test(encabezado)) return null;
  const fecha = fechaRestriccion(t, fechaCom);
  if (!fecha) return null; // boletín de seguimiento (10:00 o 15:00): no dice nada de mañana
  return {
    estado: 'activa',
    fase,
    fecha,
    h1: buscarTerminaciones(t, /holograma\s*(?:de\s+verificaci[oó]n\s*)?1\b/),
    h0: buscarTerminaciones(t, /holograma\s*(?:de\s+verificaci[oó]n\s*)?(?:0\s*(?:y|o|ó)\s*00|00\s*(?:y|o|ó)\s*0)\b/),
    ...leerMedidas(t),
  };
}

export function enlacesPrensa(html) {
  const re = /href=\\?["'](?:https?:\/\/www\.gob\.mx)?(\/comisionambiental\/prensa\/[^"'\\?#\s]+)/g;
  return [...new Set([...html.matchAll(re)].map(m => 'https://www.gob.mx' + m[1]))];
}

async function traer(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-MX,es' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  return r.text();
}

// Fecha y hora (CDMX) en que gob.mx publicó la página: published_on = "2027-01-01 20:27:00 -0600".
export function publicacion(html) {
  const m = html.match(/published_on\s*=\s*\\?["'](\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/);
  return m ? { fecha: m[1], hora: Number(m[2]) + Number(m[3]) / 60 } : null;
}

// ¿Hay contingencia hoy y aún no sale el boletín de las 20:00, que decide lo de mañana? Suele publicarse con retraso.
export function faltaBoletinNoche(ultimo, hoy) {
  return !!(ultimo?.vigente && ultimo.publicado?.fecha === hoy && ultimo.publicado.hora < 19.75);
}

// Aplica un comunicado a lo guardado en data/contingencia.json. `info.fecha` es el día al que se refiere.
// Lo capturado a mano manda. Si cambia lo de hoy (el boletín salió después del aviso), guarda en `antes` lo que
// se había dicho para mandar la corrección de día.
export function aplicarComunicado(cont, info, hoy, manana, ahora = new Date()) {
  if (!info || (cont.fuente === 'manual' && cont.fecha === info.fecha)) return cont;
  const paraHoy = info.fecha === hoy && cont.fecha !== manana;
  if (info.fecha !== manana && !paraHoy) return cont;
  const nuevo = info.estado === 'activa'
    ? { activa: true, fase: info.fase, fecha: info.fecha, h1: info.h1, h0: info.h0, medidas: info.medidas, oficiales: info.oficiales }
    : { activa: false, fecha: info.fecha };
  const levantada = paraHoy && cont.activa && cont.fecha === hoy && !nuevo.activa;
  const antes = levantada ? { activa: true, fase: cont.fase, fecha: hoy, h1: cont.h1, h0: cont.h0 } : cont.antes?.fecha === hoy ? cont.antes : null;
  return { ...nuevo, ...(antes && { antes }), ...(cont.hubo === hoy && { hubo: hoy }), fuente: info.url, actualizado: ahora.toISOString() };
}

// Lee los comunicados recientes. `general`: el último que decide qué pasa al día siguiente ({ ...interpretar, url } o null).
// `regional`: lo que dice el último comunicado de contingencia ({ ...interpretarRegional, url } o null).
// `ultimo`: cuándo se publicó el último de contingencia y si sigue vigente.
export async function leerComunicados() {
  const html = await traer(LISTA_PRENSA);
  const enlaces = enlacesPrensa(html);
  if (!enlaces.length) throw new Error(`No encontré comunicados en la lista de prensa de la CAMe (recibí ${html.length} caracteres)`);
  let general = null, regional = null, ultimo = null;
  for (const url of enlaces.slice(0, 8)) {
    const pagina = await traer(url);
    const texto = htmlATexto(pagina);
    const g = general ? null : interpretar(texto, url);
    const r = regional ? null : interpretarRegional(texto, url);
    if (g) general = { ...g, url };
    if (r) {
      regional = { ...r, url };
      ultimo = { vigente: !r.suspende, publicado: publicacion(pagina) };
    }
    if (general && regional) break;
  }
  return { general, regional, ultimo };
}
