const { VERIFY_TOKEN, ADMIN_PHONE_NUMBER } = require('../config/env');
const whatsappService = require('../services/messaging/whatsappService');
const orderStore = require('../services/orderStore');
const verificationStore = require('../services/verificationStore');
const userStateStore = require('../services/userStateStore');
const visionService = require('../services/visionService');

const messageBuffer = new Map(); // Buffer para debounce
const paymentReminders = new Map(); // Buffer para recordatorios de pago

// URLs de Videos (Desde README.md)
const WELCOME_VIDEO_URL = 'https://firebasestorage.googleapis.com/v0/b/cocina-casera-bca8d.firebasestorage.app/o/WhatsApp%20Video%202025-12-07%20at%2011.54.43%20AM.mp4?alt=media&token=2c1c14a6-29ed-4a63-8f11-23a8e799ff64';
const TROUBLESHOOT_VIDEO = 'https://firebasestorage.googleapis.com/v0/b/cocina-casera-bca8d.firebasestorage.app/o/Video%20de%20WhatsApp%202025-12-05%20a%20las%2018.38.44_4e84a04c.mp4?alt=media&token=519ad2fd-579c-4dd4-a7d3-50e305d5fdd3';
const DUPLICATE_VIDEO = 'https://firebasestorage.googleapis.com/v0/b/cocina-casera-bca8d.firebasestorage.app/o/WhatsApp%20Video%202025-12-04%20at%202.30.48%20PM.mp4?alt=media&token=d9aa8828-6bb4-431b-9470-4c90f1cc9071';
const SUPPORT_VIDEO = 'https://firebasestorage.googleapis.com/v0/b/cocina-casera-bca8d.firebasestorage.app/o/WhatsApp%20Video%202025-11-13%20at%2010.53.09%20AM.mp4?alt=media&token=8660f096-57d2-4b14-8123-62d586195ba9';

// Función auxiliar para generar enlace seguro con caducidad
const getSecureLink = () => {
    const timestamp = Date.now();
    return `https://cocina-casera.web.app/?auth=wa_verified_secure_2025&t=${timestamp}`;
};

// Mensaje común de bienvenida/caption (Ahora es una función para inyectar el link dinámico)
const getWelcomeCaption = () => `*¡Buen día, veci! 😊*
¿Qué deseas hoy?

Haz tu pedido aquí 👇🏻
🌐 ${getSecureLink()}

*⏰ Horarios de atención:*
Desayuno: 7:00 a. m. – 11:00 a. m.
Almuerzo: 11:00 a. m. – 3:55 p. m.

Gracias por tu apoyo 💛
*Cocina Casera — siempre contigo.*

⠀`;

// Helper para iniciar el bucle de recordatorios
const startPaymentReminderLoop = (from) => {
    if (paymentReminders.has(from)) {
        clearInterval(paymentReminders.get(from));
        clearTimeout(paymentReminders.get(from)); // Por si era un timeout de espera
    }

    console.log(`⏳ Starting payment reminder loop for ${from}`);
    const intervalId = setInterval(async () => {
        const currentState = userStateStore.getUserState(from);
        // Verificar si sigue pendiente y NO se ha recibido el pago
        if (currentState && currentState.pendingPayment && !currentState.paymentReceived) {
            console.log(`⏰ Sending payment reminder to ${from}`);
            await whatsappService.sendMessage(from, `*¿Olvidaste tu comprobante?* 📸

Veci, recuerda enviarnos la foto del pago para empezar a preparar tu pedido. 💛`);
        } else {
            console.log(`✅ Payment reminder loop stopped for ${from}`);
            clearInterval(intervalId);
            paymentReminders.delete(from);
        }
    }, 60000); // Cada 1 minuto

    paymentReminders.set(from, intervalId);
};

