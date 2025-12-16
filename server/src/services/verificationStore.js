const verificationStore = new Map();

// Clean up old tokens every hour
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of verificationStore.entries()) {
    if (now - data.timestamp > 3600000) { // 1 hour
      verificationStore.delete(token);
    }
  }
}, 3600000);

const createToken = (token) => {
  verificationStore.set(token, { verified: false, timestamp: Date.now() });
};

const verifyToken = (token) => {
  if (!verificationStore.has(token)) {
    createToken(token);
  }
  const data = verificationStore.get(token);
  data.verified = true;
  verificationStore.set(token, data);
  return true;
};

const ensureToken = (token) => {
  if (!verificationStore.has(token)) {
    createToken(token);
  }
};

const checkToken = (token) => {
  const data = verificationStore.get(token);
  return data ? data.verified : false;
};

module.exports = {
  createToken,
  verifyToken,
  checkToken,
  ensureToken
};
