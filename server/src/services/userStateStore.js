const userState = new Map();

const setUserState = (userId, state) => {
    userState.set(userId, { ...state, timestamp: Date.now() });
};

const getUserState = (userId) => {
    return userState.get(userId);
};

const clearUserState = (userId) => {
    userState.delete(userId);
};

module.exports = {
    setUserState,
    getUserState,
    clearUserState
};
