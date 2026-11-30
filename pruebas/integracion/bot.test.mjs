// Pruebas del bot de mesas SIN Telegram (necesita n8n encendido). Correr con: npm run test:bot
// Usan "Wings · Pruebas del bot" (POST /webhook/wings/prueba-bot, canal "prueba"), que solo acepta
// llamadas desde este PC. Crean 7 borradores reales en la mesa 12 (notas "PRUEBA AUTOMÁTICA"):
// 3 quedan "nuevo", 1 "entregado" y 3 cancelados (todos con canal prueba), y 2 Llamados atendidos.
// Gastan unas 75 llamadas de Airtable y tardan ~1,5 min (los recordatorios en canal prueba esperan
// 5 y 10 s). No correrlas en bucle.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, fetchSinClave } from './clave.mjs';

const MESA = 12;
const NOTA = 'PRUEBA AUTOMÁTICA';
const CORRIDA = Date.now().toString(36);
let platos = [];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const chatNuevo = (nombre) => `prueba-${nombre}-${CORRIDA}`;

async function bot(chat, tipo, { texto = '', dato = '', nombre = 'Prueba' } = {}) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat, nombre, tipo, texto, dato }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  assert.equal(datos.ok, true, `el agente falló: ${JSON.stringify(datos)}`);
  return datos;
}
const tocar = (chat, dato) => bot(chat, 'boton', { dato });
const escribir = (chat, texto) => bot(chat, 'texto', { texto });

async function verSesion(chat) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat, tipo: 'ver_sesion' }),
  });
  return (await r.json()).sesion;
}

// Crea un borrador real desde el mismo endpoint que usa la página del menú.
async function crearBorrador() {
  const [a, b] = platos;
  const r = await fetch(`${BASE}/wings/pedido`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ mesa: MESA, items: [
      { plato_id: a.id, cantidad: 2, notas: `${NOTA} · sin cebolla` },
      { plato_id: b.id, cantidad: 1, notas: '' },
    ] }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, `no se pudo crear el borrador: ${JSON.stringify(datos)}`);
  return datos; // { codigo, total, items }
}

const plata = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const datos = (resp) => resp.respuestas.flatMap((x) => x.botones.map((b) => b.dato));
const texto = (resp) => resp.respuestas.map((x) => x.texto).join('\n---\n');
const textoDe = (lista) => texto({ respuestas: lista || [] });
const datosDe = (lista) => datos({ respuestas: lista || [] });
const BOTONES_PENDIENTE = (c) => [`confirmar:${c}`, `nota:${c}`, `cancelar:${c}`];

// Hace de recepción (mientras no exista el panel): llama a "Wings · Cambiar estado".
async function estado(objeto, id, accion) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat: 'prueba-recepcion', tipo: 'estado', objeto, id, accion }),
  });
  const cuerpo = await r.json();
  assert.equal(r.status, 200, JSON.stringify(cuerpo));
  assert.equal(cuerpo.ok, true, `Cambiar estado falló: ${JSON.stringify(cuerpo)}`);
  return cuerpo;
}

// Abre el chat desde el botón del menú web y deja el pedido pendiente.
async function abrirPedido(chat) {
  const pedido = await crearBorrador();
  const r = await bot(chat, 'inicio', { dato: `${pedido.codigo}_m${MESA}` });
  assert.match(texto(r), new RegExp(`Pedido ${pedido.codigo} · Mesa ${MESA}`));
  assert.deepEqual(datos(r), BOTONES_PENDIENTE(pedido.codigo));
  return pedido;
}

before(async () => {
  const r = await fetch(`${BASE}/wings/menu`);
  const menu = await r.json();
  platos = (menu.platos || []).filter((p) => !p.agotado);
  assert.ok(platos.length >= 2, 'el menú necesita al menos 2 platos disponibles');
});

