# Recorrido por el código del piloto

Para quien sabe JS básico (closures, clases, métodos de arrays, `async/await`) y quiere entender
**qué hace cada pieza nueva y por qué está hecha así**. Lee los archivos al lado de esta guía.

## El mapa

```
index.html        formulario, selector demo/piloto, panel "Tus datos" (HTML estático)
src/
  schema.js       PURO: forma de los datos guardados, migraciones, validación de la copia
  storage.js      localStorage: leer/escribir con manejo de errores (usa schema.js)
  pilot.js        PURO: crear/editar reseñas del piloto, estados, feedback, estadísticas
  csv.js          PURO: generar el CSV
  reviews.js      (existía) + classifyReview, compartida por demo y piloto
  ui.js           (existía) tarjetas; ahora con feedback, nota, Editar y Borrar
  pilot-ui.js     DOM del formulario y del panel de datos
  download.js     guardar un archivo (compartir en el teléfono / descargar en el computador)
  main.js         estado de la app y todo lo que conecta lo anterior
  *.test.js       pruebas con node:test
scripts/
  feedback-to-cases.js   del feedback del piloto a borradores de casos de prueba
```

La idea que organiza todo: **separar lo puro de lo que toca el mundo**. Un archivo "puro" no
toca `localStorage`, ni el DOM, ni la hora actual (la recibe como parámetro). Por eso
`schema.js`, `pilot.js` y `csv.js` se prueban con `node --test` sin navegador. Lo que sí toca el
mundo (`storage.js`, `pilot-ui.js`, `download.js`, `main.js`) queda delgado y fácil de revisar.

---

## src/schema.js: qué se guarda y cómo se actualiza

**`SCHEMA_VERSION = 2`.** Todo lo que se guarda va dentro de un "sobre":
`{ schemaVersion: 2, ...datos }`. La versión 1 era la clave vieja `review-alert:estados`, que no
tenía número. ¿Por qué el número? Si en el futuro cambia la forma de los datos, el código nuevo
sabe qué tiene enfrente y cómo convertirlo.

**`readEnvelope(value)`** devuelve `{ status, value }`, con `status` igual a `'ok'`, `'invalid'`
o `'newer'`. `'newer'` significa que lo guardó una versión **más nueva** de Toque. Puede pasar si
el teléfono tiene en caché una versión vieja de la app mientras los datos ya los escribió una
nueva. En ese caso, el código viejo **no debe sobrescribirlos**: los dañaría.

**`migrateLegacyStatuses(legacy)`** convierte el mapa viejo `{ "3": "reportada", "5": {...} }`
al formato nuevo. Fíjate en `cleanDemoRecord`: acepta tanto el texto suelto (`"reportada"`, el
formato más antiguo) como el objeto, y descarta lo que no reconoce. Regla general: **los datos
guardados son entrada no confiable**. Pudieron escribirlos versiones viejas, otra pestaña o un
archivo importado.

**`sanitizePilotReview(raw)`** valida una reseña del piloto campo por campo y rellena los valores
por defecto. Devuelve `null` si la reseña no se puede usar (sin id, con estrellas fuera de 1 a 5,
etc.). Hay detalles que mantienen el dato coherente: una reseña `pendiente` no puede tener
`handledAt`, y una nota sin opinión se descarta.

**`normalizePilotData(value)`** aplica lo anterior a todas las reseñas, elimina ids repetidos con
un `Set` y cuenta cuántas descartó (`dropped`), para que la app pueda avisarlo.

**`createBackup` / `parseBackup`**: la copia de seguridad es un JSON con `kind: 'toque-pilot-backup'`
(para no confundirla con otro JSON cualquiera), la versión, la fecha y las reseñas. `parseBackup`
nunca lanza excepciones: devuelve `{ ok: false, error: 'mensaje en español' }`, y así la interfaz
solo muestra el mensaje.

## src/storage.js: leer y escribir sin perder datos

Tres claves separadas: `toque:demo`, `toque:pilot` y `toque:settings`. **Que sean claves distintas
es lo que garantiza que el modo demo nunca pise los datos del piloto.**

