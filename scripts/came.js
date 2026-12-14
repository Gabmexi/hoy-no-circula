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
  if (!m) return null;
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

// Interpreta un comunicado. `url` ayuda: el nombre de la página dice si se activa, continúa o se suspende.
// Devuelve { estado: 'activa'|'suspende', fase, fecha (día al que aplica), h1, h0 } o null si no decide nada para mañana.
export function interpretar(texto, url = '') {
  const t = texto.replace(/\s+/g, ' ');
  const slug = url.split('/').pop() || '';
  const encabezado = slug.replace(/-/g, ' ') + ' ' + t.slice(0, 2500);
  if (!/contingencia/i.test(encabezado)) return null;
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

// Comunicado más reciente que decide qué pasa al día siguiente. Devuelve { ...interpretar, url } o null.
export async function ultimoComunicado() {
  const html = await traer(LISTA_PRENSA);
  const enlaces = enlacesPrensa(html);
  if (!enlaces.length) throw new Error(`No encontré comunicados en la lista de prensa de la CAMe (recibí ${html.length} caracteres)`);
  for (const url of enlaces.slice(0, 8)) {
    const info = interpretar(htmlATexto(await traer(url)), url);
    if (info) return { ...info, url };
  }
  return null;
}