test('el endpoint de pruebas rechaza lo que llega sin la clave o sin chat de prueba', async () => {
  const sinClave = await fetchSinClave(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat: 'prueba-sinclave', tipo: 'inicio', dato: 'mesa1' }),
  });
  assert.ok([401, 403].includes(sinClave.status), `sin clave dio ${sinClave.status}`);
  const chatReal = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat: '8017837007', tipo: 'inicio', dato: 'mesa1' }),
  });
  assert.equal(chatReal.status, 400, 'un chat que no es prueba-... no debe pasar');
});

test('QR de mesa: bienvenida con el link del menú de esa mesa', async () => {
  const r = await bot(chatNuevo('qr'), 'inicio', { dato: `mesa${MESA}`, nombre: 'Ana María' });
  assert.match(texto(r), /¡Hola, Ana! 👋/);
  assert.match(texto(r), new RegExp(`mesa ${MESA}`));
  assert.ok(texto(r).includes(`https://menu-winggs.2.25.80.168.sslip.io/?mesa=${MESA}`));
  assert.deepEqual(datos(r), ['mesero', 'cuenta']);
});

test('QR inválido y chat sin mesa', async () => {
  const chat = chatNuevo('invalido');
  assert.match(texto(await bot(chat, 'inicio', { dato: 'mesa99' })), /no es válido/);
  assert.match(texto(await escribir(chat, '/menu')), /escanea el código QR/);
});

test('código que no existe: no lo encuentra y no deja nada pendiente', async () => {
  const chat = chatNuevo('nocodigo');
  const r = await bot(chat, 'inicio', { dato: `ZZZZ_m${MESA}` });
  assert.match(texto(r), /No encontré el pedido ZZZZ/);
  assert.equal((await verSesion(chat)).pedido_id, '');
});

test('pedido completo: "listo" no confirma, nota, y solo el botón lo envía a cocina', async () => {
  const chat = chatNuevo('completo');
  const pedido = await abrirPedido(chat);
  const c = pedido.codigo;
  assert.ok(texto(await bot(chat, 'texto', { texto: 'hola' })).includes(`Tu pedido ${c} aún no llega a cocina`));

  // Escribir "listo, mándalo" NO confirma: muestra el resumen y pide tocar el botón.
  const listo = await escribir(chat, 'listo, mándalo');
  assert.match(texto(listo), /¿Lo confirmamos\?/);
  assert.deepEqual(datos(listo), BOTONES_PENDIENTE(c));
  assert.equal((await verSesion(chat)).codigo, c, 'sigue pendiente');

  // Nota general del pedido
  const pideNota = await tocar(chat, `nota:${c}`);
  assert.match(texto(pideNota), /Escribe la nota/);
  assert.deepEqual(datos(pideNota), [`sinnota:${c}`]);
  const larga = await escribir(chat, 'x'.repeat(121));
  assert.match(texto(larga), /121 caracteres/);
  const notaOk = await escribir(chat, `traer todo junto (${NOTA})`);
  assert.match(texto(notaOk), /guardé la nota/);
  assert.ok(texto(notaOk).includes(`📝 Nota: traer todo junto (${NOTA})`));
  assert.ok(texto(notaOk).includes(`Total: ${plata(pedido.total)}`));
  assert.equal((await verSesion(chat)).esperando, '');

  // Confirmar
  const ok = await tocar(chat, `confirmar:${c}`);
  assert.match(texto(ok), new RegExp(`Tu pedido ${c} ya va para cocina`));
  assert.equal(ok.cerrar, true, 'debe quitar los botones del resumen');
  assert.deepEqual(datos(ok), ['cuenta', 'mesero', 'mas']);
  assert.equal((await verSesion(chat)).pedido_id, '');

  // Un botón viejo del mismo pedido ya no hace nada
  const viejo = await tocar(chat, `confirmar:${c}`);
  assert.match(texto(viejo), /ya no está pendiente/);

  // Volver a entrar con el mismo código: ya está confirmado
  const otraVez = await bot(chat, 'inicio', { dato: `${c}_m${MESA}` });
  assert.match(texto(otraVez), new RegExp(`${c} ya está confirmado \\(recibido en cocina\\)`));
});

