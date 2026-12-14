# Guía del piloto de Toque

Piloto con un negocio real en Cartagena. Los datos se ingresan **a mano**: no hay API de Google,
no hay scraping, no hay servidor. Todo queda en el teléfono de la dueña. El objetivo es reunir
evidencia: ¿las alertas de Toque sirven?, ¿cuántas se le escapan?, ¿qué tan rápido actúa la
dueña cuando recibe una alerta?

---

## 1. Antes de la sesión

- [ ] La versión del piloto está fusionada a `main` y publicada en producción, y tú mismo la
      instalaste y probaste en un iPhone siguiendo la sección 2 (ver la sección 10).
- [ ] La dueña aceptó participar y entiende qué se guarda y dónde (sección 8). Guarda constancia
      de su autorización: un mensaje escrito basta.
- [ ] Tienes 3 o 4 reseñas reales de su perfil de Google Maps a mano para hacer la primera carga
      juntos.
- [ ] Acuerdan cada cuánto va a cargar reseñas nuevas (por ejemplo, cada noche o cada vez que
      Google le avise) y cada cuánto te envía la copia de seguridad (por ejemplo, cada domingo).

## 2. Instalar en el teléfono

Los datos viven **en el navegador del teléfono**. Por eso hay que instalar la app y usarla siempre
desde el mismo lugar.

### iPhone (Safari)

1. Abre la dirección de Toque en **Safari**. En Chrome para iPhone no aparece la opción de
   instalar.
2. Toca el botón **Compartir** (el cuadrado con la flecha hacia arriba).
3. Baja y toca **Agregar a inicio**. Deja el nombre "Toque" y toca **Agregar**.
4. Abre Toque **desde el ícono** de la pantalla de inicio. Se abre a pantalla completa, sin la
   barra de Safari.

> ⚠️ En iPhone, la app instalada y la pestaña de Safari guardan los datos **por separado**.
> Si cargas reseñas en Safari, no van a aparecer en el ícono, y al revés. Usa **solo el ícono**.
> Por eso, en un iPhone o iPad, si Toque se abre en una pestaña normal muestra el aviso
> "Instala Toque primero…" y **esconde el formulario** (y el botón Editar). Desde el ícono funciona
> normal. En Android y en el computador no se bloquea nada.

>
> ⚠️ Safari puede borrar los datos de sitios web que no se abren en 7 días. Las apps agregadas
> a inicio están protegidas de esa regla, otra razón para usar el ícono. Aun así, haz copias.

### Android (Chrome)

1. Abre la dirección de Toque en **Chrome**.
2. Toca el menú **⋮** y luego **Instalar app** (o **Agregar a pantalla principal**).
3. Confirma y abre Toque desde el ícono.

### Comprobar que quedó bien

- Se abre sin barra del navegador y el contenido no queda tapado por la hora ni por la cámara.
- Arriba se lee: "Versión piloto: tus datos se guardan solo en este dispositivo."
- Está seleccionado **Datos del piloto** (no **Modo demo**).

## 3. Cargar reseñas

1. En **Agregar reseña** completa:
   - **Nombre**: solo el nombre de pila o las iniciales ("Ana", "J. P."). **Nunca apellidos.**
     Puede quedar vacío.
   - **Calificación**: de 1 a 5 estrellas (obligatoria).
   - **Texto**: cópialo tal cual de Google Maps. Si la reseña no tiene texto, déjalo vacío.
   - **Fecha**: la fecha de la reseña en Google. Por defecto es hoy.
2. Toca **Guardar reseña**. Un mensaje abajo dice si Toque la marcó y por qué. Ese mensaje tiene
   **Deshacer**.
3. El formulario queda vacío y listo para la siguiente reseña.

Para corregir una reseña usa **Editar** en su tarjeta. Para eliminarla, **Borrar** (también se
puede deshacer). Si al editar la reseña cambia de grupo (por ejemplo, deja de parecer ofensiva),
su estado y la opinión de la dueña se reinician, porque se referían a la alerta anterior.

## 4. Responder a las alertas (lo más importante del piloto)

En cada reseña que **Toque marcó** (borde rosado):

- **Útil**: la alerta tenía razón, era ofensiva, discriminatoria o spam.
- **Falsa alarma**: no lo era.
- Después se abre una **nota opcional**: ¿por qué? (por ejemplo: "era un chiste entre clientes",
  "'gonorrea' aquí es de cariño"). Las notas valen oro para mejorar el detector.

