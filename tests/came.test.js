import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretar, htmlATexto } from '../scripts/came.js';

const activa = `<h1>Se mantiene la Fase I de Contingencia Ambiental Atmosférica por ozono en la ZMVM</h1>
<p>Ciudad de México, 7 de diciembre de 2026.</p>
<p>Para el martes 8 de diciembre, de 5:00 a 22:00 horas, no circulan:</p>
<ul><li>Vehículos con holograma de verificación 2.</li>
<li>Vehículos con holograma de verificación 1 y terminación de placa 2, 4, 6, 7, 8 y 0.</li>
<li>Vehículos con holograma de verificación 0 y 00, engomado rosa y terminación de placa 7 u 8.</li></ul>`;

test('lee un comunicado de activación', () => {
  const r = interpretar(htmlATexto(activa));
  assert.equal(r.estado, 'activa');
  assert.equal(r.fase, 'I');
  assert.equal(r.fecha, '2026-12-07');
  assert.deepEqual(r.h1, [2, 4, 6, 7, 8, 0]);
  assert.deepEqual(r.h0, [7, 8]);
});

test('lee una suspensión', () => {
  const r = interpretar('Se suspende la Fase I de Contingencia Ambiental Atmosférica por ozono. Ciudad de México, 9 de diciembre de 2026. Mañana circulan todos los vehículos.');
  assert.equal(r.estado, 'suspende');
  assert.equal(r.fecha, '2026-12-09');
});

test('ignora comunicados que no son de contingencia', () => {
  assert.equal(interpretar('Avances del PROAIRE en la Megalópolis. 3 de diciembre de 2026.'), null);
});
