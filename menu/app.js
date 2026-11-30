// Página del menú: muestra los platos, arma el carrito y envía el pedido a n8n.
// La lógica pura (cálculos, validaciones, links) vive en logica.js para poder probarla.
// Todo el texto que viene de Airtable se pinta como texto (nunca como HTML).
import { CONFIG } from './config.js';
import {
  LIMITES,
  formatoPesos,
  leerMesa,
  leerDomicilio,
  armarLinkDomicilio,
  agregarAlCarrito,
  cambiarCantidad,
  quitarLinea,
  cambiarNotas,
  contarPlatos,
  calcularTotal,
  revisarCarrito,
  armarPedido,
  armarLinkChat,
  elegirUrlN8n,
  normalizarCarrito,
} from './logica.js';

const mesaDelLink = leerMesa(location.search, CONFIG.mesaMin, CONFIG.mesaMax);
const estado = {
  mesa: mesaDelLink,
  domicilio: mesaDelLink === null && leerDomicilio(location.search), // abierta desde el bot de domicilios
  menu: null,         // { categorias, platos } tal como lo entrega n8n
  platos: new Map(),   // id del plato → plato
  carrito: [],         // [{ plato_id, cantidad, notas }]
  enviando: false,
};

const $ = (id) => document.getElementById(id);
const hoja = $('hoja');
const hojaContenido = $('hoja-contenido');
const nombreCanal = CONFIG.canal === 'whatsapp' ? 'WhatsApp' : 'Telegram';

// ---------- Utilidades de pantalla ----------

// Crea un elemento. Los textos se agregan como texto plano (seguro).
function h(etiqueta, props = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(props)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (clave.startsWith('on')) el.addEventListener(clave.slice(2), valor);
    else if (clave === 'class') el.className = valor;
    else if (clave in el && !clave.includes('-')) el[clave] = valor;
    else el.setAttribute(clave, valor === true ? '' : String(valor));
  }
  for (const hijo of hijos.flat(Infinity)) {
    if (hijo === null || hijo === undefined || hijo === false || hijo === '') continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return el;
}

let temporizadorToast;
function aviso(texto) {
  const toast = $('toast');
  toast.textContent = texto;
  toast.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { toast.hidden = true; }, 2200);
}

let alCerrarHoja = null;
function abrirHoja(contenido, { arriba = true } = {}) {
  const yaAbierta = hoja.open;
  const posicion = hojaContenido.scrollTop;
  hojaContenido.replaceChildren(...[contenido].flat(Infinity).filter(Boolean));
  if (!yaAbierta) {
    document.body.classList.add('hoja-abierta');
    hoja.showModal();
  }
  hojaContenido.scrollTop = arriba || !yaAbierta ? 0 : posicion;
}
function cerrarHoja() {
  if (hoja.open) hoja.close();
}
hoja.addEventListener('close', () => {
  document.body.classList.remove('hoja-abierta');
  const despues = alCerrarHoja;
  alCerrarHoja = null;
  despues?.();
});
hoja.addEventListener('click', (e) => { if (e.target === hoja) cerrarHoja(); }); // clic en el fondo oscuro
$('hoja-cerrar').addEventListener('click', cerrarHoja);

// ---------- Datos guardados en el celular ----------

const claveCarrito = () => `wings:carrito:mesa-${estado.mesa}`;
const CLAVE_ULTIMO = 'wings:ultimo-pedido';
const HORAS_ULTIMO = 3;

