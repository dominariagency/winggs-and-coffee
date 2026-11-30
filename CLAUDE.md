# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado actual
- **Pieza A (menú web + pedido en borrador): terminada y publicada** el 6-nov-2026 en
  https://demo-wings.netlify.app/ (link de una mesa: `https://demo-wings.netlify.app/?mesa=5`).
- **Pieza B (bot de mesas en Telegram): terminada** el 8-nov-2026 (plan en
  `C:\Users\MAICOL\.claude\plans\proyecto-sistema-de-pedidos-snappy-rocket.md`). Probada en el
  celular: bienvenida, confirmar pedido (nota, confirmar, cancelar, recordatorios a los 5 y 15 min),
  estados con aviso al cliente, la cuenta y el mesero (pedido XUUH). `npm run test:bot` pasa.
  La página web no cambió: no hubo que volver a publicar en Netlify.
  Decisiones de Mai para que la demo sea sencilla ("cuando toque el proyecto real, le metemos todo"):
  - **Sin grupo de Telegram** (7-nov): recepción es el panel en vivo (pieza C).
  - **Sin dudas con IA** (8-nov): al texto libre el bot responde fijo que en el menú están los
    ingredientes y alérgenos, y que para otra duda está el mesero.
  - **Un solo QR, el de la mesa 5** (8-nov), en `qr/`.
  - **Sin limpieza semanal** (8-nov): los borradores viejos se quedan en "borrador" y las sesiones y
    candados se quedan en las Data Tables.