const processMessage = async (from, type, message) => {
    try {
        // 0. Smart Recovery: Check for pending orders
        const pendingOrder = orderStore.getOrder(from);
        if (pendingOrder) {
          console.log(`✅ Found pending order for ${from}. Recovering...`);
          
          // 1. Send the original order text
          await whatsappService.sendMessage(from, pendingOrder.message);
          
          // 2. Send confirmation buttons
          const buttons = [
            { id: 'confirm_order', title: 'Sí, confirmar' },
            { id: 'cancel_order', title: 'Cancelar' }
          ];
          await whatsappService.sendInteractiveButtons(from, 'He recuperado tu pedido. ¿Lo confirmas?', buttons);
          
          // 3. Remove from store
          orderStore.removeOrder(from);
          
          return;
        }

        // 1. Manejo de Mensajes de Texto (Saludos y Pedidos)
        if (type === 'text') {
          const originalText = message.text.body;
          const text = originalText.toLowerCase();
          
          // A. Detección de Pedido Web (Fallback Manual)
          const isOrder = text.includes('quiero hacer mi pedido') || 
                          text.includes('1 almuerzos en total') || 
                          text.includes('1 almuerzo') || 
                          text.includes('total: $') || 
                          text.includes('pedido:') ||
                          text.includes('hola cocina casera');

          if (isOrder) {
             console.log('✅ Detected manual order text from user. Sending confirmation buttons...');
             
             // Detectar método de pago en texto manual también
             const isDigitalPayment = text.includes('nequi') || text.includes('daviplata');
             if (isDigitalPayment) {
                 userStateStore.setUserState(from, { 
                     pendingPayment: true, 
                     paymentMethod: text.includes('nequi') ? 'Nequi' : 'Daviplata'
                 });
             }

             const buttons = [
                { id: 'confirm_order', title: 'Sí, confirmar' },
                { id: 'cancel_order', title: 'Cancelar' }
             ];
             await whatsappService.sendInteractiveButtons(from, '*Confirmar tu pedido veci*😊', buttons);
             
          } else {
              // Check if user is in a "video sent" state to trigger reinforcement flow
              const userState = userStateStore.getUserState(from);
              console.log(`[DEBUG] Checking state for ${from}:`, JSON.stringify(userState));
              
              // Detección de Intención de Espera (Wait Intent)
              const waitPhrases = ['ya voy', 'voy', 'ya casi', 'estoy en eso', 'ya te envio', 'dame un momento', 'espera', 'ya te lo paso', 'un momento'];
              const isWaitIntent = waitPhrases.some(phrase => text.includes(phrase));

              if (userState && userState.pendingPayment && isWaitIntent) {
                  console.log(`⏳ Wait intent detected for ${from}. Pausing reminders.`);
                  
                  // Cancelar recordatorio actual
                  if (paymentReminders.has(from)) {
                      clearInterval(paymentReminders.get(from));
                      paymentReminders.delete(from);
                  }

                  // Mensaje aleatorio de confirmación
                  const waitMessages = [
                      'Perfecto veci, toma tu tiempo 💛 Aquí estaré pendiente del comprobante 📲',
                      'Dale veci, tranquilo 😊 Te espero con el comprobante 💛',
                      'Perfecto, aquí espero 📲💛',
                      'Dale veci, sin afán 💛 Envía el comprobante cuando puedas 📸'
                  ];
                  const randomMessage = waitMessages[Math.floor(Math.random() * waitMessages.length)];
                  await whatsappService.sendMessage(from, randomMessage);

                  // Reprogramar recordatorio para dentro de 30 minutos
                  const reminderId = setTimeout(async () => {
                      const currentState = userStateStore.getUserState(from);
                      if (currentState && currentState.pendingPayment && !currentState.paymentReceived) {
                          console.log(`⏰ Sending delayed payment reminder to ${from}`);
                          await whatsappService.sendMessage(from, `*¿Olvidaste tu comprobante?* 📸\n\nVeci, recuerda enviarnos la foto del pago para empezar a preparar tu pedido. 💛`);
                          // Reiniciar ciclo de 1 minuto si se desea, o dejarlo así.
                          // Por simplicidad, reactivamos el intervalo de 1 minuto
                          startPaymentReminderLoop(from);
                      }
                  }, 30 * 60 * 1000); // 30 minutos
                  
                  paymentReminders.set(from, reminderId); // Guardamos el timeout ID (aunque sea diferente tipo que interval, sirve para limpiar)

                  return; // Salir para no procesar más lógica
              }

              if (userState && userState.hasReceivedVideo && !userState.hasOrdered) {
                  // 7. Flujo de Refuerzo (Re-explicación)
                  console.log(`User ${from} sent text after video but before order. Triggering reinforcement.`);
                  
                  const reinforcementCount = userState.reinforcementCount || 0;

                  if (reinforcementCount === 0) {
                      // NIVEL 1: Video de Apoyo
                      
                      const supportCaption = `*Veci, parece que aún no estás siguiendo la dinámica 😊*
Te explico de nuevo:

*👉 Mira el video que te envié* o este también es otro de apoyo.
*🔗 Haz clic en el link* para hacer tu pedido directamente desde la página.
${getSecureLink()}

Ahí eliges todo rapidito y sin complicarte.
Estoy pendiente 💛

⠀`;
                      await whatsappService.sendVideo(from, SUPPORT_VIDEO, supportCaption);
                      
                      // Actualizar estado incrementando el contador
                      userStateStore.setUserState(from, { ...userState, reinforcementCount: 1 });

                  } else {
                      // NIVEL 2: Menú de Opciones (Segundo intento fallido)
                      
                      const sections = [
                          {
                              title: 'Opciones',
                              rows: [
                                  { id: 'opt_order', title: '🍽️ Hacer Pedido', description: 'Quiero hacer un pedido' },
                                  { id: 'opt_problem', title: '⚠️ Problema Pedido', description: 'No me deja enviar el pedido' },
                                  { id: 'opt_more', title: '🔄 Más Pedidos', description: 'Cómo hago más pedidos' },
                                  { id: 'opt_coverage', title: '🛵 Cobertura', description: '¿Sí llegan a mi dirección?' },
                                  { id: 'opt_human', title: '👤 Ayuda Humana', description: 'Hablar con un asesor' }
                              ]
                          }
                      ];
                      
                      await whatsappService.sendInteractiveList(
                          from, 
                          '*Veo que sigues con inconvenientes*\n*veci 😊*\nElige una de estas opciones para ayudarte:', 
                          'Ver Opciones', 
                          sections
                      );

                      // Limpiar estado para reiniciar el ciclo
                      userStateStore.clearUserState(from);
                  }
                  
              } else {
                  // B. Saludos Normales -> Menú Principal
                  await sendMainMenu(from);
              }
          }
        }

        // 2. Manejo de Respuestas Interactivas (Listas/Botones)
        if (type === 'interactive') {
          const interactive = message.interactive;
          
          // Manejo de Listas (Menú Principal)
          if (interactive.type === 'list_reply') {
            const listId = interactive.list_reply.id;
            await handleMenuSelection(from, listId);
          }
          
          // Manejo de Botones (Confirmación de Pedido)
          if (interactive.type === 'button_reply') {
            const buttonId = interactive.button_reply.id;
            
            if (buttonId === 'confirm_order') {
                await whatsappService.sendMessage(from, `👋 ¡Hola veci!
Tu pedido hecho en la página *ya fue recibido* y está en preparación. 🍽️🔥

Pronto uno de nuestros domiciliarios te enviará un mensaje apenas salga.

📲 Si vas a pagar por transferencia, envía la captura del comprobante *solo por este chat*.

¡Gracias por pedir en Cocina Casera! 💛

⠀`);
                
                // Programar recordatorio de pago si es Nequi/Daviplata
                const userState = userStateStore.getUserState(from);
                if (userState && userState.pendingPayment) {
                    startPaymentReminderLoop(from);
                }

            } else if (buttonId === 'cancel_order') {
                const cancelButtons = [
                    { id: 'cancel_mistake', title: 'Me equivoqué' },
                    { id: 'cancel_wont', title: 'Ya no quiero' },
                    { id: 'cancel_other', title: 'Otra razón' }
                ];
                await whatsappService.sendInteractiveButtons(from, '*Pedido cancelado.*\nPuedes pedir de nuevo 😊\n¿Por qué lo cancelaste?', cancelButtons);
            } else {
                // Respuestas a motivos de cancelación
                await whatsappService.sendMessage(from, 'Entendido. Gracias por avisarnos. ¡Esperamos verte pronto!');
            }
          }
        }

        // 3. Manejo de Imágenes (Comprobantes de Pago)
        if (type === 'image') {
            const userState = userStateStore.getUserState(from);
            
            // Check if we are expecting a payment OR if it's a potential method switch (Case 3)
            // We assume if user sends an image after ordering, it's likely a receipt.
            if (userState && (userState.pendingPayment || userState.paymentMethod === 'Efectivo')) {
                console.log(`📸 Payment proof received from ${from}`);
                
                // Marcar como recibido para cancelar el recordatorio
                userStateStore.setUserState(from, { ...userState, paymentReceived: true });
                
                // Detener recordatorios
                if (paymentReminders.has(from)) {
                    clearInterval(paymentReminders.get(from));
                    clearTimeout(paymentReminders.get(from));
                    paymentReminders.delete(from);
                }

                // Case 3: Cambio de Método de Pago (Efectivo -> Transferencia)
                let currentMethod = userState.paymentMethod;
                let methodChanged = false;
                if (currentMethod === 'Efectivo') {
                    console.log(`[Payment] Switching method from Efectivo to Transferencia for ${from}`);
                    currentMethod = 'Nequi'; // Default assumption, or detect from vision
                    methodChanged = true;
                }

                // Get Image URL (WhatsApp Cloud API provides an ID, we need to fetch URL or use ID if library supports it)
                // For this mock, we'll use a placeholder URL or the ID itself.
                const imageId = message.image.id;
                // In real app: const imageUrl = await whatsappService.getImageUrl(imageId);
                const imageUrl = `https://graph.facebook.com/v17.0/${imageId}`; 

                // Call Vision Service
                const verificationResult = await visionService.analyzeReceipt(imageUrl, userState.orderTotal || 0);

                if (verificationResult.success) {
                    // ✅ Caso 1: Verificación Exitosa
                    
                    let successMessage = `*¡Comprobante verificado! ✅*\n\nMonto: $${verificationResult.detectedData.amount}\nFecha: ${verificationResult.detectedData.date}\nMétodo: ${verificationResult.detectedData.bank}\n\n¡Muchas gracias, veci! Tu pago ha sido confirmado. 💛`;

                    if (methodChanged) {
                        // Mensaje específico para cambio de método
                        successMessage = `*¡Perfecto! Comprobante recibido y verificado ✅*\n\nHemos actualizado tu pedido:\n• Método de pago: ${verificationResult.detectedData.bank}\n• Monto: $${verificationResult.detectedData.amount}\n\n¡Muchas gracias, veci! Tu pago ha sido confirmado. 💛`;
                    }

                    await whatsappService.sendMessage(from, successMessage);

                    // 📢 Notificación al Admin
                    // Enviar FOTO + Caption detallado
                    const adminCaption = `Pago Confirmado ✅\n\nCliente: ${from}\n${userState.orderAddress}\n(${userState.orderInstructions || 'Sin instrucciones'})\nTotal: $${userState.orderTotal}\nMétodo: ${verificationResult.detectedData.bank}`;
                    
                    // Usamos el ID de la imagen que nos envió el usuario para reenviarla
                    // Nota: Para reenviar una imagen recibida, se usa el ID del media.
                    console.log(`[Admin Notification] Forwarding image ${imageId} to admin ${ADMIN_PHONE_NUMBER}`);
                    await whatsappService.sendImage(ADMIN_PHONE_NUMBER, imageId, adminCaption)
                        .catch(async (err) => {
                            console.error('Failed to forward image to admin, sending text only:', err);
                            await whatsappService.sendMessage(ADMIN_PHONE_NUMBER, adminCaption + "\n\n(No se pudo adjuntar la imagen)");
                        });

                } else {
                    // ⚠️ Caso 2: Revisión Manual
                    
                    let userErrorMessage = `*Imagen recibida* 📸\n\nEstamos revisando tu comprobante.\n\n⚠️ *Nota:* ${verificationResult.reason === 'amount_mismatch' ? `El monto del comprobante ($${verificationResult.detectedData.amount}) no coincide con el total del pedido ($${userState.orderTotal})` : 'No se detectó la fecha'}.\n\nNuestro equipo lo revisará y te confirmaremos pronto. 💛`;

                    await whatsappService.sendMessage(from, userErrorMessage);

                    // 📢 Notificación al Admin (Alerta)
                    const adminAlertCaption = `⚠️ *Revisión Manual Requerida*\n\nMotivo: ${verificationResult.reason === 'amount_mismatch' ? `Monto diferente ($${verificationResult.detectedData.amount} vs $${userState.orderTotal})` : 'Fecha incorrecta'}\nCliente: ${from}\nMétodo detectado: ${verificationResult.detectedData.bank} (Esperado: ${userState.paymentMethod || 'Nequi'})`;
                    
                    console.log(`[Admin Notification] Forwarding alert image ${imageId} to admin ${ADMIN_PHONE_NUMBER}`);
                    await whatsappService.sendImage(ADMIN_PHONE_NUMBER, imageId, adminAlertCaption)
                        .catch(async (err) => {
                            console.error('Failed to forward image to admin (alert), sending text only:', err);
                            await whatsappService.sendMessage(ADMIN_PHONE_NUMBER, adminAlertCaption + "\n\n(No se pudo adjuntar la imagen)");
                        });
                }
            }
        }
    } catch (error) {
        console.error('Error processing message:', error);
    }
};

