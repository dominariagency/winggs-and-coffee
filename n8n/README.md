# Flujos de n8n

Copia de los flujos tal como están publicados en el n8n principal (puerto 5678, carpeta
"Demo Wings"). La versión que manda es la de n8n; esta copia es para tener historial en git y
poder montarlos en otra instancia (Importar desde archivo). Los JSON solo nombran las credenciales
("Airtable Demo Wings", "Telegram mesasdemowings"); no traen claves.

Pieza A (menú web):

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-menu.json` | Wings · Menú (GET) | `8j1axo31YsdbxkWD` | `GET /webhook/wings/menu` |
| `wings-pedido-borrador.json` | Wings · Pedido borrador (POST) | `P9eqpFLX495gjFP4` | `POST /webhook/wings/pedido` |

Pieza B (bot de mesas en Telegram), exportados el 8-nov-2026:

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-telegram.json` | Wings · Telegram | `AS0H6ZaZmRwXlkp6` | Telegram Trigger + "Enviar (otros flujos)" |
| `wings-mesas.json` | Wings · Mesas (agente) | `4Zjq7zHqiocJbQSq` | subflujo |
| `wings-pedido-bot.json` | Wings · Pedido (borrador) | `qrZwYkGG2vSLoEf0` | subflujo |
| `wings-recordar.json` | Wings · Recordar confirmación | `9KJZHznSHmhgHKIh` | subflujo |
| `wings-llamado.json` | Wings · Llamado (cuenta y mesero) | `wwkWfJLz8nru03XX` | subflujo |
| `wings-cambiar-estado.json` | Wings · Cambiar estado | `c4YvF8xjDgQX3BpH` | subflujo |
| `wings-pruebas-bot.json` | Wings · Pruebas del bot | `ysGga2kxYwkcW6y6` | `POST /webhook/wings/prueba-bot` (solo este PC) |

Pieza C (panel de recepción), exportados el 9-nov-2026:

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-panel-guardar.json` | Wings · Panel (guardar) | `uJgH6IbjMWiCrj8G` | subflujo (copia en `wings_panel`) |
| `wings-panel-api.json` | Wings · Panel (API) | `oL8dUgHuSaBWl4Cm` | `GET /webhook/wings/panel` y `POST /webhook/wings/panel/accion` (solo este PC) |

Con la pieza C también se volvieron a exportar Mesas, Pedido (borrador), Llamado, Cambiar estado y
Pruebas del bot:
- Pedido, Llamado y Cambiar estado copian cada cambio al panel.
- Cambiar estado sabe deshacer y reabrir.
- La cuenta solo suma lo pedido después de la última cuenta atendida.
- En el canal prueba la cuenta se repite a los 15 s.

Pieza D (domicilios), exportados el 11-nov-2026:

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-domicilios-ia.json` | Wings · Domicilios (agente IA) | `VCDSBJG7bTqsNrGf` | Telegram Trigger de @Restaurante_practicabot + "Avisar estado" |
| `wings-domicilio-pedido.json` | Wings · Domicilio (pedido) | `vIKKrDxHdc3hI9xa` | subflujo (cotizar y guardar) |

Con la pieza D también se volvieron a exportar Cambiar estado, Llamado, Panel (guardar) y Pruebas
del bot:
- Cambiar estado manda el aviso de un domicilio por el bot de domicilios.
- La cuenta de una mesa no suma domicilios.
- Panel (guardar) copia dirección, teléfono, pago y costo del domicilio.
- Pruebas del bot acepta `tipo: 'domicilio'`.

El bot de domicilios usa las credenciales "Restaurante_demo" (Telegram) y "Anthropic" (la IA). En
"Configuracion del restaurante" están los datos del local, el link de la carta y el chat de Telegram
al que llegan los avisos (no son claves).

