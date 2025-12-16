const webhookHandler = require('../handlers/webhookHandler');
const webOrderHandler = require('../handlers/webOrderHandler');

async function whatsappRoutes(fastify, options) {
  // Verification endpoint (GET)
  fastify.get('/whatsapp', webhookHandler.verifyWebhook);

  // Message receiving endpoint (POST)
  fastify.post('/whatsapp', webhookHandler.handleIncomingMessage);

  // Web Order endpoint (POST)
  fastify.post('/web-order', webOrderHandler.handleWebOrder);

  // Verification Status (GET)
  fastify.get('/verification-status', webhookHandler.checkVerificationStatus);
}

module.exports = whatsappRoutes;