const verifyWebhook = async (request, reply) => {
  const mode = request.query['hub.mode'];
  const token = request.query['hub.verify_token'];
  const challenge = request.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('WEBHOOK_VERIFIED');
      return reply.code(200).send(challenge);
    } else {
      return reply.code(403).send('Forbidden');
    }
  }
  return reply.code(400).send('Bad Request');
};

const handleIncomingMessage = async (request, reply) => {
  const body = request.body;

  // Responder inmediatamente a Meta para evitar reintentos
  reply.code(200).send('EVENT_RECEIVED');

  if (body.object) {
    if (
      body.entry &&
      body.entry[0].changes &&
      body.entry[0].changes[0] &&
      body.entry[0].changes[0].value.messages &&
      body.entry[0].changes[0].value.messages[0]
    ) {
      const message = body.entry[0].changes[0].value.messages[0];
      const from = message.from;
      const type = message.type;
      const messageId = message.id;

      console.log(`Message from ${from}, type: ${type}`);

      // 1. Feedback Inmediato (Visto + Reloj de Arena)
      try {
          await whatsappService.markAsRead(messageId);
          await whatsappService.sendReaction(from, messageId, '⌛');
      } catch (e) {
          console.error('Error sending feedback:', e);
      }

      // 2. Debounce Logic (10 segundos)
      if (messageBuffer.has(from)) {
          console.log(`Debouncing message from ${from}. Resetting timer.`);
          clearTimeout(messageBuffer.get(from));
      }

      const timeoutId = setTimeout(async () => {
          messageBuffer.delete(from);
          await processMessage(from, type, message);
      }, 10000); // 10 segundos de espera

      messageBuffer.set(from, timeoutId);
    }
  }
};


