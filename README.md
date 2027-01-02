# ¿Circulo mañana? · Hoy No Circula CDMX

App web gratuita: pones la terminación de tu placa y tu holograma y te dice si circulas hoy, mañana y los próximos días. También te avisa la víspera si no circulas, por calendario o por contingencia ambiental.

**App:** https://gabmexi.github.io/hoy-no-circula/

## Cómo funciona

- `index.html`, `app.js`, `reglas.js`: la app (PWA). Tus datos se quedan en tu celular.
- `reglas.js`: reglas del programa (lunes a viernes por terminación, sábados por holograma, contingencia).
- `.github/workflows/avisos.yml`: cada 30 min (a los :15 y :45), de 10:15 am a 11:45 pm (hora CDMX), lee los boletines de la CAMe en gob.mx (solo cuentan los que dicen "Mañana … deberán suspender su circulación" o "se suspende"), guarda la contingencia en `data/contingencia.json` y manda los avisos por [ntfy](https://ntfy.sh). El aviso de la víspera sale a las 8:15 pm (ya con el boletín de las 8 pm), los cambios posteriores al momento. Si hay contingencia y el boletín de las 8 pm se retrasa, lo espera hasta las 9 pm; si una contingencia se suspende después del aviso, corrige lo de hoy de día. A las 11 pm manda un recordatorio solo a quien no circula. Si no puede leer la CAMe, la corrida queda en rojo y GitHub te avisa por correo.
- Contingencias regionales (una sola zona del Valle): se guardan en `data/regional.json` y la app las muestra con sus restricciones. No cambian si tu auto circula ni mandan avisos: los particulares quedan exentos de restricciones adicionales.
- Cada combinación de holograma y terminación tiene un tema de ntfy: `hncdmx-avisos-h1-7` (holograma 1, terminación 7). El 0 y el 00 comparten tema (`h0`). Los exentos no reciben avisos.

## Capturar una contingencia a mano

Si la lectura automática falla: **Actions → Avisos Hoy No Circula → Run workflow**, elige la fase (`I`, `II` o `ninguna`) y escribe las terminaciones de holograma 1 y de 0/00 que no circulan, tal como vienen en el comunicado de la CAMe. Lo capturado a mano tiene prioridad para ese día.

## Pruebas

```
npm test
DRY_RUN=1 SIN_CAME=1 HORA_AVISO=0 node scripts/avisar.js   # muestra los avisos sin mandarlos
```

Fuentes de las reglas: SEDEMA y CAMe. Ante cualquier diferencia manda lo que publique la autoridad.

## Licencia y crédito

Código abierto bajo la [licencia MIT](LICENSE): puedes usarlo, copiarlo y modificarlo, siempre que conserves el aviso de autoría.

Hecho por Gabriel · [@TheGabmexi](https://www.youtube.com/@TheGabmexi) en YouTube y [TikTok](https://www.tiktok.com/@thegabmexi).
