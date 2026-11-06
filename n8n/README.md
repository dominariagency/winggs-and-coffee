# Flujos de n8n

Copia de los flujos tal como están publicados en el n8n principal (puerto 5678, carpeta
"Demo Wings"). La versión que manda es la de n8n; esta copia es para tener historial en git y
poder montarlos en otra instancia (Importar desde archivo). Los JSON solo nombran la credencial
("Airtable Demo Wings"); no traen claves.

| Archivo | Flujo en n8n | Id | Webhook |
|---|---|---|---|
| `wings-menu.json` | Wings · Menú (GET) | `8j1axo31YsdbxkWD` | `GET /webhook/wings/menu` |
| `wings-pedido-borrador.json` | Wings · Pedido borrador (POST) | `P9eqpFLX495gjFP4` | `POST /webhook/wings/pedido` |

Flujos de un solo uso (ya se corrieron y están apagados; no se exportan):
- `Wings · Setup 1 · Tablas de Airtable` (`6dl0gBuBx4ORMe4V`): crea Platos, Pedidos y Líneas de pedido.
- `Wings · Setup 2 · Platos de prueba` (`5XJwLzu4wHaZ0YNy`): carga los 10 platos ficticios con fotos.
- `Wings · Setup 3 · Campos del borrador` (`pSVprfXNNCWyyDD3`): agrega "Líneas JSON" y "Resumen" a Pedidos.

Si se cambia un flujo en n8n, volver a exportarlo aquí antes del commit.
