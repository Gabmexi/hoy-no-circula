import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicacion, faltaBoletinNoche, aplicarComunicado, interpretar, interpretarRegional, htmlATexto, enlacesPrensa } from '../scripts/came.js';

// Fragmentos con la redacción real de los boletines de la CAMe (diciembre de 2026).
const continua20 = `<p>Comisión Ambiental de la Megalópolis | 08 de diciembre de 2026 | Comunicado</p>
<p>CONTIN&Uacute;A LA FASE I DE CONTINGENCIA AMBIENTAL ATMOSF&Eacute;RICA POR OZONO EN LA ZONA METROPOLITANA DEL VALLE DE M&Eacute;XICO</p>
<p>... informa que continúa la Fase I de contingencia ambiental atmosférica por ozono ... para el día de mañana, miércoles 9 de diciembre del 2026 ...</p>
<p>Restricciones a la circulación en el Sector Transporte</p>
<p>Mañana miércoles 9 de diciembre, deberán suspender su circulación, en horario de las 5:00 a las 22:00 horas:</p>
<p>1. Los vehículos de uso particular con holograma de verificación 2.</p>
<p>2. Los vehículos de uso particular con holograma de verificación 1, terminación de placa 1, 3, 4, 5, 7 y 9.</p>
<p>3. Los vehículos de uso particular con holograma de verificación 0 y 00, engomado rojo, terminación de placa 3 &oacute; 4.</p>`;
const urlContinua20 = 'https://www.gob.mx/comisionambiental/prensa/continua-la-fase-i-de-contingencia-ambiental-atmosferica-por-ozono-en-la-zona-metropolitana-del-valle-de-mexico-20-00-hrs';

const continua15 = `Comisión Ambiental de la Megalópolis | 09 de diciembre de 2026 | Comunicado
CONTINÚA LA FASE I DE CONTINGENCIA AMBIENTAL ATMOSFÉRICA POR OZONO ... informarán en un boletín que se emitirá el día de hoy miércoles 9 de diciembre a las 20:00 horas.`;

const suspende = `Comisión Ambiental de la Megalópolis | 09 de diciembre de 2026 | Comunicado
SE SUSPENDE LA CONTINGENCIA AMBIENTAL ATMOSFÉRICA POR OZONO EN LA ZONA METROPOLITANA DEL VALLE DE MÉXICO (ZMVM)
... se suspende la contingencia ambiental atmosférica por ozono y sus medidas a partir de las 20:00 horas del día de hoy.`;

test('boletín de las 20:00 con restricciones para mañana', () => {
  const r = interpretar(htmlATexto(continua20), urlContinua20);
  assert.equal(r.estado, 'activa');
  assert.equal(r.fase, 'I');
  assert.equal(r.fecha, '2026-12-09');
  assert.deepEqual(r.h1, [1, 3, 4, 5, 7, 9]);
  assert.deepEqual(r.h0, [3, 4]);
});

test('boletín de seguimiento (15:00) no decide nada', () => {
  assert.equal(interpretar(continua15, 'https://www.gob.mx/comisionambiental/prensa/continua-la-fase-i-de-contingencia-15-00-hrs'), null);
});

test('suspensión: al día siguiente no hay contingencia', () => {
  const r = interpretar(suspende, 'https://www.gob.mx/comisionambiental/prensa/se-suspende-la-contingencia-ambiental-atmosferica-por-ozono-en-la-zona-metropolitana-del-valle-de-mexico-zmvm-20-00');
  assert.equal(r.estado, 'suspende');
  assert.equal(r.fecha, '2026-12-10');
});

test('ignora comunicados que no son de contingencia', () => {
  assert.equal(interpretar('Comisión Ambiental | 3 de diciembre de 2026 | Autoridades refuerzan acciones en temporada invernal.', 'https://www.gob.mx/comisionambiental/prensa/autoridades-refuerzan'), null);
});

