// Reglas del Hoy No Circula en la CDMX. Se usa en el navegador y en Node (GitHub Actions).
// Fuente: programa vigente de SEDEMA/CAMe (lunes a sábado, 5:00 a 22:00 h).

export const ZONA = 'America/Mexico_City';

export const HOLOGRAMAS = [
  { id: '00', nombre: 'Holograma 00' },
  { id: '0', nombre: 'Holograma 0' },
  { id: '1', nombre: 'Holograma 1' },
  { id: '2', nombre: 'Holograma 2' },
  { id: 'exento', nombre: 'Exento (eléctrico o híbrido)' },
];

// Día de la semana (1 = lunes ... 5 = viernes) → terminaciones y color de engomado.
export const CALENDARIO = {
  1: { digitos: [5, 6], engomado: 'amarillo' },
  2: { digitos: [7, 8], engomado: 'rosa' },
  3: { digitos: [3, 4], engomado: 'rojo' },
  4: { digitos: [1, 2], engomado: 'verde' },
  5: { digitos: [9, 0], engomado: 'azul' },
};

// Situación del auto. Fuente: Programa de Verificación Vehicular 2.º semestre 2026
// (Gaceta Oficial CDMX, 1 de julio de 2026, numerales 4.22, 4.23, 5.1.2 y 8.6.1.1).
export const SITUACIONES = [
  { id: 'verificado', nombre: 'Verificado', desc: 'Con holograma vigente' },
  { id: 'sin-verificar', nombre: 'Sin verificar', desc: 'Vencida, rechazada o auto nuevo que pasó los 180 días' },
  { id: 'permiso', nombre: 'Permiso para circular', desc: 'Permiso provisional, sin placas' },
  { id: 'foraneo', nombre: 'Placas de otro estado', desc: 'O extranjeras, sin holograma ni Pase Turístico' },
  { id: 'pase', nombre: 'Pase Turístico', desc: 'Vigente, para placas de otro estado' },
];

// Con qué holograma se trata el auto según su situación.
export function hologramaEfectivo(situacion, holograma) {
  if (!situacion || situacion === 'verificado') return holograma;
  if (situacion === 'pase') return 'pase';
  return '2';
}

// El permiso provisional no tiene placa: descansa los viernes, como terminación 9 y 0.
export function digitoEfectivo(situacion, digito) {
  return situacion === 'permiso' ? 9 : digito;
}

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Grupo de aviso: el 00 y el 0 tienen las mismas reglas.
export function grupo(holograma) {
  if (holograma === '00' || holograma === '0') return 'h0';
  if (holograma === '1') return 'h1';
  if (holograma === '2') return 'h2';
  return null;
}

