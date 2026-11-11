// Pruebas de la lógica del panel de recepción (sin navegador ni n8n). Correr con: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TIEMPOS,
  COLUMNAS,
  BOTONES,
  DESHACER,
  formatoPesos,
  minutosDesde,
  textoEspera,
  colorEspera,
  colorDeEstado,
  necesitaRecordar,
  armarColumnas,
  lineasDe,
  tipoLlamado,
  iconoLlamado,
  esDomicilio,
  tituloPedido,
  etiquetaCerrado,
  canceloElCliente,
  canceladosPorElCliente,
  botonesDe,
  nombreEstado,
  formatoTelefono,
  textoPago,
  idsParaSonar,
  sonidoPorLlegada,
  debeRecordarConSonido,
  mensajeResultado,
  aplicarCambio,
} from '../panel/logica.js';

const AHORA = Date.parse('2026-11-08T20:00:00.000Z');
const haceMin = (m) => new Date(AHORA - m * 60_000).toISOString();
const pedido = (id, estado, minutos) => ({ tipo: 'pedido', id, estado, llego: haceMin(minutos), codigo: id.slice(-4) });
const llamado = (id, tipo, minutos) => ({ tipo: 'llamado', id, estado: 'pendiente', llego: haceMin(minutos), detalle: { tipo, texto: 'Mesa 5' } });

test('minutosDesde y textoEspera', () => {
  assert.equal(minutosDesde(haceMin(0.5), AHORA), 0);
  assert.equal(minutosDesde(haceMin(12), AHORA), 12);
  assert.equal(minutosDesde('basura', AHORA), 0);
  assert.equal(minutosDesde(haceMin(-5), AHORA), 0, 'una hora en el futuro no da negativo');
  assert.equal(textoEspera(0), 'recién llegó');
  assert.equal(textoEspera(7), 'hace 7 min');
  assert.equal(textoEspera(60), 'hace 1 h');
  assert.equal(textoEspera(75), 'hace 1 h 15 min');
});

test('etiqueta del tiempo: verde hasta 10 min, amarillo de 10 a 20, rojo después', () => {
  assert.equal(colorEspera(0), 'verde');
  assert.equal(colorEspera(9), 'verde');
  assert.equal(colorEspera(10), 'amarillo');
  assert.equal(colorEspera(19), 'amarillo');
  assert.equal(colorEspera(20), 'rojo');
  assert.equal(colorEspera(90), 'rojo');
});

test('columnas por estado, del pedido más viejo al más nuevo', () => {
  const columnas = armarColumnas([
    pedido('recA', 'nuevo', 2),
    pedido('recB', 'en camino', 30),
    pedido('recC', 'nuevo', 8),
    pedido('recD', 'en preparación', 15),
  ]);
  assert.deepEqual(columnas.map((c) => c.titulo), ['Nuevos', 'En preparación', 'En camino']);
  assert.deepEqual(columnas[0].pedidos.map((p) => p.id), ['recC', 'recA']);
  assert.deepEqual(columnas[1].pedidos.map((p) => p.id), ['recD']);
  assert.deepEqual(columnas[2].pedidos.map((p) => p.id), ['recB']);
});

test('botones: cancelar solo en nuevo, y cancelar no se deshace', () => {
  assert.deepEqual(BOTONES.nuevo.map((b) => b.accion), ['preparar', 'cancelar']);
  assert.deepEqual(BOTONES['en preparación'].map((b) => b.accion), ['enviar']);
  assert.deepEqual(BOTONES['en camino'].map((b) => b.accion), ['entregar']);
  assert.equal(DESHACER.cancelar, undefined);
  assert.equal(DESHACER.preparar, 'deshacer_preparar');
  assert.equal(DESHACER.atender, 'reabrir');
  assert.equal(TIEMPOS.deshacerMs, 10_000);
});

test('color por estado en toda la tarjeta; cada botón lleva el color del estado al que pasa', () => {
  assert.equal(colorDeEstado('nuevo'), 'nuevo');
  assert.equal(colorDeEstado('en preparación'), 'preparacion');
  assert.equal(colorDeEstado('en camino'), 'camino');
  assert.equal(colorDeEstado('entregado'), 'entregado');
  assert.equal(colorDeEstado('cancelado'), 'cancelado');
  const siguiente = { preparar: 'en preparación', enviar: 'en camino', entregar: 'entregado' };
  for (const b of Object.values(BOTONES).flat().filter((x) => !x.peligro)) {
    assert.equal(b.color, colorDeEstado(siguiente[b.accion]), b.accion);
  }
  assert.equal(BOTONES.nuevo.find((b) => b.accion === 'cancelar').color, undefined, 'Cancelar no lleva color de estado');
  assert.equal(tipoLlamado({ detalle: { tipo: 'cuenta' } }), 'cuenta');
  assert.equal(tipoLlamado({ detalle: { tipo: 'mesero' } }), 'mesero');
  assert.equal(tipoLlamado(null), 'mesero');
});

