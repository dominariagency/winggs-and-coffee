// Configuración del panel de recepción.
// Este archivo lo puede ver cualquiera que abra el panel: aquí NUNCA va una clave ni un token.
export const CONFIG = {
  restaurante: 'Demo Wings',

  // Webhooks de n8n en el VPS, sin "/" al final. Piden la clave del panel (encabezado
  // x-panel-clave): el panel la pregunta la primera vez y la guarda en el navegador.
  n8n: 'https://n8n-winggs.2.25.80.168.sslip.io/webhook',
};
