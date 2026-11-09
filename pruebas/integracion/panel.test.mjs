// Pruebas de la API del panel de recepción (necesita n8n encendido). Correr con: npm run test:panel
// Usan "Wings · Panel (API)" (GET /webhook/wings/panel y POST /webhook/wings/panel/accion, solo desde
// este PC) y el bot por "Wings · Pruebas del bot" (canal "prueba"). Crean 4 pedidos reales en la mesa
// 12 (1 queda "entregado" y 3 "cancelados") y 3 llamados atendidos. Gastan unas 75 llamadas de
// Airtable y tardan ~1,5 min (esperan 31 s para ver que Deshacer vence y ~15 s para pedir la cuenta
// otra vez). No correrlas en bucle.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.N8N_URL || 'http://localhost:5678/webhook').replace(/\/+$/, '');
const PANEL = 'http://localhost:3001'; // origen de la página del panel
const MESA = 12;
const NOTA = 'PRUEBA AUTOMÁTICA';
const CORRIDA = Date.now().toString(36);
let platos = [];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const chatNuevo = (nombre) => `prueba-panel-${nombre}-${CORRIDA}`;
const plata = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const texto = (resp) => (resp.respuestas || []).map((x) => x.texto).join('\n---\n');

async function bot(chat, tipo, { texto = '', dato = '' } = {}) {
  const r = await fetch(`${BASE}/wings/prueba-bot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat, nombre: 'Prueba', tipo, texto, dato }),
  });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  assert.equal(datos.ok, true, `el agente falló: ${JSON.stringify(datos)}`);
  return datos;
}

// Pide un pedido como lo haría un cliente (menú web → chat → ✅ Confirmar) y devuelve su id.
async function pedidoConfirmado(nombre) {
  const [a, b] = platos;
  const r = await fetch(`${BASE}/wings/pedido`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ mesa: MESA, items: [
      { plato_id: a.id, cantidad: 2, notas: `${NOTA} · panel` },
      { plato_id: b.id, cantidad: 1, notas: '' },
    ] }),
  });
  const pedido = await r.json();
  assert.equal(r.status, 200, `no se pudo crear el borrador: ${JSON.stringify(pedido)}`);
  const chat = chatNuevo(nombre);
  await bot(chat, 'inicio', { dato: `${pedido.codigo}_m${MESA}` });
  const confirmado = await bot(chat, 'boton', { dato: `confirmar:${pedido.codigo}` });
  const aviso = confirmado.avisos.find((x) => x.tipo === 'pedido');
  assert.ok(aviso?.id, `confirmar no devolvió el id: ${JSON.stringify(confirmado)}`);
  return { ...pedido, id: aviso.id, chat };
}

async function leerPanel({ pruebas = true } = {}) {
  const r = await fetch(`${BASE}/wings/panel${pruebas ? '?pruebas=1' : ''}`, { headers: { Origin: PANEL } });
  const datos = await r.json();
  assert.equal(r.status, 200, JSON.stringify(datos));
  assert.equal(datos.ok, true);
  return datos;
}

// La copia se escribe sin esperar (otro flujo): se lee el panel hasta que cumpla la condición.
async function esperarPanel(cumple, que) {
  let ultimo;
  for (let i = 0; i < 20; i += 1) {
    ultimo = await leerPanel();
    if (cumple(ultimo)) return ultimo;
    await esperar(300);
  }
  assert.fail(`el panel no mostró ${que}: ${JSON.stringify(ultimo).slice(0, 600)}`);
}
const buscar = (lista, id) => lista.find((x) => x.id === id);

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

test('la API del panel solo responde a la página del panel en este PC', async () => {
  const ngrok = await fetch('https://polka-deflected-playset.ngrok-free.dev/webhook/wings/panel', {
    headers: { 'ngrok-skip-browser-warning': '1' },
  });
  assert.equal(ngrok.status, 403, 'por internet (ngrok) no debe responder');
  const reenviado = await fetch(`${BASE}/wings/panel`, { headers: { 'X-Forwarded-For': '1.2.3.4' } });
  assert.equal(reenviado.status, 403);
  const otraPagina = await fetch(`${BASE}/wings/panel`, { headers: { Origin: 'https://otra.example' } });
  assert.equal(otraPagina.status, 403);
  const formulario = await fetch(`${BASE}/wings/panel/accion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'tipo=pedido&id=recAAAAAAAAAAAAAA&accion=cancelar',
  });
  assert.equal(formulario.status, 403, 'una acción sin JSON no debe pasar (se saltaría el permiso del navegador)');
  const accionOtraPagina = await fetch(`${BASE}/wings/panel/accion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://otra.example' },
    body: JSON.stringify({ tipo: 'pedido', id: 'recAAAAAAAAAAAAAA', accion: 'cancelar' }),
  });
  assert.equal(accionOtraPagina.status, 403);
  const invalida = await accion('pedido', 'nada', 'preparar');
  assert.equal(invalida.ok, false);
  assert.equal(invalida.resultado, 'no_valido');
});

test('pedido confirmado: aparece, avanza, Deshacer dentro de 30 s y no después', async () => {
  const p = await pedidoConfirmado('avanza');

  const panel = await esperarPanel((x) => buscar(x.pedidos, p.id), `el pedido ${p.codigo} como nuevo`);
  const tarjeta = buscar(panel.pedidos, p.id);
  assert.equal(tarjeta.estado, 'nuevo');
  assert.equal(tarjeta.codigo, p.codigo);
  assert.equal(tarjeta.mesa, MESA);
  assert.equal(tarjeta.cliente, 'Prueba');
  assert.equal(tarjeta.detalle.total, p.total);
  assert.equal(tarjeta.detalle.lineas.length, 2);
  assert.match(tarjeta.detalle.lineas[0].notas, /PRUEBA AUTOMÁTICA/);
  assert.ok(!buscar((await leerPanel({ pruebas: false })).pedidos, p.id), 'sin ?pruebas=1 no muestra el canal prueba');

  const prep = await accion('pedido', p.id, 'preparar');
  assert.equal(prep.ok, true, JSON.stringify(prep));
  assert.equal(prep.estado, 'en preparación');
  assert.match(prep.aviso[0].texto, /ya se está preparando/);
  await esperarPanel((x) => buscar(x.pedidos, p.id)?.estado === 'en preparación', 'en preparación');

  // Deshacer: vuelve a nuevo sin aviso al cliente; el segundo toque no hace nada.
  const des = await accion('pedido', p.id, 'deshacer_preparar');
  assert.equal(des.ok, true, JSON.stringify(des));
  assert.equal(des.estado, 'nuevo');
  assert.equal(des.estado_anterior, 'en preparación');
  assert.deepEqual(des.aviso, [], 'deshacer no le escribe al cliente');
  assert.equal((await accion('pedido', p.id, 'deshacer_preparar')).resultado, 'sin_cambio');
  await esperarPanel((x) => buscar(x.pedidos, p.id)?.estado === 'nuevo', 'de vuelta en nuevo');

  // Después de 30 s ya no se puede deshacer.
  assert.equal((await accion('pedido', p.id, 'preparar')).estado, 'en preparación');
  await esperar(31_000);
  const tarde = await accion('pedido', p.id, 'deshacer_preparar');
  assert.equal(tarde.ok, false);
  assert.equal(tarde.resultado, 'no_valido');
  assert.match(tarde.motivo, /30 s/);

  assert.equal((await accion('pedido', p.id, 'enviar')).estado, 'en camino');
  assert.equal((await accion('pedido', p.id, 'entregar')).estado, 'entregado');
  const vuelve = await accion('pedido', p.id, 'deshacer_entregar');
  assert.equal(vuelve.estado, 'en camino');
  assert.deepEqual(vuelve.aviso, []);
  const entregado = await accion('pedido', p.id, 'entregar');
  assert.equal(entregado.estado, 'entregado');
  assert.match(entregado.aviso[0].texto, /Buen provecho/);

  const final = await esperarPanel((x) => buscar(x.cerrados, p.id)?.estado === 'entregado', 'el pedido en entregados');
  assert.ok(!buscar(final.pedidos, p.id), 'un pedido entregado sale de las columnas');
  assert.equal((await accion('pedido', p.id, 'cancelar')).resultado, 'no_valido');
});

test('cancelar: solo desde nuevo, no se deshace y queda en la lista de cerrados', async () => {
  const p = await pedidoConfirmado('cancela');
  await esperarPanel((x) => buscar(x.pedidos, p.id), `el pedido ${p.codigo}`);

  // Dos toques al mismo tiempo: el candado deja pasar solo uno.
  const toques = await Promise.all([accion('pedido', p.id, 'preparar'), accion('pedido', p.id, 'preparar')]);
  const resultados = toques.map((t) => t.resultado).sort();
  assert.equal(resultados.filter((r) => r === 'ok').length, 1, `solo un toque cambia el estado: ${resultados}`);
  assert.ok(['ocupado', 'sin_cambio'].includes(resultados.find((r) => r !== 'ok')), `${resultados}`);
  const enPreparacion = await accion('pedido', p.id, 'cancelar');
  assert.equal(enPreparacion.resultado, 'no_valido', 'en preparación no se cancela');
  assert.equal((await accion('pedido', p.id, 'deshacer_preparar')).estado, 'nuevo');

  const cancelado = await accion('pedido', p.id, 'cancelar');
  assert.equal(cancelado.ok, true, JSON.stringify(cancelado));
  assert.equal(cancelado.estado, 'cancelado');
  assert.match(cancelado.aviso[0].texto, /fue cancelado por el restaurante/);
  assert.equal((await accion('pedido', p.id, 'deshacer_cancelar')).resultado, 'no_valido', 'cancelar no se deshace');

  const panel = await esperarPanel((x) => buscar(x.cerrados, p.id)?.estado === 'cancelado', 'el pedido en cancelados');
  assert.ok(!buscar(panel.pedidos, p.id));
});

test('la cuenta llega al panel, se atiende y Deshacer la reabre', async () => {
  const chat = chatNuevo('cuenta');
  await bot(chat, 'inicio', { dato: `mesa${MESA}` });
  const cuenta = await bot(chat, 'boton', { dato: 'cuenta' });
  const id = cuenta.avisos.find((x) => x.tipo === 'cuenta')?.id;
  assert.ok(id, `pedir la cuenta no devolvió el id: ${JSON.stringify(cuenta)}`);

  const panel = await esperarPanel((x) => buscar(x.llamados, id), 'la cuenta pendiente');
  const llamado = buscar(panel.llamados, id);
  assert.equal(llamado.detalle.tipo, 'cuenta');
  assert.equal(llamado.mesa, MESA);
  assert.match(llamado.detalle.texto, new RegExp(`Mesa ${MESA} pide la cuenta`));

  const atendido = await accion('llamado', id, 'atender');
  assert.equal(atendido.ok, true, JSON.stringify(atendido));
  assert.equal(atendido.estado, 'atendido');
  await esperarPanel((x) => !buscar(x.llamados, id), 'la cuenta atendida (fuera de la franja)');

  const reabierto = await accion('llamado', id, 'reabrir');
  assert.equal(reabierto.ok, true, JSON.stringify(reabierto));
  assert.equal(reabierto.estado, 'pendiente');
  assert.equal(reabierto.mesa, MESA);
  assert.equal((await accion('llamado', id, 'reabrir')).resultado, 'sin_cambio');
  await esperarPanel((x) => buscar(x.llamados, id), 'la cuenta otra vez pendiente');

  assert.equal((await accion('llamado', id, 'atender')).estado, 'atendido');
  await esperarPanel((x) => !buscar(x.llamados, id), 'la cuenta atendida al final');
});

// Pasó en la demo de Mai (8-nov): la cuenta sumó un pedido de horas antes que ya se había cobrado.
test('la cuenta empieza de cero cuando recepción atiende la anterior', async () => {
  // Pedido 1 y su cuenta. Recepción la atiende: eso ya se cobró.
  const p1 = await pedidoConfirmado('cobro');
  const cuenta1 = await bot(p1.chat, 'boton', { dato: 'cuenta' });
  const pedida1 = Date.now();
  assert.ok(texto(cuenta1).includes(`Pedido ${p1.codigo} — ${plata(p1.total)}`), texto(cuenta1));
  const id1 = cuenta1.avisos.find((x) => x.tipo === 'cuenta')?.id;
  assert.equal((await accion('llamado', id1, 'atender')).estado, 'atendido');

  // Pedido 2 en el mismo chat: la cuenta nueva trae solo ese.
  const p2 = await pedidoConfirmado('cobro');
  assert.equal(p2.chat, p1.chat);
  await esperar(Math.max(0, 16_000 - (Date.now() - pedida1))); // canal prueba: la cuenta se repite a los 15 s
  const cuenta2 = await bot(p2.chat, 'boton', { dato: 'cuenta' });
  assert.ok(texto(cuenta2).includes(`Pedido ${p2.codigo} — ${plata(p2.total)}`), texto(cuenta2));
  assert.ok(!texto(cuenta2).includes(`Pedido ${p1.codigo}`), `lo ya cobrado no vuelve a la cuenta: ${texto(cuenta2)}`);
  assert.ok(texto(cuenta2).includes(`Total: ${plata(p2.total)}`), texto(cuenta2));
  const aviso2 = cuenta2.avisos.find((x) => x.tipo === 'cuenta');
  assert.match(aviso2?.detalle ?? '', /1 pedido por el chat/);

  // Se deja todo cerrado: la segunda cuenta atendida y los dos pedidos de prueba cancelados.
  assert.equal((await accion('llamado', aviso2.id, 'atender')).estado, 'atendido');
  for (const p of [p1, p2]) assert.equal((await accion('pedido', p.id, 'cancelar')).estado, 'cancelado');
});