Alertas (fase 1 de mejoras), exportado el 11-nov-2026:

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-alertas.json` | Wings · Alertas | `hYCparGmivlIV4Fb` | Error Trigger + "Avisar (otros flujos)" |

Con las alertas se volvieron a exportar **todos** los demás flujos (también Menú y Pedido borrador,
que ahora quedan con el mismo formato de los otros):
- Todos tienen a Wings · Alertas como Error Workflow (`settings.errorWorkflow`).
- Los que atajan errores tienen un nodo "Avisar falla" que llama a Wings · Alertas sin esperarlo.
- El bot de domicilios: tope de 40 mensajes por hora, horario y aviso de privacidad.
- Domicilio (pedido): fuera de horario no guarda (`cerrado`) y acepta `hora_prueba` en el canal prueba.

Wings · Alertas manda los avisos al chat de Telegram de Mai (está en el nodo "Armar alerta") con la
credencial "Restaurante_demo" y, si falla, con "Telegram mesasdemowings".

Fase 2 de mejoras (seguimiento y cancelación desde el chat), exportado el 11-nov-2026:

| Archivo | Flujo en n8n | Id | Entrada |
|---|---|---|---|
| `wings-domicilio-seguimiento.json` | Wings · Domicilio (seguimiento) | `p1HGHkNfT9zy4rfc` | subflujo (estado y cancelar) |

Con el seguimiento también se volvieron a exportar Domicilios (agente IA), Cambiar estado, Panel
(guardar) y Pruebas del bot:
- El bot de domicilios tiene las herramientas "Consultar pedido" y "Cancelar pedido".
- Cambiar estado acepta `origen: 'cliente'` (marca la nota y no manda el aviso de "cancelado por el restaurante").
- Panel (guardar) copia el chat del domicilio dentro de `detalle`.
- Pruebas del bot acepta `tipo: 'domicilio'` con `accion: 'estado' | 'cancelar'`.

Al importarlos en otra instancia, los subflujos cambian de id. Hay que volver a elegir el flujo en
cada nodo "Execute Workflow":
- Mesas, Pedido, Recordar, Llamado, Cambiar estado y Telegram.
- Panel (guardar), que lo usan Pedido, Llamado, Cambiar estado y Setup 5.
- Cambiar estado dentro de Panel (API).
- Domicilio (pedido), que lo usan las dos herramientas del bot de domicilios y Pruebas del bot.
- Domicilio (seguimiento), que lo usan otras dos herramientas del bot de domicilios y Pruebas del bot;
  y Cambiar estado dentro de Domicilio (seguimiento).
- Domicilios (agente IA) dentro de Cambiar estado.
- Alertas en cada nodo "Avisar falla" y en Ajustes → Error Workflow de cada flujo.

También hay que crear las Data Tables `wings_chats`, `wings_candados` y `wings_panel` (columnas en
CLAUDE.md).

Flujos de un solo uso (ya se corrieron y están apagados; no se exportan):
- `Wings · Setup 1 · Tablas de Airtable` (`6dl0gBuBx4ORMe4V`): crea Platos, Pedidos y Líneas de pedido.
- `Wings · Setup 2 · Platos de prueba` (`5XJwLzu4wHaZ0YNy`): carga los 10 platos ficticios con fotos.
- `Wings · Setup 3 · Campos del borrador` (`pSVprfXNNCWyyDD3`): agrega "Líneas JSON" y "Resumen" a Pedidos.
- `Wings · Setup 4 · Datos del bot de mesas` (`RBBVMwEBVzAIAwoC`): agrega a Pedidos Canal, Chat,
  Cliente, Nota, Confirmado y Actualizado, y crea la tabla Llamados (pieza B, 7-nov-2026).
- `Wings · Setup 5 · Copia del panel` (`hcOC9kCTBT6ObmVm`): carga en `wings_panel` los pedidos
  confirmados y los llamados de las últimas 12 h (pieza C, 8-nov-2026). Se puede volver a correr si
  la copia queda desactualizada:
  1. Prenderlo.
  2. Desde este PC, mandar `POST http://localhost:5678/webhook/wings-setup-5-q8m3t`.
  3. Apagarlo.

Si se cambia un flujo en n8n, volver a exportarlo aquí antes del commit. Cómo se exportaron:
`docker exec n8n-local-n8n-1 n8n export:workflow --id=<id> --output=/tmp/x.json`, `docker cp` y
dejar solo `name`, `settings`, `nodes` y `connections` (JSON con 2 espacios). Revisar antes que el
flujo esté publicado (`versionId` igual a `activeVersionId`).

`wings-menu.json` y `wings-pedido-borrador.json` se exportaron el 6-nov de otra forma (otro orden de
claves). Desde el 11-nov están exportados igual que los demás.

Otros flujos de un solo uso que no se exportan: `Wings · Setup 6 · Campos de domicilio`
(`aKBHPtjyYvNdNSLW`, pieza D) y `Wings · Probar alerta` (`a4OGlzQjQrd1B3qK`: falla a propósito para
comprobar que llegan las alertas; prenderlo, `POST http://localhost:5678/webhook/wings-probar-alerta-k4t9`
desde este PC y apagarlo).
