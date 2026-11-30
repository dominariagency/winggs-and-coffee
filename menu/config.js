// Configuración pública de la página del menú.
// Este archivo lo puede ver cualquiera: aquí NUNCA va una clave ni un token.
export const CONFIG = {
  restaurante: 'Demo Wings',
  // Frase corta debajo del nombre (déjala en '' para no mostrarla).
  lema: 'Alitas y comidas rápidas en Sandoná',

  // URL base de los webhooks de n8n, sin "/" al final. Desde el 30-nov-2026 n8n vive en el VPS,
  // así que la página usa siempre esa (en el PC, por la WiFi y publicada).
  n8n: 'https://n8n-winggs.2.25.80.168.sslip.io/webhook',
  // Solo se usa si n8n queda en null.
  n8nPublico: 'https://n8n-winggs.2.25.80.168.sslip.io/webhook',

  // Chat donde el cliente confirma el pedido: 'telegram' (demo) o 'whatsapp' (producción).
  canal: 'telegram',
  telegramBot: 'mesasdemowingsbot', // usuario del bot sin @
  telegramBotDomicilios: 'Wings_domicilios_bot', // bot de domicilios (abre la página con ?domicilio=1)
  whatsappNumero: '',  // con indicativo, sin + ni espacios, ej. '573001234567'

  // Rango de mesas que acepta la web. Las mesas que existen de verdad las valida n8n.
  mesaMin: 1,
  mesaMax: 99,
};
