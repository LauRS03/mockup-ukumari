# Guías del Oso Andino · PNN Chingaza

Plataforma de reservas de ecoturismo comunitario para el Parque Nacional Natural Chingaza. El visitante elige ruta, fecha y guía (local o externo), indica quiénes van y si entran con vehículo, y reserva. Cada reserva se guarda como una fila en un **Google Sheet**.

- **Stack:** Node.js 22 + Express 5, HTML/CSS/JS sin framework.
- **Despliegue:** Heroku (`Procfile` incluido).
- **Configuración:** variables de entorno (`.env` en local, *Config Vars* en Heroku).

Esta guía explica cómo dejar la página funcionando: primero en tu computador y después publicada.

---

## Índice

1. [Requisitos](#1-requisitos)
2. [Correrla en tu computador (5 minutos)](#2-correrla-en-tu-computador)
3. [Conectar Google Sheets](#3-conectar-google-sheets)
4. [Variables de entorno (.env)](#4-variables-de-entorno-env)
5. [Editar rutas, guías y experiencias](#5-editar-rutas-guías-y-experiencias)
6. [Publicar en Heroku](#6-publicar-en-heroku)
7. [Antes de abrirla al público](#7-antes-de-abrirla-al-público)
8. [Cómo está hecha](#8-cómo-está-hecha)
9. [Problemas comunes](#9-problemas-comunes)
10. [Pendientes y fuera de alcance](#10-pendientes-y-fuera-de-alcance)

---

## 1. Requisitos

| Herramienta | Para qué | Dónde |
|---|---|---|
| Node.js 22 (LTS) | Correr el servidor | https://nodejs.org |
| Git | Versionar y subir a Heroku | https://git-scm.com |
| Cuenta de Google | La hoja de reservas y la cuenta de servicio | — |
| Cuenta de Heroku + Heroku CLI | Publicar la página (de pago) | https://devcenter.heroku.com/articles/heroku-cli |

Comprueba que Node esté instalado:

```powershell
node -v
```

---

## 2. Correrla en tu computador

```powershell
cd D:\mockup-ukumari
```

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
npm start
```

Abre http://localhost:3000.

Sin las variables de Google la app arranca en **modo demo**: todo el flujo funciona, pero las reservas solo se imprimen en la consola (sin los datos personales). Así puedes probarla antes de configurar la hoja.

Otros comandos:

- `npm run dev`: reinicia el servidor solo cuando cambias un archivo del servidor.
- `npm test`: verifica el cálculo de tarifas (5 adultos = $305.000; sin recargo, el guía externo cuesta lo mismo), el reparto de la guianza, el balance 50/50 de mujeres y hombres, el tope del 20 % de guías externos, el orden de la balanza de rotación y la encuesta.

---

## 3. Conectar Google Sheets

Esto hace que cada reserva quede como una fila en una hoja de cálculo.

### 3.1 Crear la cuenta de servicio en Google Cloud

1. Entra a https://console.cloud.google.com y crea un proyecto (por ejemplo `guias-oso-andino`).
2. Menú **APIs y servicios → Biblioteca**, busca **Google Sheets API** y pulsa **Habilitar**.
3. Menú **APIs y servicios → Credenciales → Crear credenciales → Cuenta de servicio**. Ponle un nombre (por ejemplo `reservas`) y termina. No necesita roles.
4. Abre la cuenta creada, pestaña **Claves → Agregar clave → Crear clave nueva → JSON**. Se descarga un archivo `.json`.
5. Copia el correo de la cuenta de servicio. Tiene esta forma: `reservas@guias-oso-andino.iam.gserviceaccount.com`.

> **El archivo JSON es una contraseña.** No lo subas al repositorio, no lo mandes por chat ni por correo. Guárdalo fuera de la carpeta del proyecto. El `.gitignore` ya bloquea `.env`, `*service-account*.json`, `credenciales*.json` y `llave*.json` por si acaso.

### 3.2 Crear y compartir la hoja

1. Crea un Google Sheet nuevo (por ejemplo "Reservas Guías del Oso Andino").
2. Pulsa **Compartir**, pega el correo de la cuenta de servicio y dale permiso de **Editor**. Desmarca "Notificar".
3. Copia el ID de la hoja desde la URL:
   `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`

No necesitas crear columnas: la primera vez que llega una reserva, la app crea la pestaña `Reservas` (o la que definas en `GOOGLE_SHEET_TAB`) y escribe los encabezados.

### 3.3 Convertir la llave a base64

La llave se guarda en una sola variable, codificada en base64, para que no tenga saltos de línea.

PowerShell (Windows):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\ruta\a\tu-llave.json")) | Set-Clipboard
```

Eso deja el texto copiado en el portapapeles. En macOS/Linux: `base64 -w0 tu-llave.json` (en macOS, `base64 -i tu-llave.json`).

### 3.4 Llenar el `.env`

```dotenv
GOOGLE_SHEET_ID=1AbC...xyz
GOOGLE_SHEET_TAB=Reservas
GOOGLE_SERVICE_ACCOUNT_JSON=eyJ0eXBlIjoic2VydmljZV9hY2NvdW50Ii...
```

Reinicia (`npm start`). La consola ya no muestra el aviso de modo demo. Puedes confirmarlo en http://localhost:3000/api/salud, que debe responder `"almacen":"google-sheets"`.

Haz una reserva de prueba y revisa la hoja.

### 3.5 Columnas que se guardan

Una fila por reserva:

| Columna | Ejemplo |
|---|---|
| Fecha y hora de registro | 2026-11-29 10:08 |
| N.º de reserva | 1000 |
| Fecha de visita | 2026-12-12 |
| Ruta | Lagunas de Siecha |
| Jóvenes (5–25) · Adultos (25–62) · Extranjeros · Exentos | 0 · 5 · 0 · 0 |
| Total de personas | 5 |
| Vehículo | Sin vehículo |
| Guía elegido · Tipo de guía | Carlos Romero · Local |
| Ingreso · Póliza · Guianza · Recargo conservación · Total | 145000 · 40000 · 120000 · 0 · 305000 |
| Vehículo (tarifa) · Guías asignados | 0 · 1 |
| Organización que recibe la guianza | Asociación Suasie |
| Modo | Pago simulado / Solicitud |
| Responsable · Documento · Correo · Teléfono | (si `PEDIR_DATOS_RESPONSABLE=true`) |
| Autorización de datos (Ley 1581) | Sí |
| Tipo de salida | Privada / Compartida |

Las 17 primeras columnas son las del handoff; las demás se agregaron al final para no romper ese orden.

El **número de reserva** es el mayor de la columna B más 1. Si la hoja está vacía empieza en `RESERVA_NUMERO_INICIAL`.

**Los montos los calcula el servidor**, no el navegador. Aunque alguien manipule la página, en la hoja queda el valor correcto según las tarifas del `.env`.

### 3.6 Encuesta del piloto

La página trae una encuesta para validar el prototipo con visitantes y guías. Las respuestas van a otra pestaña de la **misma hoja**, `Encuestas` (cambia el nombre con `GOOGLE_SHEET_TAB_ENCUESTAS`). Se crea sola con la primera respuesta.

**Dónde está:**
- En la confirmación de la reserva hay un bloque destacado **"¿Nos ayudas a mejorar?"** con el botón **Llenar encuesta**. La encuesta queda ligada a ese número de reserva.
- Los guías, sabedores y aliados que no reservan la abren desde el enlace del pie de página o directo en `https://TU-DOMINIO/#/encuesta`.

**Cómo funciona:**
- **Sección A (ficha de trazabilidad):** fecha, nombre del actor y rol. El código `ENC-S5-0001`, `ENC-S5-0002`… lo asigna el servidor al enviar.
- **Según el rol:** *Visitante / Turista de naturaleza* responde la **Sección B** (preguntas 1 a 11). *Guía local / Vaquiano / Sabedor* y *Funcionario / Aliado local* responden la **Sección C** (preguntas 12 a 14).
- **Qué valida la Sección B:** proceso actual (1), mejora frente a hoy (2, escala neutra), elección de guía y etiqueta local (3), atractivo de tres aspectos por separado: guía local, calificaciones y comentarios, pago directo (4), facilidad de uso (5), preferencia de guía y motivos (6a y 6b), claridad del desglose del pago y percepción del precio (7), expectativa de ver al oso (8), confianza y qué la genera (9), intención de uso y recomendación de 0 a 10 (10) y una pregunta abierta (11). La pregunta del recargo del 20 % se eliminó porque la plataforma ya no lo cobra.
- **Sección C:** acuerdo con que la rotación reparte de forma justa (12, escala neutra), viabilidad del celular en campo (13) y regla a ajustar (14).
- **Cambio de columnas:** con esta versión la encuesta pasó a 36 columnas. La pestaña `Encuestas` estaba vacía, así que solo se reemplazaron sus encabezados. Si en el futuro cambian las preguntas con respuestas ya guardadas, conviene renombrar la pestaña (por ejemplo `Encuestas v1`) para que la página cree una nueva.
- Las escalas cortas y la de 0 a 10 se muestran en una fila (`horizontal: true`). Las preguntas condicionales se marcan con `si: { campo, valores }` en `shared/encuesta.js`.
- **Validación:** las preguntas de opción son obligatorias; las abiertas (7 y 10) son opcionales. Si se marca "Otro", hay que escribir cuál.
- **Datos personales:** se pide autorizar su tratamiento (Ley 1581) porque se guarda el nombre.

**Columnas de la pestaña `Encuestas`:** fecha y hora de registro, ID encuesta, fecha de aplicación, N.º de reserva, nombre, rol, sección respondida, autorización, y una columna por pregunta (`B1 Mecanismo utilizado`, `B1 … (otro)`, …, `C14 Regla indispensable a ajustar`). Las respuestas de varias opciones se separan con `;`.

Los textos de las preguntas y opciones están en [`shared/encuesta.js`](shared/encuesta.js). La página y el servidor usan ese mismo archivo, así que basta con editarlo ahí. Dos cuidados cuando ya hay respuestas:
- Si cambias el texto de una opción, las filas anteriores conservan el texto viejo.
- Si agregas preguntas, ponlas al final de su sección y usa una pestaña nueva (`GOOGLE_SHEET_TAB_ENCUESTAS`), porque las columnas cambian de lugar.

---

## 4. Variables de entorno (.env)

Todas están en [`.env.example`](.env.example) con comentarios. Si una variable queda vacía se usa el valor por defecto.

### Servidor y Google

| Variable | Por defecto | Qué hace |
|---|---|---|
| `PORT` | `3000` | Puerto local. En Heroku **no** la definas, Heroku la pone. |
| `NODE_ENV` | `development` | En `production` fuerza HTTPS y **rechaza reservas** si Google no está configurado (para no perderlas). Heroku ya la pone en `production`. |
| `GOOGLE_SHEET_ID` | vacío | ID de la hoja. |
| `GOOGLE_SHEET_TAB` | `Reservas` | Pestaña donde se escriben las filas. Se crea si no existe. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | vacío | Llave de la cuenta de servicio en base64 (o el JSON tal cual). |
| `RESERVA_NUMERO_INICIAL` | `1000` | Primer número de reserva. |
| `GOOGLE_SHEET_TAB_ENCUESTAS` | `Encuestas` | Pestaña donde se guardan las respuestas de la encuesta. Se crea si no existe. |
| `ENCUESTA_PREFIJO` | `ENC-S5-` | Prefijo del código de cada encuesta. |
| `ENCUESTA_NUMERO_INICIAL` | `1` | Primer número de encuesta (`ENC-S5-0001`). |
| `ZONA_HORARIA` | `America/Bogota` | Para la fecha y hora de registro. |

### Comportamiento

| Variable | Por defecto | Qué hace |
|---|---|---|
| `MODO_RESERVA` | `pago_simulado` | `pago_simulado`: botón "Pagar con PSE" (no cobra). `solicitud`: botón "Enviar solicitud de reserva" y textos de "Parques te contactará". Ver pregunta abierta 3 del handoff. |
| `PEDIR_DATOS_RESPONSABLE` | `true` | Pide nombre, cédula/NIT, correo y teléfono, con casilla de autorización de datos (Ley 1581 de 2012). En `false` no pide ni guarda datos personales. |
| `MOSTRAR_AVISO_EJEMPLO` | `true` | Muestra "datos de ejemplo", "pago simulado", etc. Ponlo en `false` cuando los datos sean reales. |

### Área, fechas y catálogo

| Variable | Por defecto | Qué hace |
|---|---|---|
| `AREA_PROTEGIDA` | `PNN Chingaza` | Nombre que aparece en la página. |
| `CATALOGO_PATH` | `data/catalogo.json` | Archivo con rutas, guías y experiencias (ver sección 5). |
| `FECHAS_DISPONIBLES` | 5, 6, 12, 13, 19 y 20 dic 2026 | Fechas ofrecidas, `AAAA-MM-DD` separadas por coma. |
| `FECHA_POR_DEFECTO` | `2026-12-12` | Fecha seleccionada al abrir. |

### Tarifas (COP)

| Variable | Por defecto | Fuente |
|---|---|---|
| `TARIFA_JOVENES` | `24500` | Parques (5 a 25 años, nacional/residente/CAN) |
| `TARIFA_ADULTOS` | `29000` | Parques (25 a 62 años) |
| `TARIFA_EXTRANJEROS` | `78500` | Parques |
| `TARIFA_EXENTOS` | `0` | Parques (menores de 5 y mayores de 62) |
| `TARIFA_AUTOMOVIL` / `TARIFA_VAN` / `TARIFA_BUS` | `21000` / `54000` / `113000` | Parques |
| `TARIFA_GUIANZA` | `120000` | **Ejemplo.** Tarifa por grupo. |
| `GUIANZA_POR_GUIA` | `true` | La tarifa de guianza es **por guía**. Cada guía acompaña hasta `MAX_PERSONAS_POR_GUIA` (10) personas; desde la persona 11 el parque exige un guía adicional y se cobra su guianza (11 personas = 2 guías = $240.000). |
| `POLIZA_POR_PERSONA` | `8000` | **Ejemplo.** No hay convenio todavía. |
| `RECARGO_EXTERNO_PORCENTAJE` | `0` | Recargo de conservación sobre la guianza si el guía es externo. **Hoy está desactivado (0).** La propuesta original usaba 20; si se pone un valor mayor que 0 vuelven el cobro y todos los textos del fondo de conservación. |
| `REPARTO_GUIANZA` | `Guía:70,Fondo comunitario:20,Formación de guías:5,Gestión de la asociación:5` | Cómo reparte la organización comunitaria el pago de la guianza (**ejemplo**). Se muestra en "¿A dónde va tu pago?". Debe sumar 100. |
| `MAX_PERSONAS_POR_GUIA` | `10` | Define cuántos guías se asignan. |
| `MAX_PERSONAS_POR_CATEGORIA` | `40` | Tope por rango de edad en una reserva. |
| `SALIDA_COMPARTIDA_TARIFA_PERSONA` | `20000` | **Ejemplo.** Guianza por persona en una salida compartida. |
| `SALIDA_COMPARTIDA_MIN_PERSONAS` | `6` | **Ejemplo.** Mínimo de personas para que la salida compartida se realice. |
| `SALIDA_COMPARTIDA_MAX_GRUPO` | `4` | **Ejemplo.** Tamaño máximo del grupo que puede elegir salida compartida; los grupos más grandes salen en privada. |
| `SALIDA_COMPARTIDA_PLAZO_HORAS` | `72` | **Ejemplo.** Con cuántas horas de anticipación se avisa si la compartida no completó el mínimo. |
| `GUIA_AVISO_HORAS` | `24` | **Ejemplo.** Anticipación con la que se avisa un cambio de guía por fuerza mayor, cuando es posible. |

Fórmula (en [`shared/calc.js`](shared/calc.js), la usan el navegador y el servidor):

```
ingreso   = Σ (tarifa de categoría × personas)
póliza    = personas × POLIZA_POR_PERSONA
vehículo  = tarifa del vehículo elegido
guianza   = salida privada:    TARIFA_GUIANZA (× guías si GUIANZA_POR_GUIA=true)
            salida compartida: personas × SALIDA_COMPARTIDA_TARIFA_PERSONA
recargo   = guía externo ? guianza × RECARGO_EXTERNO_PORCENTAJE / 100 : 0
total     = ingreso + póliza + vehículo + guianza + recargo
guías     = ceil(personas / MAX_PERSONAS_POR_GUIA)   (1 en salida compartida)
```

### Políticas que muestra la página

Son propuestas para validar con la comunidad y Parques; los números están en `.env`.

- **Tamaño del grupo.** En la reserva el visitante elige **salida privada** (solo su grupo, de 1 a 10 por guía, guianza completa; la página muestra cuánto sale por persona) o **salida compartida** (grupos de hasta `SALIDA_COMPARTIDA_MAX_GRUPO` personas se unen a otros visitantes y pagan `SALIDA_COMPARTIDA_TARIFA_PERSONA` por persona). La compartida muestra un "grupo en formación" con un conteo **de ejemplo** (todavía no se cuentan las reservas reales). Si `SALIDA_COMPARTIDA_PLAZO_HORAS` antes no se completa el mínimo, el visitante elige: pasar a privada pagando la diferencia, cambiar de fecha sin costo o reembolso completo.
- **Grupo por defecto.** El buscador empieza en 1 persona.
- **Volver arriba.** En páginas largas aparece un botón flotante "↑ Volver arriba".
- **Ver al oso.** La portada, cada ruta y la confirmación dicen con honestidad que verlo es poco frecuente y que lo probable es encontrar sus rastros (huellas, rascaderos, restos de plantas). No se dan probabilidades porque no hay datos; si Parques los tiene por sector, se pueden agregar.
- **Si el guía no puede asistir.** En "Tu guía" y en la confirmación: la organización asigna al siguiente guía en turno disponible para la ruta, fecha e idioma, y avisa con su perfil (`GUIA_AVISO_HORAS` antes, cuando es posible). El visitante acepta, elige otro guía, cambia la fecha o pide el reembolso de la guianza. El guía que canceló conserva su turno.

### Horarios y contacto

`HORARIO_INGRESO_PASADIA`, `HORARIO_INGRESO_CAMPING`, `HORARIO_SALIDA`, `CONTACTO_CELULAR`, `CONTACTO_CORREO`. Se muestran en el buscador, la confirmación y el pie de página.

> Después de cambiar el `.env` hay que **reiniciar** el servidor. En Heroku, `heroku config:set` reinicia la app automáticamente.

---

## 5. Editar rutas, guías y experiencias

Los datos con estructura (listas) están en [`data/catalogo.json`](data/catalogo.json), porque no caben bien en variables de entorno. Para usar otro archivo, cambia `CATALOGO_PATH`.

**Rutas** (`rutas`): cada una tiene `id` (va en la URL, sin espacios), `nombre`, `img`, sector, municipio, `puntoControl` (o `null` si falta confirmarlo con Parques), dificultad, tiempo, distancia, actividades, reglas extra y:

- `estado`: `abierta`, `llena` o `suspendida`. Solo las `abierta` con `cupos > 0` se pueden reservar.
- `cupos` / `capacidad`: cupos libres y totales (hoy son de ejemplo y no cambian con la fecha).

**Guías** (`guias`): `externo: true/false` decide la etiqueta "GUÍA LOCAL" / "GUÍA EXTERNO" (y el recargo, si está activo). `servicios` es el número de servicios del mes: la página los ordena con la **balanza de rotación** (primero los locales con menos servicios, después los externos). `idiomas` alimenta el filtro Español / Inglés (escribe los idiomas en español). `organizacion` es quien recibe el pago de la guianza. `genero` (`mujer` / `hombre`) ajusta los textos ("autorizado" / "autorizada"); hoy hay **22 guías: 11 mujeres y 11 hombres**, 18 locales y 4 externos (18 %, dentro del tope del 20 %). La página muestra los 6 primeros por turno y el botón "Ver N guías más".

- **Rutas que trabaja (`rutas`)**: lista de `id` de rutas. Cada ruta muestra solo a sus guías y la tarjeta de la portada cuenta exactamente esos (hoy entre 17 y 19 por ruta, con máximo 20 % de externos). El turno se numera dentro de cada ruta y el servidor rechaza un guía que no trabaja la ruta reservada. En las rutas abiertas el texto de la tarjeta se calcula solo; `guiasTexto` solo se usa en rutas llenas o suspendidas.
- **Foto (`foto`)**: si es `null`, se muestra un círculo con las `iniciales`. Hoy todos tienen foto.
- **Calificaciones por tema (`calificaciones`)**: no hay una nota global, sino una por cada tema de `criterios` (al inicio del archivo): oso andino, aves y fauna, plantas del páramo, idiomas, seguridad y primeros auxilios, trato con el grupo. Cada valor va de 1 a 5. `resenas` es el número de reseñas. Para agregar o cambiar temas, edita `criterios` y usa el mismo `id` en `calificaciones`.
- **`comentarios`** (`autor`, `ciudad`, `fecha`, `texto`): se despliegan con "Ver comentarios".
- **"Conoce sobre mí"**: el botón muestra `sobreMi` (presentación en primera persona), `procedencia` (dónde vive) y qué significa ser guía local (vive en el parque o en un sector cercano) o externo (viene de fuera del territorio y su reserva suma el recargo de conservación).
- Calificaciones, comentarios, presentaciones y lugares de residencia son **de ejemplo** y no se recogen en la página.
- **El orden no depende de la calificación**, solo de la rotación. Además, el número de servicios del mes se muestra pequeño al final de la tarjeta y no junto al turno, para que un número bajo no se lea como "guía menos solicitado" y no aleje reservas de quien tiene el turno.

**Experiencias** (`experiencias`): cada tarjeta abre su propia página (`#/experiencia/<id>`) con `descripcion`, `incluye` y `tenEnCuenta`. `nueva: true` muestra "Nueva · en evaluación" y no se puede reservar (regla 1 del handoff). `ruta` es el `id` de la ruta donde se reserva; con `null` la página muestra el contacto para reservar por teléfono o correo.

**Recorrido de cada ruta** (`recorrido` en cada ruta): la sección "El recorrido" muestra el mapa, las paradas numeradas (`paradas`: título, texto y foto), la ficha (ubicación, dificultad, distancia, duración, capacidad, `horario`, punto de control), lo que hace especial al sendero (`destacado`) y las actividades permitidas (`permitidas`).
- `fuente: "oficial"`: datos, mapa y fotos de la ficha oficial de Parques. Hoy así están **Lagunas de Buitrago** y **Suasie**. Sus datos se actualizaron con la ficha: Buitrago es de dificultad baja, 5,2 km, 2 h 30, municipio de Guasca, 40 personas/día y horario de 8:00 a. m. a 12:30 p. m.; Suasie mide 1,3 km, dura 1 h 30, está en Fómeque, tiene 40 personas/día, horario de 8:00 a. m. a 4:00 p. m. y entra por el puesto de control Monterredondo.
- `fuente: "ejemplo"`: sin mapa oficial; la página dibuja un esquema ilustrativo con las paradas. Hoy así están Siecha, Plantas del Camino y Laguna Seca, con paradas de ejemplo por confirmar. Chuza no tiene recorrido (suspendida).
- Las fichas oficiales están en `public/img/rutas/` (`*-ficha.jpg`, `*-mapa.jpg` y las fotos de las paradas). Son material de Parques Nacionales Naturales: confirmar con Parques que se pueden usar antes de publicar. Las fichas mencionan también el **Sendero Cuchillas de Siecha**, que aún no está en el catálogo.

**Galería de cada ruta** (`galeria` en cada ruta): fotos con su texto; se abren en grande con anterior / siguiente y se cierran con Esc. Hoy varias son fotos de referencia del páramo: reemplázalas por fotos reales de cada sendero.

**Póliza** (`poliza`): vigencia, qué cubre, qué no cubre y qué hacer en un accidente. Se muestra con el botón "¿Qué cubre la póliza?" en la reserva y en la confirmación. Las coberturas son **de ejemplo**: los documentos de Parques no las detallan, hay que confirmarlas con la aseguradora.

Las imágenes van en `public/img/` y se referencian como `/img/nombre.jpg`.

---

## 6. Publicar en Heroku

> Heroku no tiene plan gratuito. Revisa los planes y precios vigentes antes de crear la app; para empezar alcanza el dyno más pequeño.

Desde la carpeta del proyecto:

```powershell
heroku login
```

```powershell
heroku create nombre-de-tu-app
```

Configura las variables. Como mínimo las de Google; el resto solo si cambian respecto al valor por defecto:

```powershell
heroku config:set GOOGLE_SHEET_ID=1AbC...xyz GOOGLE_SHEET_TAB=Reservas
```

```powershell
heroku config:set GOOGLE_SERVICE_ACCOUNT_JSON=([Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\ruta\a\tu-llave.json")))
```

```powershell
heroku config:set MODO_RESERVA=pago_simulado MOSTRAR_AVISO_EJEMPLO=true
```

Sube el código (la rama de este repositorio es `main`):

```powershell
git add .
```

```powershell
git commit -m "Primera versión de la plataforma de reservas"
```

```powershell
git push heroku main
```

```powershell
heroku open
```

Notas:

- **No** definas `PORT` en Heroku.
- `.env` **no se sube** (está en `.gitignore`). En Heroku las variables viven en *Settings → Config Vars* o en `heroku config`.
- El disco de Heroku se borra en cada reinicio: por eso las reservas viven en la hoja y no en archivos.
- El dominio `nombre-de-tu-app.herokuapp.com` ya trae HTTPS, y la app redirige HTTP → HTTPS en producción.
- Ver errores en vivo: `heroku logs --tail`.
- Comprobar la conexión con la hoja: `https://nombre-de-tu-app.herokuapp.com/api/salud` debe decir `"almacen":"google-sheets"`.
- Dominio propio: `heroku domains:add www.tudominio.co` y crea el CNAME que te indique Heroku.

---

## 7. Antes de abrirla al público

Lista de verificación tomada del handoff:

- [x] **Fotos de guías** (las de los 22 guías en `public/img/`): ya no son de personas reales; son recortes de dos fotos grupales generadas con IA. Siguen siendo marcadores: cuando existan los guías reales, usar sus fotos con su autorización. Para cambiar una, reemplaza el archivo por un retrato cuadrado (256 × 256 px basta) con la cara centrada, porque se muestra en círculo.
- [x] **`public/img/laguna_seca.jpg`**: se recortó la franja inferior donde estaba el logo de Yataros Adventures. Confirmar igual los derechos de uso de la foto.
- [ ] Confirmar los derechos de uso de las demás fotos.
- [ ] Reemplazar en `data/catalogo.json` los guías, cupos, servicios del mes y asignación a organizaciones (todos inventados).
- [ ] Confirmar con Parques: punto de inducción de cada ruta (Suasie y Laguna Seca están "por confirmar"; La Paila y Piedras Gordas están marcados `porConfirmar`), datos de Chuza, tarifa de guianza y convenio de póliza.
- [ ] Ajustar `TARIFA_GUIANZA` y `POLIZA_POR_PERSONA` con valores reales.
- [ ] Decidir `MODO_RESERVA` (pago simulado o solicitud) y poner `MOSTRAR_AVISO_EJEMPLO=false` cuando los datos sean reales.
- [ ] Si se piden datos personales, publicar la política de tratamiento de datos (Ley 1581 de 2012) y limitar quién tiene acceso a la hoja.

---

## 8. Cómo está hecha

```
/
├─ server.js            Express: archivos estáticos + API
├─ config.js            Lee el .env y el catálogo; arma la balanza de rotación
├─ shared/calc.js       Cálculo del total (lo usan navegador y servidor)
├─ shared/encuesta.js   Preguntas, validación y columnas de la encuesta (navegador y servidor)
├─ lib/sheets.js        Escritura en Google Sheets por pestaña (y modo demo)
├─ data/catalogo.json   Rutas, guías y experiencias (ejemplo)
├─ public/
│  ├─ index.html
│  ├─ styles.css        Paleta y tipografías del mockup, responsive
│  ├─ app.js            Estado único y pantallas: inicio → ruta → reserva → confirmación → encuesta
│  └─ img/
├─ test/                Pruebas de tarifas y de la encuesta (npm test)
├─ .env.example
├─ Procfile             web: node server.js
└─ package.json
```

**API**

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/api/config` | Configuración pública: tarifas, fechas, rutas, guías ordenados por turno. Nunca incluye las llaves de Google. |
| `POST` | `/api/reservas` | Valida, recalcula el total y agrega la fila. Responde `{ numero, calculo }`. Límite: 20 envíos cada 10 minutos por IP. |
| `POST` | `/api/encuestas` | Valida las respuestas con las mismas reglas del navegador y agrega la fila en la pestaña de encuestas. Responde `{ id }` (por ejemplo `ENC-S5-0001`). Mismo límite por IP. |
| `GET` | `/api/salud` | `{ ok, almacen }` para revisar si está conectada a la hoja. |

**Desplegables:** la información larga va en desplegables (`<details>`) con un resumen de una línea. En la ruta: "El recorrido", "Actividades", "¿Veré al oso andino?" y "Reglas". En cada guía, "Conoce sobre mí" (presentación, calificaciones por tema y comentarios). En la reserva y la confirmación: qué cubre la póliza, para qué es cada pago, qué pasa si el guía no puede ir y qué esperar del oso. Se recuerda cuáles están abiertos aunque la página se actualice. Elegir guía sigue a la vista, porque es la tarea principal.

**Navegación:** el estado del visitante vive en un solo objeto (`step`, fecha, personas por categoría, vehículo, guía, ruta, borrador de la encuesta), como en el prototipo. Cada pantalla tiene su URL (`#/`, `#/ruta/siecha`, `#/reserva`, `#/confirmacion`, `#/encuesta`), así que el botón Atrás del navegador funciona. El estado se guarda en `sessionStorage` (se borra al cerrar la pestaña); los datos personales se borran apenas se confirma la reserva.

**Diferencias con el mockup:**

- Todas las rutas tienen su página de detalle (el mockup solo tenía Lagunas de Siecha). Las rutas llenas o suspendidas se pueden ver pero no reservar.
- Los filtros por dificultad y por idioma del guía funcionan.
- Las experiencias "en evaluación" no se pueden reservar.
- En el menú se quitaron "Mi reserva" e "Ingresar" porque el inicio de sesión está fuera de alcance; se reemplazaron por enlaces a las secciones.
- La casilla de condiciones empieza desmarcada (el visitante debe aceptarla) y se agregó la de autorización de datos.
- La confirmación no dice que se envió un correo, porque el envío todavía no existe.

---

## 9. Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| La consola dice "modo demo" | `GOOGLE_SHEET_ID` o `GOOGLE_SERVICE_ACCOUNT_JSON` vacíos | Revisa el `.env` (o `heroku config`) y reinicia. |
| "No pudimos registrar tu reserva" | Error al escribir en la hoja | Mira la consola o `heroku logs --tail`. |
| Error `The caller does not have permission` | La hoja no está compartida con la cuenta de servicio | Compártela como **Editor** con el correo `...iam.gserviceaccount.com`. |
| Error `Google Sheets API has not been used in project...` | La API no está habilitada | Habilita **Google Sheets API** en ese proyecto de Google Cloud. |
| `GOOGLE_SERVICE_ACCOUNT_JSON no es un JSON válido` | Base64 incompleto o con saltos de línea | Vuelve a generarlo con el comando de la sección 3.3. |
| `Requested entity was not found` | `GOOGLE_SHEET_ID` equivocado | Copia solo la parte entre `/d/` y `/edit`. |
| "El servicio de reservas no está configurado" | Producción sin Google configurado | Es intencional, para no perder reservas. Configura las variables. |
| `La variable X debe ser un número` | Valor no numérico en el `.env` | Usa solo dígitos, sin `$` ni puntos (`120000`). |
| `Fecha inválida en FECHAS_DISPONIBLES` | Formato incorrecto | Usa `AAAA-MM-DD,AAAA-MM-DD`. |
| El puerto 3000 está ocupado | Otra app usa el puerto | Cambia `PORT` en el `.env`. |

---

## 10. Pendientes y fuera de alcance

Según el handoff, esto **no** está en esta versión:

- Pago real por PSE (requiere convenio con Parques y una pasarela).
- Inicio de sesión de visitantes, guías, comunidades y Parques.
- Paneles de Comunidad y Parques conectados a las reservas.
- Correo de confirmación real, PDF y QR real (el QR de la confirmación es ilustrativo).
- Disponibilidad real de cupos por ruta y fecha: hoy los cupos son fijos y no se descuentan con cada reserva.
- Balanza de rotación con datos reales (hoy usa `servicios` del catálogo).
- Versión en inglés.

Preguntas abiertas del handoff: dueño de la cuenta de Google y de la hoja, nombre de la app en Heroku y dominio, pago simulado o solo solicitud, datos por confirmar con Parques e idioma.
