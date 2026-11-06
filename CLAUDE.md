# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado actual
Proyecto recién iniciado: todavía no hay código. Cuando exista la primera pieza, agregar aquí
los comandos reales (cómo correr, probar y desplegar) y la estructura. No inventarlos antes.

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
- Menú real: platos, precios, fotos, ingredientes.
- Número de mesas por piso.
- Quién estará frente a la pantalla de recepción.
- Costo mensual del servidor en producción.
- Propuesta, precio y mensualidad para el cliente.
- Recetas con cantidades (solo fase de inventario).
- Técnicos aún sin definir: proveedor/conexión de WhatsApp para producción, instancia de n8n a usar, tecnología y hosting del menú web y del dashboard.
