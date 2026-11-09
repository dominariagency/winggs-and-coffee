// Configuración del panel de recepción.
// Este archivo lo puede ver cualquiera que abra el panel: aquí NUNCA va una clave ni un token.
export const CONFIG = {
  restaurante: 'Demo Wings',

  // Webhooks de n8n en este mismo PC, sin "/" al final. Solo responden a la página del panel
  // abierta en este PC (http://localhost:3001): por ngrok o desde otra página dan 403.
  n8n: 'http://localhost:5678/webhook',
};
