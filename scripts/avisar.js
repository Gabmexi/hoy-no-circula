// Revisa la contingencia y manda por ntfy el aviso de la víspera ("mañana sí/no circulas").
// Lo corre GitHub Actions por la tarde (ver .github/workflows/avisos.yml).
import { readFile, writeFile } from 'node:fs/promises';
import { consultar, fechaCDMX, horaCDMX, fechaLarga, tema } from '../reglas.js';
import { ultimoComunicado } from './came.js';

const NTFY = process.env.NTFY_URL || 'https://ntfy.sh';
const APP = process.env.APP_URL || 'https://gabmexi.github.io/hoy-no-circula/';
const SECO = process.env.DRY_RUN === '1';
const HORA_AVISO = Number(process.env.HORA_AVISO || 20.25); // aviso de la víspera desde las 8:15 pm (después del boletín de las 8 pm)
const HORA_RECORDATORIO = Number(process.env.HORA_RECORDATORIO || 23); // recordatorio a las 11 pm, solo a quien no circula
const RUTA_CONT = new URL('../data/contingencia.json', import.meta.url);
const RUTA_EST = new URL('../data/estado.json', import.meta.url);

const leer = async (ruta, def) => { try { return JSON.parse(await readFile(ruta, 'utf8')); } catch { return def; } };
const guardar = (ruta, obj) => writeFile(ruta, JSON.stringify(obj, null, 2) + '\n');
const lista = s => (s || '').match(/\d/g)?.map(Number) ?? null;

const ahora = new Date();
const manana = fechaCDMX(1, ahora);
const hora = horaCDMX(ahora);

let cont = await leer(RUTA_CONT, { activa: false });
let errorCAMe = null;

// 1) Contingencia: captura manual o lectura de la CAMe.
const manual = (process.env.MANUAL_FASE || '').trim();
if (manual) {
  const fecha = process.env.MANUAL_FECHA?.trim() || manana;
  cont = manual === 'ninguna'
    ? { activa: false, fecha, fuente: 'manual', actualizado: ahora.toISOString() }
    : { activa: true, fase: manual, fecha, h1: lista(process.env.MANUAL_H1), h0: lista(process.env.MANUAL_H0), fuente: 'manual', actualizado: ahora.toISOString() };
  console.log('Contingencia capturada a mano:', cont);
} else if (process.env.SIN_CAME !== '1') {
  try {
    const info = await ultimoComunicado();
    console.log('Último comunicado de la CAMe:', info);
    // `info.fecha` es el día al que aplica lo que dice el comunicado.
    const aplica = info?.fecha;
    if (info && aplica === manana && !(cont.fuente === 'manual' && cont.fecha === manana)) {
      cont = info.estado === 'activa'
        ? { activa: true, fase: info.fase, fecha: manana, h1: info.h1, h0: info.h0, fuente: info.url, actualizado: ahora.toISOString() }
        : { activa: false, fecha: manana, fuente: info.url, actualizado: ahora.toISOString() };
    }
  } catch (e) {
    errorCAMe = e;
    console.warn('No pude leer la CAMe:', e.message);
  }
}
await guardar(RUTA_CONT, cont);

// 2) Avisos para mañana.
let estado = await leer(RUTA_EST, {});
if (estado.fecha !== manana) estado = { fecha: manana, enviados: {}, recordatorios: {} };
estado.recordatorios ??= {};

const grupos = [['h0', '0', 'Holograma 0 y 00'], ['h1', '1', 'Holograma 1'], ['h2', '2', 'Holograma 2']];
let enviados = 0;
for (const [, holo, nombre] of grupos) {
  for (let d = 0; d <= 9; d++) {
    const t = tema(holo, d);
    const r = consultar(manana, holo, d, cont);
    const previo = estado.enviados[t];
    let msg = null;
    if (!r.circula && previo !== r.motivo && hora >= HORA_AVISO) {
      msg = {
        title: r.tipo === 'contingencia' ? '⚠️ Contingencia: mañana no circulas' : '🚫 Mañana no circulas',
        message: `${fechaLarga(manana)}, de 5:00 a 22:00 h. ${nombre}, terminación ${d}.\n${r.motivo}`,
        priority: r.tipo === 'contingencia' ? 4 : 3,
        tags: ['car'],
      };
      estado.enviados[t] = r.motivo;
    } else if (r.circula && !previo && hora >= HORA_AVISO) {
      msg = { title: '✅ Mañana sí circulas', message: `${fechaLarga(manana)}. ${nombre}, terminación ${d}.\n${r.motivo}`, priority: 3, tags: ['car'] };
      estado.enviados[t] = 'circula';
    } else if (r.circula && previo && previo !== 'circula') {
      msg = { title: '✅ Cambio: mañana sí circulas', message: `${fechaLarga(manana)}. ${nombre}, terminación ${d}.\n${r.motivo}`, priority: 3, tags: ['car'] };
      estado.enviados[t] = 'circula';
    } else if (!r.circula && hora >= HORA_RECORDATORIO && !estado.recordatorios[t]) {
      msg = {
        title: '⏰ Recordatorio: mañana no circulas',
        message: `${fechaLarga(manana)}, de 5:00 a 22:00 h. ${nombre}, terminación ${d}.\n${r.motivo}`,
        priority: 3,
        tags: ['car'],
      };
    }
    // Quien recibe cualquier aviso después de las 11 pm ya no necesita el recordatorio.
    if (msg && hora >= HORA_RECORDATORIO) estado.recordatorios[t] = true;
    if (!msg) continue;
    enviados++;
    if (SECO) { console.log(`[prueba] ${t}: ${msg.title} | ${msg.message}`); continue; }
    const res = await fetch(NTFY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: t, click: APP, ...msg }) });
    if (!res.ok) { console.warn(`ntfy rechazó ${t}: ${res.status}`); delete estado.enviados[t]; }
  }
}
await guardar(RUTA_EST, estado);
console.log(`Mañana ${manana}, hora CDMX ${hora.toFixed(2)}: ${enviados} avisos.`);

// Si no se pudo leer la CAMe, la corrida queda en rojo para que GitHub avise por correo al dueño del repo.
if (errorCAMe) {
  console.error(`::error::No se pudo leer la CAMe: ${errorCAMe.message}`);
  process.exitCode = 1;
}