test('cada color que usa la pantalla existe en estilos.css', () => {
  const css = readFileSync(new URL('../panel/estilos.css', import.meta.url), 'utf8');
  const clases = [
    ...COLUMNAS.map((c) => `.tarjeta--${colorDeEstado(c.estado)}`),
    ...COLUMNAS.map((c) => `.columna--${colorDeEstado(c.estado)}`),
    ...['entregado', 'cancelado'].map((e) => `.cerrados__fila--${colorDeEstado(e)}`),
    ...Object.values(BOTONES).flat().filter((b) => b.color).map((b) => `.boton--${b.color}`),
    '.boton--entregado', // ✅ Atendido
    ...['cuenta', 'mesero'].map((tipo) => `.llamado--${tipoLlamado({ detalle: { tipo } })}`),
    ...[12, 25].map((min) => `.espera--${colorEspera(min)}`), // la de menos de 10 min es la blanca normal
    '.tarjeta--domicilio', '.tarjeta__franja', '.tarjeta__entrega',
  ];
  for (const clase of clases) assert.ok(css.includes(`${clase} {`), `falta ${clase} en estilos.css`);
});

test('domicilio: título, botones, estado, teléfono y pago', () => {
  const dom = { ...pedido('recD', 'en preparación', 2), mesa: 0, detalle: { tipo_pedido: 'domicilio', telefono: '3130000000', pago: 'QR' } };
  const mesa = { ...pedido('recM', 'en preparación', 2), mesa: 5, detalle: {} };
  assert.equal(esDomicilio(dom), true);
  assert.equal(esDomicilio(mesa), false);
  assert.equal(esDomicilio(null), false);
  assert.equal(tituloPedido(dom), '🛵 Domicilio');
  assert.equal(tituloPedido(mesa), 'Mesa 5');
  assert.deepEqual(botonesDe(dom).map((b) => b.texto), ['🛵 Va en camino']);
  assert.deepEqual(botonesDe(mesa).map((b) => b.texto), ['🍗 Va para la mesa']);
  assert.deepEqual(botonesDe(dom).map((b) => [b.accion, b.color]), [['enviar', 'camino']], 'la acción y el color no cambian');
  assert.deepEqual(botonesDe({ ...dom, estado: 'nuevo' }).map((b) => b.accion), ['preparar', 'cancelar']);
  assert.equal(nombreEstado({ ...dom, estado: 'en camino' }), 'En camino');
  assert.equal(nombreEstado({ ...mesa, estado: 'en camino' }), 'Va para la mesa');
  assert.equal(nombreEstado(dom), 'En preparación');
  assert.equal(formatoTelefono('3130000000'), '313 000 0000');
  assert.equal(formatoTelefono('+57 313-000-0000'), '573130000000', 'lo que no tiene 10 dígitos va tal cual');
  assert.equal(textoPago('efectivo'), '💵 Paga en efectivo');
  assert.equal(textoPago('QR'), '📱 Paga con QR');
  assert.equal(textoPago(''), '');
});

test('recordatorio: pedido nuevo o llamado con 3 min o más sin tocar', () => {
  assert.equal(necesitaRecordar(pedido('recA', 'nuevo', 2), AHORA), false);
  assert.equal(necesitaRecordar(pedido('recA', 'nuevo', 3), AHORA), true);
  assert.equal(necesitaRecordar(pedido('recA', 'en preparación', 30), AHORA), false, 'ya lo tocaron');
  assert.equal(necesitaRecordar(llamado('recL', 'cuenta', 4), AHORA), true);
  assert.equal(necesitaRecordar(llamado('recL', 'mesero', 1), AHORA), false);
});

test('sonido: no suena en la primera carga; llamado gana sobre pedido', () => {
  const panel = { pedidos: [pedido('recA', 'nuevo', 0)], llamados: [] };
  assert.equal(sonidoPorLlegada(null, panel), null);
  assert.equal(sonidoPorLlegada(new Set(), panel), 'pedido');
  assert.equal(sonidoPorLlegada(new Set(['recA']), panel), null);
  const conLlamado = { ...panel, llamados: [llamado('recL', 'cuenta', 0)] };
  assert.equal(sonidoPorLlegada(new Set(), conLlamado), 'llamado');
  const enPreparacion = { pedidos: [pedido('recB', 'en preparación', 0)], llamados: [] };
  assert.equal(sonidoPorLlegada(new Set(), enPreparacion), null, 'solo suenan los pedidos nuevos');
  assert.deepEqual(idsParaSonar(conLlamado), ['recA', 'recL']);
});

test('el recordatorio con sonido se repite cada minuto mientras haya algo sin tocar', () => {
  const viejo = { pedidos: [pedido('recA', 'nuevo', 5)], llamados: [] };
  assert.equal(debeRecordarConSonido(viejo, AHORA, 0), true);
  assert.equal(debeRecordarConSonido(viejo, AHORA, AHORA - 30_000), false);
  assert.equal(debeRecordarConSonido(viejo, AHORA, AHORA - 60_000), true);
  const reciente = { pedidos: [pedido('recA', 'nuevo', 1)], llamados: [] };
  assert.equal(debeRecordarConSonido(reciente, AHORA, 0), false);
});

