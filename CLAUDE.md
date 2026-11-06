# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado actual
- **Pieza A (menú web + pedido en borrador): terminada y publicada** el 6-nov-2026 en
  https://demo-wings.netlify.app/ (link de una mesa: `https://demo-wings.netlify.app/?mesa=5`).
- Siguiente: **pieza B** (bot de mesas en Telegram).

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
- `npm run test:publicada` → después de cada publicación: revisa que lo publicado sea igual a `menu/` y que desde ese dominio se llegue a n8n (CORS + ngrok). No crea borradores.
- Una sola prueba: `node --test --test-name-pattern="precios" pruebas/integracion/pedido.test.mjs`.
- No hay compilación: la página es HTML + JS (módulos ES) sin frameworks.

## Estructura
- `menu/`: la página. `logica.js` = lógica pura con pruebas (carrito, límites, links, URL de n8n); `app.js` = pantalla (todo el texto de Airtable se pinta como texto, nunca como HTML); `config.js` = restaurante, URL pública de n8n, canal y bot. `config.js` es público: nunca claves.
- `n8n/`: copia en JSON de los flujos publicados (ver `n8n/README.md`). La versión que manda es la de n8n; re-exportar si se cambia.
- `pruebas/`; `datos/fotos-demo.md` (créditos de las fotos de stock).

## Dónde vive cada cosa
- **n8n principal** (Docker en el PC de Mai, puerto 5678, `C:\Desarrollo\n8n-local`), carpeta "Demo Wings". Público por ngrok en `https://polka-deflected-playset.ngrok-free.dev` (el mismo túnel de todos los flujos de Mai: la demo publicada solo funciona con el PC prendido y Docker abierto).
  - `Wings · Menú (GET)` `8j1axo31YsdbxkWD` → `GET /webhook/wings/menu`
  - `Wings · Pedido borrador (POST)` `P9eqpFLX495gjFP4` → `POST /webhook/wings/pedido`
  - `Wings · Setup 1/2/3`: de un solo uso, apagados.
- **Airtable** (cuenta Empresa IA): base `app9xEZlxsrLvMmT5`; credencial en n8n "Airtable Demo Wings" (`SSeV7gQV2Mfd0nPR`). Tablas: Platos `tblrIaUZGkiZLqv9X`, Pedidos `tblFk9PsUDCs7B8YG`, Líneas de pedido `tblSFASQIFJI178sb`.
- **Telegram** (demo): bot `@mesasdemowingsbot`; credencial en n8n "Telegram mesasdemowings" (`deD3eCWZQsAeJ0p5`).
- **Netlify** (cuenta Empresa IA): proyecto `demo-wings` → https://demo-wings.netlify.app/. No está conectado a git: Mai publica arrastrando la carpeta `menu` en la pestaña Deploys del proyecto. Plan gratis de 300 créditos y cada publicación gasta 15 → publicar solo al cerrar piezas, y luego correr `npm run test:publicada`.

## Contrato página ↔ n8n
- `GET wings/menu` → `{ ok, categorias[], platos[{ id, nombre, categoria, descripcion, ingredientes, alergenos[], precio, foto, foto_grande, agotado }] }`. Sale de una copia en n8n de máximo 2 minutos; el encabezado `X-Menu-Origen` dice `copia`, `airtable` o `respaldo` (Airtable falló y se sirvió la última copia).
- `POST wings/pedido` ← `{ mesa, items[{ plato_id, cantidad, notas }] }` (nunca precios) → 200 `{ ok, codigo, mesa, total, items[{ nombre, cantidad, precio_unitario, subtotal, notas }] }`. Error → `{ ok: false, error, mensaje, platos[] }`, con `error`: `mesa_invalida`, `pedido_vacio`, `pedido_invalido` (400) · `plato_no_disponible`, `agotado` (409) · `muchos_pedidos`, `muchos_borradores` (429) · `airtable`, `no_guardado` (502) · `sin_codigo` (503).
- Límites iguales en `menu/logica.js` y en el nodo "Validar pedido": 20 líneas, 20 por plato, 120 caracteres de notas. Solo en el servidor: 100 unidades, mesas 1–12 (ficticio), 10 pedidos/min, 3 borradores sin confirmar por mesa en la última hora.
- El borrador es **1 solo registro** en Pedidos: los platos van en "Líneas JSON" y "Resumen". **La pieza B debe crear las "Líneas de pedido"** a partir de "Líneas JSON" cuando el cliente confirme.
- Botón de la página: `t.me/mesasdemowingsbot?start=<CODIGO>_m<MESA>` (en WhatsApp será `wa.me/<num>?text=Pedido <CODIGO> - Mesa <MESA>`).

## Trampas ya comprobadas
- Airtable gratis: 1.000 llamadas/mes por workspace (al pasarse **bloquea**) y 5 req/s por base. Hoy: menú = máximo 1 llamada cada 2 min; pedido = 3. Producción necesita otro plan u otra base.
- Airtable: las casillas desmarcadas no vienen en la respuesta; máximo 10 registros por create; los links de las fotos vencen a las ~2 h (la página recarga el menú si una foto falla o si estuvo abierta más de 90 min); escribir con `typecast: false`.
- n8n, nodo HTTP Request: dos parámetros de query con el mismo nombre → solo manda el último (no repetir `fields[]`).
- n8n: las respuestas de webhook traen `Content-Security-Policy: sandbox` → no servir la página HTML desde n8n.
- n8n: `$getWorkflowStaticData` solo persiste en ejecuciones de producción y no resiste concurrencia. Los frenos actuales se pueden saltar con peticiones simultáneas (aceptado para la demo).
- n8n 2.x tiene borrador y versión publicada: después de cambiar un flujo por API, confirmarlo con `n8n_get_workflow` mode "active". Si se activa un flujo y se llama en el mismo instante, da 404.
- Desde el mismo PC, `192.168.0.112:5678` no responde; desde el celular en la WiFi, sí.
- ngrok gratis: el `fetch` necesita el encabezado `ngrok-skip-browser-warning` (la página lo agrega sola).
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
- Para producción: proveedor/conexión de WhatsApp; contadores contra abusos que resistan concurrencia; limpieza de borradores viejos (pieza B); no exponer en la página el dominio ngrok que comparten los otros flujos de Mai.
