// Pruebas de los domicilios (necesita n8n encendido). Correr con: npm run test:domicilio
// Usan "Wings · Pruebas del bot" (POST /webhook/wings/prueba-bot con tipo 'domicilio', canal "prueba"),
// que llama a "Wings · Domicilio (pedido)" igual que las herramientas de la IA del bot de domicilios,
// y la API del panel (solo desde este PC). La conversación con la IA no se prueba aquí: cada mensaje cuesta.
// y a "Wings · Domicilio (seguimiento)" (accion 'estado' o 'cancelar': lo que usa el bot cuando el cliente
// pregunta por su pedido o lo cancela desde el chat; consultar no gasta Airtable).
// Crean 2 domicilios y 1 pedido de mesa reales en la mesa 12 (canal prueba: 1 domicilio queda entregado y
// lo demás cancelado) y 1 llamado atendido. Gastan unas 40 llamadas de Airtable y tardan ~1,5 min (esperan
// 31 s a que venza el candado para probar el pedido repetido). No correrlas en bucle.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.N8N_URL || 'http://localhost:5678/webhook').replace(/\/+$/, '');
const PANEL = 'http://localhost:3001'; // origen de la página del panel
const CORRIDA = Date.now().toString(36);
const COSTO_DOMICILIO = 3000;
const DATOS = {
  cliente: 'Prueba Domicilio',
  direccion: 'Cra. 5 # 4-87, barrio Centro (PRUEBA AUTOMÁTICA)',
  telefono: '+57 313 000 0000', // con +57: n8n lo guarda como 3130000000
  pago: 'efectivo',
  nota: 'PRUEBA AUTOMÁTICA',
};
let platos = [];

const MESA = 12;
let guardado = null; // el domicilio que crea la prueba de guardar y que avanza la de estados

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const chatNuevo = (nombre) => `prueba-dom-${nombre}-${CORRIDA}`;
const plata = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const texto = (resp) => (resp.respuestas || []).map((x) => x.texto).join('\n---\n');

// El bot de mesas por "Wings · Pruebas del bot" (para la prueba de la cuenta).
async function bot(chat, tipo, dato) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat, nombre: 'Prueba', tipo, texto: '', dato }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  assert.equal(datos.ok, true, `el agente de mesas falló: ${JSON.stringify(datos)}`);
  return datos;
}

async function domicilio(chat, accion, extra = {}) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tipo: 'domicilio', chat, accion, ...extra }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  return datos;
}

async function leerPanel() {
  const r = await fetch(`${BASE}/wings/panel?pruebas=1`, { headers: { Origin: PANEL } });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  return datos;
}

// La copia del panel se escribe sin esperar (otro flujo): se lee hasta que cumpla la condición.
async function esperarPanel(cumple, que) {
  let ultimo;
  for (let i = 0; i < 20; i += 1) {
    ultimo = await leerPanel();
    if (cumple(ultimo)) return ultimo;
    await esperar(300);
  }
  assert.fail(`el panel no mostró ${que}: ${JSON.stringify(ultimo).slice(0, 600)}`);
}

