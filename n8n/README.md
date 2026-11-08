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

Al importarlos en otra instancia, los subflujos cambian de id: hay que volver a elegir el flujo en
cada nodo "Execute Workflow" (Mesas, Pedido, Recordar, Llamado, Cambiar estado, Telegram) y crear las
Data Tables `wings_chats` y `wings_candados` (columnas en CLAUDE.md).

Flujos de un solo uso (ya se corrieron y están apagados; no se exportan):
- `Wings · Setup 1 · Tablas de Airtable` (`6dl0gBuBx4ORMe4V`): crea Platos, Pedidos y Líneas de pedido.
- `Wings · Setup 2 · Platos de prueba` (`5XJwLzu4wHaZ0YNy`): carga los 10 platos ficticios con fotos.
- `Wings · Setup 3 · Campos del borrador` (`pSVprfXNNCWyyDD3`): agrega "Líneas JSON" y "Resumen" a Pedidos.
- `Wings · Setup 4 · Datos del bot de mesas` (`RBBVMwEBVzAIAwoC`): agrega a Pedidos Canal, Chat,
  Cliente, Nota, Confirmado y Actualizado, y crea la tabla Llamados (pieza B, 7-nov-2026).

Si se cambia un flujo en n8n, volver a exportarlo aquí antes del commit. Cómo se exportaron:
`docker exec n8n-local-n8n-1 n8n export:workflow --id=<id> --output=/tmp/x.json`, `docker cp` y
dejar solo `name`, `settings`, `nodes` y `connections`.