// Fecha "AAAA-MM-DD" en la zona de la CDMX, desplazada `dias` días.
export function fechaCDMX(dias = 0, ahora = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
  if (!dias) return p;
  const d = new Date(p + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function horaCDMX(ahora = new Date()) {
  const h = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ahora);
  const [hh, mm] = h.split(':').map(Number);
  return hh + mm / 60;
}

function partes(fecha) {
  const d = new Date(fecha + 'T12:00:00Z');
  return { dia: d.getUTCDay(), num: d.getUTCDate(), mes: d.getUTCMonth() };
}

export function fechaLarga(fecha) {
  const { dia, num, mes } = partes(fecha);
  return `${DIAS[dia]} ${num} de ${MESES[mes]}`;
}

// Qué sábado del mes es (1 a 5).
export function numeroSabado(fecha) {
  return Math.ceil(partes(fecha).num / 7);
}

// Regla normal (sin contingencia). Devuelve { circula, motivo }.
export function reglaNormal(fecha, holograma, digito) {
  const { dia } = partes(fecha);
  const d = Number(digito);
  if (holograma === 'exento' || holograma === '00' || holograma === '0') {
    return { circula: true, motivo: holograma === 'exento' ? 'Los vehículos exentos circulan diario.' : `El holograma ${holograma} circula diario cuando no hay contingencia.` };
  }
  if (dia === 0) return { circula: true, motivo: 'En domingo no aplica el Hoy No Circula.' };
  if (dia >= 1 && dia <= 5) {
    const c = CALENDARIO[dia];
    if (c.digitos.includes(d)) {
      return { circula: false, motivo: `Los ${DIAS[dia]} no circulan las placas con terminación ${c.digitos.join(' y ')} (engomado ${c.engomado}).` };
    }
    return { circula: true, motivo: `Los ${DIAS[dia]} solo descansan las placas ${c.digitos.join(' y ')}.` };
  }
  // Sábado
  if (holograma === '2') return { circula: false, motivo: 'El holograma 2 no circula ningún sábado.' };
  const n = numeroSabado(fecha);
  if (n === 5) return { circula: true, motivo: 'Es el quinto sábado del mes: el holograma 1 circula.' };
  const impar = d % 2 === 1;
  const tocanImpares = n === 1 || n === 3;
  if (impar === tocanImpares) {
    return { circula: false, motivo: `Es el ${n}.º sábado del mes: no circulan las placas ${tocanImpares ? 'impares' : 'pares'} con holograma 1.` };
  }
  return { circula: true, motivo: `Es el ${n}.º sábado del mes: este sábado descansan las placas ${tocanImpares ? 'impares' : 'pares'} con holograma 1.` };
}

// Contingencia para una fecha. `c` es el contenido de data/contingencia.json.
// Devuelve null si no hay, o { circula, motivo, seguro }.
export function reglaContingencia(c, fecha, holograma, digito) {
  if (!c || !c.activa || c.fecha !== fecha) return null;
  const fase = c.fase || 'I';
  const d = Number(digito);
  const g = grupo(holograma);
  if (holograma === 'pase') return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: el Pase Turístico no vale en contingencia; no circulas, igual que el holograma 2.` };
  if (!g) return { circula: true, seguro: true, motivo: `Hay contingencia Fase ${fase}, pero los vehículos exentos no tienen restricción.` };
  if (g === 'h2') return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: no circula ningún holograma 2.` };
  const lista = g === 'h1' ? c.h1 : c.h0;
  if (!Array.isArray(lista)) {
    return { circula: false, seguro: false, motivo: `Hay contingencia ambiental Fase ${fase}. No pudimos leer qué terminaciones de holograma ${g === 'h1' ? '1' : '0 y 00'} descansan: revisa el comunicado oficial.` };
  }
  if (lista.map(Number).includes(d)) {
    return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: no circulan las placas con holograma ${g === 'h1' ? '1' : '0 y 00'} y terminación ${lista.join(', ')}.` };
  }
  return { circula: true, seguro: true, motivo: `Hay contingencia Fase ${fase}, pero tu terminación no está en la lista de restricción.` };
}

// Restricción de lunes a viernes de 5:00 a 11:00 (foráneos sin pase y permiso provisional).
const MATUTINA = {
  foraneo: { dias: [1, 2, 3, 4, 5], motivo: 'Con placas de otro estado y sin Pase Turístico no circulas de lunes a viernes de 5:00 a 11:00. Después de las 11:00 sí.' },
  permiso: { dias: [1, 2, 3, 4], motivo: 'Con permiso provisional no circulas de lunes a jueves de 5:00 a 11:00. Después de las 11:00 sí.' },
};
const PREFIJO = {
  'sin-verificar': 'Sin verificación vigente circulas como holograma 2. ',
  permiso: '',
  foraneo: 'Sin holograma ni Pase Turístico circulas como holograma 2. ',
};

// Regla normal según la situación del auto.
export function reglaSituacion(fecha, situacion, holograma, digito) {
  if (situacion === 'pase') return { circula: true, motivo: 'Con Pase Turístico vigente no aplica el Hoy No Circula (salvo contingencia).' };
  const r = reglaNormal(fecha, hologramaEfectivo(situacion, holograma), digitoEfectivo(situacion, digito));
  if (!(situacion in PREFIJO)) return r;
  const m = MATUTINA[situacion];
  if (r.circula && m && m.dias.includes(partes(fecha).dia)) return { circula: true, parcial: true, motivo: m.motivo };
  if (situacion === 'permiso' && !r.circula) return { ...r, motivo: 'El permiso provisional cuenta como holograma 2: no circula los viernes ni ningún sábado.' };
  return { ...r, motivo: PREFIJO[situacion] + r.motivo };
}

// Resultado combinado para una fecha. `parcial` = no circula de 5:00 a 11:00.
export function consultar(fecha, holograma, digito, contingencia, situacion = 'verificado') {
  const normal = reglaSituacion(fecha, situacion, holograma, digito);
  holograma = hologramaEfectivo(situacion, holograma);
  digito = digitoEfectivo(situacion, digito);
  const cont = reglaContingencia(contingencia, fecha, holograma, digito);
  if (!normal.circula) return { circula: false, tipo: 'normal', motivo: normal.motivo, contingencia: !!cont };
  if (cont && !cont.circula) return { circula: false, tipo: 'contingencia', motivo: cont.motivo, seguro: cont.seguro, contingencia: true };
  return { circula: true, parcial: !!normal.parcial, tipo: cont ? 'contingencia' : 'normal', motivo: cont ? `${normal.parcial ? normal.motivo + ' ' : ''}${cont.motivo}` : normal.motivo, contingencia: !!cont };
}

// Tema de ntfy para una combinación.
export const PREFIJO_TEMA = 'hncdmx-avisos';
export function tema(holograma, digito) {
  const g = grupo(holograma);
  return g ? `${PREFIJO_TEMA}-${g}-${digito}` : null;
}