En cada reseña que **Toque no marcó**:

- **Debió alertar**: Toque no la marcó, pero la dueña la habría querido reportar. La reseña pasa a
  "Para reportar" con la etiqueta "Marcada por ti".

Además, como antes: **Ya la reporté a Google**, **Ya la respondí** o **No requiere acción**.
Al marcarlas se guarda la hora, y con eso medimos el tiempo de respuesta.

Toque nunca oculta ni decide nada solo: siempre decide la dueña.

## 5. Qué preguntarle a la dueña

Durante la primera sesión:

1. ¿Qué haces hoy cuando te llega una reseña ofensiva? ¿Cuánto tardas en verla?
2. Carga 3 reseñas mientras te miro. ¿Algo fue confuso o lento?
3. ¿Entiendes por qué Toque marcó esta reseña? ¿Las etiquetas ("Lenguaje ofensivo", "Spam")
   te dicen algo?
4. ¿Hay palabras de Cartagena o del Caribe que Toque debería conocer (insultos o expresiones
   de cariño)?

En el seguimiento (cada semana):

5. ¿Hubo alguna alerta que te hizo actuar más rápido? ¿Cuál?
6. ¿Alguna falsa alarma te molestó? ¿Alguna reseña se escapó?
7. ¿Reportaste reseñas a Google? ¿Qué pasó? (¿Google la quitó?, ¿cuánto tardó?)
8. ¿Seguirías usándolo? ¿Pagarías por algo así? ¿Qué le falta para que lo uses cada día?
9. ¿Cuánto tiempo te toma cargar las reseñas a mano? (Ese esfuerzo desaparecerá con la API de
   Google, pero sirve para saber qué tan valioso le parece.)

Anota las respuestas por fuera de la app: en un documento tuyo, no en el repositorio.

## 6. Copias de seguridad

El navegador **puede borrar los datos** guardados: al liberar espacio, al borrar el historial, al
cambiar de teléfono o al desinstalar el ícono. Por eso:

- Cada semana, en **Tus datos del piloto → Descargar copia**. En el teléfono se abre el menú de
  compartir: elige **Guardar en Archivos** (iPhone) o **Drive / Archivos** (Android), o
  envíatela a ti mismo.
- En el título del panel **Tus datos del piloto** (visible aunque esté cerrado) se lee
  "Última copia: …" o "Sin copias todavía". Se pone dorado cuando toca hacer una copia.
- Toque muestra un recordatorio arriba si pasa más de una semana sin copia (o, si nunca se ha
  hecho una, desde el día siguiente a la primera reseña).
- Para recuperar los datos: **Restaurar copia** y eliges el archivo `toque-copia-AAAA-MM-DD.json`.
  Ojo: **reemplaza** las reseñas que hay en el teléfono (pide confirmación y se puede deshacer).

La copia **sí incluye** el texto de las reseñas y los nombres. Trátala como dato personal (ver la
sección 8). Nunca la subas al repositorio: `.gitignore` ya ignora `toque-copia-*.json` y
`toque-piloto-*.csv`, pero lo más seguro es guardarlas fuera de la carpeta del proyecto.

## 7. Exportar el CSV y calcular las métricas

En **Tus datos del piloto → Exportar CSV**. Por defecto el CSV **no lleva** el texto de las
reseñas ni las notas, y **nunca** lleva nombres. Marca **Incluir texto** solo si lo necesitas para
analizar casos.

### Columnas

| Columna | Qué es |
|---|---|
| `id` | Id local de la reseña (sirve para cruzar exportaciones; no es el id de Google) |
| `date` | Fecha de la reseña en Google (AAAA-MM-DD) |
| `rating` | Estrellas, de 1 a 5 |
| `flagged` | `1` si Toque la marcó al guardarla, `0` si no |
| `reasons` | Motivos separados por `\|`: `ofensivo`, `discriminatorio`, `spam`, `vulgar` |
| `status` | `pendiente`, `revisada` (no requería acción), `reportada`, `respondida` |
| `feedback` | `useful` (útil), `false_alarm` (falsa alarma), `missed` (debió alertar) o vacío |
| `added_at` | Cuándo se cargó en Toque (ISO 8601, UTC) |
| `handled_at` | Cuándo la dueña la marcó como revisada, reportada o respondida (UTC), o vacío |
| `feedback_note`, `text` | Solo con **Incluir texto** |

El archivo es UTF-8 con BOM, separado por comas. En Excel en español, si todo sale en una sola
columna, usa **Datos → Desde texto/CSV** y elige "coma" como delimitador. Google Sheets y pandas
lo abren directo.

