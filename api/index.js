// Entrada da Vercel: uma função que responde à API (/api/...) e ao WebSocket do Socket.IO (/api/socket.io).
const { server } = require('../server/app');

module.exports = server;
