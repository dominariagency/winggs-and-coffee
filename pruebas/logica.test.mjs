// Pruebas de la lógica del menú (sin navegador ni n8n). Correr con: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITES,
  formatoPesos,
  leerMesa,
  leerDomicilio,
  limpiarNotas,
  agregarAlCarrito,
  cambiarCantidad,
  quitarLinea,
  cambiarNotas,
  contarPlatos,
  calcularTotal,
  revisarCarrito,
  armarPedido,
  armarLinkChat,
  armarLinkDomicilio,
  elegirUrlN8n,
  normalizarCarrito,
} from '../menu/logica.js';

const ID_A = 'recAAAAAAAAAAAAAA';
const ID_B = 'recBBBBBBBBBBBBBB';
const ID_FANTASMA = 'recZZZZZZZZZZZZZZ';
const platos = new Map([
  [ID_A, { id: ID_A, nombre: 'Alitas BBQ', precio: 24900, agotado: false }],
  [ID_B, { id: ID_B, nombre: 'Aros de cebolla', precio: 9900, agotado: true }],
]);

test('formatoPesos muestra pesos colombianos sin decimales', () => {
  assert.match(formatoPesos(24900), /^\$\s?24\.900$/);
  assert.match(formatoPesos(59900.4), /^\$\s?59\.900$/);
  assert.match(formatoPesos('basura'), /^\$\s?0$/);
});

test('leerMesa solo acepta números de mesa válidos', () => {
  assert.equal(leerMesa('?mesa=5', 1, 99), 5);
  assert.equal(leerMesa('?x=1&mesa=12', 1, 99), 12);
  assert.equal(leerMesa('', 1, 99), null);
  assert.equal(leerMesa('?mesa=0', 1, 99), null);
  assert.equal(leerMesa('?mesa=100', 1, 99), null);
  assert.equal(leerMesa('?mesa=abc', 1, 99), null);
  assert.equal(leerMesa('?mesa=5.5', 1, 99), null);
  assert.equal(leerMesa('?mesa=-3', 1, 99), null);
});

test('leerDomicilio solo se prende con ?domicilio=1', () => {
  assert.equal(leerDomicilio('?domicilio=1'), true);
  assert.equal(leerDomicilio('?x=2&domicilio=1'), true);
  assert.equal(leerDomicilio(''), false);
  assert.equal(leerDomicilio('?domicilio=0'), false);
  assert.equal(leerDomicilio('?domicilio=si'), false);
  assert.equal(leerDomicilio('?mesa=5'), false);
});

test('armarLinkDomicilio lleva al chat de domicilios sin código', () => {
  assert.equal(armarLinkDomicilio({ canal: 'telegram', telegramBotDomicilios: 'Restaurante_practicabot' }),
    'https://t.me/Restaurante_practicabot');
  assert.equal(armarLinkDomicilio({ canal: 'telegram', telegramBotDomicilios: '' }), null);
  assert.equal(armarLinkDomicilio({ canal: 'telegram', telegramBotDomicilios: 'mal bot<x>' }), null);
  assert.equal(armarLinkDomicilio({ canal: 'whatsapp', whatsappNumero: '573001234567' }), 'https://wa.me/573001234567');
  assert.equal(armarLinkDomicilio({ canal: 'whatsapp', whatsappNumero: '' }), null);
});

test('limpiarNotas quita espacios de sobra y corta el largo', () => {
  assert.equal(limpiarNotas('  sin   cebolla  '), 'sin cebolla');
  assert.equal(limpiarNotas('x'.repeat(200)).length, LIMITES.notas);
  assert.equal(limpiarNotas(undefined), '');
});

test('agregarAlCarrito junta el mismo plato con las mismas notas', () => {
  let r = agregarAlCarrito([], ID_A, 2, 'sin cebolla');
  assert.equal(r.agregadas, 2);
  r = agregarAlCarrito(r.carrito, ID_A, 1, '  sin  cebolla ');
  assert.equal(r.agregadas, 1);
  assert.deepEqual(r.carrito, [{ plato_id: ID_A, cantidad: 3, notas: 'sin cebolla' }]);
  r = agregarAlCarrito(r.carrito, ID_A, 1, '');
  assert.equal(r.carrito.length, 2, 'con otras notas va en otra línea');
});

