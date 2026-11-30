// Pruebas de los endpoints de n8n (necesita n8n encendido). Correr con: npm run test:pedido
// OJO: crean hasta 5 borradores reales en Airtable (mesas 9 a 11, notas "PRUEBA AUTOMÁTICA")
// y gastan unas 20 llamadas de Airtable por corrida. No correrlas en bucle: el tope de
// 3 borradores por mesa en la última hora y el freno de 10 pedidos por minuto las harían fallar.
// Las mesas 9 a 12 quedan para pruebas; en la demo usa de la 1 a la 8.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.N8N_URL || 'https://n8n-winggs.2.25.80.168.sslip.io/webhook').replace(/\/+$/, '');
const ORIGEN = 'http://localhost:3000';
const MESA_PRUEBA = 11;        // pedido válido
const MESA_PRECIOS = 10;       // precio alterado desde la web
const MESA_SIN_BORRADOR = 12;  // casos que no alcanzan a crear borrador
const MESA_TOPE = 9;           // tope de borradores por mesa
const NOTA = 'PRUEBA AUTOMÁTICA';
const ID_FORMATO_OK = 'recAAAAAAAAAAAAAA';
let disponibles = [];

async function pedir(cuerpo, { tipo = 'application/json', crudo } = {}) {
  const r = await fetch(`${BASE}/wings/pedido`, {
    method: 'POST',
    headers: { 'Content-Type': tipo, Origin: ORIGEN },
    body: crudo ?? JSON.stringify(cuerpo),
  });
  let datos = null;
  try { datos = await r.json(); } catch { /* respuesta sin JSON */ }
  return { status: r.status, datos, headers: r.headers };
}

before(async () => {
  const r = await fetch(`${BASE}/wings/menu`, { headers: { Origin: ORIGEN } });
  const menu = await r.json();
  disponibles = (menu.platos || []).filter((p) => !p.agotado);
  assert.ok(disponibles.length >= 2, 'el menú necesita al menos 2 platos disponibles');
});

test('el menú sale de la copia guardada en n8n (no gasta Airtable en cada visita)', async () => {
  const primera = await fetch(`${BASE}/wings/menu`, { headers: { Origin: ORIGEN } });
  const segunda = await fetch(`${BASE}/wings/menu`, { headers: { Origin: ORIGEN } });
  assert.equal(primera.status, 200);
  assert.equal(segunda.status, 200);
  assert.match(primera.headers.get('x-menu-origen') || '', /^(copia|airtable)$/);
  assert.equal(segunda.headers.get('x-menu-origen'), 'copia');
  const menu = await segunda.json();
  assert.equal(menu.ok, true);
  assert.ok(menu.platos.length > 0);
});

