// Lectura de los comunicados de la Comisión Ambiental de la Megalópolis (CAMe).
// La CAMe publica en gob.mx cuándo se activa, se mantiene o se suspende una contingencia.

export const LISTA_PRENSA = 'https://www.gob.mx/comisionambiental/archivo/prensa';
const UA = 'Mozilla/5.0 (compatible; hoy-no-circula/1.0; +https://github.com/Gabmexi/hoy-no-circula)';

const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };

export function htmlATexto(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú').replace(/&ntilde;/g, 'ñ').replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// Extrae una lista de dígitos de un fragmento como "2, 4, 6, 7, 8 y 0" o "7 u 8".
function digitos(fragmento) {
  const m = fragmento.match(/^[\s:]*((?:\d\s*(?:,|\by\b|\bu\b|\be\b)?\s*)+)/i);
  if (!m) return null;
  const ds = [...m[1].matchAll(/\d/g)].map(x => Number(x[0]));
  return ds.length ? [...new Set(ds)] : null;
}

function buscarTerminaciones(texto, patronHolograma) {
  const re = new RegExp(patronHolograma.source + '[^.;\\n]{0,160}?terminaci[oó]n(?:es)?\\s+de\\s+placa(?:s)?\\s*(?:en\\s+)?', 'i');
  const m = re.exec(texto);
  if (!m) return null;
  return digitos(texto.slice(m.index + m[0].length, m.index + m[0].length + 60));
}

// Fecha del comunicado (la primera "D de mes de AAAA" que aparezca).
export function fechaComunicado(texto) {
  const m = texto.match(/(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})/i);
  if (!m) return null;
  return `${m[3]}-${String(MESES[m[2].toLowerCase()]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
}

// Interpreta el texto de un comunicado. Devuelve null si no trata de contingencia.
export function interpretar(texto) {
  const t = texto.replace(/\s+/g, ' ');
  if (!/contingencia/i.test(t)) return null;
  const fase = /fase\s*(ii|2)\b/i.test(t) ? 'II' : 'I';
  let estado = null;
  if (/se\s+(suspende|levanta)|suspensi[oó]n\s+de\s+la\s+fase/i.test(t)) estado = 'suspende';
  if (/se\s+(activa|mantiene)|activaci[oó]n\s+de\s+la\s+fase|contin[uú]a\s+(la\s+)?fase|permanece/i.test(t)) {
    // Si el texto dice ambas cosas, gana lo que aparezca primero (título).
    const iSusp = t.search(/se\s+(suspende|levanta)|suspensi[oó]n\s+de\s+la\s+fase/i);
    const iAct = t.search(/se\s+(activa|mantiene)|activaci[oó]n\s+de\s+la\s+fase|contin[uú]a\s+(la\s+)?fase|permanece/i);
    estado = estado && iSusp < iAct ? 'suspende' : 'activa';
  }
  if (!estado) return null;
  return {
    estado,
    fase,
    fecha: fechaComunicado(t),
    h1: estado === 'activa' ? buscarTerminaciones(t, /holograma\s*(?:de\s+verificaci[oó]n\s*)?1\b/) : null,
    h0: estado === 'activa' ? buscarTerminaciones(t, /holograma\s*(?:de\s+verificaci[oó]n\s*)?(?:0\s*(?:y|o)\s*00|00\s*(?:y|o)\s*0)\b/) : null,
  };
}

async function traer(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-MX,es' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  return r.text();
}

// Busca el comunicado más reciente sobre contingencia. Devuelve { ...interpretar, url } o null.
export async function ultimoComunicado() {
  const html = await traer(LISTA_PRENSA);
  const enlaces = [...new Set([...html.matchAll(/href="(\/comisionambiental\/prensa\/[^"#?]+)/g)].map(m => 'https://www.gob.mx' + m[1]))];
  if (!enlaces.length) throw new Error('No encontré comunicados en la lista de prensa de la CAMe');
  for (const url of enlaces.slice(0, 6)) {
    const info = interpretar(htmlATexto(await traer(url)));
    if (info) return { ...info, url };
  }
  return null;
}
