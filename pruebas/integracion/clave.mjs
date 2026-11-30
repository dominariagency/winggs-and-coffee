// Desde el 30-nov-2026 n8n vive en el VPS: el panel y el webhook de pruebas piden la clave del panel
// (encabezado x-panel-clave). La clave NO va en el código: se pasa en la terminal antes de correr:
//   $env:PANEL_CLAVE = '...'   (PowerShell)
// Este archivo hace que los fetch a /wings/panel y /wings/prueba-bot la lleven solos.
// `fetchSinClave` es el fetch normal, para probar que sin clave no se entra.

export const BASE = (process.env.N8N_URL || 'https://n8n-winggs.2.25.80.168.sslip.io/webhook').replace(/\/+$/, '');
export const CLAVE = process.env.PANEL_CLAVE || '';
if (!CLAVE) {
  throw new Error('Falta la clave del panel. En PowerShell: $env:PANEL_CLAVE = "la clave" y vuelve a correr la prueba.');
}

export const fetchSinClave = globalThis.fetch;
globalThis.fetch = (url, opciones = {}) => {
  if (!/\/wings\/(panel|prueba-bot)/.test(String(url))) return fetchSinClave(url, opciones);
  return fetchSinClave(url, { ...opciones, headers: { 'x-panel-clave': CLAVE, ...(opciones.headers || {}) } });
};