async function accion(tipo, id, nombre) {
  const r = await fetch(`${BASE}/wings/panel/accion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: PANEL },
    body: JSON.stringify({ tipo, id, accion: nombre }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  return datos;
}

before(async () => {
  const r = await fetch(`${BASE}/wings/menu`);
  const menu = await r.json();
  platos = (menu.platos || []).filter((p) => !p.agotado);
  assert.ok(platos.length >= 2, 'el menú necesita al menos 2 platos disponibles');
});

test('cotizar: precios del menú (aunque lleguen otros) y domicilio de $3.000', async () => {
  const [a, b] = platos;
  const r = await domicilio(chatNuevo('cotiza'), 'cotizar', { items: [
    { plato_id: a.id, cantidad: 2, notas: 'sin picante', precio_unitario: 1, subtotal: 2 },
    { plato_id: b.id, cantidad: 1 },
  ] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.resultado, 'cotizacion');
  assert.deepEqual(r.lineas.map((l) => [l.nombre, l.cantidad, l.precio_unitario, l.subtotal, l.notas]), [
    [a.nombre, 2, a.precio, a.precio * 2, 'sin picante'],
    [b.nombre, 1, b.precio, b.precio, ''],
  ]);
  assert.equal(r.subtotal, a.precio * 2 + b.precio);
  assert.equal(r.domicilio, COSTO_DOMICILIO);
  assert.equal(r.total, r.subtotal + COSTO_DOMICILIO);

  // La IA a veces manda la lista como texto JSON: también sirve.
  const comoTexto = await domicilio(chatNuevo('cotiza'), 'cotizar', { items: JSON.stringify([{ plato_id: a.id, cantidad: 1 }]) });
  assert.equal(comoTexto.total, a.precio + COSTO_DOMICILIO, JSON.stringify(comoTexto));
});

test('cotizar: rechaza lo que no sirve, con un mensaje para la IA', async () => {
  const chat = chatNuevo('rechaza');
  const [a] = platos;
  const casos = [
    [{ items: [] }, 'pedido_vacio'],
    [{ items: [{ plato_id: 'Alitas BBQ', cantidad: 1 }] }, 'pedido_invalido'],
    [{ items: [{ plato_id: 'recAAAAAAAAAAAAAA', cantidad: 1 }] }, 'plato_no_disponible'],
    [{ items: [{ plato_id: a.id, cantidad: 0 }] }, 'pedido_invalido'],
    [{ items: [{ plato_id: a.id, cantidad: 21 }] }, 'pedido_invalido'],
    [{ items: [{ plato_id: a.id, cantidad: 1, notas: 'x'.repeat(121) }] }, 'pedido_invalido'],
    [{ items: Array.from({ length: 21 }, () => ({ plato_id: a.id, cantidad: 1 })) }, 'pedido_invalido'],
  ];
  for (const [extra, error] of casos) {
    const r = await domicilio(chat, 'cotizar', extra);
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.error, error, `${JSON.stringify(extra).slice(0, 80)} → ${JSON.stringify(r)}`);
    assert.ok(r.mensaje, 'siempre trae un mensaje que la IA le puede explicar al cliente');
  }
  assert.equal((await domicilio(chat, 'borrar', { items: [{ plato_id: a.id, cantidad: 1 }] })).error, 'entrada_invalida');
});

test('guardar: sin nombre, dirección, teléfono o pago válidos no guarda nada', async () => {
  const [a] = platos;
  const r = await domicilio(chatNuevo('datos'), 'guardar', {
    items: [{ plato_id: a.id, cantidad: 1 }], cliente: '.', direccion: '12', telefono: '123', pago: 'bitcoin',
  });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'datos_invalidos');
  assert.match(r.mensaje, /nombre.*dirección.*teléfono.*pago/);
});

// Prueba de Mai del 9-nov: el bot aceptó "Barrio obrero" y "310000000" (9 dígitos). No gasta Airtable.
test('guardar: pide la dirección exacta (no solo el barrio) y un teléfono de 10 dígitos', async () => {
  const [a] = platos;
  const base = { items: [{ plato_id: a.id, cantidad: 1 }], cliente: 'Prueba Domicilio', pago: 'efectivo' };
  const BIEN = { direccion: 'Cra. 5 # 4-87, barrio Centro', telefono: '3130000000' };
  const casos = [
    [{ direccion: 'Barrio obrero' }, 'dirección'],
    [{ direccion: 'B/ El Centro' }, 'dirección'],
    [{ telefono: '310000000' }, 'teléfono'], // 9 dígitos
    [{ telefono: '31300000000' }, 'teléfono'], // 11 dígitos
    [{ telefono: '2130000000' }, 'teléfono'], // ni celular (3) ni fijo (60)
  ];
  for (const [malo, campo] of casos) {
    const r = await domicilio(chatNuevo('datos2'), 'guardar', { ...base, ...BIEN, ...malo });
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.error, 'datos_invalidos', JSON.stringify(r));
    assert.ok(r.mensaje.includes(campo), `${JSON.stringify(malo)} → ${r.mensaje}`);
    const otro = campo === 'dirección' ? 'teléfono' : 'dirección';
    assert.ok(!r.mensaje.includes(otro), `solo debe pedir ${campo}: ${r.mensaje}`);
  }
});

// Decisión de Mai (11-nov): fuera de horario (10 a.m. a 11 p.m.) el bot no toma pedidos. En el canal prueba
// el horario solo aplica si se manda hora_prueba, para que las demás pruebas corran a cualquier hora. No gasta Airtable.
test('guardar: fuera de horario responde "cerrado" y no guarda; cotizar sí se puede', async () => {
  const [a] = platos;
  const pedido = {
    items: [{ plato_id: a.id, cantidad: 1 }], cliente: 'Prueba Domicilio', pago: 'efectivo',
    direccion: 'Cra. 5 # 4-87, barrio Centro', telefono: '3130000000',
  };
  for (const hora of ['0', '3', '9', '23']) {
    const r = await domicilio(chatNuevo('hora'), 'guardar', { ...pedido, hora_prueba: hora });
    assert.equal(r.ok, false, `a las ${hora}: ${JSON.stringify(r)}`);
    assert.equal(r.error, 'cerrado', `a las ${hora}: ${JSON.stringify(r)}`);
    assert.match(r.mensaje, /cerrado.*10:00 a\.m\..*11:00 p\.m\./);
    assert.ok(!r.codigo, 'no debe traer código');
  }
  // Abierto (10 y 22): pasa el horario y lo frena el teléfono malo, así no se guarda nada.
  for (const hora of ['10', '22']) {
    const r = await domicilio(chatNuevo('hora'), 'guardar', { ...pedido, telefono: '123', hora_prueba: hora });
    assert.equal(r.error, 'datos_invalidos', `a las ${hora}: ${JSON.stringify(r)}`);
  }
  const cot = await domicilio(chatNuevo('hora'), 'cotizar', { items: pedido.items, hora_prueba: '3' });
  assert.equal(cot.ok, true, JSON.stringify(cot));
});

test('guardar: entra directo como "nuevo" con precios de Airtable; doble toque y repetido no crean otro', async () => {
  const chat = chatNuevo('guarda');
  const [a, b] = platos;
  const pedido = { items: [{ plato_id: a.id, cantidad: 1, notas: 'PRUEBA AUTOMÁTICA', precio_unitario: 1 }, { plato_id: b.id, cantidad: 2 }], ...DATOS };

  // La IA a veces llama la herramienta dos veces al mismo tiempo: el candado deja pasar solo una.
  const inicio = Date.now();
  const dos = await Promise.all([domicilio(chat, 'guardar', pedido), domicilio(chat, 'guardar', pedido)]);
  guardado = dos.find((r) => r.resultado === 'ok');
  assert.ok(guardado, `ninguna llamada guardó: ${JSON.stringify(dos)}`);
  assert.deepEqual(dos.map((r) => r.resultado).sort(), ['ocupado', 'ok'], JSON.stringify(dos));
  assert.equal(guardado.duplicado, false);
  assert.match(guardado.codigo, /^[A-Z0-9]{4}$/);
  assert.match(guardado.pedido_id, /^rec[A-Za-z0-9]{14}$/);
  assert.equal(guardado.subtotal, a.precio + b.precio * 2, 'precios de Airtable, no los que mandó la IA');
  assert.equal(guardado.domicilio, COSTO_DOMICILIO);
  assert.equal(guardado.total, guardado.subtotal + COSTO_DOMICILIO);

  // Aparece en el panel como pedido nuevo, con los datos de entrega.
  const panel = await esperarPanel((x) => x.pedidos.some((p) => p.id === guardado.pedido_id), `el domicilio ${guardado.codigo}`);
  const tarjeta = panel.pedidos.find((p) => p.id === guardado.pedido_id);
  assert.equal(tarjeta.estado, 'nuevo');
  assert.equal(tarjeta.codigo, guardado.codigo);
  assert.equal(tarjeta.canal, 'prueba');
  assert.equal(tarjeta.cliente, DATOS.cliente);
  assert.equal(tarjeta.mesa, 0);
  assert.deepEqual(
    [tarjeta.detalle.tipo_pedido, tarjeta.detalle.direccion, tarjeta.detalle.telefono, tarjeta.detalle.pago, tarjeta.detalle.domicilio, tarjeta.detalle.total],
    ['domicilio', DATOS.direccion, '3130000000', 'efectivo', COSTO_DOMICILIO, guardado.total],
  );
  assert.equal(tarjeta.detalle.lineas.length, 2);

  // Pasado el candado (30 s), el mismo pedido otra vez devuelve el que ya existe (no crea otro).
  await esperar(Math.max(0, 31_000 - (Date.now() - inicio)));
  const repetido = await domicilio(chat, 'guardar', pedido);
  assert.equal(repetido.ok, true, JSON.stringify(repetido));
  assert.equal(repetido.duplicado, true);
  assert.equal(repetido.codigo, guardado.codigo);
  assert.equal(repetido.total, guardado.total);
});

// La copia del panel se escribe sin esperar: se consulta hasta que el pedido salga con ese estado.
async function esperarEstado(chat, codigo, estado) {
  let ultimo;
  for (let i = 0; i < 20; i += 1) {
    ultimo = await domicilio(chat, 'estado');
    if ((ultimo.pedidos || []).some((p) => p.codigo === codigo && p.estado === estado)) return ultimo;
    await esperar(300);
  }
  assert.fail(`el seguimiento no mostró ${codigo} en "${estado}": ${JSON.stringify(ultimo).slice(0, 600)}`);
}

test('seguimiento: el cliente ve cómo va su domicilio y nadie más lo ve ni lo cancela', async () => {
  assert.ok(guardado, 'necesita el domicilio de la prueba anterior');
  const chat = chatNuevo('guarda');
  const r = await esperarEstado(chat, guardado.codigo, 'nuevo');
  assert.equal(r.ok, true);
  assert.equal(r.resultado, 'estado');
  const p = r.pedidos[0];
  assert.deepEqual([p.codigo, p.estado, p.total, p.se_puede_cancelar], [guardado.codigo, 'nuevo', guardado.total, true]);
  assert.match(p.estado_para_el_cliente, /^recibido/);
  assert.ok(!('id' in p) && !JSON.stringify(r).includes(guardado.pedido_id), 'a la IA no le llega el id de Airtable');
  assert.ok(r.mensaje);

  // Otro chat: no ve el pedido y no lo puede cancelar aunque sepa el código.
  const otro = chatNuevo('ajeno');
  assert.deepEqual((await domicilio(otro, 'estado')).pedidos, []);
  const ajeno = await domicilio(otro, 'cancelar', { codigo: guardado.codigo });
  assert.deepEqual([ajeno.ok, ajeno.error], [false, 'sin_pedido'], JSON.stringify(ajeno));
  const sinCodigo = await domicilio(otro, 'cancelar');
  assert.deepEqual([sinCodigo.ok, sinCodigo.error], [false, 'sin_pedido'], JSON.stringify(sinCodigo));
  assert.equal((await esperarEstado(chat, guardado.codigo, 'nuevo')).pedidos[0].estado, 'nuevo', 'sigue en nuevo');
});

test('estados: cada cambio trae el aviso de domicilio; Deshacer no avisa', async () => {
  assert.ok(guardado, 'necesita el domicilio de la prueba anterior');
  const id = guardado.pedido_id;
  const prep = await accion('pedido', id, 'preparar');
  assert.equal(prep.estado, 'en preparación', JSON.stringify(prep));
  assert.equal(prep.aviso[0]?.texto, `👨‍🍳 ¡Tu pedido ${guardado.codigo} ya se está preparando!`);
  assert.equal(prep.enviado, false, 'canal prueba: no se manda nada');

  // Ya en preparación, el cliente no lo puede cancelar desde el chat (no gasta Airtable).
  const chat = chatNuevo('guarda');
  const visto = await esperarEstado(chat, guardado.codigo, 'en preparación');
  assert.equal(visto.pedidos[0].se_puede_cancelar, false);
  const tarde = await domicilio(chat, 'cancelar', { codigo: guardado.codigo.toLowerCase() });
  assert.deepEqual([tarde.ok, tarde.error, tarde.estado], [false, 'no_cancelable', 'en preparación'], JSON.stringify(tarde));
  assert.match(tarde.mensaje, /NO quedó cancelado/);

  const camino = await accion('pedido', id, 'enviar');
  assert.equal(camino.estado, 'en camino');
  const aviso = camino.aviso[0]?.texto ?? '';
  assert.match(aviso, new RegExp(`^🛵 ¡Tu pedido ${guardado.codigo} va en camino!`));
  assert.ok(aviso.includes(`Llega a ${DATOS.direccion}`), aviso);
  assert.ok(aviso.includes(`Ten listo el pago en efectivo: ${plata(guardado.total)}.`), aviso);

  const vuelve = await accion('pedido', id, 'deshacer_enviar');
  assert.equal(vuelve.estado, 'en preparación');
  assert.deepEqual(vuelve.aviso, [], 'Deshacer no le escribe al cliente');
  assert.equal((await accion('pedido', id, 'enviar')).estado, 'en camino');

  const entregado = await accion('pedido', id, 'entregar');
  assert.equal(entregado.estado, 'entregado');
  assert.match(entregado.aviso[0]?.texto ?? '', /entregado\. ¡Buen provecho!/);
  await esperarPanel((x) => x.cerrados.some((p) => p.id === id && p.estado === 'entregado'), 'el domicilio en entregados');
});

test('la cuenta de una mesa no suma los domicilios del mismo chat', async () => {
  const chat = chatNuevo('cuenta');
  const [a, b] = platos;
  // Un domicilio y un pedido de mesa desde el mismo chat (en Telegram es el mismo número en los dos bots).
  const dom = await domicilio(chat, 'guardar', { items: [{ plato_id: a.id, cantidad: 1 }], ...DATOS });
  assert.equal(dom.resultado, 'ok', JSON.stringify(dom));
  const r = await fetch(`${BASE}/wings/pedido`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ mesa: MESA, items: [{ plato_id: b.id, cantidad: 1, notas: 'PRUEBA AUTOMÁTICA' }] }),
  });
  const mesa = await r.json();
  assert.equal(r.status, 200, JSON.stringify(mesa));
  await bot(chat, 'inicio', `${mesa.codigo}_m${MESA}`);
  const confirmado = await bot(chat, 'boton', `confirmar:${mesa.codigo}`);
  const idMesa = confirmado.avisos.find((x) => x.tipo === 'pedido')?.id;
  assert.ok(idMesa, JSON.stringify(confirmado));

  const cuenta = await bot(chat, 'boton', 'cuenta');
  assert.ok(texto(cuenta).includes(`Pedido ${mesa.codigo} — ${plata(mesa.total)}`), texto(cuenta));
  assert.ok(!texto(cuenta).includes(dom.codigo), `el domicilio no va en la cuenta de la mesa: ${texto(cuenta)}`);
  assert.ok(texto(cuenta).includes(`Total: ${plata(mesa.total)}`), texto(cuenta));

  // El seguimiento del mismo chat solo muestra el domicilio, no el pedido de la mesa.
  const seg = await esperarEstado(chat, dom.codigo, 'nuevo');
  assert.deepEqual(seg.pedidos.map((p) => p.codigo), [dom.codigo], JSON.stringify(seg));

  // El cliente cancela su domicilio desde el chat (sin decir el código: es el único activo).
  const cancelado = await domicilio(chat, 'cancelar');
  assert.deepEqual([cancelado.ok, cancelado.resultado, cancelado.codigo], [true, 'cancelado', dom.codigo], JSON.stringify(cancelado));
  const panel = await esperarPanel((x) => x.cerrados.some((p) => p.id === dom.pedido_id && p.estado === 'cancelado'), 'el domicilio cancelado por el cliente');
  const fila = panel.cerrados.find((p) => p.id === dom.pedido_id);
  assert.match(fila.detalle.nota, /^❌ Cancelado por el cliente desde el chat. PRUEBA AUTOMÁTICA$/);
  // Pedirlo otra vez no falla ni cambia nada: ya estaba cancelado.
  const otraVez = await domicilio(chat, 'cancelar', { codigo: dom.codigo });
  assert.deepEqual([otraVez.ok, otraVez.resultado], [true, 'cancelado'], JSON.stringify(otraVez));

  // Se deja todo cerrado.
  const llamado = cuenta.avisos.find((x) => x.tipo === 'cuenta')?.id;
  assert.equal((await accion('llamado', llamado, 'atender')).estado, 'atendido');
  assert.equal((await accion('pedido', idMesa, 'cancelar')).estado, 'cancelado');
});
