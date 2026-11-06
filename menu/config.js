// Configuración pública de la página del menú.
// Este archivo lo puede ver cualquiera: aquí NUNCA va una clave ni un token.
export const CONFIG = {
  restaurante: 'Demo Wings',

  // URL base de los webhooks de n8n, sin "/" al final.
  // null = el mismo equipo que sirve la página, en el puerto 5678 (pruebas en el PC o por WiFi).
  // Al publicar la página: poner la URL pública, ej. 'https://xxxx.ngrok-free.app/webhook'.
  n8n: null,

  // Chat donde el cliente confirma el pedido: 'telegram' (demo) o 'whatsapp' (producción).
  canal: 'telegram',
  telegramBot: '',     // usuario del bot sin @, ej. 'DemoWingsBot' (se define en la pieza B)
  whatsappNumero: '',  // con indicativo, sin + ni espacios, ej. '573001234567'

  // Rango de mesas que acepta la web. Las mesas que existen de verdad las valida n8n.
  mesaMin: 1,
  mesaMax: 99,
};
