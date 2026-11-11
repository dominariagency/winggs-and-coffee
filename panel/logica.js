// Lógica pura del panel de recepción (sin pantalla ni red): columnas, colores por estado y por
// tiempo, botones, recordatorios, sonidos y Deshacer. Se prueba con `npm test` (pruebas/panel.test.mjs).

export const TIEMPOS = {
  refrescoMs: 5_000,        // cada cuánto se le pregunta a n8n
  amarilloMin: 10,          // desde aquí la etiqueta del tiempo se pone amarilla…
  rojoMin: 20,              // …y desde aquí, roja
  recordarMin: 3,           // pedido nuevo o llamado sin tocar: parpadea y vuelve a sonar
  repetirSonidoMs: 60_000,  // el recordatorio suena cada minuto mientras haya algo sin tocar
  deshacerMs: 10_000,       // el botón Deshacer se ve 10 s (n8n acepta hasta 30 s)
};

export const COLUMNAS = [
  { estado: 'nuevo', titulo: 'Nuevos' },
  { estado: 'en preparación', titulo: 'En preparación' },
  { estado: 'en camino', titulo: 'En camino' },
];

// Color de cada estado: pinta toda la tarjeta (pedido de Mai del 8-nov). Son nombres de clase CSS
// (sin espacios ni tildes); los colores en sí están en estilos.css.
export const COLOR_ESTADO = {
  nuevo: 'nuevo',                   // rojo
  'en preparación': 'preparacion',  // amarillo
  'en camino': 'camino',            // azul
  entregado: 'entregado',           // verde
  cancelado: 'cancelado',           // gris
};

export function colorDeEstado(estado) {
  return COLOR_ESTADO[estado] ?? 'nuevo';
}

// Botones de cada columna. Cancelar solo existe en "nuevo" (decisión de Mai del 8-nov).
// Cada botón lleva el color del estado al que pasa el pedido.
export const BOTONES = {
  nuevo: [
    { accion: 'preparar', texto: '👨‍🍳 Preparar', color: 'preparacion' },
    { accion: 'cancelar', texto: '✖ Cancelar', peligro: true },
  ],
  'en preparación': [{ accion: 'enviar', texto: '🍗 Va para la mesa', color: 'camino' }],
  'en camino': [{ accion: 'entregar', texto: '✅ Entregado', color: 'entregado' }],
};

// Qué deshace cada acción. Cancelar no se deshace (para eso está el "¿Seguro?").
export const DESHACER = {
  preparar: 'deshacer_preparar',
  enviar: 'deshacer_enviar',
  entregar: 'deshacer_entregar',
  atender: 'reabrir',
};

export const NOMBRE_ESTADO = {
  nuevo: 'Nuevo',
  'en preparación': 'En preparación',
  'en camino': 'Va para la mesa',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
  pendiente: 'Pendiente',
  atendido: 'Atendido',
};

const formato = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatoPesos(valor) {
  return formato.format(Math.round(Number(valor) || 0));
}

// Minutos enteros desde una fecha ISO (0 si la fecha no sirve o está en el futuro).
export function minutosDesde(fechaIso, ahora) {
  const t = Date.parse(fechaIso ?? '');
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((ahora - t) / 60_000));
}

export function textoEspera(minutos) {
  if (minutos < 1) return 'recién llegó';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `hace ${horas} h ${resto} min` : `hace ${horas} h`;
}

// Color de la etiqueta del tiempo (⏱): verde hasta 10 min, amarillo de 10 a 20 y rojo después de 20
// (desde que el cliente confirmó). En pantalla, "verde" es la etiqueta blanca normal.
export function colorEspera(minutos) {
  if (minutos >= TIEMPOS.rojoMin) return 'rojo';
  if (minutos >= TIEMPOS.amarilloMin) return 'amarillo';
  return 'verde';
}