- **`readRaw(key)` / `writeRaw(key, value)`** envuelven `localStorage` en `try/catch`.
  `localStorage` puede fallar de dos formas: no estar disponible (modo privado o datos
  bloqueados) o estar lleno (`QuotaExceededError`; cada navegador lo nombra distinto, de ahí
  `isQuotaError`). Cuando falla, el valor queda en `memory`, un `Map` en memoria. La app sigue
  funcionando y `storageHealth()` dice `persistent: false`, para que `main.js` muestre el aviso
  "descarga una copia ahora".
- **JSON corrupto**: en vez de botarlo, `readRaw` lo copia a `toque:pilot:corrupt` antes de
  empezar de cero. Así siempre se puede recuperar a mano.
- **`readOnly`** (un `Set`) guarda las claves que escribió una versión más nueva. `writeRaw` se
  niega a sobrescribirlas.
- **`runMigrations()`** corre una vez al arrancar. El orden importa: primero **escribe** la clave
  nueva y solo **si eso funcionó** borra la vieja. Si se borrara primero y la escritura fallara,
  los datos se perderían.
- **`snapshotAll()` / `restoreSnapshot()`** guardan una copia de todas las claves para poder
  deshacer "Borrar todos los datos" durante unos segundos.
- **`requestPersistentStorage()`** le pide al navegador que no borre nuestros datos cuando falte
  espacio. El navegador decide solo (a las apps instaladas casi siempre se lo concede). Usa
  `async/await` con `try/catch` porque en navegadores viejos la función no existe.

`getRecord` / `setRecord` conservan **la misma firma que antes**, así que la lógica del modo demo
en `main.js` casi no cambió.

## src/reviews.js: `classifyReview(text, rating)`

Antes, la regla "si el detector la marca → reportar; si tiene 1 o 2 estrellas → responder" vivía
dentro de `prepareReview`. La saqué a una función exportada para que las reseñas del piloto usen
**exactamente la misma regla** que las del demo. Fíjate en la desestructuración
`const { accion, ...analysis } = classifyReview(...)`: separa `accion` y deja el resto en
`analysis`.

## src/pilot.js: el modelo del piloto

Todas las funciones reciben una reseña y **devuelven una nueva**. Nunca modifican la que reciben:

```js
export function setPilotStatus(review, status, now = new Date()) {
  const handled = HANDLED_STATUSES.includes(status);
  return { ...review, status: handled ? status : 'pendiente', handledAt: handled ? now.toISOString() : null };
}
```

`{ ...review, status }` crea un objeto nuevo con todo lo de `review` y `status` reemplazado. ¿Por
qué tanto cuidado? Porque así **deshacer es gratis**: `main.js` guarda el arreglo anterior y, si
la dueña toca "Deshacer", lo vuelve a poner. Si mutáramos los objetos, el "anterior" también
habría cambiado. La prueba `functions never mutate the review they receive` usa
`Object.freeze` para comprobarlo: un objeto congelado lanza error si alguien intenta modificarlo.

`now = new Date()` como parámetro por defecto: en la app no se pasa nada y se usa la hora actual.
En las pruebas se pasa una fecha fija, y así los resultados siempre son iguales.

- **`localDay(date)`**: "2026-12-13" en la hora **local**. `toISOString()` da la fecha en UTC, y
  a las 8 p. m. en Colombia (UTC-5) ya sería el día siguiente.
- **`newReviewId()`**: `p-` + la hora en base 36 + 4 caracteres al azar. Es único en el teléfono,
  no necesita servidor y ordena más o menos por fecha.
- **`validateReviewInput(input, today)`** devuelve `{ ok: true, values }` o
  `{ ok: false, errors: { campo: 'mensaje' } }`. Compara fechas como texto (`date > today`), lo
  que funciona porque el formato AAAA-MM-DD ordena igual que las fechas.
- **`createPilotReview(values)`** pasa la reseña por el detector y guarda el resultado
  (`flagged`, `reasons`, `action`) **en la reseña**. ¿Por qué no recalcularlo cada vez? Porque la
  opinión "Útil" o "Falsa alarma" se refiere a lo que dijo el detector **en ese momento**. Si el
  detector mejora, la evidencia vieja no debe cambiar sola.