// Función auxiliar para enviar el menú principal
const sendMainMenu = async (to) => {
    const sections = [
        {
            title: 'Opciones',
            rows: [
                { id: 'opt_order', title: '🍽️ Hacer Pedido', description: 'Quiero hacer un pedido' },
                { id: 'opt_problem', title: '⚠️ Problema Pedido', description: 'No me deja enviar el pedido' },
                { id: 'opt_more', title: '🔄 Más Pedidos', description: 'Cómo hago más pedidos' },
                { id: 'opt_coverage', title: '🛵 Cobertura', description: '¿Sí llegan a mi dirección?' },
                { id: 'opt_human', title: '👤 Ayuda Humana', description: 'Hablar con un asesor' }
            ]
        }
    ];
    
    await whatsappService.sendInteractiveList(to, '*¡Hola! ¿En qué puedo ayudarte hoy?* 😊\nSelecciona una opción:', 'Ver Opciones', sections)
        .catch(async (err) => {
            console.error('Failed to send interactive list, falling back to text:', err);
            await whatsappService.sendMessage(to, '*¡Hola! ¿En qué puedo ayudarte hoy?* 😊\n\n1. 🍽️ Hacer Pedido\n2. ⚠️ Problema Pedido\n3. 🔄 Más Pedidos\n4. 🛵 Cobertura\n5. 👤 Ayuda Humana\n\nResponde con el número de la opción.');
        });
};

