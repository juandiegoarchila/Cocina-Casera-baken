const fastify = require('fastify')({ logger: true });
const cors = require('@fastify/cors');
const formbody = require('@fastify/formbody');
const { PORT } = require('./config/env');
const whatsappRoutes = require('./routes/whatsappRoutes');

// Register plugins
fastify.register(cors, { 
  origin: true // Allow all origins for now (development)
});
fastify.register(formbody);

// Register routes
fastify.register(whatsappRoutes, { prefix: '/webhook' });

// Health check
fastify.get('/', async (request, reply) => {
  return { status: 'ok', server: 'Cocina Casera Backend' };
});

// Start server
const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    fastify.log.info(`Server listening on ${fastify.server.address().port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
