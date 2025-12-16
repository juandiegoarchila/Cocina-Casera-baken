const whatsappService = require('../services/messaging/whatsappService');
const orderStore = require('../services/orderStore');
const userStateStore = require('../services/userStateStore');

const handleWebOrder = async (request, reply) => {
  let { phoneNumber, message, orderType, paymentMethod, total, address, instructions } = request.body;

  if (!phoneNumber || !message) {
    return reply.code(400).send({ error: 'Missing phoneNumber or message' });
  }

  // Normalize phone number: remove non-digits and add 57 if missing
  phoneNumber = phoneNumber.replace(/\D/g, '');
  if (phoneNumber.length === 10 && phoneNumber.startsWith('3')) {
    phoneNumber = '57' + phoneNumber;
  }

  // Fallback extraction from message text if fields are missing
  if (!total) {
      const totalMatch = message.match(/Total:\s*\$([\d\.]+)/i);
      if (totalMatch) {
          total = totalMatch[1].replace(/\./g, ''); // Remove dots for number parsing
      }
  }

  if (!address || address === 'Dirección no especificada') {
      const addressMatch = message.match(/Dirección:\s*(.+)/i);
      if (addressMatch) {
          address = addressMatch[1].trim();
      }
  }

  if (!instructions) {
      const instructionsMatch = message.match(/Instrucciones de entrega:\s*(.+)/i);
      if (instructionsMatch) {
          instructions = instructionsMatch[1].trim();
      }
  }

  // Detect Payment Method (Nequi/Daviplata)
  const isDigitalPayment = (paymentMethod && ['nequi', 'daviplata'].includes(paymentMethod.toLowerCase())) || 
                           message.toLowerCase().includes('nequi') || 
                           message.toLowerCase().includes('daviplata');

  // Store state for payment verification (Case 1, 2, 3)
  userStateStore.setUserState(phoneNumber, { 
      pendingPayment: isDigitalPayment, 
      paymentMethod: isDigitalPayment ? (paymentMethod || (message.toLowerCase().includes('nequi') ? 'Nequi' : 'Daviplata')) : 'Efectivo',
      orderTotal: total,
      orderAddress: address ? (typeof address === 'string' ? address : address.address) : 'Dirección no especificada',
      orderInstructions: instructions || ''
  });

  if (isDigitalPayment) {
      console.log(`[WebOrder] Digital payment detected for ${phoneNumber}`);
  }

  // 0. Save order to memory (Smart Recovery)
  // This ensures that if the message fails (24h window), the bot can recover it when the user says "Hola"
  orderStore.saveOrder(phoneNumber, message);

  try {
    // 1. Send the order text to the user
    // Esperar un poco entre mensajes para evitar problemas de orden o rate limit
    await whatsappService.sendMessage(phoneNumber, message);
    
    // Pequeña pausa de 500ms
    await new Promise(resolve => setTimeout(resolve, 500));

    // 2. Send confirmation buttons
    // Buttons: "Sí, confirmar" (id: confirm_order), "Cancelar" (id: cancel_order)
    const buttons = [
      { id: 'confirm_order', title: 'Sí, confirmar' },
      { id: 'cancel_order', title: 'Cancelar' }
    ];

    await whatsappService.sendInteractiveButtons(
      phoneNumber, 
      '¿Confirmas tu pedido?', 
      buttons
    );

    // If successful, remove from store (we don't need to recover it)
    orderStore.removeOrder(phoneNumber);

    return reply.code(200).send({ success: true, message: 'Order sent to WhatsApp' });

  } catch (error) {
    console.error('Error handling web order:', error);
    
    // Check for specific WhatsApp API errors regarding the 24h window
    // Usually error code 131030 or 10 (Permission denied)
    const isWindowClosed = 
        (error.response && error.response.data && error.response.data.error && (error.response.data.error.code === 131030 || error.response.data.error.code === 10)) ||
        (error.message && (error.message.includes('131030') || error.message.includes('Permission denied')));

    if (isWindowClosed) {
        console.log('⚠️ 24h Window Closed. Triggering Smart Recovery.');
        return reply.code(403).send({ error: 'Permission denied (24h window closed)', fallback: true });
    }
    
    // Even for other errors, we might want to trigger fallback if we couldn't send
    return reply.code(500).send({ error: 'Internal Server Error', fallback: true });
  }
};

module.exports = {
  handleWebOrder
};
