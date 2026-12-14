import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretar, htmlATexto, enlacesPrensa } from '../scripts/came.js';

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
