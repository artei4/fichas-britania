// Rodando no computador: `npm start` (abre em http://localhost:3000).
const { server } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, () => console.log(`Fichas de Britânia rodando em http://localhost:${PORT}`));
