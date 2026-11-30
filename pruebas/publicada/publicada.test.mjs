// Revisa la página publicada en Netlify. Correr después de cada publicación: npm run test:publicada
// Necesita n8n encendido (PC prendido y Docker abierto). No crea borradores: el pedido de prueba va
// con una mesa que no existe y n8n lo rechaza antes de tocar Airtable. Pedir el menú gasta 1 llamada
// de Airtable solo si la copia de 2 minutos ya venció.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONFIG } from '../../menu/config.js';
import { elegirUrlN8n } from '../../menu/logica.js';

const SITIO = (process.env.SITIO_URL || 'https://menu-winggs.2.25.80.168.sslip.io').replace(/\/+$/, '');
const ORIGEN = new URL(SITIO).origin;
const N8N = elegirUrlN8n(CONFIG, new URL(SITIO).hostname, 'https:');
// Se presenta como un iPhone: ngrok gratis trata distinto a los navegadores.
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const FALTA_PUBLICAR = 'es distinto al de la carpeta menu: ¿falta volver a publicarla en Netlify?';

const leerLocal = (archivo) => readFile(new URL(`../../menu/${archivo}`, import.meta.url), 'utf8');
async function leerPublicado(ruta) {
  const r = await fetch(`${SITIO}/${ruta}`, { headers: { 'User-Agent': UA }, cache: 'no-store' });
  const texto = await r.text();
  assert.equal(r.status, 200, `${ruta} no está publicado (HTTP ${r.status})`);
  return texto;
}
// Netlify gratis agrega al HTML un comentario y el script de su sello "Powered by Netlify".
const quitarAgregadosDeNetlify = (html) => html
  .replace(/<!-- This site is hosted on Netlify[\s\S]*?-->/g, '')
  .replace(/<script[^>]*\/\.netlify\/[^>]*><\/script>/g, '');
const normalizar = (texto) => texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join('\n');

test('index.html publicado (el link del QR, ?mesa=5) es igual al local', async () => {
  const publicado = normalizar(quitarAgregadosDeNetlify(await leerPublicado('?mesa=5')));
  assert.ok(publicado === normalizar(await leerLocal('index.html')), `index.html ${FALTA_PUBLICAR}`);
});

for (const archivo of ['app.js', 'logica.js', 'config.js', 'estilos.css']) {
  test(`${archivo} publicado es igual al local`, async () => {
    assert.ok(await leerPublicado(archivo) === await leerLocal(archivo), `${archivo} ${FALTA_PUBLICAR}`);
  });
}

test('desde la página publicada se usa la URL pública de n8n', () => {
  assert.equal(N8N, String(CONFIG.n8nPublico).replace(/\/+$/, ''));
});

test('el celular puede pedir el menú desde la página publicada (CORS + ngrok)', async () => {
  const permiso = await fetch(`${N8N}/wings/menu`, { method: 'OPTIONS', headers: {
    Origin: ORIGEN, 'User-Agent': UA,
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'ngrok-skip-browser-warning',
  } });
  await permiso.text();
  assert.ok(permiso.ok, `el permiso del navegador (preflight) respondió ${permiso.status}`);
  assert.equal(permiso.headers.get('access-control-allow-origin'), ORIGEN);
  assert.match(permiso.headers.get('access-control-allow-headers') || '', /ngrok-skip-browser-warning/i);

  const r = await fetch(`${N8N}/wings/menu`, { headers: {
    Origin: ORIGEN, 'User-Agent': UA, 'ngrok-skip-browser-warning': '1',
  } });
  const menu = await r.json();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGEN);
  assert.equal(menu.ok, true);
  assert.ok(menu.platos.length > 0, 'el menú llegó sin platos');

  const foto = menu.platos.find((p) => p.foto)?.foto;
  assert.ok(foto, 'ningún plato trae foto');
  // Desde el 30-nov las fotos van con la página (fotos/<archivo>): se piden al sitio publicado.
  const f = await fetch(new URL(foto, `${SITIO}/`), { headers: { 'User-Agent': UA } });
  await f.arrayBuffer();
  assert.match(f.headers.get('content-type') || '', /^image\//, `la foto respondió ${f.status}`);
});

test('el celular puede enviar pedidos desde la página publicada (sin gastar Airtable)', async () => {
  const permiso = await fetch(`${N8N}/wings/pedido`, { method: 'OPTIONS', headers: {
    Origin: ORIGEN, 'User-Agent': UA,
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type,ngrok-skip-browser-warning',
  } });
  await permiso.text();
  assert.ok(permiso.ok, `el permiso del navegador (preflight) respondió ${permiso.status}`);
  assert.equal(permiso.headers.get('access-control-allow-origin'), ORIGEN);
  const permitidos = permiso.headers.get('access-control-allow-headers') || '';
  assert.match(permitidos, /content-type/i);
  assert.match(permitidos, /ngrok-skip-browser-warning/i);

  // La mesa 0 nunca existe: n8n la rechaza antes de tocar Airtable.
  const r = await fetch(`${N8N}/wings/pedido`, { method: 'POST', headers: {
    Origin: ORIGEN, 'User-Agent': UA, 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1',
  }, body: JSON.stringify({ mesa: 0, items: [{ plato_id: 'recAAAAAAAAAAAAAA', cantidad: 1, notas: '' }] }) });
  const datos = await r.json();
  assert.equal(r.status, 400);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGEN);
  assert.equal(datos.error, 'mesa_invalida');
});