### Métricas

- **Precisión de las alertas** = útiles ÷ (útiles + falsas alarmas), solo sobre `flagged = 1`.
  De las alertas que la dueña calificó, ¿cuántas tenían razón?
- **Tasa de alertas perdidas** = debió alertar ÷ (útiles + debió alertar). De las reseñas que
  de verdad eran un problema, ¿cuántas no marcó Toque? (Es 1 − recall.)
- **Tiempo de respuesta (mediana)** = mediana de `handled_at − added_at`, en las filas con
  `handled_at`. Mediana y no promedio, porque una reseña olvidada una semana dispararía el
  promedio.
- **Cobertura del feedback** = alertas con `feedback` ÷ alertas. Si es baja, la precisión no es
  confiable todavía.

Con pandas:

```python
import pandas as pd

df = pd.read_csv("toque-piloto-2026-12-20.csv", parse_dates=["added_at", "handled_at"])
alerts = df[df.flagged == 1]
useful = (alerts.feedback == "useful").sum()
false_alarms = (alerts.feedback == "false_alarm").sum()
missed = ((df.flagged == 0) & (df.feedback == "missed")).sum()

precision = useful / (useful + false_alarms)
missed_rate = missed / (useful + missed)
coverage = alerts.feedback.notna().mean()
response_hours = (df.handled_at - df.added_at).dt.total_seconds().div(3600).median()

print(f"Precisión {precision:.0%} ({useful}/{useful + false_alarms})")
print(f"Alertas perdidas {missed_rate:.0%} ({missed}/{useful + missed})")
print(f"Cobertura del feedback {coverage:.0%} | Mediana de respuesta {response_hours:.1f} h")
```

En Google Sheets (fila 2, con `added_at` en H y `handled_at` en I), horas de respuesta:
`=SI(I2="";"";((FECHANUMERO(IZQUIERDA(I2;10))+HORANUMERO(EXTRAE(I2;12;8)))-(FECHANUMERO(IZQUIERDA(H2;10))+HORANUMERO(EXTRAE(H2;12;8))))*24)`
y luego `=MEDIANA(J2:J)`.

### Cuidado al interpretar

- `added_at` es cuándo se **cargó** la reseña en Toque, no cuándo se publicó en Google. El tiempo
  de respuesta mide "de la alerta a la acción", no "de la publicación a la acción". Si la dueña
  carga reseñas viejas en bloque y las marca enseguida, el tiempo sale artificialmente corto:
  tenlo en cuenta (o fíltralas por `date`).
- Con pocas reseñas, los porcentajes engañan: reporta siempre el conteo al lado ("3 de 4").
- `flagged` y `reasons` son lo que dijo el detector **cuando se guardó** la reseña. Si mejoramos
  el detector a mitad del piloto, las reseñas viejas conservan su resultado original, y eso es
  justo lo que queremos para medir.
- Un "Útil" significa que la dueña estuvo de acuerdo, no que Google haya retirado la reseña.

## 8. Privacidad (Ley 1581 de 2012) para este piloto

No es asesoría legal: es lo mínimo razonable para un piloto pequeño.

- **Quién es quién.** La dueña es la responsable del tratamiento de los datos de su negocio. Tú
  la ayudas a analizarlos con su autorización.
- **Autorización previa, expresa e informada.** Antes de empezar, explícale por escrito: qué se
  guarda (texto de reseñas públicas, nombre de pila del autor, estrellas, fechas y sus
  opiniones), dónde (solo en su teléfono), para qué (evaluar si Toque sirve) y que puede pedir que
  se borre todo cuando quiera. Guarda su "sí" por escrito.
- **Datos de terceros.** Los autores de las reseñas no son parte del piloto. Por eso:
  - solo nombre de pila o iniciales, nunca apellidos;
  - el CSV nunca lleva nombres y por defecto tampoco el texto;
  - las reseñas reales **nunca** entran al repositorio, a las pruebas ni a los mensajes de commit.
- **Finalidad limitada.** Los datos solo se usan para evaluar Toque y mejorar el detector. No se
  publican ni se comparten, ni en grupos de WhatsApp ni con otros clientes.
- **Seguridad.** El teléfono con clave o huella. Las copias, en una carpeta privada (no en una
  carpeta compartida). Toque no tiene analítica, rastreadores ni servidor, y no hace peticiones a terceros
  (ni siquiera para las fuentes, que vienen con la app). El texto de las reseñas nunca sale del
  teléfono, salvo cuando la dueña exporta o comparte un archivo.
