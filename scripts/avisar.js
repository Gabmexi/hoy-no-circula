// Revisa la contingencia y manda los avisos de la víspera por ntfy.
// Tema normal (hncdmx-avisos-h2-4): solo cuando no circulas, o cuando hay un cambio que importa
// (se levanta una contingencia, o la CAMe aún no publica el boletín de mañana).
// Tema diario opcional (hncdmx-avisos-h2-4-diario): todas las noches "sí" o "no circulas".
// Lo corre GitHub Actions por la tarde (ver .github/workflows/avisos.yml).
import { readFile, writeFile } from 'node:fs/promises';
import { consultar, fechaCDMX, horaCDMX, fechaLarga, tema } from '../reglas.js';
import { leerComunicados, aplicarComunicado, faltaBoletinNoche } from './came.js';

const NTFY = process.env.NTFY_URL || 'https://ntfy.sh';
const APP = process.env.APP_URL || 'https://gabmexi.github.io/hoy-no-circula/';
const SECO = process.env.DRY_RUN === '1';
const HORA_AVISO = Number(process.env.HORA_AVISO || 20.25); // aviso de la víspera desde las 8:15 pm (después del boletín de las 8 pm)
const HORA_RECORDATORIO = Number(process.env.HORA_RECORDATORIO || 23); // recordatorio a las 11 pm, solo a quien no circula
const ESPERA_BOLETIN = Number(process.env.ESPERA_BOLETIN || 21); // hasta qué hora espera el boletín de las 8 pm si hay contingencia
const HORA_CORRECCION = 7; // las correcciones de hoy no salen de madrugada
const RUTA_CONT = new URL('../data/contingencia.json', import.meta.url);
const RUTA_REG = new URL('../data/regional.json', import.meta.url);
const RUTA_EST = new URL('../data/estado.json', import.meta.url);

const leer = async (ruta, def) => { try { return JSON.parse(await readFile(ruta, 'utf8')); } catch { return def; } };
const guardar = (ruta, obj) => writeFile(ruta, JSON.stringify(obj, null, 2) + '\n');
const lista = s => (s || '').match(/\d/g)?.map(Number) ?? null;

const ahora = new Date();
const hoy = fechaCDMX(0, ahora);
const manana = fechaCDMX(1, ahora);
let hora = horaCDMX(ahora);
const espera = ms => new Promise(r => setTimeout(r, ms));

let cont = await leer(RUTA_CONT, { activa: false });
// ¿Hoy hubo contingencia? Sirve para avisar si se levanta o si la CAMe tarda en confirmar.
// `hubo` la conserva cuando una revisión de día ya guardó lo de mañana.
let contingenciaHoy = !!(cont.activa && cont.fecha === hoy) || cont.hubo === hoy;
let errorCAMe = null;
let sinBoletinNoche = false;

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
    let leido = await leerComunicados();
    // El boletín de las 8 pm puede salir media hora tarde: se espera para no avisar con el de la mañana.
    while (hora >= 20 && faltaBoletinNoche(leido.ultimo, hoy) && hora + 0.05 < ESPERA_BOLETIN) {
      console.log(`Falta el boletín de las 8 pm (${hora.toFixed(2)}); espero 3 minutos.`);
      await espera(180000);
      hora = horaCDMX();
      leido = await leerComunicados();
    }
    sinBoletinNoche = hora >= 20 && faltaBoletinNoche(leido.ultimo, hoy);
    const { general: info, regional } = leido;
    console.log('Último comunicado de la CAMe:', info);
    console.log('Contingencia regional:', regional);
    // Solo informa: no cambia qué autos particulares circulan ni manda avisos.
    if (regional?.activa) {
      const { url, ...r } = regional;
      await guardar(RUTA_REG, { ...r, fuente: url });
    } else if (regional || (await leer(RUTA_REG, {})).activa === undefined) {
      await guardar(RUTA_REG, { activa: false });
    }
    cont = aplicarComunicado(cont, info, hoy, manana, ahora);
    // Anoche se suspendió para hoy: hoy ya no hay contingencia.
    if (cont.fecha === hoy && !cont.activa) contingenciaHoy = false;
  } catch (e) {
    errorCAMe = e;
    console.warn('No pude leer la CAMe:', e.message);
  }
}
if (contingenciaHoy && cont.fecha !== hoy) cont.hubo = hoy;
await guardar(RUTA_CONT, cont);

// 2) Avisos.
let estado = await leer(RUTA_EST, {});
if (estado.fecha !== manana) estado = { fecha: manana, enviados: {}, recordatorios: {}, pendientes: {}, diario: {} };
estado.recordatorios ??= {};
estado.pendientes ??= {};
estado.diario ??= {};
// La contingencia de mañana sigue sin confirmar si hoy hubo y la CAMe no ha dicho nada de mañana.
const sinConfirmar = contingenciaHoy && cont.fecha !== manana;
const seLevanto = contingenciaHoy && cont.fecha === manana && !cont.activa;

async function publicar(t, msg) {
  if (SECO) { console.log(`[prueba] ${t}: ${msg.title} | ${msg.message.replace(/\n/g, ' ')}`); return true; }
  for (let intento = 0; intento < 4; intento++) {
    const res = await fetch(NTFY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: t, click: APP, ...msg }) });
    if (res.ok) return true;
    if (res.status !== 429) { console.warn(`ntfy rechazó ${t}: ${res.status}`); return false; }
    await espera(6000); // ntfy.sh limita las ráfagas; esperamos y reintentamos.
  }
  console.warn(`ntfy rechazó ${t}: demasiadas solicitudes`);
  return false;
}