function guardarCarrito() {
  try { localStorage.setItem(claveCarrito(), JSON.stringify(estado.carrito)); } catch { /* navegador privado */ }
}
function leerCarritoGuardado() {
  try { return normalizarCarrito(JSON.parse(localStorage.getItem(claveCarrito()) || '[]')); } catch { return []; }
}
function guardarUltimoPedido(datos) {
  try {
    localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ codigo: datos.codigo, mesa: datos.mesa, guardado: Date.now() }));
  } catch { /* sin espacio o navegador privado */ }
}
function leerUltimoPedido() {
  try {
    const u = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) || 'null');
    if (!u || u.mesa !== estado.mesa || Date.now() - u.guardado > HORAS_ULTIMO * 3600e3) return null;
    return u;
  } catch { return null; }
}
function olvidarUltimoPedido() {
  try { localStorage.removeItem(CLAVE_ULTIMO); } catch { /* nada */ }
}

// ---------- Conexión con n8n ----------

function urlN8n() {
  return elegirUrlN8n(CONFIG, location.hostname, location.protocol);
}
function cabeceras(extra = {}) {
  // ngrok gratis muestra una página de aviso a los navegadores; este encabezado la salta.
  return urlN8n().includes('ngrok') ? { ...extra, 'ngrok-skip-browser-warning': '1' } : extra;
}
async function leerJson(respuesta) {
  try { return await respuesta.json(); } catch { return null; }
}
async function pedirMenu() {
  const r = await fetch(`${urlN8n()}/wings/menu`, { headers: cabeceras(), cache: 'no-store' });
  const datos = await leerJson(r);
  if (!r.ok || !datos?.ok) throw new Error(datos?.mensaje || `HTTP ${r.status}`);
  return datos;
}
async function mandarPedido(pedido) {
  const r = await fetch(`${urlN8n()}/wings/pedido`, {
    method: 'POST',
    headers: cabeceras({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(pedido),
  });
  const datos = await leerJson(r);
  return { ok: r.ok && datos?.ok === true, datos };
}

// ---------- Encabezado y avisos ----------

function pintarEncabezado() {
  document.title = `Menú · ${CONFIG.restaurante}`;
  $('nombre-restaurante').textContent = CONFIG.restaurante;
  const lema = $('lema');
  lema.textContent = CONFIG.lema || '';
  lema.hidden = !CONFIG.lema;
  const chip = $('chip-mesa');
  chip.hidden = estado.mesa === null;
  chip.textContent = estado.mesa === null ? '' : `Mesa ${estado.mesa}`;
  $('aviso-mesa').hidden = estado.mesa !== null || estado.domicilio;
  const avisoDomicilio = $('aviso-domicilio');
  avisoDomicilio.hidden = !estado.domicilio;
  if (estado.domicilio) {
    $('pie-alergias').textContent = 'Si tienes alergias, cuéntanos en el chat antes de pedir.';
    const link = armarLinkDomicilio(CONFIG);
    avisoDomicilio.replaceChildren(
      h('span', {}, '🛵 Para pedir a domicilio, escríbenos en el chat qué quieres.'),
      link && h('a', { href: link }, `Volver a ${nombreCanal}`),
    );
  }
}

function pintarBannerPedido() {
  const banner = $('banner-pedido');
  const ultimo = leerUltimoPedido();
  if (!ultimo) { banner.hidden = true; return; }
  const link = armarLinkChat(CONFIG, ultimo.codigo, ultimo.mesa);
  banner.replaceChildren(
    h('span', {}, 'Tu pedido ', h('strong', {}, ultimo.codigo), ': ¿ya lo confirmaste?'),
    link && h('a', { href: link }, `Confirmar en ${nombreCanal}`),
    h('button', {
      type: 'button',
      class: 'aviso__cerrar',
      'aria-label': 'Ocultar aviso',
      onclick: () => { olvidarUltimoPedido(); banner.hidden = true; },
    }, '×'),
  );
  banner.hidden = false;
}

// ---------- Menú ----------

function pintarMenu() {
  const { categorias, platos } = estado.menu;
  $('categorias').replaceChildren(...categorias.map((c, i) =>
    h('a', { class: 'categorias__tab', href: `#cat-${i}` }, c)));

  const contenido = $('contenido');
  if (!platos.length) {
    contenido.replaceChildren(h('p', { class: 'estado-carga' }, 'Por ahora no hay platos disponibles.'));
    return;
  }
  contenido.replaceChildren(...categorias.map((c, i) =>
    h('section', { class: 'seccion', id: `cat-${i}`, 'aria-labelledby': `titulo-cat-${i}` },
      h('h2', { class: 'seccion__titulo', id: `titulo-cat-${i}` }, c),
      platos.filter((p) => p.categoria === c).map(tarjetaPlato))));
  observarCategorias();
}

function tarjetaPlato(p) {
  const puedePedir = estado.mesa !== null && !p.agotado;
  return h('article', { class: p.agotado ? 'plato plato--agotado' : 'plato' },
    h('button', {
      type: 'button',
      class: 'plato__abrir',
      'aria-label': `${p.nombre}, ${formatoPesos(p.precio)}${p.agotado ? ', agotado' : ''}. Ver detalle`,
      onclick: () => abrirDetalle(p),
    },
      h('span', { class: 'plato__texto' },
        h('span', { class: 'plato__nombre' }, p.nombre),
        p.descripcion && h('span', { class: 'plato__desc' }, p.descripcion),
        h('span', { class: 'plato__precio' }, formatoPesos(p.precio))),
      h('span', { class: 'plato__foto' },
        p.foto
          ? h('img', { src: p.foto, alt: '', loading: 'lazy', decoding: 'async', width: 112, height: 112, onerror: fotoRota })
          : h('span', { class: 'plato__sinfoto', 'aria-hidden': 'true' }, '🍗'),
        p.agotado && h('span', { class: 'etiqueta-agotado' }, 'Agotado'))),
    puedePedir && h('button', {
      type: 'button',
      class: 'plato__mas',
      'aria-label': `Agregar ${p.nombre}`,
      onclick: () => agregar(p, 1, ''),
    }, '+'));
}

// Resalta la categoría que se está viendo mientras la persona baja por el menú.
let observador;
function observarCategorias() {
  observador?.disconnect();
  const nav = $('categorias');
  const tabs = [...nav.querySelectorAll('.categorias__tab')];
  const marcar = (indice) => {
    tabs.forEach((tab, j) => tab.classList.toggle('categorias__tab--activa', j === indice));
    const tab = tabs[indice];
    if (tab) nav.scrollTo({ left: tab.offsetLeft - (nav.clientWidth - tab.clientWidth) / 2, behavior: 'smooth' });
  };
  observador = new IntersectionObserver((entradas) => {
    const visible = entradas
      .filter((e) => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (visible) marcar(Number(visible.target.id.replace('cat-', '')));
  }, { rootMargin: '-130px 0px -60% 0px' });
  document.querySelectorAll('.seccion').forEach((s) => observador.observe(s));
  marcar(0);
}

// ---------- Detalle de un plato ----------

function abrirDetalle(p) {
  const puedePedir = estado.mesa !== null && !p.agotado;
  let cantidad = 1;

  const valor = h('span', { class: 'contador__valor', 'aria-live': 'polite' });
  const menos = h('button', { type: 'button', 'aria-label': 'Quitar uno', onclick: () => cambiar(-1) }, '−');
  const mas = h('button', { type: 'button', 'aria-label': 'Agregar uno', onclick: () => cambiar(1) }, '+');
  const notas = h('textarea', {
    class: 'campo-notas',
    id: 'notas-plato',
    rows: 2,
    maxLength: LIMITES.notas,
    placeholder: 'Ej: sin cebolla, salsa aparte',
  });
  const botonAgregar = h('button', {
    type: 'button',
    class: 'boton boton--primario',
    onclick: () => { cerrarHoja(); agregar(p, cantidad, notas.value); },
  });
  function cambiar(delta) {
    cantidad = Math.min(LIMITES.cantidad, Math.max(1, cantidad + delta));
    valor.textContent = String(cantidad);
    menos.disabled = cantidad <= 1;
    mas.disabled = cantidad >= LIMITES.cantidad;
    botonAgregar.textContent = `Agregar · ${formatoPesos(p.precio * cantidad)}`;
  }
  cambiar(0);

  abrirHoja([
    p.foto_grande && h('img', { class: 'detalle__foto', src: p.foto_grande, alt: p.nombre, onerror: fotoRota }),
    h('div', { class: 'detalle__cuerpo' },
      h('h2', { class: 'detalle__nombre' }, p.nombre),
      h('p', { class: 'detalle__precio' }, formatoPesos(p.precio)),
      p.descripcion && h('p', { class: 'detalle__desc' }, p.descripcion),
      p.ingredientes && h('p', { class: 'detalle__dato' }, h('strong', {}, 'Ingredientes: '), p.ingredientes),
      h('p', { class: 'detalle__dato' },
        h('strong', {}, 'Alérgenos: '),
        p.alergenos.length ? p.alergenos.join(', ') : 'ninguno registrado'),
      h('p', { class: 'nota-alergias' }, estado.domicilio
        ? 'Si tienes alergias, cuéntanos en el chat antes de pedir.'
        : 'Si tienes alergias, avísale al mesero antes de pedir.'),
      p.agotado && h('p', { class: 'detalle__agotado' }, 'Este plato está agotado por ahora.'),
      !p.agotado && estado.mesa === null && h('p', { class: 'detalle__dato' }, estado.domicilio
        ? 'Para pedirlo a domicilio, escríbenos en el chat.'
        : 'Para pedir, escanea el código QR de tu mesa.'),
      puedePedir && [
        h('label', { class: 'campo-etiqueta', for: 'notas-plato' }, 'Notas para la cocina (opcional)'),
        notas,
        h('div', { class: 'detalle__acciones' }, h('div', { class: 'contador' }, menos, valor, mas), botonAgregar),
      ]),
  ]);
}

// ---------- Carrito ----------

function agregar(p, cantidad, notas) {
  if (estado.mesa === null || p.agotado) return;
  if (estado.enviando) {
    aviso('Espera a que termine de enviarse tu pedido.');
    return;
  }
  const resultado = agregarAlCarrito(estado.carrito, p.id, cantidad, notas);
  if (!resultado) {
    aviso(`Máximo ${LIMITES.lineas} platos distintos por pedido.`);
    return;
  }
  if (resultado.agregadas === 0) {
    aviso(`Ya tienes el máximo (${LIMITES.cantidad}) de este plato.`);
    return;
  }
  estado.carrito = resultado.carrito;
  guardarCarrito();
  pintarBarra();
  aviso(resultado.agregadas < cantidad
    ? `Se agregaron ${resultado.agregadas}: máximo ${LIMITES.cantidad} por plato.`
    : `Agregado: ${p.nombre}`);
}

function pintarBarra() {
  const cantidad = contarPlatos(estado.carrito);
  const barra = $('barra-carrito');
  barra.hidden = cantidad === 0 || estado.mesa === null;
  document.body.classList.toggle('con-barra', !barra.hidden);
  $('barra-cuenta').textContent = String(cantidad);
  $('barra-total').textContent = formatoPesos(calcularTotal(estado.carrito, estado.platos));
}

function actualizarCarrito(nuevo) {
  if (estado.enviando) return; // mientras se envía, el carrito no se toca
  estado.carrito = nuevo;
  guardarCarrito();
  pintarBarra();
  pintarCarrito();
}

function pintarCarrito(error = '') {
  const problemas = new Map(revisarCarrito(estado.carrito, estado.platos).map((x) => [x.indice, x.motivo]));
  const bloqueado = estado.enviando; // mientras se envía, nada del carrito se puede cambiar

  const lineas = estado.carrito.map((l, i) => {
    const p = estado.platos.get(l.plato_id);
    const nombre = p ? p.nombre : 'Plato no disponible';
    const motivo = problemas.get(i);
    return h('li', { class: 'linea' },
      h('div', { class: 'linea__fila' },
        h('span', { class: 'linea__nombre' }, `${l.cantidad}× ${nombre}`),
        p && !motivo && h('span', { class: 'linea__precio' }, formatoPesos(p.precio * l.cantidad))),
      p && !motivo && h('div', { class: 'linea__unit' }, `${formatoPesos(p.precio)} c/u`),
      motivo && h('div', { class: 'linea__problema' },
        motivo === 'agotado' ? 'Se agotó: quítalo para poder enviar.' : 'Ya no está en el menú: quítalo para poder enviar.'),
      h('div', { class: 'linea__controles' },
        h('div', { class: 'contador' },
          h('button', {
            type: 'button',
            'aria-label': `Quitar uno de ${nombre}`,
            disabled: bloqueado,
            onclick: () => actualizarCarrito(cambiarCantidad(estado.carrito, i, -1)),
          }, '−'),
          h('span', { class: 'contador__valor' }, String(l.cantidad)),
          h('button', {
            type: 'button',
            'aria-label': `Agregar uno de ${nombre}`,
            disabled: bloqueado || l.cantidad >= LIMITES.cantidad || Boolean(motivo),
            onclick: () => actualizarCarrito(cambiarCantidad(estado.carrito, i, 1)),
          }, '+')),
        h('input', {
          class: 'linea__notas',
          type: 'text',
          value: l.notas,
          maxLength: LIMITES.notas,
          placeholder: 'Notas (opcional)',
          'aria-label': `Notas para ${nombre}`,
          disabled: bloqueado,
          oninput: (e) => {
            if (estado.enviando) return;
            estado.carrito = cambiarNotas(estado.carrito, i, e.target.value);
            guardarCarrito();
          },
        }),
        h('button', {
          type: 'button',
          class: 'linea__quitar',
          disabled: bloqueado,
          onclick: () => actualizarCarrito(quitarLinea(estado.carrito, i)),
        }, 'Quitar')));
  });

  const vacio = estado.carrito.length === 0;
  abrirHoja(h('div', { class: 'carrito' },
    h('h2', { class: 'carrito__titulo' }, `Tu pedido · Mesa ${estado.mesa}`),
    vacio
      ? h('p', { class: 'carrito__vacio' }, 'Tu pedido está vacío.')
      : [
        h('ul', { class: 'carrito__lineas' }, lineas),
        h('div', { class: 'carrito__total' },
          h('span', {}, 'Total'),
          h('span', {}, formatoPesos(calcularTotal(estado.carrito, estado.platos)))),
        h('p', { class: 'carrito__nota' }, 'El total final lo confirma el restaurante al recibir el pedido.'),
        error && h('p', { class: 'carrito__error', role: 'alert' }, error),
        h('button', {
          type: 'button',
          class: 'boton boton--primario boton--ancho',
          disabled: problemas.size > 0 || estado.enviando,
          onclick: enviar,
        }, estado.enviando ? 'Enviando…' : 'Enviar pedido'),
      ]), { arriba: false });
}
$('barra-carrito').addEventListener('click', () => pintarCarrito());

// ---------- Envío del pedido ----------

async function enviar() {
  if (estado.enviando || estado.mesa === null || !estado.carrito.length) return;
  if (revisarCarrito(estado.carrito, estado.platos).length) { pintarCarrito(); return; }

  estado.enviando = true;
  pintarCarrito();
  let error = '';
  try {
    const { ok, datos } = await mandarPedido(armarPedido(estado.mesa, estado.carrito));
    if (ok) {
      estado.carrito = [];
      estado.enviando = false;
      guardarCarrito();
      guardarUltimoPedido(datos);
      pintarBarra();
      mostrarCodigo(datos);
      return;
    }
    // Si algo se agotó mientras la persona elegía, se recarga el menú para marcarlo en el carrito.
    if (datos?.error === 'agotado' || datos?.error === 'plato_no_disponible') await recargarMenu();
    error = datos?.mensaje || 'No pudimos enviar tu pedido. Intenta de nuevo.';
  } catch {
    error = 'No hay conexión con el restaurante. Revisa tu internet e intenta de nuevo.';
  }
  estado.enviando = false;
  pintarCarrito(error);
}

function mostrarCodigo(d) {
  const link = armarLinkChat(CONFIG, d.codigo, d.mesa);
  alCerrarHoja = pintarBannerPedido;
  abrirHoja(h('div', { class: 'exito' },
    h('h2', { class: 'exito__titulo' }, '¡Listo! Ahora confírmalo'),
    h('p', { class: 'exito__etiqueta' }, 'Tu código'),
    h('p', { class: 'exito__codigo' }, d.codigo),
    h('p', { class: 'exito__resumen' }, `Mesa ${d.mesa} · Total ${formatoPesos(d.total)}`),
    h('ul', { class: 'exito__items' }, (d.items || []).map((it) =>
      h('li', {},
        h('span', {}, `${it.cantidad}× ${it.nombre}`, it.notas && h('small', {}, it.notas)),
        h('span', {}, formatoPesos(it.subtotal))))),
    h('p', { class: 'exito__aviso' }, 'Tu pedido todavía no llega a la cocina: confírmalo en el chat.'),
    link
      ? h('a', { class: 'boton boton--primario boton--ancho', href: link }, `Confirmar en ${nombreCanal}`)
      : h('p', { class: 'exito__pendiente' }, `Falta configurar el chat de ${nombreCanal} (se hace en la pieza B).`)));
}

// ---------- Arranque ----------

// Los links de las fotos de Airtable vencen a las ~2 horas. Si la página queda abierta mucho
// tiempo, se pide el menú otra vez (trae links nuevos) al volver a la página o si una foto falla.
const EDAD_MAXIMA_MENU = 90 * 60 * 1000;
const ESPERA_ENTRE_RECARGAS_POR_FOTO = 10 * 60 * 1000;
let menuCargadoEn = 0;
let ultimaRecargaPorFoto = 0;

function fotoRota() {
  if (Date.now() - ultimaRecargaPorFoto < ESPERA_ENTRE_RECARGAS_POR_FOTO) return;
  ultimaRecargaPorFoto = Date.now();
  recargarMenu();
}
function recargarSiEstaViejo() {
  if (estado.menu && Date.now() - menuCargadoEn > EDAD_MAXIMA_MENU) recargarMenu();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') recargarSiEstaViejo();
});
window.addEventListener('pageshow', (e) => { if (e.persisted) recargarSiEstaViejo(); });

function aplicarMenu(menu) {
  estado.menu = menu;
  estado.platos = new Map(menu.platos.map((p) => [p.id, p]));
  menuCargadoEn = Date.now();
  pintarMenu();
  pintarBarra();
}

async function recargarMenu() {
  try { aplicarMenu(await pedirMenu()); } catch { /* se queda el menú que ya estaba */ }
}

async function cargarMenu() {
  const contenido = $('contenido');
  contenido.replaceChildren(h('p', { class: 'estado-carga' }, 'Cargando el menú…'));
  try {
    aplicarMenu(await pedirMenu());
  } catch {
    contenido.replaceChildren(h('div', { class: 'estado-error' },
      h('p', {}, 'No pudimos cargar el menú.'),
      h('button', { type: 'button', class: 'boton boton--secundario', onclick: cargarMenu }, 'Intentar de nuevo')));
  }
}

pintarEncabezado();
if (estado.mesa !== null) estado.carrito = leerCarritoGuardado();
pintarBannerPedido();
cargarMenu();
