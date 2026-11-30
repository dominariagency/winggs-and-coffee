// Panel de recepción: muestra lo que n8n tiene en su copia (wings_panel) y manda los botones a n8n,
// que cambia el estado en Airtable y le avisa al cliente por el chat.
// La lógica pura vive en logica.js. Todo el texto se pinta como texto (nunca como HTML).
import { CONFIG } from './config.js';
import {
  TIEMPOS,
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
} from './logica.js';

// ?pruebas=1 muestra también los pedidos de las pruebas automáticas (canal "prueba").
const conPruebas = new URLSearchParams(location.search).get('pruebas') === '1';

const estado = {
  panel: { pedidos: [], llamados: [], cerrados: [] },
  cargado: false,
  conectado: null,          // null = aún no se sabe
  ultimaLectura: null,      // Date de la última lectura buena
  leyendo: false,
  conocidos: null,          // ids ya vistos: solo suena lo que llega nuevo
  enCurso: new Set(),       // ids con un toque esperando respuesta de n8n
  ultimoToque: 0,           // lecturas que salieron antes de esto + 1 s se ignoran (la copia aún no cambia)
  deshacer: null,           // { item, accion, texto, hasta }
  sonido: false,
  ultimoRecordatorio: 0,
  firma: '',
};

const $ = (id) => document.getElementById(id);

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
function avisar(texto, ms = 4000) {
  const toast = $('toast');
  toast.textContent = texto;
  toast.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { toast.hidden = true; }, ms);
}

const hora = (d) => d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
// Mai sale en Telegram como "."; solo se muestra un nombre que tenga letras.
const nombreCliente = (texto) => (/[a-záéíóúñü]{2,}/i.test(texto || '') ? String(texto).trim() : '');

// ---------- Sonidos (tonos del navegador, sin archivos de audio) ----------

let audio = null;
const MELODIAS = {
  pedido: [[880, 0, 0.18], [1320, 0.2, 0.32]],
  llamado: [[660, 0, 0.14], [660, 0.2, 0.14], [990, 0.4, 0.3]],
  recordatorio: [[740, 0, 0.22], [740, 0.36, 0.22]],
};

function activarSonido() {
  try {
    audio = audio || new AudioContext();
    audio.resume();
    estado.sonido = true;
  } catch {
    estado.sonido = false;
  }
  pintarBotonSonido();
}

function sonar(tipo) {
  if (!estado.sonido || !audio) return;
  const inicio = audio.currentTime + 0.02;
  for (const [frecuencia, desde, duracion] of MELODIAS[tipo] || []) {
    const osc = audio.createOscillator();
    const volumen = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, inicio + desde);
    volumen.gain.exponentialRampToValueAtTime(0.4, inicio + desde + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + desde + duracion);
    osc.connect(volumen).connect(audio.destination);
    osc.start(inicio + desde);
    osc.stop(inicio + desde + duracion + 0.05);
  }
}

function pintarBotonSonido() {
  const boton = $('boton-sonido');
  boton.textContent = estado.sonido ? '🔔 Sonido activo' : '🔇 Activar sonido';
  boton.setAttribute('aria-pressed', String(estado.sonido));
}

// ---------- Conversación con n8n ----------

// La clave del panel: se pide una vez y queda guardada en este navegador (nunca en el código).
// n8n la revisa en cada llamada (encabezado x-panel-clave); si no sirve, se vuelve a pedir.
const LLAVE_CLAVE = 'wings-panel-clave';
function leerClave() {
  try { return localStorage.getItem(LLAVE_CLAVE) || ''; } catch { return ''; }
}
function pedirClave(mensaje) {
  const clave = (window.prompt(mensaje) || '').trim();
  try { if (clave) localStorage.setItem(LLAVE_CLAVE, clave); else localStorage.removeItem(LLAVE_CLAVE); } catch { /* sin almacenamiento: se pide cada vez */ }
  return clave;
}
let clave = leerClave();
let pidiendoClave = false;

async function pedirJson(url, opciones = {}) {
  if (!clave && !pidiendoClave) {
    pidiendoClave = true;
    clave = pedirClave('Clave del panel de recepción:');
    pidiendoClave = false;
  }
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 15_000);
  try {
    const r = await fetch(url, {
      ...opciones,
      headers: { ...(opciones.headers || {}), 'x-panel-clave': clave },
      cache: 'no-store',
      signal: control.signal,
    });
    if ((r.status === 401 || r.status === 403) && !pidiendoClave) {
      pidiendoClave = true;
      clave = pedirClave('La clave no sirvió. Escribe la clave del panel de recepción:');
      pidiendoClave = false;
    }
    let datos = null;
    try { datos = await r.json(); } catch { datos = null; }
    return { status: r.status, datos };
  } finally {
    clearTimeout(limite);
  }
}