const grupos = [['h0', '0', 'Holograma 0 y 00'], ['h1', '1', 'Holograma 1'], ['h2', '2', 'Holograma 2']];
let enviados = 0;

// Corrección de hoy: se avisó que no circulaban por contingencia y la CAMe la suspendió después.
if (cont.antes?.fecha === hoy && hora >= HORA_CORRECCION) {
  if (hora < 20) {
    for (const [, holo, nombre] of grupos) {
      for (let d = 0; d <= 9; d++) {
        if (consultar(hoy, holo, d, cont.antes).circula || !consultar(hoy, holo, d, cont).circula) continue;
        const t = tema(holo, d);
        const msg = { title: '✅ Corrección: hoy sí circulas', message: `${fechaLarga(hoy)}. ${nombre}, terminación ${d}.\nLa CAMe suspendió la contingencia anoche, después de nuestro aviso. Hoy aplica el Hoy No Circula normal.`, priority: 4, tags: ['car'] };
        for (const destino of [t, `${t}-diario`]) { enviados++; await publicar(destino, msg); }
      }
    }
  }
  delete cont.antes;
  await guardar(RUTA_CONT, cont);
}

for (const [, holo, nombre] of grupos) {
  for (let d = 0; d <= 9; d++) {
    const t = tema(holo, d);
    const r = consultar(manana, holo, d, cont);
    const quien = `${nombre}, terminación ${d}.`;
    const ojo = sinBoletinNoche && r.tipo === 'contingencia' ? '\nLa CAMe aún no publica el boletín de las 8 pm: puede cambiar.' : '';
    const noCircula = (titulo, prioridad) => ({ title: titulo, message: `${fechaLarga(manana)}, de 5:00 a 22:00 h. ${quien}\n${r.motivo}${ojo}`, priority: prioridad, tags: ['car'] });
    const siCircula = titulo => ({ title: titulo, message: `${fechaLarga(manana)}. ${quien}\n${r.motivo}`, priority: 3, tags: ['car'] });

    // Tema normal.
    const previo = estado.enviados[t];
    let msg = null;
    if (!r.circula && previo !== r.motivo && hora >= HORA_AVISO) {
      msg = r.tipo === 'contingencia' ? noCircula('⚠️ Contingencia: mañana no circulas', 4) : noCircula('🚫 Mañana no circulas', 3);
      estado.enviados[t] = r.motivo;
    } else if (r.circula && previo && previo !== 'circula') {
      msg = siCircula('✅ Cambio: mañana sí circulas');
      estado.enviados[t] = 'circula';
    } else if (r.circula && !previo && hora >= HORA_AVISO && (seLevanto || (estado.pendientes[t] && cont.fecha === manana))) {
      // Se levantó la contingencia, o sigue pero a este auto no le toca: se cumple el "te aviso" pendiente.
      msg = siCircula(seLevanto ? '✅ Se levantó la contingencia: mañana sí circulas' : '✅ Confirmado: mañana sí circulas');
      estado.enviados[t] = 'circula';
    } else if (r.circula && !previo && sinConfirmar && hora >= HORA_AVISO && !estado.pendientes[t]) {
      msg = { title: '⏳ Contingencia sin confirmar', message: `Hoy hubo contingencia y la CAMe aún no publica el boletín para mañana, ${fechaLarga(manana)}. ${quien}\nCon la regla normal sí circulas. Te aviso en cuanto la CAMe confirme.`, priority: 3, tags: ['car'] };
      estado.pendientes[t] = true;
    } else if (!r.circula && hora >= HORA_RECORDATORIO && !estado.recordatorios[t]) {
      msg = noCircula('⏰ Recordatorio: mañana no circulas', 3);
    }
    // Quien recibe cualquier aviso después de las 11 pm ya no necesita el recordatorio.
    if (msg && hora >= HORA_RECORDATORIO) estado.recordatorios[t] = true;
    if (msg) {
      enviados++;
      if (!(await publicar(t, msg))) { delete estado.enviados[t]; delete estado.pendientes[t]; }
    }

    // Tema diario: todas las noches, y otra vez si algo cambia.
    const td = `${t}-diario`;
    const clave = r.circula ? 'circula' : r.motivo;
    const previoDiario = estado.diario[td];
    if (hora >= HORA_AVISO && previoDiario !== clave) {
      const m = r.circula
        ? siCircula(previoDiario ? '✅ Cambio: mañana sí circulas' : '✅ Mañana sí circulas')
        : noCircula(r.tipo === 'contingencia' ? '⚠️ Contingencia: mañana no circulas' : (previoDiario ? '🚫 Cambio: mañana no circulas' : '🚫 Mañana no circulas'), r.tipo === 'contingencia' ? 4 : 3);
      enviados++;
      if (await publicar(td, m)) estado.diario[td] = clave;
    }
  }
}
await guardar(RUTA_EST, estado);
console.log(`Mañana ${manana}, hora CDMX ${hora.toFixed(2)}: ${enviados} avisos.`);

// Si no se pudo leer la CAMe, la corrida queda en rojo para que GitHub avise por correo al dueño del repo.
if (errorCAMe) {
  console.error(`::error::No se pudo leer la CAMe: ${errorCAMe.message}`);
  process.exitCode = 1;
}
