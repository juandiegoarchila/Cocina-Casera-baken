require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3001,
  WHATSAPP_TOKEN: process.env.WHATSAPP_TOKEN,
  WHATSAPP_PHONE_ID: process.env.WHATSAPP_PHONE_ID,
  VERIFY_TOKEN: process.env.VERIFY_TOKEN || 'cocinacasera_verify_token',
  ADMIN_PHONE_NUMBER: process.env.ADMIN_PHONE_NUMBER || '573016476916'
};
