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
  if (!g) return { circula: true, seguro: true, motivo: `Hay contingencia Fase ${fase}, pero los vehículos exentos no tienen restricción.` };
  if (g === 'h2') return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: no circula ningún holograma 2.` };
  const lista = g === 'h1' ? c.h1 : c.h0;
  if (!Array.isArray(lista)) {
    return { circula: false, seguro: false, motivo: `Hay contingencia ambiental Fase ${fase}. No pudimos leer qué terminaciones de holograma ${g === 'h1' ? '1' : '0 y 00'} descansan: revisa el comunicado oficial.` };
  }
  if (lista.length === 10) {
    return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: no circula ningún holograma ${g === 'h1' ? '1' : '0 ni 00'}.` };
  }
  if (lista.map(Number).includes(d)) {
    return { circula: false, seguro: true, motivo: `Contingencia ambiental Fase ${fase}: no circulan las placas con holograma ${g === 'h1' ? '1' : '0 y 00'} y terminación ${lista.join(', ')}.` };
  }
  return { circula: true, seguro: true, motivo: `Hay contingencia Fase ${fase}, pero tu terminación no está en la lista de restricción.` };
}

// Resultado combinado para una fecha.
export function consultar(fecha, holograma, digito, contingencia) {
  const normal = reglaNormal(fecha, holograma, digito);
  const cont = reglaContingencia(contingencia, fecha, holograma, digito);
  if (!normal.circula) return { circula: false, tipo: 'normal', motivo: normal.motivo, contingencia: !!cont };
  if (cont && !cont.circula) return { circula: false, tipo: 'contingencia', motivo: cont.motivo, seguro: cont.seguro, contingencia: true };
  return { circula: true, tipo: cont ? 'contingencia' : 'normal', motivo: cont ? cont.motivo : normal.motivo, contingencia: !!cont };
}

// Contingencia regional: la CAMe la declara en una sola de las cinco zonas del Valle de México.
// Los autos particulares quedan exentos de cualquier restricción adicional al Hoy No Circula normal.
// Zonas y exención: Gaceta del Gobierno del Edomex, 28 de mayo de 2019, programa de contingencias (numeral X.2).
export const ZONAS = {
  noreste: { alcaldias: ['Gustavo A. Madero'], municipios: ['Acolman', 'Atenco', 'Axapusco', 'Chiautla', 'Chicoloapan', 'Chiconcuac', 'Chimalhuacán', 'Coacalco', 'Ecatepec', 'Hueypoxtla', 'Ixtapaluca', 'Jaltenco', 'La Paz', 'Nextlalpan', 'Nezahualcóyotl', 'Nopaltepec', 'Otumba', 'Papalotla', 'San Martín de las Pirámides', 'Tecámac', 'Temascalapa', 'Teotihuacán', 'Tepetlaoxtoc', 'Texcoco', 'Tezoyuca', 'Tonanitla', 'Zumpango'] },
  noroeste: { alcaldias: ['Azcapotzalco', 'Miguel Hidalgo'], municipios: ['Apaxco', 'Atizapán de Zaragoza', 'Coyotepec', 'Cuautitlán', 'Cuautitlán Izcalli', 'Huehuetoca', 'Isidro Fabela', 'Jilotzingo', 'Melchor Ocampo', 'Naucalpan', 'Nicolás Romero', 'Teoloyucan', 'Tepotzotlán', 'Tequixquiac', 'Tlalnepantla', 'Tultepec', 'Tultitlán', 'Villa del Carbón'] },
  centro: { alcaldias: ['Benito Juárez', 'Cuauhtémoc', 'Iztacalco', 'Venustiano Carranza'], municipios: [] },
  sureste: { alcaldias: ['Iztapalapa', 'Milpa Alta', 'Tláhuac', 'Xochimilco'], municipios: ['Amecameca', 'Atlautla', 'Ayapango', 'Chalco', 'Cocotitlán', 'Ecatzingo', 'Juchitepec', 'Ozumba', 'Temamatla', 'Tenango del Aire', 'Tepetlixpa', 'Tlalmanalco', 'Valle de Chalco'] },
  suroeste: { alcaldias: ['Álvaro Obregón', 'Coyoacán', 'Cuajimalpa', 'La Magdalena Contreras', 'Tlalpan'], municipios: ['Huixquilucan'] },
};

// Otras restricciones que puede traer un boletín. Solo se muestran las que el boletín menciona.
export const MEDIDAS = {
  foraneos: 'Foráneos, sin holograma, con permiso, pase turístico o placas de letras: igual que el holograma 2.',
  taxis: 'Taxis a los que les toque descansar: de 10:00 a 22:00 h.',
  carga: 'Vehículos de carga: no circulan de 6:00 a 10:00 h.',
  gas: 'Reparto de gas L.P. a tanques estacionarios sin válvula de desconexión seca: descansa el 50%.',
  oficiales: 'Vehículos oficiales administrativos: descansan según su placa.',
  industria: 'Industria que emite partículas: debe bajar sus emisiones.',
  construccion: 'Obras de construcción y demolición: suspendidas.',
  hornos: 'Hornos artesanales de ladrillo y cerámica: suspendidos.',
  quemas: 'Prohibido quemar materiales y residuos.',
  exterior: 'Recomendación: evita el ejercicio y las actividades al aire libre.',
};

export function textoMedidas(c) {
  return (c.medidas || []).filter(m => MEDIDAS[m]).map(m =>
    m === 'oficiales' && c.oficiales ? `Vehículos oficiales administrativos: descansan los de placa ${c.oficiales}.` : MEDIDAS[m]);
}

// Contingencia regional vigente para mostrar. `r` es data/regional.json. Devuelve null si no hay.
// Mientras dura hay tres boletines al día: si el último es de antes de ayer, el dato ya no es confiable.
export function regionalVigente(r, hoy) {
  if (!r || !r.activa || !r.fecha) return null;
  const ayer = fechaCDMX(-1, new Date(hoy + 'T18:00:00Z'));
  if (r.fecha < ayer || r.fecha > hoy) return null;
  return { fase: r.fase || 'I', contaminante: r.contaminante || null, zona: r.zona || null, lugares: ZONAS[r.zona] || null, medidas: textoMedidas(r), revisar: !!r.revisar, fecha: r.fecha, fuente: r.fuente || null };
}

// Tema de ntfy para una combinación.
export const PREFIJO_TEMA = 'hncdmx-avisos';
export function tema(holograma, digito) {
  const g = grupo(holograma);
  return g ? `${PREFIJO_TEMA}-${g}-${digito}` : null;
}
