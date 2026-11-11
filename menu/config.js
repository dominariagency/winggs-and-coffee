// Configuración pública de la página del menú.
// Este archivo lo puede ver cualquiera: aquí NUNCA va una clave ni un token.
export const CONFIG = {
  restaurante: 'Demo Wings',

  // URL base de los webhooks de n8n, sin "/" al final. Déjala en null para que se elija sola:
  // en el PC o por la WiFi de la casa usa el mismo equipo (puerto 5678); publicada usa n8nPublico.
  n8n: null,
  // Dirección pública de n8n (túnel ngrok del PC). Se usa cuando la página está en internet.
  n8nPublico: 'https://polka-deflected-playset.ngrok-free.dev/webhook',

  // Chat donde el cliente confirma el pedido: 'telegram' (demo) o 'whatsapp' (producción).
  canal: 'telegram',
  telegramBot: 'mesasdemowingsbot', // usuario del bot sin @
  telegramBotDomicilios: 'Restaurante_practicabot', // bot de domicilios (abre la página con ?domicilio=1)
  whatsappNumero: '',  // con indicativo, sin + ni espacios, ej. '573001234567'

  // Rango de mesas que acepta la web. Las mesas que existen de verdad las valida n8n.
  mesaMin: 1,
  mesaMax: 99,
};