test('acepta llamadas desde la página (CORS)', async () => {
  const r = await fetch(`${BASE}/wings/pedido`, {
    method: 'OPTIONS',
    headers: { Origin: ORIGEN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  assert.ok(r.status >= 200 && r.status < 300, `OPTIONS respondió ${r.status}`);
  assert.ok(r.headers.get('access-control-allow-origin'), 'falta access-control-allow-origin');
  assert.match(r.headers.get('access-control-allow-headers') || '', /content-type/i);
});

test('un pedido válido devuelve código y total con precios de Airtable', async () => {
  const [a, b] = disponibles;
  const { status, datos, headers } = await pedir({
    mesa: MESA_PRUEBA,
    items: [
      { plato_id: a.id, cantidad: 2, notas: `${NOTA} · sin cebolla` },
      { plato_id: b.id, cantidad: 1, notas: NOTA },
    ],
  });
  assert.equal(status, 200, JSON.stringify(datos));
  assert.equal(datos.ok, true);
  assert.match(datos.codigo, /^[ACDEFGHJKMNPQRTUVWXY34679]{4}$/);
  assert.equal(datos.mesa, MESA_PRUEBA);
  assert.equal(datos.total, a.precio * 2 + b.precio);
  assert.deepEqual(datos.items.map((i) => [i.nombre, i.cantidad, i.subtotal]), [
    [a.nombre, 2, a.precio * 2],
    [b.nombre, 1, b.precio],
  ]);
  assert.equal(datos.items[0].notas, `${NOTA} · sin cebolla`);
  assert.equal(headers.get('access-control-allow-origin'), ORIGEN);
});

test('los precios que mande la web se ignoran', async () => {
  const [a] = disponibles;
  const { status, datos } = await pedir({
    mesa: MESA_PRECIOS,
    total: 1,
    items: [{ plato_id: a.id, cantidad: 1, notas: NOTA, precio: 1, precio_unitario: 1, subtotal: 1 }],
  });
  assert.equal(status, 200, JSON.stringify(datos));
  assert.equal(datos.total, a.precio);
  assert.equal(datos.items[0].precio_unitario, a.precio);
});

test('rechaza un plato que no existe en Airtable', async () => {
  const { status, datos } = await pedir({ mesa: MESA_SIN_BORRADOR, items: [{ plato_id: 'recZZZZZZZZZZZZZZ', cantidad: 1 }] });
  assert.equal(status, 409, JSON.stringify(datos));
  assert.equal(datos.error, 'plato_no_disponible');
  assert.deepEqual(datos.platos, ['recZZZZZZZZZZZZZZ']);
});

test('máximo 3 borradores sin confirmar por mesa en la última hora', async () => {
  const [a] = disponibles;
  const respuestas = [];
  for (let i = 1; i <= 4; i++) {
    const { status, datos } = await pedir({
      mesa: MESA_TOPE,
      items: [{ plato_id: a.id, cantidad: 1, notas: `${NOTA} · tope ${i}` }],
    });
    respuestas.push([status, datos?.error ?? 'ok']);
    if (datos?.error === 'muchos_borradores') break;
  }
  // Si corridas anteriores ya llenaron la mesa, el rechazo llega antes; igual debe llegar.
  assert.deepEqual(respuestas.at(-1), [429, 'muchos_borradores'], JSON.stringify(respuestas));
  assert.ok(respuestas.slice(0, -1).every(([s]) => s === 200), JSON.stringify(respuestas));
});

const linea = (extra = {}) => ({ plato_id: ID_FORMATO_OK, cantidad: 1, notas: '', ...extra });
const casosInvalidos = [
  ['mesa que no existe', { mesa: 99, items: [linea()] }, 'mesa_invalida'],
  ['mesa como texto', { mesa: '5', items: [linea()] }, 'mesa_invalida'],
  ['sin mesa', { items: [linea()] }, 'mesa_invalida'],
  ['pedido vacío', { mesa: 5, items: [] }, 'pedido_vacio'],
  ['items que no es lista', { mesa: 5, items: 'alitas' }, 'pedido_vacio'],
  ['id de plato con fórmula inyectada', { mesa: 5, items: [linea({ plato_id: "x') , TRUE(), ('" })] }, 'pedido_invalido'],
  ['cantidad cero', { mesa: 5, items: [linea({ cantidad: 0 })] }, 'pedido_invalido'],
  ['cantidad decimal', { mesa: 5, items: [linea({ cantidad: 1.5 })] }, 'pedido_invalido'],
  ['cantidad 21', { mesa: 5, items: [linea({ cantidad: 21 })] }, 'pedido_invalido'],
  ['cantidad como texto', { mesa: 5, items: [linea({ cantidad: '2' })] }, 'pedido_invalido'],
  ['notas de 121 caracteres', { mesa: 5, items: [linea({ notas: 'x'.repeat(121) })] }, 'pedido_invalido'],
  ['notas que no son texto', { mesa: 5, items: [linea({ notas: { a: 1 } })] }, 'pedido_invalido'],
  ['21 líneas', { mesa: 5, items: Array.from({ length: 21 }, (_, i) => linea({ notas: `n${i}` })) }, 'pedido_invalido'],
  ['más de 100 unidades', { mesa: 5, items: Array.from({ length: 6 }, (_, i) => linea({ cantidad: 20, notas: `n${i}` })) }, 'pedido_invalido'],
  ['cuerpo que es una lista', [linea()], 'pedido_invalido'],
];
for (const [nombre, cuerpo, error] of casosInvalidos) {
  test(`rechaza: ${nombre}`, async () => {
    const { status, datos } = await pedir(cuerpo);
    assert.equal(status, 400, JSON.stringify(datos));
    assert.equal(datos.ok, false);
    assert.equal(datos.error, error);
    assert.ok(datos.mensaje, 'debe traer un mensaje para la persona');
  });
}

test('rechaza un cuerpo que no es JSON sin romperse', async () => {
  const { status } = await pedir(null, { crudo: '{esto no es json' });
  assert.ok(status >= 400 && status < 500, `respondió ${status}`);
});
