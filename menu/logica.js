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

// El bot de domicilios manda el menú con ?domicilio=1: la página solo se mira y el pedido se hace en el chat.
export function leerDomicilio(busqueda) {
  return new URLSearchParams(busqueda).get('domicilio') === '1';
}

export function limpiarNotas(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITES.notas);
}

function limitarCantidad(cantidad) {
  return Math.min(LIMITES.cantidad, Math.max(1, Math.trunc(Number(cantidad)) || 1));
}

// Agrega un plato. Si ya está con las mismas notas, suma la cantidad (sin pasar del máximo).
// Devuelve { carrito, agregadas } con las unidades que de verdad se sumaron (puede ser 0),
// o null si ya no caben más platos distintos.
export function agregarAlCarrito(carrito, platoId, cantidad, notas) {
  const limpias = limpiarNotas(notas);
  const cant = limitarCantidad(cantidad);
  const i = carrito.findIndex((l) => l.plato_id === platoId && l.notas === limpias);
  if (i >= 0) {
    const antes = carrito[i].cantidad;
    const despues = Math.min(LIMITES.cantidad, antes + cant);
    if (despues === antes) return { carrito, agregadas: 0 };
    return { carrito: carrito.map((l, j) => (j === i ? { ...l, cantidad: despues } : l)), agregadas: despues - antes };
  }
  if (carrito.length >= LIMITES.lineas) return null;
  return { carrito: [...carrito, { plato_id: platoId, cantidad: cant, notas: limpias }], agregadas: cant };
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

// Link para volver al chat de domicilios (sin código: el pedido se arma conversando).
export function armarLinkDomicilio(config) {
  if (config.canal === 'telegram') {
    const bot = config.telegramBotDomicilios || '';
    return /^[A-Za-z0-9_]{5,32}$/.test(bot) ? `https://t.me/${bot}` : null;
  }
  if (config.canal === 'whatsapp') {
    return /^\d{8,15}$/.test(config.whatsappNumero || '') ? `https://wa.me/${config.whatsappNumero}` : null;
  }
  return null;
}

// A qué dirección de n8n habla la página:
// - abierta en el PC o por la WiFi de la casa → el mismo equipo, puerto 5678;
// - publicada (Netlify u otro dominio) → la dirección pública de n8n (ngrok).
export function elegirUrlN8n(config, hostname, protocolo) {
  const local = /^(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.test(hostname);
  const base = config.n8n || (local ? `${protocolo}//${hostname}:5678/webhook` : config.n8nPublico);
  return String(base || '').replace(/\/+$/, '');
}

// Limpia un carrito guardado en el celular (puede venir dañado o de una versión vieja).
export function normalizarCarrito(valor) {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((l) => l && typeof l.plato_id === 'string' && ID_PLATO.test(l.plato_id))
    .map((l) => ({ plato_id: l.plato_id, cantidad: limitarCantidad(l.cantidad), notas: limpiarNotas(l.notas) }))
    .slice(0, LIMITES.lineas);
}
