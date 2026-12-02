// Características com "Bênção" no nome: só o administrador e quem ele autorizar podem ver no catálogo.
// Ficam no servidor para não irem no código do site.
const c = (id, nome, tipo, categoria, descricao, extra = {}) => ({ id, nome, tipo, categoria, descricao, ...extra });

module.exports = [
  c('bencao-luz-eterna', 'Bênção da Luz Eterna', 'especial', 'Deusa: Guerreiro Arcano', '10 PE. Pré-requisito: Convergência Divina. Aumenta muito a CA, reduz a margem de crítico e dá um grande bônus de dano de luz às armas.', { raca: 'deusa', deClasse: true }),
  c('bencao-protecao-espiritos', 'Bênção da Proteção dos Espíritos', 'especial', 'Bênção', 'Ataques parcialmente mágicos são reduzidos em um quarto + nível × 2. Ataques totalmente mágicos são reduzidos pela metade + nível.'),
  c('bencao-arma-viva', 'Bênção da Arma Viva', 'especial', 'Bênção', 'Reduz a mana até 1: tudo o que reduzir soma na vida e metade na defesa. A cada 3 PE reduzidos ganha 1 dado de dano e +4 de acerto. Nv5: +2 de CD e +1 de RD a cada 3 PE reduzidos.'),
];
