const axios = require('axios');
const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID } = require('../../config/env');

const sendMessage = async (to, text) => {
  try {
    console.log(`Attempting to send message to ${to} with token starting: ${WHATSAPP_TOKEN.substring(0, 10)}...`);
    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        text: { body: text },
      },
    });
    console.log('Message sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending message:', error.response ? error.response.data : error.message);
    // Si falla por permisos, intentar loguear más detalles
    if (error.response && error.response.data && error.response.data.error && error.response.data.error.code === 10) {
        console.error('PERMISSION ERROR: Check if the phone number is registered as a test number or if the token has expired.');
    }
  }
};

const sendInteractiveButtons = async (to, bodyText, buttons) => {
  try {
    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: bodyText },
          action: {
            buttons: buttons.map(btn => ({
              type: 'reply',
              reply: {
                id: btn.id,
                title: btn.title
              }
            }))
          }
        }
      },
    });
    console.log('Interactive buttons sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending buttons:', error.response ? error.response.data : error.message);
  }
};

const sendInteractiveList = async (to, headerText, buttonText, sections) => {
  try {
    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'interactive',
        interactive: {
          type: 'list',
          body: { text: headerText },
          action: {
            button: buttonText,
            sections: sections
          }
        }
      },
    });
    console.log('Interactive list sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending list:', error.response ? error.response.data : error.message);
  }
};

const sendVideo = async (to, videoUrl, caption) => {
  try {
    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'video',
        video: {
          link: videoUrl,
          caption: caption
        }
      },
    });
    console.log('Video sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending video:', error.response ? error.response.data : error.message);
  }
};

const sendImage = async (to, imageSource, caption) => {
  try {
    const imageObject = {};
    // Si parece una URL, usamos 'link', si no, asumimos que es un ID de media
    if (imageSource.startsWith('http://') || imageSource.startsWith('https://')) {
        imageObject.link = imageSource;
    } else {
        imageObject.id = imageSource;
    }

    if (caption) {
        imageObject.caption = caption;
    }

    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'image',
        image: imageObject
      },
    });
    console.log('Image sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending image:', error.response ? error.response.data : error.message);
    throw error; // Re-throw para que el handler pueda intentar el fallback
  }
};

const sendContact = async (to, name, phone) => {
  try {
    // Limpiar el número para usarlo como ID de WhatsApp (solo dígitos)
    const wa_id = phone.replace(/\D/g, '');
    // Formatear para visualización (agregar + si no lo tiene)
    const display_phone = phone.startsWith('+') ? phone : `+${phone}`;

    const response = await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'contacts',
        contacts: [{
          name: { 
            formatted_name: name, 
            first_name: name 
          },
          phones: [{ 
            phone: display_phone, 
            type: "CELL", 
            wa_id: wa_id 
          }]
        }]
      },
    });
    console.log('Contact sent:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error sending contact:', error.response ? error.response.data : error.message);
  }
};

const markAsRead = async (messageId) => {
  try {
    await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      },
    });
  } catch (error) {
    console.error('Error marking message as read:', error.response ? error.response.data : error.message);
  }
};

const sendReaction = async (to, messageId, emoji) => {
  try {
    await axios({
      method: 'POST',
      url: `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`,
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: to,
        type: 'reaction',
        reaction: {
          message_id: messageId,
          emoji: emoji,
        },
      },
    });
  } catch (error) {
    console.error('Error sending reaction:', error.response ? error.response.data : error.message);
  }
};

module.exports = {
  sendMessage,
  sendInteractiveButtons,
  sendInteractiveList,
  sendVideo,
  sendImage,
  sendContact,
  markAsRead,
  sendReaction
};