- **Pieza C (panel de recepción en vivo): terminada** el 9-nov-2026. Plan en
  `C:\Users\MAICOL\.claude\plans\idempotent-waddling-popcorn.md`. Decisiones de Mai (8-nov): solo
  en este PC (`npm run panel` → http://localhost:3001), columnas por estado con los llamados arriba,
  cancelar solo desde "nuevo" con "¿Seguro?", sonido + recordatorio a los 3 min sin tocar,
  entregados/cancelados en una lista plegada (4 h) y Deshacer 10 s (n8n acepta 30 s).
  Colores (pedido de Mai en la demo del 8-nov): toda la tarjeta o caja va en el color de su estado
  (nuevo rojo, en preparación amarillo, va para la mesa azul, entregado verde, cancelado gris; la
  cuenta morado, el mesero rosado) y cada botón en el color del paso al que lleva (Atendido verde).
  El tiempo de espera va en la etiqueta ⏱ (blanca; borde amarillo desde 10 min; roja desde 20).
  Probada con Mai desde el celular:
  - el pedido HKC9 llegó con sonido y avanzó hasta entregado, con sus avisos en Telegram;
  - la cuenta y el mesero se atendieron desde el panel.
  De esa demo salieron los colores y el arreglo de la cuenta. La cuenta nueva solo la cubre la prueba
  automática (`test:panel`): falta verla desde el celular.
  No se publica nada: el panel solo corre en este PC.
- **Pieza D (domicilios por Telegram con IA): construida y cerrada en el repo** el 11-nov-2026. Plan
  en `C:\Users\MAICOL\.claude\plans\idempotent-waddling-popcorn.md`. Decisiones de Mai (9-nov):
  - Bot **@Restaurante_practicabot** (el que ya tenía para "Wingss"), con conversación natural (IA).
  - Menú de Demo Wings en Airtable; la IA escoge platos y cantidades, n8n pone precios y total.
  - Domicilio $3.000, solo casco urbano de Sandoná, 30 a 40 min, efectivo o QR al recibir.
  - Solo domicilios (recoger y reservas: "por ahora no"; las reservas son la pieza E).
  - En el panel van en las mismas columnas, con franja y borde turquesa "🛵 DOMICILIO".
  - El primer mensaje del bot lleva el link de la carta (`https://demo-wings.netlify.app/?domicilio=1`);
    en ese modo la página solo se mira y no habla del QR ni del mesero (publicada el 9-nov).
  - El bot exige dirección exacta (no solo el barrio) y teléfono de 10 dígitos (9-nov, "ambos": en
    las instrucciones de la IA y en n8n).
  Probada por Mai en el celular: pedido KGJ6 (9-nov) de punta a punta, con panel y avisos.
  Segunda prueba de Mai (11-nov, pedido RCCW): "Hola" trajo el link de la carta en el primer
  mensaje, con solo "Barrio obrero" el bot pidió la dirección exacta y el teléfono de 10 dígitos, y
  el pedido se guardó bien. No se alcanzó a ver en el celular: un teléfono de 9 dígitos y el link con
  símbolos pegados (solo probados en local y con `test:domicilio`). Detalle visto: la IA anotó
  "Personal" en la limonada al cotizar y lo soltó al guardar (la nota se perdió).
  Lo que sigue (fallas encontradas y fases 1 a 5) está en
  `C:\Users\MAICOL\.claude\plans\demo-wings-mejoras.md`. Decisión de Mai (11-nov): sin React; los
  efectos visuales se recrean en CSS y JS puro.
- **Fase 1 de mejoras ("que nada falle en silencio"): hecha en n8n** el 11-nov-2026. Decisiones de
  Mai: fuera de horario (10 a.m. a 11 p.m.) el bot de domicilios **no toma pedidos** (sí muestra la
  carta y responde dudas); el **aviso de privacidad** sale al pedir los datos; **tope de 40
  mensajes por hora** por chat al bot con IA.
  - `Wings · Alertas` le escribe a Mai por Telegram cuando un flujo de Wings falla (probado: llegó
    el aviso de un error atajado y el de un flujo que se cayó; la misma falla no se repite en 30 min).
  - Probado sin celular: `test:domicilio` (horario) y pruebas locales del código (privacidad, tope).
    Todas las pruebas automáticas pasan y no disparan alertas.
  - **Falta que Mai lo vea en el celular**: escribirle a los dos bots (cambió el camino de los
    mensajes en los dos), que salga el 🔒 al pedir los datos y qué responde el bot estando cerrado.
  - No se hizo: la prueba automática de la conversación con IA (necesita una entrada de pruebas en
    el flujo del bot y gasta IA; queda para la fase 2, cuando se cambie el bot).

- **Fase 2 de mejoras ("bot de domicilios más fácil"): en curso.** Decisiones de Mai (11-nov): para
  **cambiar** un domicilio en "nuevo" el bot cancela el viejo y guarda uno nuevo (código nuevo); la
  **ubicación de Telegram** se aceptará como dirección pidiendo además una referencia.
  - Hecho en n8n el 11-nov: **"¿cómo va mi pedido?"** y **cancelar desde el chat** (solo en "nuevo").
    En el panel el cancelado sale como "✖ Lo canceló el cliente", con aviso de 15 s y sonido.
    `test:domicilio` 9/9 y `npm test` 28/28. Probado por Mai en el celular (11-nov): KMCX (estado
    "recibido" y cancelado desde el chat) y WXAK (en preparación: no se canceló y llegó el aviso ❌ a
    su Telegram). Con eso también quedó vista la fase 1 en domicilios (salió el 🔒). No se probó:
    cambiar un pedido.
  - Mai (11-nov): es una demo; nada de detalles finos hasta que la aprueben. Lo que importa: el
    diseño del panel y que el bot funcione.
  - Falta: botones "✅ Confirmar" / "✏️ Cambiar algo" en el resumen, ubicación de Telegram, bajar el
    costo por mensaje y el nombre del bot en BotFather (Mai, `/setname`).

- **Rediseño "carbón y brasa" (11-nov-2026, pedido de Mai: gradient mesh + glassmorphism y letras
  nuevas): hecho en `menu/` y `panel/`, sin commit y sin publicar** (falta que Mai lo vea).
  - Fondo oscuro cálido con manchas de color (mesh) y todo encima en vidrio esmerilado. En el menú
    el mesh es fuerte; en el panel es suave y las tarjetas siguen claras, con la cabecera sólida
    en el color del estado (los colores de estado de Mai no cambiaron).
  - Letras en los dos: Bricolage Grotesque (títulos, precios) y Figtree (texto), de Google Fonts;
    sin internet se usa la letra del sistema.
  - Menú: portada con el nombre grande y `CONFIG.lema`, categorías en barra fija de vidrio, fotos
    con brillo mientras cargan. Solo cambió la pantalla (`estilos.css`, `index.html` y 2 retoques
    en `app.js`/`config.js`); la lógica y el contrato con n8n son los mismos.
  - Se incluyó en el commit del 30-nov (Mai: "inclúyelo").

- **Mudanza al VPS y a Supabase (30-nov-2026)**. Decisiones de Mai: Airtable gastaba muchas llamadas
  y era lento → **Supabase**; ngrok y el Docker del PC → **n8n en el VPS** (Coolify, proyecto
  "winggs"); el **panel y el menú también en el VPS** (adiós Netlify); bot **nuevo** para
  domicilios (@Wings_domicilios_bot); @Restaurante_practicabot se queda con "Demo restaurante -
  Asistente de Telegram" del n8n de Dominari (no tocarlo). Código en GitHub
  `dominariagency/winggs-and-coffee` (**público**: "es solo una demo").
  - Probado: el menú sale de Supabase (10 platos), `test:pedido` 22/22 y `test:publicada` 8/8
    contra el VPS, y **Mai lo probó en el celular y funcionó** (30-nov). `test:bot` y
    `test:domicilio` fallaron solo en lo que crea pedidos de mesa: la mesa 12 había llegado al
    tope de 3 borradores por hora por una corrida anterior (no correrlas dos veces seguidas).
  - **Lo de abajo que hable de Airtable, ngrok, Docker, Netlify o "solo desde este PC" es historia**:
    lo que manda es esta sección y "Dónde vive cada cosa · desde el 30-nov".
  - **No prender el Docker viejo** (`C:\Desarrollo\n8n-local`): al arrancar vuelve a registrar los
    webhooks de Telegram hacia ngrok y se roba el bot de mesas.

## Dónde vive cada cosa · desde el 30-nov-2026
- **n8n**: https://n8n-winggs.2.25.80.168.sslip.io (Coolify en el VPS de Mai, con PostgreSQL). El MCP
  `n8n-mcp` de Claude apunta ahí (`~/.claude.json`). Los 15 flujos tienen los mismos nombres y la
  misma lógica de abajo, con ids nuevos: Alertas `ANJvaGYrIzDV92I3`, Cambiar estado `fedeq21wVUMAjiVB`,
  Domicilio (pedido) `ulStnEIiyIckSoDU`, Domicilio (seguimiento) `VqJOMyodcfubl7FJ`, Domicilios
  (agente IA) `6WB8qbhnZ9Sd3CfO`, Llamado `5yPrKKR6ExkxoWQK`, Menú (GET) `KgLaLV3uLonPiUYm`, Mesas
  `jrzcmMkX1aIsy5r4`, Panel (API) `ZYOe3XJTGRgjwFrD`, Panel (guardar) `VfRoje1RXyLLzydz`, Pedido
  borrador (POST) `pkH5tttNhOVpOy2g`, Pedido (borrador) `dBtYazp6H8VY50v9`, Pruebas del bot
  `7g0UW0AURY3y821R`, Recordar `4EkoPGGT2ebaG8Ni`, Telegram `k1xQnpI00cybUqlk`. Data Tables:
  `wings_chats` `fX5OJUN0hA7NTjtt`, `wings_candados` `cyJPPa2WK2DFyzc2`, `wings_panel` `XBeHN1Zsf1ZjhroK`.
  Credenciales (las creó Mai): "Supabase account", "Anthropic account", "mesasdemowinggsbot",
  "winggs_domicilios_bot" y "Header Auth account" (la clave del panel, encabezado `x-panel-clave`).
  - n8n 2.x no deja publicar un flujo si un subflujo que llama no está publicado, y Mesas ↔
    Recordar se llaman entre sí: para publicar desde cero, apagar "Lanzar recordatorio" en Mesas,
    publicar Mesas, Telegram y Recordar, prenderlo y publicar Mesas otra vez.
  - Al subir un flujo que tiene Error Workflow, Alertas ya debe estar publicado.
- **Supabase**: proyecto `dgexzuhqqgyouxqjmynx` (https://dgexzuhqqgyouxqjmynx.supabase.co). Esquema
  en `supabase/esquema.sql` y carta en `supabase/carta.sql` (se corren en el SQL Editor; los corre
  Mai). Las columnas se llaman igual que los campos de Airtable y las funciones `at_*` (`at_platos`,
  `at_revisar_pedidos`, `at_buscar_pedido`, `at_pedidos_cuenta`, `at_ultima_cuenta`, `at_crear`,
  `at_leer`, `at_actualizar`) devuelven el mismo formato `{ records: [{ id, fields }] }`: por eso los
  flujos casi no cambiaron. Los ids siguen el formato `rec` + 14 (la página y los flujos lo validan).
  n8n entra con la clave `service_role` por `POST /rest/v1/rpc/at_*`; RLS prendido y sin políticas.
  Los proyectos nuevos de Supabase no le dan permisos solos a `service_role`: el esquema lo hace.
  Sin límite de llamadas como Airtable: los frenos viejos ("cuida las 1.000 llamadas") ya no hacen falta.
- **Fotos de la carta**: en `menu/fotos/` (viajan con la página); el campo Foto guarda `fotos/<archivo>`.
- **Menú**: https://menu-winggs.2.25.80.168.sslip.io (link de mesa `/?mesa=5`, domicilios `/?domicilio=1`).
  Menú y panel son apps "static" de Coolify (proyecto winggs: `winggs-menu` `pjgajkvletfpqedinqglti0u`
  y `winggs-panel` `ehwuzdakvjigd9rgsybf2kx4`) que leen las carpetas `menu/` y `panel/` de la rama
  `main` en GitHub: para publicar un cambio, push a main y "Redeploy" en Coolify. Después,
  `npm run test:publicada` (8/8 el 30-nov).
- **Panel**: https://panel-winggs.2.25.80.168.sslip.io. Pide la clave del panel la primera vez y la
  guarda en el navegador. Panel (API) y Pruebas del bot ya no miran "localhost": piden la clave.
- **Pruebas de integración**: apuntan al VPS. Las del bot, panel y domicilios necesitan la clave:
  en PowerShell `$env:PANEL_CLAVE = '...'` antes de `npm run test:bot` (ver `pruebas/integracion/clave.mjs`).
  `npm run test:sql` prueba `supabase/esquema.sql` en un Postgres en memoria (PGlite), sin internet.

## Qué es
Sistema de pedidos por QR + WhatsApp para un restaurante de 3 pisos, cliente de Dominari
(agencia de IA de Mai). Problemas del dueño: subir a los pisos altos a tomar pedidos es lento
y se olvidan pedidos; no lleva inventario ordenado.
Objetivo: el cliente pide desde su mesa con el celular y el pedido llega a recepción/cocina
sin que nadie suba. Después, inventario al día.

Stack decidido: base de datos **Airtable**, automatización y agentes **n8n**.
Nada de catálogo de WhatsApp: se usa un menú web propio.

**Canal: en la demo se usa Telegram** (más rápido de montar). El producto final es WhatsApp.
Por eso la lógica de los agentes no debe depender del canal: el trigger y el envío de mensajes
de Telegram quedan aislados en n8n para cambiarlos después por WhatsApp sin rehacer el resto.
En Telegram: el QR y el botón del menú usan deep links (`t.me/<bot>?start=<payload>`; el payload
solo admite letras, números, `_` y `-`, máx. 64 caracteres, ej. `mesa12` o `A7F3_m12`), y la
confirmación usa botones inline. Donde este archivo dice "WhatsApp", en la demo léase "Telegram".

## Flujo central (pedido en mesa)
1. QR de la mesa → abre chat con el agente de mesas (n8n) en WhatsApp.
2. El agente envía un link al menú web interactivo; el cliente arma su pedido.
3. El pedido se guarda en Airtable como **borrador** con un código corto (ej. `A7F3`).
4. Un botón del menú abre WhatsApp con el mismo agente y un mensaje que solo lleva el código y la mesa.
5. El agente recupera el pedido por el código, muestra el resumen, pregunta por notas y el cliente confirma con botones.
6. Solo al confirmar, el pedido pasa a **"nuevo"** y aparece en el dashboard de recepción.

Un enrutador sencillo decide qué agente atiende los chats que llegan al número general.
El QR de mesa entra directo al agente de mesas.

## Piezas (se construyen en este orden, una a la vez)
- **A. Menú web**: página móvil con fotos, categorías, carrito y notas por plato. El menú se lee de la base de datos, con marca "agotado".
- **B. Agente de mesas** (WhatsApp + n8n): recibe el código, confirma, avisa estados ("en preparación", "va para tu mesa"), atiende "la cuenta" y "llamar al mesero".
- **C. Dashboard de recepción**: pantalla web frente a la cocina con pedidos por mesa, domicilios y reservas; colores por estado y por tiempo de espera, sonido de aviso y recordatorio si un pedido lleva tiempo sin atender.
- **D. Agente de domicilios**: contexto propio; mismo menú sin mesa, confirma dirección, manda el pedido al dashboard.
- **E. Agente de reservas**: contexto propio; pide fecha, hora, personas y nombre, confirma el resumen antes de guardar y pide el pago/anticipo por Nequi.
- **F. Inventario** (de último): sección del dashboard con qué hay, qué falta y qué comprar. Versión completa: tabla de recetas (ingredientes y cantidades por plato) y descuento automático por cada venta.

Un agente por flujo, cada uno con su propio contexto.

## Comandos
- `npm run menu` → sirve `menu/` en http://localhost:3000 (abrir con `?mesa=5`). Desde el celular en la misma WiFi: `http://192.168.0.112:3000/?mesa=5`.
- `npm test` → pruebas de la lógica de la página (`pruebas/*.test.mjs`, sin red).
- `npm run test:pedido` → pruebas contra n8n real (`pruebas/integracion/`). Crean borradores reales en las mesas 9 a 11 y gastan ~20 llamadas de Airtable: no correrlas en bucle (el tope de 3 borradores por mesa por hora y el freno de 10 pedidos/min las harían fallar).
- `npm run test:bot` → pruebas del bot de mesas sin Telegram (canal `prueba`, por `POST /webhook/wings/prueba-bot`, que solo acepta llamadas desde este PC). Crean 7 borradores reales en la mesa 12 (3 quedan "nuevo", 1 "entregado" y 3 cancelados, todos con canal prueba) y 2 Llamados atendidos; gastan ~75 llamadas de Airtable y tardan ~2 min. No correrlas en bucle.
- `npm run panel` → sirve `panel/` en http://localhost:3001 (panel de recepción; solo funciona en este PC). `?pruebas=1` muestra también los pedidos del canal prueba.
- `npm run test:panel` → pruebas de la API del panel y de la cuenta (`pruebas/integracion/panel.test.mjs`). Crean 4 pedidos reales en la mesa 12 (1 entregado, 3 cancelados, canal prueba) y 3 llamados atendidos; gastan ~75 llamadas de Airtable y tardan ~1,5 min (esperan 31 s para ver que Deshacer vence y ~15 s para repetir la cuenta). No correrlas en bucle.
- `npm run test:domicilio` → pruebas de los domicilios sin Telegram ni IA (`tipo: 'domicilio'` de Pruebas del bot + API del panel; incluye consultar el estado y cancelar desde el chat). Crean 2 domicilios y 1 pedido de mesa reales en la mesa 12 (canal prueba) y 1 llamado; gastan ~40 llamadas de Airtable y tardan ~1,5 min. No correrlas en bucle. La conversación con la IA no se prueba sola (cada mensaje cuesta): la prueba Mai en el celular.
- `npm run test:publicada` → después de cada publicación: revisa que lo publicado sea igual a `menu/` y que desde ese dominio se llegue a n8n (CORS + ngrok). No crea borradores.
- Una sola prueba: `node --test --test-name-pattern="precios" pruebas/integracion/pedido.test.mjs`.
- No hay compilación: la página es HTML + JS (módulos ES) sin frameworks.

## Estructura
- `menu/`: la página. `logica.js` = lógica pura con pruebas (carrito, límites, links, URL de n8n); `app.js` = pantalla (todo el texto de Airtable se pinta como texto, nunca como HTML); `config.js` = restaurante, URL pública de n8n, canal y bots (`telegramBot` mesas, `telegramBotDomicilios`). `config.js` es público: nunca claves. Modos según el link: `?mesa=N` (pedir desde la mesa; gana si vienen los dos), `?domicilio=1` (solo mirar la carta: aviso turquesa "escríbenos en el chat" con link al bot de domicilios, sin QR, mesero ni carrito; tiene que ser exactamente `1`) y sin nada (aviso de escanear el QR).
- `panel/`: el panel de recepción, igual que `menu/`: `logica.js` = lógica pura con pruebas (columnas, colores por estado y por tiempo, botones, recordatorios, sonidos, Deshacer; los colores en sí están en `estilos.css`, y una prueba revisa que cada clase exista); `app.js` = pantalla (pregunta a n8n cada 5 s y solo repinta si algo cambió, para no perder clics); `config.js` = URL de n8n en este PC, sin claves.
- `n8n/`: copia en JSON de los flujos publicados (ver `n8n/README.md`). La versión que manda es la de n8n; re-exportar si se cambia.
- `qr/`: QR de la mesa 5 (`t.me/mesasdemowingsbot?start=mesa5`) en PNG y SVG, y la tarjeta para
  imprimir `mesa-5-imprimir.html` (abrir en Chrome → Imprimir). Para otra mesa:
  `npx --yes qrcode@1.5.4 -e M -w 1200 -m 2 -o qr/mesa-N.png "https://t.me/mesasdemowingsbot?start=mesaN"`
  (y `-t svg -o qr/mesa-N.svg` para la versión de imprimir).
- `pruebas/`; `datos/fotos-demo.md` (créditos de las fotos de stock).

## Dónde vive cada cosa
- **n8n principal** (Docker en el PC de Mai, puerto 5678, `C:\Desarrollo\n8n-local`), carpeta "Demo Wings". Público por ngrok en `https://polka-deflected-playset.ngrok-free.dev` (el mismo túnel de todos los flujos de Mai: la demo publicada solo funciona con el PC prendido y Docker abierto).
  - `Wings · Menú (GET)` `8j1axo31YsdbxkWD` → `GET /webhook/wings/menu`
  - `Wings · Pedido borrador (POST)` `P9eqpFLX495gjFP4` → `POST /webhook/wings/pedido`
  - `Wings · Telegram` `AS0H6ZaZmRwXlkp6`: el único flujo que habla con el bot (Telegram Trigger).
    Chat privado → `Wings · Mesas`; grupo → solo `/recepcion`. Entrada "Enviar (otros flujos)":
    `{ chat, respuestas }`. Un nodo de envío para 0, 1, 2 y 3 botones, en un bucle para respetar el orden.
    Envía como HTML con `&`, `<` y `>` escapados. Si el agente responde `cerrar: true` a un botón,
    edita ese mensaje con el mismo texto y sin botones. En un toque de botón no manda "escribiendo…"
    (el botón ya muestra su cargando): cada llamada a Telegram cuesta ~0,5 s, y mucho más con la red lenta.
  - `Wings · Mesas (agente)` `4Zjq7zHqiocJbQSq`: subflujo sin nada de Telegram.
    Entra `{ canal, chat, nombre, tipo: inicio|texto|boton|otro|recordar|estado, texto, dato }`;
    sale `{ respuestas: [{ texto, botones: [{ texto, dato }] }], avisos, cerrar }`. Texto plano
    y máximo 3 botones de acción: el link del menú va dentro del texto (igual que en WhatsApp).
    "Planear" decide (sin llamar a nada) → `Wings · Pedido (borrador)` o `Wings · Llamado` si toca
    Airtable → "Redactar" escribe todos los textos y la sesión. Datos de los botones: `confirmar|nota|sinnota|cancelar|cancelarsi|volver:<CODIGO>`
    (si el código no es el pendiente, es un botón viejo) y `menu|mesero|cuenta|mas`.
    `avisos` = lo que recepción debe saber (`{ tipo: pedido|cuenta|mesero, id, … }`): hoy nadie los
    manda (no hay grupo): el panel lee su propia copia (`wings_panel`). `tipo: estado` lo usa Cambiar estado para
    redactar el aviso al cliente sin tocar la sesión ni los recordatorios. La cuenta y el mesero:
    máximo uno igual cada 3 min por chat (la hora queda en `limites.llamados`; en el canal prueba son
    15 s, para que `test:panel` pueda pedir la cuenta dos veces).
    Antes de confirmar o cancelar en Airtable marca `esperando = confirmando:<hora>` (o `cancelando:`):
    lo que llegue de ese chat en los siguientes 90 s recibe "⏳ Estoy confirmando tu pedido, un
    momento…" y no toca la sesión (salió en la prueba de Mai del 7-nov: con la red lenta, confirmar
    tardó 34 s y los mensajes de mientras tanto daban respuestas confusas).
  - `Wings · Pedido (borrador)` `qrZwYkGG2vSLoEf0`: con Llamado y Cambiar estado, lo único que toca Airtable en el bot.
    `accion` buscar | nota | confirmar | cancelar → `{ resultado, registro }`. Confirmar y cancelar
    usan candado (`wings_candados`, clave `pedido:<id>`, vale 60 s) y revisan que siga en borrador.
    Confirmar: PATCH a "nuevo" (Canal, Chat, Cliente, Confirmado), lo copia al panel y crea las Líneas de pedido.
  - `Wings · Llamado (cuenta y mesero)` `wwkWfJLz8nru03XX`: crea el llamado en la tabla Llamados
    (pendiente) y lo copia al panel. La cuenta además busca la última cuenta de ese chat que recepción
    ya marcó atendida y suma solo los pedidos confirmados **después** de esa cuenta (lo de antes ya se
    cobró), máximo 4 horas atrás (ni borradores ni cancelados); devuelve la lista y el total. Antes solo
    miraba las 4 horas y en la demo de Mai (8-nov) sumó un pedido de 2 horas antes ya cobrado.
    1 llamada (mesero) o 3 (cuenta).
  - `Wings · Cambiar estado` `c4YvF8xjDgQX3BpH`: lo llaman el panel (Panel (API)) y el webhook de
    pruebas. `{ tipo: pedido|llamado, id, accion }`: pedido `preparar|enviar|entregar|cancelar`
    (en orden nuevo → en preparación → en camino → entregado; cancelar solo desde nuevo, y el
    "¿Seguro?" lo pregunta el panel) y `deshacer_preparar|deshacer_enviar|deshacer_entregar` (un paso
    atrás, solo si el último cambio fue hace ≤ 30 s según "Actualizado", sin aviso al cliente);
    llamado `atender` y `reabrir` (atendido → pendiente, ≤ 30 s). Pedido: lo lee (1 llamada), candado
    `estado:<id>:<estado actual>:<Actualizado>`, lo cambia (1 llamada), lo copia al panel y avisa al
    cliente por su canal (canal prueba: no manda nada). Sale
    `{ resultado: ok|sin_cambio|no_valido|ocupado|error, estado, estado_anterior, aviso, enviado, motivo, … }`.
  - `Wings · Panel (guardar)` `uJgH6IbjMWiCrj8G`: copia en `wings_panel` un registro de Airtable
    `{ tipo: pedido|llamado, registro: { id, fields }, estado_anterior }` (crea o actualiza por id).
    Lo llaman **sin esperarlo** Pedido (borrador), Llamado, Cambiar estado y Setup 5: si falla, al
    cliente no le pasa nada.
  - `Wings · Panel (API)` `oL8dUgHuSaBWl4Cm`: solo desde este PC (host localhost, sin
    `x-forwarded-for`, origen vacío o `http://localhost:3001`; la acción además exige JSON) → si no, 403.
    `GET /webhook/wings/panel` → `{ ok, ahora, pedidos[], llamados[], cerrados[] }` desde la copia
    (últimas 12 h, sin canal prueba salvo `?pruebas=1`; cerrados = entregados y cancelados de 4 h); no
    toca Airtable. `POST /webhook/wings/panel/accion` ← `{ tipo, id, accion }` → Cambiar estado + `ok`.
    No guarda las ejecuciones exitosas (el panel pregunta cada 5 s).
  - `Wings · Setup 5 · Copia del panel` `hcOC9kCTBT6ObmVm`: de un solo uso (apagado). Recarga la copia
    desde Airtable (pedidos confirmados y llamados de 12 h, 2 llamadas). Para volver a correrlo:
    prenderlo, `POST http://localhost:5678/webhook/wings-setup-5-q8m3t` desde este PC y apagarlo.
  - `Wings · Recordar confirmación` `9KJZHznSHmhgHKIh`: lo lanza Mesas sin esperarlo; espera 5 min
    y 10 min más y le pregunta a Mesas (tipo `recordar`) si toca recordar. En canal prueba: 5 y 10 s.
  - `Wings · Pruebas del bot` `ysGga2kxYwkcW6y6` → `POST /webhook/wings/prueba-bot` (solo localhost,
    chat `prueba-...`; por ngrok da 403). `{ tipo: 'ver_sesion', chat }` devuelve la sesión.
    `{ tipo: 'estado', chat, objeto: pedido|llamado, id, accion }` llama a Cambiar estado: hace de
    recepción en las pruebas automáticas, también con pedidos de Telegram (así se prueban los avisos).
  - `Wings · Domicilios (agente IA)` `VCDSBJG7bTqsNrGf`: el bot de domicilios (Telegram Trigger de
    @Restaurante_practicabot; todo lo de Telegram de los domicilios vive aquí). Agente con Claude
    Haiku (credencial "Anthropic" `VpjzoqRdROSZJbb1`, la misma de otros bots de Mai), memoria
    `wings_dom_<chat>` (15 mensajes). "Configuracion del restaurante" tiene nombre, horario, zona,
    costo, `link_menu` y el chat de avisos. "Leer menú" + "Armar carta" le pasan la carta de Airtable
    (por la copia del menú). Herramientas: `Cotizar_pedido` y `Guardar_pedido` (→ Domicilio (pedido))
    y `Avisar_al_restaurante` (cambios, cancelaciones y quejas después de confirmar → Telegram de Mai).
    "Partir mensaje largo" (Code, sin IA): máximo 2 mensajes, cambia cualquier link de
    demo-wings.netlify.app por `link_menu`, le quita símbolos pegados (negrita, paréntesis,
    `[texto](link)`) y, si el cliente saluda o pide la carta y la IA no puso el link, lo agrega.
    Se envía en Markdown antiguo con `_ * [` y la comilla invertida escapados. Entrada "Avisar estado"
    `{ canal, chat, codigo, estado, direccion, pago, total }`: textos fijos para el cliente; la usa
    Cambiar estado. Solo texto: a fotos o audios responde que escriba.
    Fase 1 (11-nov): "Contar mensajes" (Code con `$getWorkflowStaticData`) deja pasar 40 mensajes
    por chat por hora (`tope_mensajes_hora` en la configuración); al pasarse responde un texto fijo
    una vez por hora y lo demás no se responde (ni IA ni Telegram). Horario: `hora_abre` (10) y
    `hora_cierra` (23) en la configuración; las instrucciones le dicen a la IA si está ABIERTO o
    CERRADO y que cerrado no toma pedidos. Aviso de privacidad ("🔒 Tu nombre, dirección y teléfono
    solo se usan para entregarte este pedido."): lo pega "Partir mensaje largo" al mensaje que pide
    los datos (o al resumen, si el cliente los dio de una), una vez por chat cada 24 h; no depende
    de la IA. "Avisar falla" → Wings · Alertas cuando falla la IA, Telegram rechaza la respuesta, no
    se pudo leer la carta o no salió un aviso de estado.
  - `Wings · Domicilio (pedido)` `vIKKrDxHdc3hI9xa`: lo único que guarda domicilios.
    `{ accion: cotizar|guardar, canal, chat, items[{ plato_id, cantidad, notas }], cliente, direccion,
    telefono, pago: efectivo|QR, nota }` → `{ ok, resultado: cotizacion|ok|no_valido|ocupado|error,
    codigo, pedido_id, lineas, subtotal, domicilio, total, duplicado, error, mensaje }` (`mensaje` es
    para que la IA le explique al cliente). Mismos límites del menú web. Cotizar usa la copia del menú
    (0 o 1 llamadas); guardar vuelve a leer los precios de Airtable y crea el pedido directo en
    "nuevo" (Tipo domicilio, Total = productos + domicilio) con sus Líneas y la copia del panel (4 o
    5 llamadas). Candado `domicilio:<canal>:<chat>` de 30 s, máximo 3 domicilios por chat por hora y
    el mismo pedido en 2 min devuelve el que ya existe. "Validar": teléfono de 10 dígitos (celular
    3XX o fijo 60X; quita el +57) y dirección de 6 a 150 caracteres con número o, si no trae número,
    más de 3 palabras (una referencia). El costo del domicilio (3.000) está en "Validar" y en la
    configuración del bot: cambiar los dos. Igual el horario (`ABRE` 10, `CIERRA` 23): fuera de
    horario guardar responde `no_valido` con error `cerrado` (cotizar sí se puede). En el canal
    prueba el horario solo aplica si llega `hora_prueba` (0 a 23), para que las pruebas corran a
    cualquier hora.
  - `Wings · Domicilio (seguimiento)` `p1HGHkNfT9zy4rfc` (fase 2): lo usan las herramientas
    `Consultar_pedido` y `Cancelar_pedido` del bot de domicilios.
    `{ accion: estado|cancelar, canal, chat, codigo }` → `{ ok, resultado: estado|cancelado|no_valido|ocupado|error,
    pedidos[{ codigo, estado, estado_para_el_cliente, hace_minutos, productos, total, se_puede_cancelar }],
    error: sin_pedido|varios|no_cancelable|…, codigo, estado, mensaje }` (`mensaje` es para la IA).
    Lee la copia del panel (`wings_panel`, 12 h): **consultar no gasta Airtable**. Solo ve los
    domicilios de ese chat (`detalle.chat`, que copia Panel (guardar); los domicilios de antes del
    11-nov no lo traen y no aparecen). El chat lo pone n8n, nunca la IA. Cancelar: sin código toma el
    único domicilio activo; solo si está en "nuevo" llama a Cambiar estado con `origen: 'cliente'`
    (2 llamadas), que vuelve a revisar el estado en Airtable. Cambiar estado entonces le pone a la
    Nota "❌ Cancelado por el cliente desde el chat. " adelante y **no** manda el aviso de "cancelado
    por el restaurante" (la IA ya le responde). El panel reconoce esa marca en `detalle.nota`.
    Cambiar un pedido = Cancelar_pedido y después Guardar_pedido (lo hace la IA en ese orden).
  - `Wings · Alertas` `hYCparGmivlIV4Fb`: le avisa a Mai por Telegram (chat `8017837007`) cuando
    algo falla. Dos entradas: "Si un flujo falla" (Error Trigger: es el Error Workflow de todos los
    flujos de Wings menos él mismo; se asigna con `updateSettings { errorWorkflow }` del MCP) y
    "Avisar (otros flujos)" `{ flujo, flujo_id, donde, motivo, ejecucion }`, que llaman **sin
    esperarlo** los nodos "Avisar falla" de los flujos que atajan el error y le responden algo al
    cliente (un error atajado no dispara el Error Workflow). "Armar alerta" (Code): la misma falla
    (flujo + nodo + inicio del motivo) no se repite antes de 30 min y el siguiente aviso dice
    cuántas veces más pasó; agrega una pista en palabras sencillas (clave de Anthropic, Airtable,
    red, cliente que bloqueó el bot). Sale por @Restaurante_practicabot y, si ese bot falla, por
    @mesasdemowingsbot. Tienen "Avisar falla": Domicilios (agente IA), Domicilio (pedido), Telegram
    (agente de mesas y envíos rechazados), Pedido (borrador), Llamado, Cambiar estado, Panel
    (guardar), Menú (GET) y Pedido borrador (POST). Mesas, Recordar, Panel (API) y Pruebas del bot
    solo tienen el Error Workflow.
  - `Wings · Probar alerta` `a4OGlzQjQrd1B3qK`: de un solo uso (apagado). Falla a propósito para
    comprobar las alertas: prenderlo, `POST http://localhost:5678/webhook/wings-probar-alerta-k4t9`
    desde este PC y apagarlo.
  - Por los domicilios cambiaron: **Cambiar estado** (si el pedido es Tipo domicilio, el aviso lo
    manda Domicilios (agente IA) por "Avisar estado", no Mesas ni Wings · Telegram), **Llamado** (la
    cuenta solo suma `{Tipo}='mesa'`: el chat de una persona tiene el mismo número en los dos bots),
    **Panel (guardar)** (`detalle` trae además `tipo_pedido`, `direccion`, `telefono`, `pago` y
    `domicilio`) y **Pruebas del bot** (`{ tipo: 'domicilio', … }` llama a Domicilio (pedido) con el
    canal prueba).
  - `Demo restaurante - Asistente de Telegram` `z2OG6h1tl6KQtiX2` (el bot original de "Wingss", fuera
    de la carpeta Demo Wings): **apagado y sin tocar**. Un bot de Telegram solo le manda sus mensajes
    a un flujo: si se prende, el de domicilios deja de recibir.
  - `Wings · Setup 6 · Campos de domicilio` `aKBHPtjyYvNdNSLW`: de un solo uso (apagado). Agregó a
    Pedidos: Dirección, Teléfono, Pago y Domicilio.
  - `Wings · Setup 1/2/3/4`: de un solo uso, apagados.
  - Data Tables (no gastan Airtable): `wings_chats` `IcVv3u2OGtPtCstP` (sesión por chat: canal,
    chat_id, nombre, mesa, pedido_id, codigo, esperando, ultimo_mensaje, recordatorios, limites =
    JSON con los contadores y una copia del resumen del pedido pendiente), `wings_candados`
    `v8yZTVutJzUwtqBD` (columna clave) y `wings_panel` `UYLwIZV5MkimuJSG` (copia para el panel: tipo,
    registro = id de Airtable, codigo, mesa, canal, cliente, estado, estado_anterior, detalle = JSON
    con líneas/nota/total o tipo/texto del llamado, llego, cambio). Con el MCP actual no se pueden
    agregar columnas a una Data Table ya creada: lo nuevo va dentro de `limites`.
- **Airtable** (cuenta Empresa IA): base `app9xEZlxsrLvMmT5`; credencial en n8n "Airtable Demo Wings" (`SSeV7gQV2Mfd0nPR`). Tablas: Platos `tblrIaUZGkiZLqv9X`, Pedidos `tblFk9PsUDCs7B8YG`, Líneas de pedido `tblSFASQIFJI178sb`,
  Llamados `tbl5D04COU593pEt7` (cuenta / mesero). Pedidos tiene además Canal, Chat, Cliente, Nota,
  Confirmado y Actualizado (pieza B), y Dirección, Teléfono, Pago y Domicilio (pieza D; `Tipo` es
  mesa o domicilio).
- **Telegram** (demo): bot `@mesasdemowingsbot`; credencial en n8n "Telegram mesasdemowings" (`deD3eCWZQsAeJ0p5`).
  Grupo "Recepción · Demo Wings": id `-5288395236`. **No se usa**: el 7-nov Mai decidió que
  recepción sea el panel en vivo (pieza C).
  Chat de Mai con el bot: `8017837007`.
  Bot de domicilios: `@Restaurante_practicabot` (credencial en n8n "Restaurante_demo"). En BotFather
  todavía se llama "Wingss and coffe demo": el nombre lo cambia Mai con `/setname`.
- **Netlify** (cuenta Empresa IA): proyecto `demo-wings` → https://demo-wings.netlify.app/. No está conectado a git: Mai publica arrastrando la carpeta `menu` en la pestaña Deploys del proyecto. Plan gratis de 300 créditos y cada publicación gasta 15 → publicar solo al cerrar piezas, y luego correr `npm run test:publicada`.

## Contrato página ↔ n8n
- `GET wings/menu` → `{ ok, categorias[], platos[{ id, nombre, categoria, descripcion, ingredientes, alergenos[], precio, foto, foto_grande, agotado }] }`. Sale de una copia en n8n de máximo 2 minutos; el encabezado `X-Menu-Origen` dice `copia`, `airtable` o `respaldo` (Airtable falló y se sirvió la última copia).
- `POST wings/pedido` ← `{ mesa, items[{ plato_id, cantidad, notas }] }` (nunca precios) → 200 `{ ok, codigo, mesa, total, items[{ nombre, cantidad, precio_unitario, subtotal, notas }] }`. Error → `{ ok: false, error, mensaje, platos[] }`, con `error`: `mesa_invalida`, `pedido_vacio`, `pedido_invalido` (400) · `plato_no_disponible`, `agotado` (409) · `muchos_pedidos`, `muchos_borradores` (429) · `airtable`, `no_guardado` (502) · `sin_codigo` (503).
- Límites iguales en `menu/logica.js` y en el nodo "Validar pedido": 20 líneas, 20 por plato, 120 caracteres de notas. Solo en el servidor: 100 unidades, mesas 1–12 (ficticio), 10 pedidos/min, 3 borradores sin confirmar por mesa en la última hora.
- El borrador es **1 solo registro** en Pedidos: los platos van en "Líneas JSON" y "Resumen". **La pieza B debe crear las "Líneas de pedido"** a partir de "Líneas JSON" cuando el cliente confirme.
- Botón de la página: `t.me/mesasdemowingsbot?start=<CODIGO>_m<MESA>` (en WhatsApp será `wa.me/<num>?text=Pedido <CODIGO> - Mesa <MESA>`).

## Trampas ya comprobadas
- Airtable gratis: 1.000 llamadas/mes por workspace (al pasarse **bloquea**) y 5 req/s por base.
  El 7-nov-2026 el workspace mostraba 130 / 100.000 (parece una prueba del plan Team): cuando
  termine vuelve a 1.000, así que se sigue gastando poco. Hoy: menú = máximo 1 llamada cada 2 min; pedido = 3. Producción necesita otro plan u otra base.
- Airtable: las casillas desmarcadas no vienen en la respuesta; máximo 10 registros por create; los links de las fotos vencen a las ~2 h (la página recarga el menú si una foto falla o si estuvo abierta más de 90 min); escribir con `typecast: false`.
- n8n, nodo HTTP Request: dos parámetros de query con el mismo nombre → solo manda el último (no repetir `fields[]`).
- n8n: las respuestas de webhook traen `Content-Security-Policy: sandbox` → no servir la página HTML desde n8n.
- n8n: `$getWorkflowStaticData` solo persiste en ejecuciones de producción y no resiste concurrencia. Los frenos actuales se pueden saltar con peticiones simultáneas (aceptado para la demo).
- n8n 2.x tiene borrador y versión publicada: después de cambiar un flujo por API, confirmarlo con `n8n_get_workflow` mode "active". Si se activa un flujo y se llama en el mismo instante, da 404.
- Desde el mismo PC, `192.168.0.112:5678` no responde; desde el celular en la WiFi, sí.
- ngrok gratis: el `fetch` necesita el encabezado `ngrok-skip-browser-warning` (la página lo agrega sola).
- n8n, nodo Telegram: los botones inline son una lista fija (no se pueden pasar como expresión
  completa: n8n la descarta). Solo los textos y datos de cada botón aceptan expresiones.
- n8n, nodo Split Out con "incluir otros campos": cada elemento queda **dentro** del campo
  (`$json.respuestas.texto`, no `$json.texto`). En Wings · Telegram se renombra a `respuesta`.
- n8n, nodo Telegram "Send Message": si no se le pone `parse_mode`, manda el texto como
  **Markdown** (y no se puede dejar vacío). Un `*` o `_` en una nota haría que Telegram rechace el
  mensaje. Por eso se envía como HTML escapando `&`, `<` y `>`.
- Sesión del bot: dos mensajes del mismo chat casi al mismo tiempo pueden pisarse la sesión (la
  Data Table no tiene transacciones). El doble toque en Confirmar está cubierto por el candado;
  lo demás se acepta en la demo.
- Los envíos a Telegram tienen "continuar si falla": la ejecución sale verde aunque Telegram
  rechace el mensaje. Para revisar, buscar `"error"` en los datos de la ejecución.
- n8n, `$('Nodo').first()` sin número lee la salida de ese nodo que "conecta" con el nodo actual.
  Si al nodo actual también se llega por la salida de error de ese nodo (ej. un "Return" común al
  que llega "Error"), lee la salida de error (vacía) y la expresión queda en null sin avisar. Usar
  `.first(0)` (pasó en Wings · Cambiar estado).
- n8n, nodo Execute Workflow con "esperar al subflujo" apagado: deja pasar sus propios datos de
  entrada tal cual (lo dice el código del nodo). Sirve para meter una tarea de lado (la copia del
  panel) en medio de un flujo sin cambiar lo que reciben los nodos siguientes.
- n8n, subflujos: lo que devuelve un subflujo es la salida del **último nodo que corrió**. Para
  meter un aviso de lado sin cambiar la respuesta: en serie con un Execute Workflow sin esperar (deja
  pasar los datos), o un IF cuyas dos salidas vuelven a juntarse en el nodo final. Nunca una rama
  suelta al lado del nodo final (según la posición en el lienzo puede quedar de última).
- n8n, subflujos: lo que se devuelve es la **primera salida** del último nodo. Si el flujo termina en
  la salida de abajo de un IF, el que llama no recibe nada: esa rama necesita su propio nodo final
  (pasó en Domicilio (seguimiento): "Respuesta lista").
- n8n, `$getWorkflowStaticData`: también persiste cuando el flujo corre como subflujo o como Error
  Workflow (comprobado el 11-nov con el freno de Wings · Alertas). Sigue sin resistir concurrencia.
- Las alertas: un error atajado con `continueErrorOutput` o "continuar si falla" **no** dispara el
  Error Workflow. Si un flujo nuevo ataja errores, hay que ponerle su "Avisar falla".
- Candados con clave por estado: si un estado puede repetirse antes de que venza el candado (60 s),
  la clave debe llevar algo que cambie en cada paso. Con Deshacer, `estado:<id>:nuevo` se repetía y
  el siguiente botón daba "ocupado"; ahora la clave lleva la hora de "Actualizado".
- Netlify gratis mete en el HTML un comentario y un sello fijo "Powered by Netlify" abajo a la derecha (`iframe#nl-badge-frame`) que no se puede quitar sin plan pago. En el celular tapaba el total de la barra del carrito: `estilos.css` sube la barra, los mensajes y el pie cuando el sello aparece (`body:has(> #nl-badge-frame)`). Cada publicación dispara una captura de Netlify (HeadlessChrome) que pide el menú a n8n.

## Reglas de diseño (no negociables)
- El pedido viaja como **datos estructurados** (ids de plato, cantidades, notas), nunca interpretado por la IA desde texto libre.
- Los **precios los recalcula el backend** (n8n) desde Airtable; nunca se confía en lo que manda la web.
- **Ningún token ni clave** dentro de la página web: la web habla con webhooks de n8n, y n8n es el único que toca Airtable.
- Los agentes responden **solo con información del menú**; si no la tienen, remiten al mesero. Con **alergias no improvisan**.
- Se guarda el número de WhatsApp del cliente (en la demo, el id de Telegram) → hace falta **aviso de privacidad (Ley 1581 de Colombia)**.
- **No gastar dinero ni publicar nada** (despliegues, números de WhatsApp, dominios, planes pagos) sin permiso de Mai.

## Cómo trabajar
- Una pieza a la vez, con una demo funcional antes de pasar a la siguiente.
- Empezar con datos ficticios (8 a 10 platos) y cambiarlos por los reales cuando lleguen.
- Plan primero, luego pasos pequeños, probando cada uno.
- Mai lleva la parte técnica. **Ante cualquier duda, preguntar a Mai; no improvisar.**

## Pendientes (no inventar: preguntar a Mai)
- Menú real: platos, precios, fotos, ingredientes, alérgenos. Nombre, logo y colores del restaurante.
- Número de mesas por piso (hoy ficticio 1–12; las mesas 9–12 se usan en las pruebas).
- Quién estará frente a la pantalla de recepción.
- Costo mensual en producción: servidor para n8n y plan de Airtable (el gratis no alcanza), o cambiar de base; hosting de la página sin el sello de Netlify.
- Propuesta, precio y mensualidad para el cliente.
- Recetas con cantidades (solo fase de inventario).
- Domicilios (detalle en `demo-wings-mejoras.md`, fases 2 a 5): no hay prueba automática de la
  conversación con IA; la IA a veces suelta la nota de un plato entre la cotización y el guardado.
- Para producción: proveedor/conexión de WhatsApp; contadores contra abusos que resistan concurrencia; limpieza semanal (borradores de más de 1 día →
  "cancelado", sesiones y candados de más de 30 días; quitada de la demo el 8-nov); dudas en texto
  libre con IA (diseño en el plan de la pieza B, quitada de la demo el 8-nov); QR de todas las mesas; no exponer en la página el dominio ngrok que comparten los otros flujos de Mai.