- **Supresión al final.** Al terminar el piloto: **Borrar todos los datos** en el teléfono, y
  borra las copias y los CSV con texto que tengas. Conserva solo los CSV sin texto (métricas)
  si la dueña está de acuerdo.
- **Registro Nacional de Bases de Datos.** Para un piloto de este tamaño probablemente no aplica
  (aplica a sociedades con activos de más de 100.000 UVT), pero verifícalo antes del lanzamiento
  comercial, cuando haya servidor y varios clientes.

Texto sugerido para la autorización:

> Autorizo a [tu nombre] a usar conmigo la app Toque durante el piloto, entre [fecha] y [fecha],
> para cargar reseñas públicas de mi negocio en Google Maps y registrar mis opiniones sobre las
> alertas. Entiendo que los datos se guardan solo en mi teléfono, que las copias que le envíe se
> usarán únicamente para evaluar y mejorar Toque, que no se publicarán, y que puedo pedir que se
> borren en cualquier momento.

## 9. Del feedback a nuevas pruebas del detector

Cada "Falsa alarma" y cada "Debió alertar" es un caso de prueba en potencia para
`src/detector.test.js`.

1. Pídele a la dueña la copia (`toque-copia-AAAA-MM-DD.json`) y guárdala **fuera** del repositorio.
2. Ejecuta:

   ```bash
   npm run feedback-cases -- ~/Descargas/toque-copia-2026-12-20.json
   ```

   El script imprime un borrador por cada caso y te dice si el detector actual **todavía** se
   equivoca (`STILL WRONG`) o si ya quedó corregido. No escribe ningún archivo.
3. Por cada `STILL WRONG`, **reescribe el texto** como una frase inventada que conserve lo que
   confundió al detector, y quita nombres, lugares y números reales. Ejemplo: la reseña real
   "Juancho el de la caja es un sapo, en Getsemaní" pasa a ser `'El cajero es un sapo'`.
4. Para "Debió alertar", elige la categoría esperada (`ofensivo`, `discriminatorio`, `spam` o
   `vulgar`). Para "Falsa alarma", lo esperado es `[]`.
5. Pega el caso en `cases` dentro de `src/detector.test.js`. Corre `npm test`: el caso nuevo
   debe **fallar**. Ajusta `src/detector.js` hasta que pase sin romper los demás.
6. Commit con un mensaje que describa el patrón ("Detector: 'sapo' as an insult"), nunca la
   reseña real.

## 10. Probar en un iPhone (solo para ti)

Las pruebas en iPhone se hacen **en producción, después de fusionar a `main`**, no en la preview.
Las previews de Vercel piden iniciar sesión y la app instalada desde el ícono no comparte la
sesión de Safari. Además, en una pestaña de Safari el formulario está bloqueado a propósito, sin
excepciones.

1. Revisa la preview en el computador o en Android (ahí no hay bloqueo) y fusiona a `main`.
2. En el iPhone, abre https://toque-app.vercel.app en Safari: debe verse el aviso
   "Instala Toque primero…" y no el formulario.
3. Instálalo (sección 2), ábrelo desde el ícono y prueba: cargar, opinión con nota, editar,
   borrar, exportar CSV, descargar y restaurar copia, borrar todos los datos.
4. Al terminar, usa **Borrar todos los datos** para que el iPhone quede limpio para la dueña.

## 11. Problemas comunes

| Síntoma | Qué hacer |
|---|---|
| Aviso "Instala Toque primero…" y no aparece el formulario | Toque está abierto en una pestaña de Safari. Instálalo (sección 2) y ábrelo desde el ícono. |
| "No hay reseñas" en el ícono pero sí en Safari | Son almacenamientos distintos. Descarga una copia en Safari y restáurala en el ícono. |
| Aviso "El teléfono no tiene espacio" | Descarga una copia ya. Libera espacio en el teléfono y vuelve a abrir Toque. |
| Aviso "Este navegador no permite guardar datos" | Modo privado o datos de sitios bloqueados. Sal del modo privado. |
| Aviso "Hay una nueva versión" | Toca **Actualizar**. Los datos no se pierden. |
| Aviso "versión más nueva de Toque" | Toca **Actualizar**. Mientras tanto Toque no guarda cambios, para no dañar los datos. |
| Se borró todo | Restaura la última copia. Por eso las copias semanales. |
