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
  - **Sin grupo de Telegram** (7-nov): recepción será el panel en vivo (pieza C). Mientras tanto, los
    estados se cambian desde el webhook de pruebas (solo este PC).
  - **Sin dudas con IA** (8-nov): al texto libre el bot responde fijo que en el menú están los
    ingredientes y alérgenos, y que para otra duda está el mesero.
  - **Un solo QR, el de la mesa 5** (8-nov), en `qr/`.
  - **Sin limpieza semanal** (8-nov): los borradores viejos se quedan en "borrador" y las sesiones y
    candados se quedan en las Data Tables.
- **Siguiente: pieza C (panel de recepción en vivo)**, con su propio plan y las decisiones de Mai.
  Ya decidido: lee una copia que n8n mantiene al día (no Airtable a cada rato), filtra el canal
  `prueba`, usa Wings · Cambiar estado y, al cancelar, pregunta "¿Seguro?" en un diálogo. Por
  decidir: si se puede cancelar un pedido que ya está "en preparación" (hoy solo desde "nuevo").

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
- **C. Dashboard de recepción**: pantalla web frente a la cocina con pedidos por mesa, domicilios y reservas; colores por tiempo de espera, sonido de aviso y recordatorio si un pedido lleva tiempo sin atender.
- **D. Agente de domicilios**: contexto propio; mismo menú sin mesa, confirma dirección, manda el pedido al dashboard.
- **E. Agente de reservas**: contexto propio; pide fecha, hora, personas y nombre, confirma el resumen antes de guardar y pide el pago/anticipo por Nequi.
- **F. Inventario** (de último): sección del dashboard con qué hay, qué falta y qué comprar. Versión completa: tabla de recetas (ingredientes y cantidades por plato) y descuento automático por cada venta.

Un agente por flujo, cada uno con su propio contexto.

## Comandos
- `npm run menu` → sirve `menu/` en http://localhost:3000 (abrir con `?mesa=5`). Desde el celular en la misma WiFi: `http://192.168.0.112:3000/?mesa=5`.
- `npm test` → pruebas de la lógica de la página (`pruebas/*.test.mjs`, sin red).
- `npm run test:pedido` → pruebas contra n8n real (`pruebas/integracion/`). Crean borradores reales en las mesas 9 a 11 y gastan ~20 llamadas de Airtable: no correrlas en bucle (el tope de 3 borradores por mesa por hora y el freno de 10 pedidos/min las harían fallar).
- `npm run test:bot` → pruebas del bot de mesas sin Telegram (canal `prueba`, por `POST /webhook/wings/prueba-bot`, que solo acepta llamadas desde este PC). Crean 7 borradores reales en la mesa 12 (3 quedan "nuevo", 1 "entregado" y 3 cancelados, todos con canal prueba) y 2 Llamados atendidos; gastan ~75 llamadas de Airtable y tardan ~2 min. No correrlas en bucle.
- `npm run test:publicada` → después de cada publicación: revisa que lo publicado sea igual a `menu/` y que desde ese dominio se llegue a n8n (CORS + ngrok). No crea borradores.
- Una sola prueba: `node --test --test-name-pattern="precios" pruebas/integracion/pedido.test.mjs`.
- No hay compilación: la página es HTML + JS (módulos ES) sin frameworks.

