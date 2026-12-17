import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reglaNormal, consultar, numeroSabado, fechaCDMX } from '../reglas.js';

test('entre semana por terminación', () => {
  assert.equal(reglaNormal('2026-12-14', '1', 5).circula, false); // lunes 5 y 6
  assert.equal(reglaNormal('2026-12-14', '2', 6).circula, false);
  assert.equal(reglaNormal('2026-12-14', '1', 7).circula, true);
  assert.equal(reglaNormal('2026-12-15', '2', 8).circula, false); // martes 7 y 8
  assert.equal(reglaNormal('2026-12-16', '1', 3).circula, false); // miércoles 3 y 4
  assert.equal(reglaNormal('2026-12-17', '1', 2).circula, false); // jueves 1 y 2
  assert.equal(reglaNormal('2026-12-18', '1', 0).circula, false); // viernes 9 y 0
  assert.equal(reglaNormal('2026-12-14', '0', 5).circula, true);
  assert.equal(reglaNormal('2026-12-14', '00', 5).circula, true);
  assert.equal(reglaNormal('2026-12-14', 'exento', 5).circula, true);
  assert.equal(reglaNormal('2026-12-13', '2', 5).circula, true); // domingo
});

test('sábados', () => {
  assert.equal(numeroSabado('2026-12-05'), 1);
  assert.equal(numeroSabado('2026-12-12'), 2);
  assert.equal(reglaNormal('2026-12-05', '1', 3).circula, false); // 1.er sábado: impares
  assert.equal(reglaNormal('2026-12-05', '1', 4).circula, true);
  assert.equal(reglaNormal('2026-12-12', '1', 4).circula, false); // 2.º sábado: pares
  assert.equal(reglaNormal('2026-12-12', '1', 3).circula, true);
  assert.equal(reglaNormal('2026-12-19', '1', 9).circula, false); // 3.º
  assert.equal(reglaNormal('2026-12-26', '1', 0).circula, false); // 4.º
  assert.equal(reglaNormal('2026-08-29', '1', 1).circula, true); // 5.º sábado
  assert.equal(reglaNormal('2026-12-12', '2', 3).circula, false);
  assert.equal(reglaNormal('2026-12-12', '0', 3).circula, true);
});

test('contingencia (ejemplo del martes 8 de diciembre de 2026)', () => {
  const c = { activa: true, fase: 'I', fecha: '2026-12-08', h1: [2, 4, 6, 7, 8, 0], h0: [7, 8] };
  assert.equal(consultar('2026-12-08', '2', 1, c).circula, false);
  assert.equal(consultar('2026-12-08', '1', 4, c).tipo, 'contingencia');
  assert.equal(consultar('2026-12-08', '1', 4, c).circula, false);
  assert.equal(consultar('2026-12-08', '1', 3, c).circula, true);
  assert.equal(consultar('2026-12-08', '00', 8, c).circula, false);
  assert.equal(consultar('2026-12-08', '0', 5, c).circula, true);
  assert.equal(consultar('2026-12-08', 'exento', 7, c).circula, true);
  assert.equal(consultar('2026-12-09', '2', 1, c).circula, true); // otro día: no aplica
  const sinLista = { ...c, h1: null };
  assert.equal(consultar('2026-12-08', '1', 3, sinLista).seguro, false);
});

test('fecha en la CDMX', () => {
  assert.equal(fechaCDMX(0, new Date('2026-12-14T05:30:00Z')), '2026-12-13'); // 23:30 del 13
  assert.equal(fechaCDMX(1, new Date('2026-12-31T20:00:00Z')), '2027-01-01');
});

test('situación: sin verificar, permiso, foráneo y pase turístico', () => {
  // Sin verificar: como holograma 2 aunque diga holograma 0.
  assert.equal(consultar('2026-12-14', '0', 5, null, 'sin-verificar').circula, false); // lunes 5
  assert.equal(consultar('2026-12-12', '0', 4, null, 'sin-verificar').circula, false); // sábado
  assert.equal(consultar('2026-12-15', '0', 5, null, 'sin-verificar').parcial, false);
  // Permiso provisional: viernes y sábados todo el día; lunes a jueves de 5 a 11.
  assert.equal(consultar('2026-12-18', null, null, null, 'permiso').circula, false);
  assert.equal(consultar('2026-12-19', null, null, null, 'permiso').circula, false);
  const lunes = consultar('2026-12-14', null, null, null, 'permiso');
  assert.equal(lunes.circula, true); assert.equal(lunes.parcial, true);
  assert.equal(consultar('2026-12-13', null, null, null, 'permiso').parcial, false); // domingo
  // Foráneo sin pase: su día y sábados todo el día; el resto de lunes a viernes de 5 a 11.
  assert.equal(consultar('2026-12-16', null, 3, null, 'foraneo').circula, false); // miércoles 3
  assert.equal(consultar('2026-12-18', null, 3, null, 'foraneo').parcial, true); // viernes
  assert.equal(consultar('2026-12-19', null, 3, null, 'foraneo').circula, false); // sábado
  // Pase turístico: circula diario, pero no en contingencia.
  assert.equal(consultar('2026-12-19', null, null, null, 'pase').circula, true);
  const c = { activa: true, fase: 'I', fecha: '2026-12-08', h1: [1], h0: [7] };
  assert.equal(consultar('2026-12-08', null, null, c, 'pase').circula, false);
  assert.equal(consultar('2026-12-08', null, 5, c, 'foraneo').circula, false);
  // Por defecto sigue igual.
  assert.equal(consultar('2026-12-14', '0', 5, null).circula, true);
});