test('dos toques seguidos en Confirmar envían el pedido una sola vez', async () => {
  const chat = chatNuevo('doble');
  const { codigo: c } = await abrirPedido(chat);
  const [a, b] = await Promise.all([tocar(chat, `confirmar:${c}`), tocar(chat, `confirmar:${c}`)]);
  const exitos = [a, b].filter((r) => /ya va para cocina/.test(texto(r)));
  assert.equal(exitos.length, 1, `respuestas: ${texto(a)} || ${texto(b)}`);
});

test('mientras se confirma, otro mensaje recibe "un momento" y no cambia nada', async () => {
  const chat = chatNuevo('enproceso');
  const { codigo: c } = await abrirPedido(chat);
  const confirmando = tocar(chat, `confirmar:${c}`); // tarda ~2-3 s (Airtable)
  await esperar(1000);
  const mientras = await escribir(chat, 'listo, mándalo');
  assert.match(texto(mientras), /Estoy confirmando tu pedido, un momento/);
  assert.deepEqual(datos(mientras), []);
  const ok = await confirmando;
  assert.match(texto(ok), new RegExp(`Tu pedido ${c} ya va para cocina`));
  const sesion = await verSesion(chat);
  assert.equal(sesion.pedido_id, '');
  assert.equal(sesion.esperando, '', 'la marca de "confirmando" se limpia al terminar');
});

test('cancelar pide confirmación y "volver" lo deja pendiente', async () => {
  const chat = chatNuevo('cancelar');
  const { codigo: c } = await abrirPedido(chat);
  const pregunta = await tocar(chat, `cancelar:${c}`);
  assert.match(texto(pregunta), /¿Seguro que quieres cancelar/);
  assert.deepEqual(datos(pregunta), [`cancelarsi:${c}`, `volver:${c}`]);
  const volver = await tocar(chat, `volver:${c}`);
  assert.equal(volver.cerrar, true);
  assert.deepEqual(datos(volver), BOTONES_PENDIENTE(c));
  await tocar(chat, `cancelar:${c}`);
  const cancelado = await tocar(chat, `cancelarsi:${c}`);
  assert.match(texto(cancelado), new RegExp(`cancelé el pedido ${c}`));
  assert.equal((await verSesion(chat)).pedido_id, '');
});