test('líneas del pedido: descarta lo raro y limpia textos', () => {
  assert.deepEqual(lineasDe({ lineas: [
    { cantidad: 2, nombre: ' Alitas BBQ ', notas: ' sin cebolla ' },
    { cantidad: 0, nombre: 'Nada' },
    { cantidad: 1, nombre: '' },
    null,
  ] }), [{ cantidad: 2, nombre: 'Alitas BBQ', notas: 'sin cebolla' }]);
  assert.deepEqual(lineasDe(null), []);
  assert.match(formatoPesos(49800), /^\$\s?49\.800$/);
  assert.equal(iconoLlamado({ detalle: { tipo: 'cuenta' } }), '🧾');
  assert.equal(iconoLlamado({ detalle: { tipo: 'mesero' } }), '🙋');
});

test('mensajes para recepción según la respuesta de n8n', () => {
  assert.equal(mensajeResultado({ resultado: 'ok' }), null);
  assert.match(mensajeResultado({ resultado: 'sin_cambio' }), /Ya estaba/);
  assert.match(mensajeResultado({ resultado: 'ocupado' }), /Otra persona/);
  assert.match(mensajeResultado({ resultado: 'no_valido', motivo: 'ya pasaron más de 30 s para deshacer' }), /30 s/);
  assert.match(mensajeResultado(null), /No se pudo guardar/);
});

test('aplicarCambio mueve la tarjeta de una vez', () => {
  const base = {
    pedidos: [pedido('recA', 'nuevo', 1), pedido('recB', 'en camino', 9)],
    llamados: [llamado('recL', 'cuenta', 1)],
    cerrados: [],
  };
  const ISO = new Date(AHORA).toISOString();
  const preparado = aplicarCambio(base, 'pedido', 'recA', 'en preparación', ISO);
  assert.equal(preparado.pedidos.find((p) => p.id === 'recA').estado, 'en preparación');
  assert.equal(preparado.pedidos.find((p) => p.id === 'recA').estado_anterior, 'nuevo');
  assert.equal(base.pedidos[0].estado, 'nuevo', 'no cambia el original');

  const entregado = aplicarCambio(base, 'pedido', 'recB', 'entregado', ISO);
  assert.ok(!entregado.pedidos.some((p) => p.id === 'recB'));
  assert.equal(entregado.cerrados[0].id, 'recB');
  const deshecho = aplicarCambio(entregado, 'pedido', 'recB', 'en camino', ISO);
  assert.ok(deshecho.pedidos.some((p) => p.id === 'recB' && p.estado === 'en camino'));
  assert.equal(deshecho.cerrados.length, 0);

  const atendido = aplicarCambio(base, 'llamado', 'recL', 'atendido', ISO);
  assert.equal(atendido.llamados.length, 0);
  const reabierto = aplicarCambio(atendido, 'llamado', 'recL', 'pendiente', ISO, base.llamados[0]);
  assert.equal(reabierto.llamados[0].id, 'recL');
  assert.equal(aplicarCambio(base, 'pedido', 'recZ', 'entregado', ISO).pedidos.length, 2, 'un id que no está no cambia nada');
});

// Fase 2 de mejoras: el cliente puede cancelar su domicilio desde el chat mientras está en "nuevo".
test('cancelado por el cliente: etiqueta propia y aviso solo de lo que recepción tenía a la vista', () => {
  const nota = '❌ Cancelado por el cliente desde el chat. Timbre dañado';
  const delCliente = { id: 'rec1', codigo: 'AAAA', estado: 'cancelado', detalle: { tipo_pedido: 'domicilio', nota } };
  const delLocal = { id: 'rec2', codigo: 'BBBB', estado: 'cancelado', detalle: { nota: 'Timbre dañado' } };
  const entregado = { id: 'rec3', codigo: 'CCCC', estado: 'entregado', detalle: { nota } };
  assert.equal(canceloElCliente(delCliente), true);
  assert.equal(canceloElCliente(delLocal), false);
  assert.equal(canceloElCliente(entregado), false, 'solo cuenta si está cancelado');
  assert.equal(etiquetaCerrado(delCliente), '✖ Lo canceló el cliente');
  assert.equal(etiquetaCerrado(delLocal), '✖ Cancelado');
  assert.equal(etiquetaCerrado(entregado), '✅ Entregado');

  const antes = { pedidos: [{ id: 'rec1', estado: 'nuevo' }, { id: 'rec2', estado: 'nuevo' }], cerrados: [] };
  const ahora = { pedidos: [], cerrados: [delCliente, delLocal, entregado] };
  assert.deepEqual(canceladosPorElCliente(antes, ahora).map((p) => p.codigo), ['AAAA']);
  assert.deepEqual(canceladosPorElCliente(ahora, ahora), [], 'ya estaba cerrado: no se avisa otra vez');
  assert.deepEqual(canceladosPorElCliente(null, ahora), []);
});