- **`updatePilotReview(review, values)`** vuelve a correr el detector. Si la reseña cambia de cola
  (de "reportar" a "responder", por ejemplo), reinicia el estado y el feedback: eran respuestas
  sobre una alerta que ya no existe. `Object.assign(updated, {...})` copia varias propiedades a
  la vez sobre el objeto nuevo.
- **`setPilotFeedback(review, verdict, note)`**: `verdict` es `'useful'`, `'false_alarm'`,
  `'missed'` o `null` (quitar).
- **`effectiveAction(review)`**: si la dueña marcó "Debió alertar", la reseña pasa a la cola de
  reportar. La decisión fue de ella, no del detector, y por eso `flagged` sigue en `false`.
- **`toCardModel(review)`** traduce una reseña del piloto (nombres en inglés) a la forma que ya
  entendía `ui.js` (`motivos`, `accion`, `estado`). Es un *adaptador*: gracias a él, el código de
  las tarjetas no hubo que reescribirlo.
- **`median(numbers)`**: ordena **una copia** (`[...numbers].sort(...)`, porque `sort` modifica
  el arreglo original) y toma el del medio, o el promedio de los dos del medio si la cantidad es
  par. Ojo con `sort((a, b) => a - b)`: sin esa función, `sort` ordena como texto y `[10, 9]`
  quedaría `[10, 9]`.
- **`feedbackStats(reviews)`**: puros `filter` + `length`. Las proporciones devuelven `null`
  cuando el denominador es 0 (dividir entre 0 en JS da `NaN`, y eso no le sirve a nadie).

## src/platform.js: ¿dónde está corriendo la app?

Tres funciones puras. `main.js` lee `navigator` y `matchMedia` y les pasa los valores, así que se
prueban en Node (`platform.test.js`) con user agents de ejemplo.

- **`isIOSDevice({ userAgent, platform, maxTouchPoints })`**: busca "iPhone/iPad/iPod" en el
  user agent. El truco es el iPad: desde iPadOS 13 se presenta como un Mac (`platform` igual a
  `'MacIntel'`), pero un Mac no tiene pantalla táctil, así que `maxTouchPoints > 1` lo delata.
  `main.js` le pasa `navigator` completo y la desestructuración en los parámetros toma solo esas
  tres propiedades.
- **`isStandalone(...)`**: ¿se abrió desde el ícono? Los iOS viejos solo tienen
  `navigator.standalone`; los navegadores nuevos responden a la media query
  `(display-mode: standalone)`. Basta con que una diga que sí.
- **`isEntryBlocked({ ios, standalone, override })`**: bloquea solo en iOS fuera de la app
  instalada. `override` viene de `?navegador=1` (guardado en `sessionStorage`, que se borra al
  cerrar la pestaña) para poder probar las previews de Vercel.

En `main.js`, `entryBlocked` se calcula **una sola vez** al arrancar: la pestaña y el ícono son
contextos distintos, así que no cambia mientras la app está abierta. Con eso `render()` oculta
el formulario, las tarjetas reciben `editable: false` (sin botón Editar) y `onSubmit`/`onEdit`
salen temprano por si acaso.

**`lastBackupText(lastBackupAt, formatDate)`** (en `pilot.js`) arma "Última copia: …" o
"Sin copias todavía". Recibe la función que formatea la fecha como parámetro (*inyección de
dependencias*): en la app es un `Intl.DateTimeFormat('es-CO')`, y en la prueba una función
simple, para que el resultado no dependa del idioma de la máquina.

## src/csv.js: el CSV

- **`csvCell(value)`** aplica dos reglas:
  1. Si el valor tiene coma, comillas o salto de línea, va entre comillas, y las comillas internas
     se duplican (`"` → `""`). Es el estándar RFC 4180.
  2. Si un **texto** empieza por `=`, `+`, `-` o `@`, se le antepone `'`. Sin eso, una reseña que
     empiece por `=HYPERLINK(...)` se ejecutaría como fórmula al abrir el archivo en Excel
     ("inyección CSV"). Los números no se tocan, por eso se revisa `typeof value === 'string'`.
- **`toCsv(header, rows)`** une todo con `\r\n` y antepone `﻿` (el BOM). Sin el BOM, Excel
  abre "reseÃ±a" en vez de "reseña".