// Función auxiliar para manejar la selección del menú
const handleMenuSelection = async (to, listId) => {
    console.log(`[DEBUG] Menu selection for ${to}: ${listId}`);

    // Marcar que el usuario ha recibido un video (para el flujo de refuerzo)
    // Solo para las opciones que envían video
    if (['opt_order', 'opt_problem', 'opt_more', 'opt_coverage'].includes(listId)) {
        console.log(`[DEBUG] Setting state for ${to} (Video Sent)`);
        userStateStore.setUserState(to, { hasReceivedVideo: true, hasOrdered: false, reinforcementCount: 0 });
    } else {
        // Para opciones que no son de video (ej: Ayuda Humana), limpiamos el estado
        // para evitar que un estado antiguo interfiera.
        console.log(`[DEBUG] Clearing state for ${to} (Non-video option)`);
        userStateStore.clearUserState(to);
    }

    switch (listId) {
        case 'opt_order':
            await whatsappService.sendVideo(to, WELCOME_VIDEO_URL, getWelcomeCaption());
            break;
        case 'opt_problem':
            const troubleshootCaption = `¿No te deja enviar tu pedido por WhatsApp? 😊
Mira este video rápido y soluciona el problema en segundos.

Haz tu pedido aquí 👇🏻
🌐 ${getSecureLink()}

⏰ *Horarios de atención:*
Desayuno: 7:00 a. m. – 11:00 a. m.
Almuerzo: 11:00 a. m. – 3:55 p. m.

Cocina Casera — siempre contigo 💛

⠀`;
            await whatsappService.sendVideo(to, TROUBLESHOOT_VIDEO, troubleshootCaption);
            break;
        case 'opt_more':
            const duplicateCaption = `*¡Hola, veci! 👋😊*
Te comparto este video para que veas cómo pedir varios almuerzos o desayunos en un solo envío por WhatsApp, sin salir de la página ni repetir el proceso.

Haz tu pedido aquí 👇
🌐 ${getSecureLink()}

⏰ *Horarios de atención:*
Desayuno: 7:00 a. m. – 11:00 a. m.
Almuerzo: 11:00 a. m. – 3:55 p. m.

Gracias por preferirnos 💛
Cocina Casera — sabor y facilidad en un mismo lugar 🍽️✨

⠀`;
            await whatsappService.sendVideo(to, DUPLICATE_VIDEO, duplicateCaption);
            break;
        case 'opt_coverage':
            await whatsappService.sendMessage(to, `*Para confirmar si llegamos*
*a tu dirección 🛵💛*

Solo debes hacer el pedido desde la página.
Si el sistema te deja confirmar la dirección, significa que sí te podemos atender.`);
            await whatsappService.sendVideo(to, WELCOME_VIDEO_URL, getWelcomeCaption());
            break;
        case 'opt_human':
            await whatsappService.sendContact(to, "Cocina Casera", ADMIN_PHONE_NUMBER);
            await whatsappService.sendMessage(to, `Recuerda que todas las otras opciones sirven y están diseñadas para que puedas resolver cualquier duda. 😊

Recuerda hablar con Cocina Casera solo cuando sea necesario. 💛`);
            break;
        default:
            await whatsappService.sendMessage(to, "Opción no reconocida. Por favor selecciona una opción del menú.");
    }
};

const checkVerificationStatus = async (request, reply) => {
  const { token } = request.query;
  if (!token) {
    return reply.code(400).send({ error: 'Token required' });
  }
  
  // Ensure token exists in store so it can be verified later
  verificationStore.ensureToken(token);
  
  const isVerified = verificationStore.checkToken(token);
  return { verified: isVerified };
};

module.exports = {
  verifyWebhook,
  handleIncomingMessage,
  checkVerificationStatus
};