async function leerPanel() {
  if (estado.leyendo) return;
  estado.leyendo = true;
  const inicio = Date.now();
  try {
    const { status, datos } = await pedirJson(`${CONFIG.n8n}/wings/panel${conPruebas ? '?pruebas=1' : ''}`);
    if (status !== 200 || !datos?.ok) throw new Error(`n8n respondió ${status}`);
    marcarConexion(true);
    // Si se tocó un botón mientras esta lectura iba en camino, la copia quizá aún no tenía el cambio.
    if (inicio >= estado.ultimoToque + 1000) recibir(datos);
  } catch {
    marcarConexion(false);
  } finally {
    estado.leyendo = false;
    revisarRecordatorio();
  }
}

function recibir(datos) {
  const panel = {
    pedidos: Array.isArray(datos.pedidos) ? datos.pedidos : [],
    llamados: Array.isArray(datos.llamados) ? datos.llamados : [],
    cerrados: Array.isArray(datos.cerrados) ? datos.cerrados : [],
  };
  const cancelados = estado.cargado ? canceladosPorElCliente(estado.panel, panel) : [];
  const sonido = sonidoPorLlegada(estado.conocidos, panel) || (cancelados.length ? 'llamado' : null);
  estado.conocidos = new Set([...(estado.conocidos ?? []), ...idsParaSonar(panel)]);
  estado.panel = panel;
  estado.cargado = true;
  if (sonido) sonar(sonido);
  if (cancelados.length) avisar(`❌ El cliente canceló ${cancelados.map((p) => `${tituloPedido(p)} ${p.codigo}`).join(', ')}. No lo preparen.`, 15000);
  pintar();
}

function marcarConexion(ok) {
  if (ok) estado.ultimaLectura = new Date();
  if (estado.conectado !== ok) {
    estado.conectado = ok;
    $('aviso-conexion').hidden = ok;
  }
  const conexion = $('conexion');
  conexion.className = `conexion ${ok ? 'conexion--viva' : 'conexion--caida'}`;
  conexion.textContent = ok
    ? `En vivo · ${hora(estado.ultimaLectura)}`
    : `Sin conexión${estado.ultimaLectura ? ` · último dato ${hora(estado.ultimaLectura)}` : ''}`;
}

function revisarRecordatorio() {
  const ahora = Date.now();
  if (estado.sonido && debeRecordarConSonido(estado.panel, ahora, estado.ultimoRecordatorio)) {
    estado.ultimoRecordatorio = ahora;
    sonar('recordatorio');
  }
}

// ---------- Botones ----------

function tocar(item, accion) {
  if (accion === 'cancelar') return preguntarCancelar(item);
  return mandar(item, accion);
}

