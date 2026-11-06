// Lógica pura del menú (sin pantalla): carrito, totales, validaciones y links.
// Se prueba con `npm test` (pruebas/logica.test.mjs).
// Ojo: el total que se muestra aquí es solo informativo. El precio real lo calcula n8n con Airtable.

export const LIMITES = {
  cantidad: 20, // unidades máximas de un mismo plato
  lineas: 20,   // platos distintos (o con notas distintas) por pedido
  notas: 120,   // caracteres de las notas de cada plato
};

const ID_PLATO = /^rec[A-Za-z0-9]{14}$/;

const formato = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatoPesos(valor) {
  return formato.format(Math.round(Number(valor) || 0));
}

// Lee el número de mesa del link del QR (?mesa=5). Devuelve null si no es válido.
export function leerMesa(busqueda, min = 1, max = 99) {
  const valor = new URLSearchParams(busqueda).get('mesa');
  if (valor === null || !/^\d{1,3}$/.test(valor.trim())) return null;
  const mesa = Number(valor.trim());
  return mesa >= min && mesa <= max ? mesa : null;
}

export function limpiarNotas(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITES.notas);
}

function limitarCantidad(cantidad) {
  return Math.min(LIMITES.cantidad, Math.max(1, Math.trunc(Number(cantidad)) || 1));
}

// Agrega un plato. Si ya está con las mismas notas, suma la cantidad.
// Devuelve el carrito nuevo, o null si ya no caben más platos distintos.
export function agregarAlCarrito(carrito, platoId, cantidad, notas) {
  const limpias = limpiarNotas(notas);
  const cant = limitarCantidad(cantidad);
  const i = carrito.findIndex((l) => l.plato_id === platoId && l.notas === limpias);
  if (i >= 0) {
    return carrito.map((l, j) => (j === i ? { ...l, cantidad: Math.min(LIMITES.cantidad, l.cantidad + cant) } : l));
  }
  if (carrito.length >= LIMITES.lineas) return null;
  return [...carrito, { plato_id: platoId, cantidad: cant, notas: limpias }];
}

// Suma o resta unidades. Si llega a 0, la línea se quita.
export function cambiarCantidad(carrito, indice, delta) {
  return carrito.flatMap((l, j) => {
    if (j !== indice) return [l];
    const nueva = l.cantidad + delta;
    return nueva <= 0 ? [] : [{ ...l, cantidad: Math.min(LIMITES.cantidad, nueva) }];
  });
}

export function quitarLinea(carrito, indice) {
  return carrito.filter((_, j) => j !== indice);
}

export function cambiarNotas(carrito, indice, notas) {
  return carrito.map((l, j) => (j === indice ? { ...l, notas: limpiarNotas(notas) } : l));
}

export function contarPlatos(carrito) {
  return carrito.reduce((suma, l) => suma + l.cantidad, 0);
}

// Total informativo: no cuenta platos agotados ni que ya no están en el menú.
export function calcularTotal(carrito, platos) {
  return carrito.reduce((suma, l) => {
    const p = platos.get(l.plato_id);
    return p && !p.agotado ? suma + p.precio * l.cantidad : suma;
  }, 0);
}

// Líneas que impiden enviar: platos agotados o que ya no están en el menú.
export function revisarCarrito(carrito, platos) {
  const problemas = [];
  carrito.forEach((l, indice) => {
    const p = platos.get(l.plato_id);
    if (!p) problemas.push({ indice, motivo: 'no_disponible' });
    else if (p.agotado) problemas.push({ indice, motivo: 'agotado' });
  });
  return problemas;
}

// Lo que se manda a n8n: solo ids, cantidades y notas. Nunca precios.
export function armarPedido(mesa, carrito) {
  return {
    mesa,
    items: carrito.map((l) => ({ plato_id: l.plato_id, cantidad: l.cantidad, notas: limpiarNotas(l.notas) })),
  };
}

// Link que abre el chat con el código del pedido y la mesa.
// Telegram: t.me/<bot>?start=A7F3_m5 · WhatsApp: wa.me/<número>?text=Pedido A7F3 - Mesa 5
export function armarLinkChat(config, codigo, mesa) {
  if (!/^[A-Z0-9]{4,8}$/.test(String(codigo)) || !Number.isInteger(mesa)) return null;
  if (config.canal === 'telegram') {
    if (!/^[A-Za-z0-9_]{5,32}$/.test(config.telegramBot || '')) return null;
    return `https://t.me/${config.telegramBot}?start=${codigo}_m${mesa}`;
  }
  if (config.canal === 'whatsapp') {
    if (!/^\d{8,15}$/.test(config.whatsappNumero || '')) return null;
    return `https://wa.me/${config.whatsappNumero}?text=${encodeURIComponent(`Pedido ${codigo} - Mesa ${mesa}`)}`;
  }
  return null;
}

// Limpia un carrito guardado en el celular (puede venir dañado o de una versión vieja).
export function normalizarCarrito(valor) {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((l) => l && typeof l.plato_id === 'string' && ID_PLATO.test(l.plato_id))
    .map((l) => ({ plato_id: l.plato_id, cantidad: limitarCantidad(l.cantidad), notas: limpiarNotas(l.notas) }))
    .slice(0, LIMITES.lineas);
}