test('recepción: estados en orden con aviso al cliente, la cuenta y el mesero', async () => {
  const chat = chatNuevo('recepcion');

  // Pedido 1: el cliente lo confirma y recepción lo lleva hasta "entregado".
  const p1 = await abrirPedido(chat);
  const id1 = (await verSesion(chat)).pedido_id;
  const confirmado = await tocar(chat, `confirmar:${p1.codigo}`);
  assert.deepEqual(confirmado.avisos.map((a) => [a.tipo, a.id]), [['pedido', id1]]);

  assert.equal((await estado('pedido', id1, 'entregar')).resultado, 'no_valido', 'no se salta estados');
  const prep = await estado('pedido', id1, 'preparar');
  assert.equal(prep.resultado, 'ok', JSON.stringify(prep));
  assert.equal(prep.estado_anterior, 'nuevo');
  assert.equal(prep.estado, 'en preparación');
  assert.equal(prep.codigo, p1.codigo);
  assert.match(textoDe(prep.aviso), new RegExp(`Tu pedido ${p1.codigo} ya se está preparando`));
  assert.deepEqual(datosDe(prep.aviso), ['cuenta', 'mesero', 'mas']);
  assert.equal(prep.enviado, false, 'canal prueba: no se manda nada a Telegram');
  assert.equal((await estado('pedido', id1, 'preparar')).resultado, 'sin_cambio');
  assert.equal((await estado('pedido', id1, 'cancelar')).resultado, 'no_valido', 'solo se cancela si está nuevo');

  // Con otro pedido pendiente, el aviso termina con el recordatorio de ese pedido y no toca la sesión.
  const p2 = await abrirPedido(chat);
  const id2 = (await verSesion(chat)).pedido_id;
  const camino = await estado('pedido', id1, 'enviar');
  assert.match(textoDe(camino.aviso), new RegExp(`Tu pedido ${p1.codigo} va para tu mesa`));
  assert.ok(textoDe(camino.aviso).includes(`Tu pedido ${p2.codigo} aún no llega a cocina`));
  assert.deepEqual(datosDe(camino.aviso), BOTONES_PENDIENTE(p2.codigo));
  assert.equal((await verSesion(chat)).codigo, p2.codigo, 'el aviso no cambia la sesión');
  assert.match(textoDe((await estado('pedido', id1, 'entregar')).aviso), /Buen provecho/);

  // Un mensaje del cliente deja viejo el recordatorio de p2 (así no pisa la sesión durante la cuenta).
  await escribir(chat, 'hola');

  // La cuenta: solo los pedidos confirmados (el pendiente no entra), y queda el llamado para recepción.
  const cuenta = await tocar(chat, 'cuenta');
  assert.ok(texto(cuenta).includes(`Pedido ${p1.codigo} — ${plata(p1.total)}`), texto(cuenta));
  assert.ok(!texto(cuenta).includes(`Pedido ${p2.codigo} —`), 'el pedido sin confirmar no va en la cuenta');
  assert.ok(texto(cuenta).includes(`Total: ${plata(p1.total)}`));
  assert.ok(texto(cuenta).includes(`Tu pedido ${p2.codigo} aún no llega a cocina`));
  assert.equal(cuenta.avisos[0]?.tipo, 'cuenta');
  assert.match(texto(await tocar(chat, 'cuenta')), /Ya pedí tu cuenta hace un momento/);

  // El mesero: un aviso cada 3 minutos.
  const mesero = await escribir(chat, '/mesero');
  assert.match(texto(mesero), /ya le avisé al mesero/);
  assert.equal(mesero.avisos[0]?.tipo, 'mesero');
  const otraVez = await tocar(chat, 'mesero');
  assert.match(texto(otraVez), /hace un momento/);
  assert.deepEqual(otraVez.avisos, []);

  // Recepción atiende los dos llamados.
  for (const aviso of [cuenta.avisos[0], mesero.avisos[0]]) {
    const atendido = await estado('llamado', aviso.id, 'atender');
    assert.equal(atendido.resultado, 'ok', JSON.stringify(atendido));
    assert.equal(atendido.estado, 'atendido');
  }

  // Pedido 2: lo confirma y recepción lo cancela (el "¿Seguro?" lo pregunta el panel).
  await tocar(chat, `confirmar:${p2.codigo}`);
  const cancelado = await estado('pedido', id2, 'cancelar');
  assert.equal(cancelado.estado, 'cancelado', JSON.stringify(cancelado));
  assert.match(textoDe(cancelado.aviso), new RegExp(`Tu pedido ${p2.codigo} fue cancelado por el restaurante`));
  assert.deepEqual(datosDe(cancelado.aviso), ['mesero', 'menu']);
  assert.equal((await estado('pedido', id2, 'preparar')).resultado, 'no_valido');
});

test('sin respuesta del cliente: recuerda 2 veces y no más (canal prueba: 5 y 15 s)', async () => {
  const chat = chatNuevo('recordar');
  const { codigo: c } = await abrirPedido(chat);
  try {
    await esperar(9000);
    assert.equal((await verSesion(chat)).recordatorios, 1, 'primer recordatorio');
    await esperar(10000);
    assert.equal((await verSesion(chat)).recordatorios, 2, 'segundo recordatorio');
  } finally {
    await tocar(chat, `cancelar:${c}`);
    await tocar(chat, `cancelarsi:${c}`);
  }
});