test('cruce de año', () => {
  const t = continua20.replace('08 de diciembre de 2026', '31 de diciembre de 2026').replace('Mañana miércoles 9 de diciembre', 'Mañana viernes 1 de enero');
  assert.equal(interpretar(htmlATexto(t), urlContinua20).fecha, '2027-01-01');
});

test('enlaces de la lista de prensa (HTML con comillas escapadas)', () => {
  const html = String.raw`<a class=\"small-link\" href=\"/comisionambiental/prensa/se-suspende-la-contingencia-zmvm-20-00?idiom=es\">x</a>
<a href="/comisionambiental/prensa/continua-la-fase-i-20-00-hrs">y</a>`;
  assert.deepEqual(enlacesPrensa(html), [
    'https://www.gob.mx/comisionambiental/prensa/se-suspende-la-contingencia-zmvm-20-00',
    'https://www.gob.mx/comisionambiental/prensa/continua-la-fase-i-20-00-hrs',
  ]);
});

// Fragmentos del boletín regional de las 10:00 del 1 de enero de 2027.
const regional = `Comisión Ambiental de la Megalópolis | 01 de enero de 2027 | Comunicado
SE ACTIVA LA FASE I DE CONTINGENCIA AMBIENTAL REGIONAL POR PARTÍCULAS PM10 PARA LA ZONA NORESTE DEL VALLE DE MÉXICO, que comprende a la alcaldía de Gustavo A. Madero y los Municipios de: Acolman, Atenco.
Las fuentes fijas de la industria manufacturera reducirán el 40% de sus emisiones. Suspender la cocción de ladrillo en hornos artesanales.
Suspender las actividades de construcción, remodelación, demolición. Se prohíbe la quema de materiales y residuos.
Se restringe la circulación del 50% de los vehículos oficiales de uso administrativo de los tres órdenes de gobierno, con terminación de placa PAR.
Evitar actividades al aire libre.`;
const urlRegional = 'https://www.gob.mx/comisionambiental/prensa/se-activa-contingencia-ambiental-regional-por-particulas-pm10-para-la-zona-noreste-del-valle-de-mexico';

test('contingencia regional: se informa y no toca la general', () => {
  for (const url of [urlRegional, 'https://www.gob.mx/comisionambiental/prensa/comunicado-123']) {
    const r = interpretarRegional(regional, url);
    assert.deepEqual(r, { activa: true, fase: 'I', contaminante: 'PM10', zona: 'noreste', medidas: ['oficiales', 'industria', 'construccion', 'hornos', 'quemas', 'exterior'], oficiales: 'par', revisar: false, fecha: '2027-01-01' });
    assert.equal(interpretar(regional, url), null);
  }
});

test('regional que dice "Mañana ... suspender su circulación" para oficiales no restringe particulares', () => {
  const t = regional + ' Mañana sábado 2 de enero, deberán suspender su circulación los vehículos oficiales con placa par.';
  assert.equal(interpretar(t, urlRegional), null);
  assert.equal(interpretarRegional(t, urlRegional).revisar, false);
});

test('la regional termina si se suspende o si pasa a todo el Valle', () => {
  const fin = 'Comisión | 02 de enero de 2027 | Se suspende la Contingencia Ambiental Regional por partículas PM10 en la Zona Noreste del Valle de México';
  assert.equal(interpretarRegional(fin, 'https://x/se-suspende-la-contingencia-ambiental-regional-zona-noreste').activa, false);
  assert.equal(interpretar(fin, 'https://x/se-suspende-la-contingencia-ambiental-regional-zona-noreste'), null);
  assert.equal(interpretarRegional(htmlATexto(continua20), urlContinua20).activa, false);
  assert.equal(interpretarRegional(continua15, '').activa, false);
  assert.equal(interpretarRegional('Autoridades refuerzan acciones en temporada invernal.', 'https://x/autoridades-refuerzan'), null);
});