async function mandar(item, accion, { esDeshacer = false } = {}) {
  if (estado.enCurso.has(item.id)) return;
  estado.enCurso.add(item.id);
  estado.ultimoToque = Date.now();
  pintar();
  let respuesta = null;
  try {
    const { status, datos } = await pedirJson(`${CONFIG.n8n}/wings/panel/accion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: item.tipo, id: item.id, accion }),
    });
    respuesta = status === 200 ? datos : null;
  } catch {
    respuesta = null;
  }
  estado.enCurso.delete(item.id);
  estado.ultimoToque = Date.now();

  if (respuesta?.resultado === 'ok') {
    estado.panel = aplicarCambio(estado.panel, item.tipo, item.id, respuesta.estado, new Date().toISOString(), item);
    if (esDeshacer) {
      cerrarDeshacer();
      avisar('Listo, se deshizo. Al cliente no le llega otro mensaje.');
    } else if (DESHACER[accion]) {
      ofrecerDeshacer(item, accion, respuesta.estado);
    } else if (accion === 'cancelar') {
      cerrarDeshacer();
      avisar(`Pedido ${item.codigo} cancelado. Al cliente le llegó el aviso.`);
    }
  } else {
    avisar(mensajeResultado(respuesta) || 'No se pudo guardar el cambio.');
  }
  pintar();
  setTimeout(leerPanel, 1200);
}

// ---------- Deshacer (10 s) ----------

let temporizadorDeshacer;
function ofrecerDeshacer(item, accion, estadoNuevo) {
  const que = item.tipo === 'llamado'
    ? `Mesa ${item.mesa} · ${item.detalle?.tipo === 'cuenta' ? 'cuenta' : 'mesero'} atendido`
    : `${tituloPedido(item)} · ${item.codigo} → ${nombreEstado({ ...item, estado: estadoNuevo })}`;
  estado.deshacer = { item: { ...item }, accion, texto: que, hasta: Date.now() + TIEMPOS.deshacerMs };
  pintarDeshacer();
  clearInterval(temporizadorDeshacer);
  temporizadorDeshacer = setInterval(pintarDeshacer, 250);
}

function cerrarDeshacer() {
  estado.deshacer = null;
  clearInterval(temporizadorDeshacer);
  $('deshacer').hidden = true;
}

function pintarDeshacer() {
  const d = estado.deshacer;
  if (!d) return cerrarDeshacer();
  const quedan = Math.ceil((d.hasta - Date.now()) / 1000);
  if (quedan <= 0) return cerrarDeshacer();
  $('deshacer-texto').textContent = d.texto;
  const boton = $('deshacer-boton');
  boton.textContent = `↩️ Deshacer (${quedan})`;
  boton.disabled = estado.enCurso.has(d.item.id);
  $('deshacer').hidden = false;
}

$('deshacer-boton').addEventListener('click', () => {
  const d = estado.deshacer;
  if (!d || Date.now() > d.hasta) return cerrarDeshacer();
  mandar(d.item, DESHACER[d.accion], { esDeshacer: true });
});

// ---------- Cancelar: siempre pregunta antes ----------

let porCancelar = null;
function preguntarCancelar(item) {
  porCancelar = item;
  const cliente = nombreCliente(item.cliente);
  $('dialogo-titulo').textContent = esDomicilio(item)
    ? `¿Cancelar el domicilio ${item.codigo}${cliente ? ` de ${cliente}` : ''}?`
    : `¿Cancelar el pedido ${item.codigo} de la mesa ${item.mesa}?`;
  $('dialogo-texto').textContent = 'Al cliente le llega el aviso de que el restaurante lo canceló. Esto no se puede deshacer.';
  $('dialogo-cancelar').showModal();
  $('dialogo-no').focus();
}
$('dialogo-no').addEventListener('click', () => { porCancelar = null; $('dialogo-cancelar').close(); });
$('dialogo-si').addEventListener('click', () => {
  const item = porCancelar;
  porCancelar = null;
  $('dialogo-cancelar').close();
  if (item) mandar(item, 'cancelar');
});
$('dialogo-cancelar').addEventListener('close', () => { porCancelar = null; });

// ---------- Pintar ----------

// Etiqueta del tiempo de espera: blanca, amarilla desde 10 min y roja desde 20.
const etiquetaEspera = (minutos) => h('span', { class: `espera espera--${colorEspera(minutos)}` }, `⏱ ${textoEspera(minutos)}`);

// Domicilio: quién recibe, a dónde y cómo paga.
function datosEntrega(p, cliente) {
  const d = p.detalle || {};
  return h('div', { class: 'tarjeta__franja' }, h('div', { class: 'tarjeta__entrega' },
    h('p', {}, h('strong', {}, cliente || 'Cliente'), d.telefono ? ` · 📞 ${formatoTelefono(d.telefono)}` : ''),
    d.direccion ? h('p', {}, `📍 ${d.direccion}`) : null,
    textoPago(d.pago) ? h('p', {}, textoPago(d.pago)) : null));
}

function tarjetaPedido(p, ahora) {
  const minutos = minutosDesde(p.llego, ahora);
  const ocupado = estado.enCurso.has(p.id);
  const cliente = nombreCliente(p.cliente);
  const domicilio = esDomicilio(p);
  // Toda la tarjeta lleva el color de su estado; el domicilio además va con franja y borde turquesa.
  const clases = ['tarjeta', `tarjeta--${colorDeEstado(p.estado)}`];
  if (domicilio) clases.push('tarjeta--domicilio');
  if (necesitaRecordar(p, ahora)) clases.push('tarjeta--recordar');
  // La cabecera va en el color del estado; el nombre del estado queda para el lector de pantalla.
  return h('article', {
    class: clases.join(' '),
    'aria-busy': ocupado ? 'true' : null,
    'aria-label': `${tituloPedido(p)}, pedido ${p.codigo}, ${nombreEstado(p)}`,
  },
    h('header', { class: 'tarjeta__cabeza' },
      h('span', { class: 'tarjeta__mesa' }, tituloPedido(p)),
      h('span', { class: 'tarjeta__codigo' }, p.codigo),
      etiquetaEspera(minutos)),
    h('div', { class: 'tarjeta__cuerpo' },
      domicilio ? datosEntrega(p, cliente) : null,
      !domicilio && cliente ? h('p', { class: 'tarjeta__cliente' }, cliente) : null,
      h('ul', { class: 'tarjeta__lineas' }, lineasDe(p.detalle).map((l) => h('li', {},
        h('span', { class: 'tarjeta__cantidad' }, `${l.cantidad}×`), h('span', {}, l.nombre),
        l.notas ? h('span', { class: 'tarjeta__nota' }, `📝 ${l.notas}`) : null))),
      p.detalle?.nota ? h('p', { class: 'tarjeta__nota-general' }, `📝 ${p.detalle.nota}`) : null,
      h('div', { class: 'tarjeta__pie' },
        domicilio && p.detalle?.domicilio ? h('span', { class: 'tarjeta__domicilio' }, `🛵 + ${formatoPesos(p.detalle.domicilio)} domicilio`) : null,
        h('span', { class: 'tarjeta__total' }, `Total ${formatoPesos(p.detalle?.total)}`)),
      h('div', { class: 'tarjeta__botones' }, botonesDe(p).map((b) => h('button', {
        type: 'button',
        class: `boton ${b.peligro ? 'boton--peligro' : `boton--${b.color}`}`,
        disabled: ocupado,
        onclick: () => tocar(p, b.accion),
      }, ocupado && !b.peligro ? 'Guardando…' : b.texto)))));
}

function pintarLlamados(ahora) {
  const caja = $('llamados');
  const llamados = [...estado.panel.llamados].sort((a, b) => (Date.parse(a.llego) || 0) - (Date.parse(b.llego) || 0));
  caja.replaceChildren(...llamados.map((l) => {
    const ocupado = estado.enCurso.has(l.id);
    // La cuenta en morado y el mesero en rosado (toda la caja); Atendido en verde.
    const clases = ['llamado', `llamado--${tipoLlamado(l)}`];
    if (necesitaRecordar(l, ahora)) clases.push('llamado--recordar');
    return h('div', { class: clases.join(' ') },
      h('span', { class: 'llamado__icono', 'aria-hidden': 'true' }, iconoLlamado(l)),
      h('span', { class: 'llamado__texto' }, l.detalle?.texto || `Mesa ${l.mesa}`),
      etiquetaEspera(minutosDesde(l.llego, ahora)),
      h('button', { type: 'button', class: 'boton boton--chico boton--entregado', disabled: ocupado, onclick: () => tocar(l, 'atender') },
        ocupado ? 'Guardando…' : '✅ Atendido'));
  }));
  caja.hidden = llamados.length === 0;
}

function pintarTablero(ahora) {
  $('tablero').replaceChildren(...armarColumnas(estado.panel.pedidos).map((c) => h('section', { class: `columna columna--${colorDeEstado(c.estado)}`, 'aria-label': c.titulo },
    h('h2', { class: 'columna__titulo' }, c.titulo, h('span', { class: 'columna__cuenta' }, String(c.pedidos.length))),
    c.pedidos.length
      ? c.pedidos.map((p) => tarjetaPedido(p, ahora))
      : h('p', { class: 'columna__vacia' }, 'Nada por aquí.'))));
}

function pintarCerrados(ahora) {
  const cerrados = estado.panel.cerrados;
  $('cerrados-titulo').textContent = `Entregados y cancelados (últimas 4 h) · ${cerrados.length}`;
  $('cerrados-lista').replaceChildren(...(cerrados.length ? cerrados.map((p) => h('li', { class: `cerrados__fila cerrados__fila--${colorDeEstado(p.estado)}` },
    h('strong', {}, `${tituloPedido(p)} · ${p.codigo}`),
    h('span', { class: 'chip' }, etiquetaCerrado(p)),
    h('span', {}, textoEspera(minutosDesde(p.cambio || p.llego, ahora))),
    h('span', {}, formatoPesos(p.detalle?.total)))) : [h('li', { class: 'cerrados__vacia' }, 'Todavía nada.')]));
}

// Pinta solo si algo cambió (así un clic no se pierde por repintar cada 5 s).
function pintar() {
  if (!estado.cargado) return;
  const ahora = Date.now();
  const firma = JSON.stringify([estado.panel, Math.floor(ahora / 60_000), [...estado.enCurso]]);
  if (firma === estado.firma) return;
  estado.firma = firma;
  pintarLlamados(ahora);
  pintarTablero(ahora);
  pintarCerrados(ahora);
  const sinTocar = estado.panel.pedidos.filter((p) => p.estado === 'nuevo').length + estado.panel.llamados.length;
  document.title = sinTocar ? `(${sinTocar}) Recepción` : 'Recepción';
  if (estado.deshacer) pintarDeshacer();
}

// ---------- Arranque ----------

$('nombre-restaurante').textContent = CONFIG.restaurante;
$('empezar-boton').addEventListener('click', () => {
  activarSonido();
  $('empezar').hidden = true;
});
$('boton-sonido').addEventListener('click', () => {
  if (estado.sonido) {
    estado.sonido = false;
    pintarBotonSonido();
  } else {
    activarSonido();
    sonar('pedido');
  }
});
pintarBotonSonido();
leerPanel();
setInterval(leerPanel, TIEMPOS.refrescoMs);
setInterval(pintar, 30_000); // los minutos de espera y los colores avanzan aunque no llegue nada