// Un pedido nuevo o un llamado pendiente que lleva 3 min o más sin que nadie lo toque.
export function necesitaRecordar(item, ahora) {
  const sinTocar = (item?.tipo === 'pedido' && item.estado === 'nuevo')
    || (item?.tipo === 'llamado' && item.estado === 'pendiente');
  return sinTocar && minutosDesde(item.llego, ahora) >= TIEMPOS.recordarMin;
}

// Tres columnas con sus pedidos, del más viejo al más nuevo.
export function armarColumnas(pedidos = []) {
  return COLUMNAS.map((c) => ({
    ...c,
    pedidos: pedidos
      .filter((p) => p.estado === c.estado)
      .sort((a, b) => (Date.parse(a.llego) || 0) - (Date.parse(b.llego) || 0)),
  }));
}

// Líneas del pedido listas para pintar (lo que venga raro se descarta).
export function lineasDe(detalle) {
  const lineas = Array.isArray(detalle?.lineas) ? detalle.lineas : [];
  return lineas
    .map((l) => ({
      cantidad: Math.max(0, Math.round(Number(l?.cantidad) || 0)),
      nombre: String(l?.nombre ?? '').trim(),
      notas: String(l?.notas ?? '').trim(),
    }))
    .filter((l) => l.cantidad > 0 && l.nombre);
}

// ---------- Domicilios (pieza D) ----------
// Van en las mismas columnas que las mesas, con franja turquesa (decisión de Mai del 9-nov).

export function esDomicilio(pedido) {
  return pedido?.detalle?.tipo_pedido === 'domicilio';
}

// Cómo se nombra el pedido en la pantalla: "Mesa 5" o "🛵 Domicilio".
export function tituloPedido(pedido) {
  return esDomicilio(pedido) ? '🛵 Domicilio' : `Mesa ${pedido?.mesa}`;
}

// Botones de la tarjeta: en un domicilio, "Va en camino" en vez de "Va para la mesa".
export function botonesDe(pedido) {
  const botones = BOTONES[pedido?.estado] || [];
  if (!esDomicilio(pedido)) return botones;
  return botones.map((b) => (b.accion === 'enviar' ? { ...b, texto: '🛵 Va en camino' } : b));
}

// El cliente canceló su domicilio desde el chat (fase 2): n8n deja la marca al inicio de la nota del pedido.
export function canceloElCliente(pedido) {
  return pedido?.estado === 'cancelado' && String(pedido?.detalle?.nota ?? '').startsWith('❌ Cancelado por el cliente');
}

// Etiqueta de la lista de entregados y cancelados.
export function etiquetaCerrado(pedido) {
  if (pedido?.estado !== 'cancelado') return '✅ Entregado';
  return canceloElCliente(pedido) ? '✖ Lo canceló el cliente' : '✖ Cancelado';
}

// Pedidos que recepción tenía a la vista y que el cliente acaba de cancelar: se avisan para que
// nadie los prepare (la tarjeta desaparece de "Nuevo" sin que recepción toque nada).
export function canceladosPorElCliente(panelAnterior, panelNuevo) {
  const antes = new Set((panelAnterior?.pedidos ?? []).map((p) => p.id));
  return (panelNuevo?.cerrados ?? []).filter((p) => antes.has(p.id) && canceloElCliente(p));
}

// Nombre del estado en la etiqueta de la tarjeta.
export function nombreEstado(pedido) {
  if (pedido?.estado === 'en camino' && esDomicilio(pedido)) return 'En camino';
  return NOMBRE_ESTADO[pedido?.estado] || String(pedido?.estado ?? '');
}

// Teléfono fácil de leer: 3130000000 → 313 000 0000.
export function formatoTelefono(telefono) {
  const d = String(telefono ?? '').replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
}

export function textoPago(pago) {
  if (pago === 'efectivo') return '💵 Paga en efectivo';
  if (pago === 'QR') return '📱 Paga con QR';
  return '';
}

// La cuenta (morado) o el mesero (rosado): también es el nombre de su clase CSS.
export function tipoLlamado(llamado) {
  return llamado?.detalle?.tipo === 'cuenta' ? 'cuenta' : 'mesero';
}