test('agregarAlCarrito dice cuántas unidades sumó de verdad al llegar al máximo', () => {
  let r = agregarAlCarrito([], ID_A, 50, '');
  assert.equal(r.carrito[0].cantidad, LIMITES.cantidad);
  assert.equal(r.agregadas, LIMITES.cantidad);

  r = agregarAlCarrito([{ plato_id: ID_A, cantidad: 18, notas: '' }], ID_A, 5, '');
  assert.equal(r.carrito[0].cantidad, 20);
  assert.equal(r.agregadas, 2, 'de 18 solo caben 2 más');

  const lleno = [{ plato_id: ID_A, cantidad: 20, notas: '' }];
  r = agregarAlCarrito(lleno, ID_A, 1, '');
  assert.equal(r.agregadas, 0);
  assert.equal(r.carrito, lleno, 'si no suma nada, el carrito no cambia');
});

test('agregarAlCarrito devuelve null si ya no caben más platos distintos', () => {
  let c = [];
  for (let i = 0; i < LIMITES.lineas; i++) c = agregarAlCarrito(c, ID_A, 1, `nota ${i}`).carrito;
  assert.equal(c.length, LIMITES.lineas);
  assert.equal(agregarAlCarrito(c, ID_A, 1, 'una más'), null);
});

test('cambiarCantidad, quitarLinea y cambiarNotas', () => {
  const c = [
    { plato_id: ID_A, cantidad: 1, notas: '' },
    { plato_id: ID_B, cantidad: 2, notas: '' },
  ];
  assert.equal(cambiarCantidad(c, 1, -1)[1].cantidad, 1);
  assert.equal(cambiarCantidad(c, 0, -1).length, 1, 'en cero se quita la línea');
  assert.equal(quitarLinea(c, 0)[0].plato_id, ID_B);
  assert.equal(cambiarNotas(c, 0, ' extra salsa ')[0].notas, 'extra salsa');
});

test('el total no cuenta platos agotados ni que ya no existen', () => {
  const c = [
    { plato_id: ID_A, cantidad: 2, notas: '' },
    { plato_id: ID_B, cantidad: 1, notas: '' },
    { plato_id: ID_FANTASMA, cantidad: 1, notas: '' },
  ];
  assert.equal(calcularTotal(c, platos), 49800);
  assert.equal(contarPlatos(c), 4);
  assert.deepEqual(revisarCarrito(c, platos), [
    { indice: 1, motivo: 'agotado' },
    { indice: 2, motivo: 'no_disponible' },
  ]);
});

test('armarPedido manda ids, cantidades y notas, nunca precios', () => {
  const pedido = armarPedido(5, [{ plato_id: ID_A, cantidad: 2, notas: ' sin sal ', precio: 1 }]);
  assert.deepEqual(pedido, { mesa: 5, items: [{ plato_id: ID_A, cantidad: 2, notas: 'sin sal' }] });
});

test('armarLinkChat arma los links de Telegram y WhatsApp', () => {
  const telegram = { canal: 'telegram', telegramBot: 'DemoWingsBot' };
  assert.equal(armarLinkChat(telegram, 'A7F3', 5), 'https://t.me/DemoWingsBot?start=A7F3_m5');
  assert.equal(armarLinkChat({ canal: 'telegram', telegramBot: '' }, 'A7F3', 5), null);
  assert.equal(armarLinkChat(telegram, 'a7f3<x>', 5), null);
  assert.equal(
    armarLinkChat({ canal: 'whatsapp', whatsappNumero: '573001234567' }, 'A7F3', 5),
    'https://wa.me/573001234567?text=Pedido%20A7F3%20-%20Mesa%205',
  );
});

test('elegirUrlN8n usa el mismo equipo en local y la dirección pública al estar publicada', () => {
  const config = { n8n: null, n8nPublico: 'https://ejemplo.ngrok-free.dev/webhook/' };
  assert.equal(elegirUrlN8n(config, 'localhost', 'http:'), 'http://localhost:5678/webhook');
  assert.equal(elegirUrlN8n(config, '192.168.0.112', 'http:'), 'http://192.168.0.112:5678/webhook');
  assert.equal(elegirUrlN8n(config, 'demo-wings.netlify.app', 'https:'), 'https://ejemplo.ngrok-free.dev/webhook');
  assert.equal(elegirUrlN8n({ ...config, n8n: 'https://otro.com/webhook' }, 'localhost', 'http:'), 'https://otro.com/webhook');
});

test('normalizarCarrito descarta datos dañados guardados en el celular', () => {
  const r = normalizarCarrito([
    { plato_id: ID_A, cantidad: '3', notas: 'ok' },
    { plato_id: 'x', cantidad: 1 },
    null,
    { plato_id: ID_B, cantidad: 999 },
  ]);
  assert.deepEqual(r, [
    { plato_id: ID_A, cantidad: 3, notas: 'ok' },
    { plato_id: ID_B, cantidad: LIMITES.cantidad, notas: '' },
  ]);
  assert.deepEqual(normalizarCarrito('nada'), []);
});