// Fragmentos del boletín de las 11:00 del 1 de enero de 2027: descansa todo el holograma 1.
test('contingencia general por partículas: holograma 1 completo y otras restricciones', () => {
  const t = `Comisión Ambiental de la Megalópolis | 01 de enero de 2027 | Comunicado
SE ACTIVA LA FASE I DE CONTINGENCIA AMBIENTAL ATMOSFÉRICA POR PARTÍCULAS PM10 y PM2.5 en LA ZONA METROPOLITANA DEL VALLE DE MÉXICO
Mañana sábado 2 de enero, deberán suspender su circulación, en horario de las 5:00 a las 22:00 horas:
1. Los vehículos de uso particular con holograma de verificación 2.
2. Los vehículos de uso particular con holograma de verificación 1.
3. Los vehículos de uso particular con holograma de verificación 0 y 00, engomado rojo , terminación de placa 3 ó 4 .
4. Las unidades que no porten holograma de verificación, como los vehículos antiguos, placas foráneas o con placas formadas por letras, les aplica la misma restricción que a los vehículos que portan holograma 2.
6. Los vehículos de carga local o federal, dejan de circular entre las 6:00 y las 10:00 horas.
Restringir la circulación de todos los vehículos oficiales de uso administrativo de los tres órdenes de gobierno, de acuerdo con su terminación de placa PAR .`;
  const url = 'https://www.gob.mx/comisionambiental/prensa/se-activa-la-fase-i-de-contingencia-ambiental-atmosferica-por-particulas-pm10-y-pm2-5-en-la-zona-metropolitana-del-valle-de-mexico';
  const r = interpretar(t, url);
  assert.equal(r.fecha, '2027-01-02');
  assert.deepEqual(r.h1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(r.h0, [3, 4]);
  assert.deepEqual(r.medidas, ['foraneos', 'carga', 'oficiales']);
  assert.equal(r.oficiales, 'par');
  assert.equal(interpretarRegional(t, url).activa, false);
});

test('boletín de las 8 pm retrasado', () => {
  const p = publicacion('<script>published_on = "2027-01-01 15:04:00 -0600";</script>');
  assert.equal(p.fecha, '2027-01-01');
  assert.ok(faltaBoletinNoche({ vigente: true, publicado: p }, '2027-01-01'));
  assert.ok(!faltaBoletinNoche({ vigente: false, publicado: p }, '2027-01-01'));
  assert.ok(!faltaBoletinNoche({ vigente: true, publicado: p }, '2027-01-02'));
  assert.ok(!faltaBoletinNoche({ vigente: true, publicado: { fecha: '2027-01-01', hora: 20.45 } }, '2027-01-01'));
  assert.ok(!faltaBoletinNoche(null, '2027-01-01'));
});

test('suspensión leída después de medianoche corrige lo de hoy', () => {
  const cont = { activa: true, fase: 'I', fecha: '2027-01-02', h1: [2], h0: [3, 4], fuente: 'x' };
  const info = { estado: 'suspende', fecha: '2027-01-02', url: 'y' };
  const r = aplicarComunicado(cont, info, '2027-01-02', '2027-01-03');
  assert.equal(r.activa, false);
  assert.deepEqual(r.antes.h0, [3, 4]);
  assert.deepEqual(aplicarComunicado(r, info, '2027-01-02', '2027-01-03').antes, r.antes); // no se pierde
  const manual = { ...cont, fuente: 'manual' };
  assert.equal(aplicarComunicado(manual, info, '2027-01-02', '2027-01-03'), manual);
  const yaManana = { activa: true, fecha: '2027-01-03', fuente: 'z' };
  assert.equal(aplicarComunicado(yaManana, info, '2027-01-02', '2027-01-03'), yaManana);
  assert.equal(aplicarComunicado(cont, info, '2027-01-05', '2027-01-06'), cont); // comunicado viejo
  assert.equal(aplicarComunicado(cont, info, '2027-01-01', '2027-01-02').antes, undefined); // leída la víspera
});