## Estructura
- `menu/`: la página. `logica.js` = lógica pura con pruebas (carrito, límites, links, URL de n8n); `app.js` = pantalla (todo el texto de Airtable se pinta como texto, nunca como HTML); `config.js` = restaurante, URL pública de n8n, canal y bot. `config.js` es público: nunca claves.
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
    manda (no hay grupo) y el panel leerá su propia copia. `tipo: estado` lo usa Cambiar estado para
    redactar el aviso al cliente sin tocar la sesión ni los recordatorios. La cuenta y el mesero:
    máximo uno igual cada 3 min por chat (la hora queda en `limites.llamados`).
    Antes de confirmar o cancelar en Airtable marca `esperando = confirmando:<hora>` (o `cancelando:`):
    lo que llegue de ese chat en los siguientes 90 s recibe "⏳ Estoy confirmando tu pedido, un
    momento…" y no toca la sesión (salió en la prueba de Mai del 7-nov: con la red lenta, confirmar
    tardó 34 s y los mensajes de mientras tanto daban respuestas confusas).
  - `Wings · Pedido (borrador)` `qrZwYkGG2vSLoEf0`: con Llamado y Cambiar estado, lo único que toca Airtable en el bot.
    `accion` buscar | nota | confirmar | cancelar → `{ resultado, registro }`. Confirmar y cancelar
    usan candado (`wings_candados`, clave `pedido:<id>`, vale 60 s) y revisan que siga en borrador.
    Confirmar: PATCH a "nuevo" (Canal, Chat, Cliente, Confirmado) y crea las Líneas de pedido.
  - `Wings · Llamado (cuenta y mesero)` `wwkWfJLz8nru03XX`: crea el llamado en la tabla Llamados
    (pendiente). La cuenta además busca los pedidos confirmados del chat de las últimas 4 horas (ni
    borradores ni cancelados) y devuelve la lista y el total. 1 llamada (mesero) o 2 (cuenta).
  - `Wings · Cambiar estado` `c4YvF8xjDgQX3BpH`: lo usará el panel (pieza C); hoy lo llama el
    webhook de pruebas. `{ tipo: pedido|llamado, id, accion }`: pedido `preparar|enviar|entregar|cancelar`
    (en orden nuevo → en preparación → en camino → entregado; cancelar solo desde nuevo, y el
    "¿Seguro?" lo pregunta el panel), llamado `atender`. Pedido: lo lee (1 llamada), candado
    `estado:<id>:<estado actual>`, lo cambia (1 llamada) y avisa al cliente por su canal (canal prueba:
    no manda nada). Sale `{ resultado: ok|sin_cambio|no_valido|ocupado|error, estado, aviso, enviado, … }`.
  - `Wings · Recordar confirmación` `9KJZHznSHmhgHKIh`: lo lanza Mesas sin esperarlo; espera 5 min
    y 10 min más y le pregunta a Mesas (tipo `recordar`) si toca recordar. En canal prueba: 5 y 10 s.
  - `Wings · Pruebas del bot` `ysGga2kxYwkcW6y6` → `POST /webhook/wings/prueba-bot` (solo localhost,
    chat `prueba-...`; por ngrok da 403). `{ tipo: 'ver_sesion', chat }` devuelve la sesión.
    `{ tipo: 'estado', chat, objeto: pedido|llamado, id, accion }` llama a Cambiar estado: hace de
    recepción mientras no exista el panel, también con pedidos de Telegram (así se prueban los avisos).
  - `Wings · Setup 1/2/3/4`: de un solo uso, apagados.
  - Data Tables (no gastan Airtable): `wings_chats` `IcVv3u2OGtPtCstP` (sesión por chat: canal,
    chat_id, nombre, mesa, pedido_id, codigo, esperando, ultimo_mensaje, recordatorios, limites =
    JSON con los contadores y una copia del resumen del pedido pendiente) y `wings_candados`
    `v8yZTVutJzUwtqBD` (columna clave). Con el MCP actual no se pueden agregar columnas a una
    Data Table ya creada: lo nuevo va dentro de `limites`.
- **Airtable** (cuenta Empresa IA): base `app9xEZlxsrLvMmT5`; credencial en n8n "Airtable Demo Wings" (`SSeV7gQV2Mfd0nPR`). Tablas: Platos `tblrIaUZGkiZLqv9X`, Pedidos `tblFk9PsUDCs7B8YG`, Líneas de pedido `tblSFASQIFJI178sb`,
  Llamados `tbl5D04COU593pEt7` (cuenta / mesero). Pedidos tiene además Canal, Chat, Cliente, Nota,
  Confirmado y Actualizado (pieza B).
- **Telegram** (demo): bot `@mesasdemowingsbot`; credencial en n8n "Telegram mesasdemowings" (`deD3eCWZQsAeJ0p5`).
  Grupo "Recepción · Demo Wings": id `-5288395236`. **No se usa**: el 7-nov Mai decidió que
  recepción sea el panel en vivo (pieza C).
  Chat de Mai con el bot: `8017837007`.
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
- Para producción: proveedor/conexión de WhatsApp; contadores contra abusos que resistan concurrencia; limpieza semanal (borradores de más de 1 día →
  "cancelado", sesiones y candados de más de 30 días; quitada de la demo el 8-nov); dudas en texto
  libre con IA (diseño en el plan de la pieza B, quitada de la demo el 8-nov); QR de todas las mesas; no exponer en la página el dominio ngrok que comparten los otros flujos de Mai.