export function iconoLlamado(llamado) {
  return tipoLlamado(llamado) === 'cuenta' ? '🧾' : '🙋';
}

// Lo que necesita aviso sonoro: ids de pedidos nuevos y llamados pendientes.
export function idsParaSonar(panel) {
  return [
    ...(panel?.pedidos ?? []).filter((p) => p.estado === 'nuevo').map((p) => p.id),
    ...(panel?.llamados ?? []).map((l) => l.id),
  ];
}

// Qué suena al recibir datos nuevos: 'llamado' si llegó un llamado, 'pedido' si llegó un pedido,
// o null. La primera carga (conocidos = null) no suena: solo aprende lo que ya estaba.
export function sonidoPorLlegada(conocidos, panel) {
  if (!conocidos) return null;
  const llamadoNuevo = (panel?.llamados ?? []).some((l) => !conocidos.has(l.id));
  if (llamadoNuevo) return 'llamado';
  const pedidoNuevo = (panel?.pedidos ?? []).some((p) => p.estado === 'nuevo' && !conocidos.has(p.id));
  return pedidoNuevo ? 'pedido' : null;
}

// El recordatorio suena si hay algo sin tocar y ya pasó un minuto desde el último recordatorio.
export function debeRecordarConSonido(panel, ahora, ultimoRecordatorio) {
  const hay = [...(panel?.pedidos ?? []), ...(panel?.llamados ?? [])].some((x) => necesitaRecordar(x, ahora));
  return hay && ahora - (ultimoRecordatorio || 0) >= TIEMPOS.repetirSonidoMs;
}

// Mensaje para recepción según lo que respondió n8n (null = salió bien).
export function mensajeResultado(respuesta) {
  const r = respuesta?.resultado;
  if (r === 'ok') return null;
  if (r === 'sin_cambio') return 'Ya estaba así.';
  if (r === 'ocupado') return 'Otra persona lo está cambiando. Revisa en un momento.';
  if (r === 'no_valido') return `No se pudo: ${respuesta?.motivo || 'ese cambio no está permitido'}.`;
  return 'No se pudo guardar el cambio. Revisa la conexión e intenta otra vez.';
}

// Después de un toque que salió bien, se refleja de una vez (sin esperar la próxima lectura).
// `item` es la tarjeta tal como estaba: sirve para volver a mostrar un llamado reabierto.
export function aplicarCambio(panel, tipo, id, estadoNuevo, ahoraIso, item = null) {
  const copia = {
    ...panel,
    pedidos: [...(panel?.pedidos ?? [])],
    llamados: [...(panel?.llamados ?? [])],
    cerrados: [...(panel?.cerrados ?? [])],
  };
  if (tipo === 'llamado') {
    const i = copia.llamados.findIndex((l) => l.id === id);
    if (estadoNuevo === 'atendido' && i >= 0) copia.llamados.splice(i, 1);
    if (estadoNuevo === 'pendiente' && i < 0 && item) copia.llamados.push({ ...item, estado: 'pendiente' });
    return copia;
  }
  const enColumnas = copia.pedidos.findIndex((p) => p.id === id);
  const enCerrados = copia.cerrados.findIndex((p) => p.id === id);
  const actual = enColumnas >= 0 ? copia.pedidos[enColumnas] : (enCerrados >= 0 ? copia.cerrados[enCerrados] : null);
  if (!actual) return copia;
  const cambiado = { ...actual, estado_anterior: actual.estado, estado: estadoNuevo, cambio: ahoraIso };
  if (enColumnas >= 0) copia.pedidos.splice(enColumnas, 1);
  if (enCerrados >= 0) copia.cerrados.splice(enCerrados, 1);
  if (['entregado', 'cancelado'].includes(estadoNuevo)) copia.cerrados.unshift(cambiado);
  else copia.pedidos.push(cambiado);
  return copia;
}