- **`pilotCsv(reviews, { includeText })`**: `flagged` sale como `1/0` para que `SUMA()` cuente
  las alertas. El texto y las notas solo salen si `includeText` es `true`. El autor no sale nunca.

## src/download.js: `saveFile(filename, content, mimeType)`

Crea un `Blob` (un archivo en memoria). En el teléfono intenta `navigator.share({ files })`, que
abre el menú de compartir (Guardar en Archivos, Drive...), porque en una app instalada en iPhone
la descarga clásica no es confiable. Si la dueña cierra el menú, el error es `AbortError` y
devolvemos `false`, sin intentar otra cosa. En el computador, o si compartir no existe, usa el
truco clásico: un `<a download>` con `URL.createObjectURL(blob)` al que se le hace clic desde el
código. Después se libera la memoria con `revokeObjectURL`.

Un detalle: `navigator.share` solo funciona si se llama **justo después de un toque** de la
usuaria. Por eso `exportBackup` en `main.js` no hace ningún `await` antes de llamar a `saveFile`.

## src/pilot-ui.js: formulario y panel

**`initReviewForm(form, { onSubmit, onCancel })`** es un ejemplo de **closure**. La variable
`editingId` se declara dentro de la función, y las funciones internas (`fill`, `reset`,
`setEditing`) la leen y la cambian. Al final, la función devuelve un objeto con esas funciones:

```js
return { fill, reset, showErrors, focusFirstField, getEditingId: () => editingId };
```

Desde afuera nadie puede tocar `editingId` directamente, solo a través de esas funciones. Es lo
mismo que haría una clase con un campo privado, pero sin `class`.

- `new FormData(form)` lee todos los campos de una vez. `Object.fromEntries(FIELDS.map(...))`
  arma `{ author, rating, text, date }`. Si no hay estrellas marcadas, `data.get('rating')` da
  `null`, y por eso está el `?? ''`.
- **Alta rápida**: después de guardar, `main.js` llama a `form.reset()` (vacía los campos y pone
  la fecha de hoy) y a `form.focusFirstField()`.
- **Errores**: cada campo tiene un `<p data-error-for="...">`. `showErrors` escribe el mensaje,
  marca `aria-invalid="true"` (que los lectores de pantalla anuncian y el CSS pinta de rosado) y
  lleva el foco al primer campo con error.
- **`initDataPanel`** solo conecta botones con callbacks. Detalle: `fileInput.value = ''` después
  de leer el archivo, para que elegir **el mismo archivo** otra vez vuelva a disparar `change`.
- **`renderPilotStats`** dibuja las cifras con un `<dl>` (lista de definiciones: término y valor).

## src/ui.js: las tarjetas

- `createCard(review, handlers)` ahora recibe un **objeto de manejadores** en lugar de una sola
  función. Las tarjetas del demo solo usan `handlers.onAction`. Las del piloto (`review.pilot`)
  usan además `onFeedback`, `onOpenNote`, `onFeedbackNote`, `onEdit` y `onDelete`.
- `createFeedback` muestra "¿Esta alerta fue útil? Útil / Falsa alarma" si la reseña está marcada,
  o "Debió alertar" si no lo está. Si ya hay opinión, muestra la etiqueta, la nota y los botones
  para cambiarla.
- `createNoteEditor` usa un `<form>` pequeño con `submit`, así el teclado del teléfono puede
  enviarlo. `requestAnimationFrame` espera a que la tarjeta esté en la página antes de poner el
  foco.

## src/main.js: el director de orquesta

- **`state`** es un solo objeto con todo lo que la pantalla necesita. **`render()`** dibuja la
  pantalla a partir de `state`, siempre completa. Es el mismo patrón que ya existía: cambia
  `state` y llama a `render()`.
- **`currentList()`** elige la fuente según el modo: las reseñas del demo con sus estados, o las
  del piloto convertidas con `toCardModel`.
- **`commitPilot(reviews)`** es el único lugar donde cambian los datos del piloto: actualiza
  `state`, guarda y dibuja. Que haya **un solo camino** evita olvidar guardar en algún botón.
