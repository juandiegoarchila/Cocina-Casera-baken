// Simple in-memory store for pending orders
// Key: PhoneNumber (normalized), Value: { message, timestamp }

const pendingOrders = new Map();

const saveOrder = (phoneNumber, message) => {
  // Normalize phone: remove non-digits
  const cleanPhone = phoneNumber.replace(/\D/g, '');
  
  pendingOrders.set(cleanPhone, {
    message,
    timestamp: Date.now()
  });
  
  console.log(`📦 Order saved for ${cleanPhone}`);
};

const getOrder = (phoneNumber) => {
  const cleanPhone = phoneNumber.replace(/\D/g, '');
  const order = pendingOrders.get(cleanPhone);
  
  if (!order) return null;
  
  // Check expiration (e.g., 30 minutes)
  const isExpired = (Date.now() - order.timestamp) > 30 * 60 * 1000;
  
  if (isExpired) {
    pendingOrders.delete(cleanPhone);
    return null;
  }
  
  return order;
};

const removeOrder = (phoneNumber) => {
  const cleanPhone = phoneNumber.replace(/\D/g, '');
  pendingOrders.delete(cleanPhone);
  console.log(`🗑️ Order removed for ${cleanPhone}`);
};

module.exports = {
  saveOrder,
  getOrder,
  removeOrder
};