- **`changePilotReview(id, fn, message)`** es una función de orden superior: recibe `fn` (por
  ejemplo `(r) => setPilotStatus(r, 'reportada')`), la aplica a una reseña y muestra el aviso
  emergente con "Deshacer". El deshacer es un closure que recuerda `previous`:
  `toast(message, () => commitPilot(previous))`.
- **Avisos** (`buildNotices`): falla al guardar, versión más nueva, reseñas dañadas, recordatorio
  de copia semanal y modo demo.
- **`importBackup`**: `await file.text()` lee el archivo y `parseBackup` lo valida. Antes de
  reemplazar los datos pide confirmación, y después ofrece deshacer.
- **`clearAll`**: `confirm()`, luego `snapshotAll()`, luego `clearAllData()`, y un aviso con
  deshacer que restaura la instantánea.
- El evento **`storage`** se dispara cuando **otra pestaña** cambia `localStorage`. Así, dos
  pestañas abiertas no se pisan.

## scripts/feedback-to-cases.js

Script de Node (no corre en el navegador). Lee la copia JSON con `readFileSync`, la valida con el
mismo `parseBackup` de la app, filtra las reseñas con `false_alarm` o `missed` y vuelve a pasar
cada una por el detector **actual**. Imprime si el detector "todavía se equivoca" y un borrador
con el formato del arreglo `cases` de `detector.test.js`. `quote` escapa comillas y barras
invertidas para que el borrador sea JS válido. Nunca escribe archivos: el paso de reescribir sin
datos reales lo hace siempre una persona.

## Fuentes locales (public/fonts, src/style.css, src/sw.js)

Antes las fuentes venían de Google Fonts: cada visita le contaba a Google la IP del teléfono. Ahora
los tres archivos `.woff2` están en `public/fonts/` y `style.css` los declara con `@font-face`.
Son fuentes **variables**: un solo archivo trae todos los grosores, por eso
`font-weight: 400 700` es un rango. Solo incluyen el subconjunto latino, que alcanza para el
español (ñ, tildes, ¿, ¡). `index.html` precarga Sora (`<link rel="preload">`), la fuente del
texto, para que no se vea primero la fuente del sistema. Como están en `public/`, el plugin de
`vite.config.js` las mete en la lista de precarga del service worker, y por eso `sw.js` ya no
necesita una caché aparte para Google Fonts. Al activarse, la versión nueva borra la caché vieja
`toque-fonts`. Las licencias OFL van al lado de las fuentes porque la licencia exige
distribuirlas juntas.

## Las pruebas

`schema.test.js`, `pilot.test.js` y `csv.test.js` siguen el estilo de `detector.test.js`:
`test('qué se espera', () => { assert... })`. Todos los textos son inventados. `npm test` corre
todos los archivos `src/**/*.test.js`.

---

## Ejercicios: reescríbelo sin mirar

Para cada uno: borra el cuerpo de la función en tu copia local, escríbelo de memoria y corre
`npm test`. Las pruebas te dicen si quedó bien. Después descarta tus cambios con
`git checkout -- <archivo>`.

1. **`median(numbers)`** en `src/pilot.js`. Debe devolver `null` para `[]`, no modificar el
   arreglo recibido y funcionar con cantidades pares e impares. Pista: `Math.floor`, `%` y una
   copia con `[...]`.

2. **`csvCell(value)`** en `src/csv.js`. `null` y `undefined` dan `''`. Los textos que empiezan
   por `= + - @` llevan `'` adelante. Si hay coma, comillas o salto de línea, va entre comillas
   con las comillas internas duplicadas. Los números no se tocan. Pista: dos expresiones
   regulares, `/^[=+\-@\t\r]/` y `/[",\r\n]/`.

3. **`feedbackStats(reviews)`** en `src/pilot.js`. Devuelve `total`, `flagged`, `useful`,
   `falseAlarm`, `missed`, `awaitingFeedback`, `precision`, `missedRate`, `handled` y
   `medianResponseMs`, sin dividir nunca entre cero. Pista: solo `filter`, `map`, `length`,
   `Date.parse` y tu `median` del ejercicio 1. Ojo: `missed` solo cuenta reseñas **no** marcadas.
