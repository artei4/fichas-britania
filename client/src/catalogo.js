// Catálogo de características e itens tirados do livro de Britânia.
// Na ficha, a pessoa pode escolher daqui ou escrever a sua própria.
// tipo: raca (+30), extra (+40), unica (+50), especial (+60), magica (+60), habilidade (sem bônus).
// Regra do Arthur: toda Característica Única fica no catálogo restrito (server/bencaos.js), nunca aqui.

import { VARIACOES } from './variacoes.js';

const c = (id, nome, tipo, categoria, descricao, extra = {}) => ({ id, nome, tipo, categoria, descricao, ...extra });

export const CARACTERISTICAS = [
  // ---------- Gigante ----------
  c('danca-terra', 'Dança da Terra', 'raca', 'Gigante', 'Toda vez que fizer um ataque e acertar, aumenta em +1 o acerto, dano e RD (acumula até metade do seu nível).', { raca: 'gigante' }),
  c('danca-terra-v3', 'Dança da Terra v3', 'raca', 'Gigante', 'Toda vez que acertar um ataque, aumenta em +2 o acerto, dano e RD (acumula até o seu nível).', { raca: 'gigante' }),
  c('danca-terra-v6', 'Dança da Terra v6', 'raca', 'Gigante', 'Toda vez que acertar um ataque, aumenta em +4 o acerto, dano, RD e defesa (acumula até seu nível + bônus de Carisma).', { raca: 'gigante' }),
  c('pele-ferro', 'Pele de Ferro', 'raca', 'Gigante', '5 de RD base e soma o nível na RD a cada nível. Ação bônus (4 PE): Metal Pesado, dobra a RD e o bônus de Fortitude (1 PE por turno para manter) e soma o nível em Fortitude. Soma For na CA junto com Con (no lugar de Des) e For na RD.', { raca: 'gigante' }),
  c('afinidade-com-terra', 'Afinidade com a Terra', 'raca', 'Gigante', 'Reduz metade do seu nível no custo de uma magia que use o elemento Terra.', { raca: 'gigante' }),
  // ---------- Humano ----------
  c('treino-focado', 'Treino Focado', 'raca', 'Humano', 'Escolha Mana ou Resistência. Mana: soma de novo o PE da classe; no nível 6 soma o PE por nível dobrado e ganha +4 em Feitiçaria e na CD das magias. Resistência: soma a vida base de novo; no nível 6 soma metade do que ganharia por nível e +4 em todos os testes de resistência.', { raca: 'humano', escolhas: [
    { id: 'mana', nome: 'Mana', descricao: 'Soma de novo o PE da sua classe. No nível 6 passa a somar o PE da classe dobrado e ganha +4 em Feitiçaria e na CD das magias.' },
    { id: 'resistencia', nome: 'Resistência', descricao: 'Soma a vida base de novo. No nível 6 soma também metade da vida que ganharia por nível (em cada nível) e +4 em todos os testes de resistência (Fortitude, Reflexo e Vontade).' },
  ] }),
  c('linhagem-rara', 'Linhagem Rara', 'raca', 'Humano', 'Pode rolar até 3 vezes 1d20: 1 ou 2 dá acesso à Sub-Raça Homem Fera; 19 ou 20 à Sub-Raça Druida. Com os dois resultados vira uma variação única, com uma característica base de cada e Resistência a todas as Afinidades.', { raca: 'humano' }),
  c('mente-disciplinada-v10', 'Mente Disciplinada v10', 'raca', 'Humano', 'Recebe o segundo Treino Focado que não recebeu no início e +3 na CD.', { raca: 'humano' }),
  c('flexibilidade-sobre-humana', 'Flexibilidade Sobre-Humana', 'raca', 'Humano (Homem Fera)', 'Soma o nível em testes de Reflexo e Atletismo e recebe +2 em Destreza.', { raca: 'humano' }),
  c('faro-agucado', 'Faro Aguçado', 'raca', 'Humano (Homem Fera)', 'Ação livre: detecta qualquer cheiro já sentido mais de uma vez numa área de 10× o seu alcance físico (um cheiro por vez); fora dela, descobre a última localização dentro da área.', { raca: 'humano' }),
  c('garras-selvagens', 'Garras Selvagens', 'raca', 'Humano (Homem Fera)', 'Garras de 1d10 + mod. Des de dano cortante; o dado sobe 1 a cada 2 níveis. +0,5 m de alcance físico.', { raca: 'humano' }),
  // ---------- Espírito ----------
  c('equilibrio', 'Equilíbrio', 'raca', 'Espírito', '+2 em todos os atributos, ou +4 em dois deles.', { raca: 'espirito' }),
  c('afinidade-espiritual', 'Afinidade Espiritual', 'raca', 'Espírito', 'Afinidade com o elemento do seu espírito: magias dessa afinidade custam metade (arredondado para cima).', { raca: 'espirito' }),
  c('conexao-espiritual-v8', 'Conexão Espiritual v8', 'raca', 'Espírito', 'Duas magias têm o limite de gasto de PE e os efeitos aumentados. Escolha uma afinidade para ter resistência: soma Sab/Int + nível na RD contra ela.', { raca: 'espirito' }),
  // ---------- Dragônico ----------
  c('bafos', 'Bafos', 'raca', 'Dragônico', 'Capacidade de soltar bafos sem precisar de afinidade. Começa com 1 bafo elemental (Fogo, Gelo, Raio, Vento, Água) e aprende outro a cada 3 níveis (1, 4, 7, 10...). Usos até o descanso curto: 1 + o maior mod. entre Sab e Int. Cada bafo fica na aba Magias (não ocupa slot, mas soma no Nível de Magia). Dano 1d12 + Sab/Int + efeito do elemento. A cada 2 níveis o bafo recebe uma melhora.', { raca: 'dragonico' }),
  c('formas', 'Formas', 'raca', 'Dragônico', 'Humanoide: RD = metade do nível, voo 9 m, metade dos bafos, −40% nos dados dos bafos, mistura bafos e magias, soma metade do nível em Feitiçaria. Bestial: RD = nível, 18 m de deslocamento, +40% nos dados dos bafos, metade do nível em Fortitude e Luta, Xd6 de vida temporária (X = mod. Con) e Garras de Dragão de Xd10 + nível (X = mod. For ou Con); mais fácil de acertar e precisa de teste de Feitiçaria para magias.', { raca: 'dragonico' }),
  // ---------- Dragônico: Mesclado (Maré Dracônica) ----------
  c("sintonizacao-hibrida", "Sintonização Híbrida e Troca de Eixo", 'raca', 'Dragônico: Mesclado (Maré Dracônica)', "Habilidade de Classe Base da variação. O Dracônico define o limite de usos de seus Bafos (que escalonam por nível e recuperam em descansos curtos) pelo modificador do atributo ligado ao seu eixo híbrido dominante — mantendo o maior atributo mental (Sabedoria ou Inteligência) ou trocando para um atributo físico como Constituição ou Força, conforme sua postura de combate. Além disso, pode encadear um uso de Bafo (1d12 + Sab/Int + efeito do elemento) à execução de uma Magia Derivada ou ação híbrida que compartilhe uma Afinidade permitida (fora de Luz, Trevas e Natureza), ajustando o encaixe conforme o Nível de Custo da Magia (2 PE por nível de custo). Desenvolvimento: O personagem unifica a leitura do próprio corpo e da energia dracônica, deixando de tratar golpes físicos e conjurações como compartimentos isolados. Ao alternar entre ações, sulcos da afinidade ativa pulsam discretamente nas escamas ao longo dos braços, ombros e esterno.", { raca: 'dragonico', classe: 'mesclado', deClasse: false, baseClasse: true }),
  c("pulso-duplo-custo", "Pulso Duplo de Custo", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao conjurar uma Magia Derivada em conjunto com um Bafo, o personagem sincroniza a projeção dentro de seu Nível de Custo atual (2 PE por nível de custo). Se empregar mais de um tipo de Ação ou assumir uma restrição para elevar o Custo além do teto comum, a combinação ganha intensidade proporcional ao esforço adicional. Desenvolvimento: O ritmo respiratório do Dracônico torna-se cadenciado e preciso mesmo sob pressão intensa. Suas escamas respondem com um breve brilho ou alteração térmica no instante em que a carga da Magia encontra a descarga do Bafo.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("eco-afinidade", "Eco de Afinidade", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao utilizar uma Magia Derivada ou um Bafo de uma Afinidade permitida (Fogo, Raio, Vento, Terra, Gelo ou Água), o personagem retém um resíduo elemental até o fim do seu próximo turno, permitindo que a ação híbrida ou ataque seguinte se beneficie da mesma assinatura elemental sem exigir nova preparação completa. Desenvolvimento: A presença elemental do personagem ganha persistência e fluidez; uma leve brisa, calor residual, estática ou umidade acompanha sua guarda entre um movimento e outro.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("refino-slot-mesclado", "Refino de Slot Mesclado", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao alcançar um nível par e receber um novo slot de Magia Derivada — ou ao sacrificá-lo para elevar o Custo de uma Magia já conhecida em direção ao seu Custo Máximo atual —, o personagem pode moldar o efeito da Magia para interagir diretamente com o Bafo (ajustar alcance, foco ou sustentação durante ações mistas), respeitando o teto de Custo Máximo − 1 para magias novas criadas por slot novo. Desenvolvimento: O Dracônico desenvolve maior introspecção e rigor técnico sobre como sua vontade molda a energia. Traços mais definidos da linhagem surgem no pescoço e nos antebraços.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("sobrecarga-sopro", "Sobrecarga de Sopro em Cadeia", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Uma vez por descanso curto (ou dentro do limite de usos do Bafo definido pelo atributo escolhido), o personagem pode gastar um uso extra do Bafo durante uma sequência híbrida que reúna ataque/ação física e Magia Derivada, ampliando a pressão da combinação sem abrir uma ação totalmente isolada. Desenvolvimento: Postura mais audaciosa e resoluta diante do perigo; nos momentos de maior exigência, olhos e cristas reagem com vigor à afinidade canalizada.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("brasa-fagulha", "Brasa e Fagulha Encadeada (Fogo e Raio)", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Quando combina um Bafo de Fogo ou Raio com uma Magia Derivada dessas afinidades, pode focar o efeito de Queimado (magias de Fogo) ou o teste de Fortitude contra Paralisado e o +1d4 de dano elétrico (magias de Raio) no mesmo alvo atingido pelo sopro, reforçando a pressão contínua (1d4 por turno do Bafo de Fogo) ou a penalidade de Atordoado (−2 em todos os testes até novo ataque seu, no Bafo de Raio). Quem pegar uma das três elementais (Brasa e Fagulha, Torrente e Vendaval, Gelo e Rocha) só pode pegar as outras após o nível 8. Desenvolvimento: Temperamento mais incisivo e elétrico; pequenas descargas estáticas ou ondas de calor emanam das pontas dos dedos e das escamas antes dos golpes.", { raca: 'dragonico', classe: 'mesclado', deClasse: true, grupo: 'mare-elemental' }),
  c("torrente-vendaval", "Torrente e Vendaval Híbrido (Água e Vento)", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao integrar um Bafo de Água (jato d’água que destrói a proteção do oponente e soma +1d6 de dano) ou de Vento (ignora RD igual a Nível + Bônus de Sab/Int) a uma Magia Derivada ou ação híbrida, amplia o controle de espaço e penetração: em magias de Vento, o alcance aumentado pela metade e o dano de 1d6 + Mod. Int/Sab nos alvos subjacentes (até metade do Nível) abrem linhas de ação para o golpe ou sopro seguinte. Quem pegar uma das três elementais só pode pegar as outras após o nível 8. Desenvolvimento: Maior leveza de deslocamento e fluidez tática, movendo-se como correnteza ou rajada contida, com pressão atmosférica ou frescor ao redor da silhueta.", { raca: 'dragonico', classe: 'mesclado', deClasse: true, grupo: 'mare-elemental' }),
  c("gelo-rocha", "Gelo e Rocha em Contraponto (Gelo e Terra)", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Em sequências híbridas com Gelo ou Terra, coordena controle de movimento e redução de resistência: ao usar uma Magia de Terra (custa 1 PE a menos e nega RD igual à metade do maior Bônus Mental se Totalmente Mágica, ou o Bônus completo se Parcialmente Mágica) junto a um Bafo de Gelo (teste de Fortitude ao se mover após ser acertado; falha reduz à metade alcance e deslocamento), prende o ritmo do alvo enquanto o próprio corpo ganha firmeza e estabilidade. Quem pegar uma das três elementais só pode pegar as outras após o nível 8. Desenvolvimento: Maior solidez emocional e calma sob pressão; escamas mais espessas e frias surgem em pontos de ancoragem como calcanhares, ombros e costelas.", { raca: 'dragonico', classe: 'mesclado', deClasse: true, grupo: 'mare-elemental' }),
  c("canalizacao-restricao", "Canalização por Restrição Deliberada", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao impor uma restrição consciente à execução de uma Magia Derivada ou de um Bafo — limitar o alvo, exigir postura estática ou restringir a área — e elevá-la além do Custo Máximo atual (2 PE por nível de custo), o personagem pode transferir parte dessa tensão controlada para o próximo ataque ou ação híbrida do mesmo turno. Desenvolvimento: O autocontrole se aprofunda: transforma contenção e disciplina em vantagem tática, com expressão serena mesmo concentrando grande energia.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("transicao-passo-sopro", "Transição de Passo e Sopro", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ao realizar um deslocamento ou manobra física em conjunto com um Bafo ou Magia Derivada de afinidade permitida, o personagem ignora os efeitos de Terrenos Difíceis ou Obstáculos que comprometam a precisão da projeção, mantendo a trajetória escolhida e o ponto de impacto do sopro ou da magia. Desenvolvimento: Coordenação motora e espacial apurada; passos mais silenciosos e calculados, com ajustes sutis na cauda, postura e respiração.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("ressonancia-custo", "Ressonância de Custo Compartilhado", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Quando usa uma Magia Derivada cujo Custo (2 PE por nível) está alinhado à sua faixa atual de poder e a combina com um Bafo, reduz a perda de ritmo entre a ação mágica e a ação física/híbrida seguinte, facilitando encadear efeitos sem que uma ação anule o embalo da outra. Desenvolvimento: Percepção mais nítida do próprio fluxo de PE e fôlego; a ressonância elemental ao redor do corpo oscila de forma harmônica.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("quebra-guarda-fluxo", "Quebra de Guarda pelo Fluxo", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Quando um Bafo ou Magia de afinidade permitida atinge um alvo — destruindo proteções com Água, perfurando defesas com Vento (Nível + Bônus de Sab/Int de RD ignorada) ou impondo penalidades/condições —, o personagem obtém Vantagem para encadear o golpe ou magia seguinte da sequência híbrida contra o mesmo oponente. Desenvolvimento: Instinto aguçado para brechas de postura e equilíbrio; olhar mais focado e predador nas trocas próximas.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  c("apoteose-mare", "Apoteose da Maré Dracônica", 'habilidade', 'Dragônico: Mesclado (Maré Dracônica)', "Ápice da integração entre linhagem, afinidades permitidas (exceto Luz, Trevas e Natureza), Bafos (recuperáveis em descansos curtos conforme o limite de usos do atributo) e Magias Derivadas (2 PE por nível de custo, regras de Custo Máximo e níveis pares): executa sequências híbridas complexas com máxima fluidez. Passa a poder combinar os efeitos de seus Bafos e suas Afinidades que não sejam opostos, sem limite de quantos possa combinar. Desenvolvimento: Escamas com brilho e textura das suas afinidades, respiração soberana e uma presença que une vigor físico, domínio de sopro e maestria mágica.", { raca: 'dragonico', classe: 'mesclado', deClasse: true }),
  // ---------- Fada ----------
  c('ler-mentes', 'Ler Mentes', 'raca', 'Fada', 'Lê a mente das pessoas: vantagem e +2 em testes de Intuição e Percepção.', { raca: 'fada' }),
  c('afinidade-para-magia', 'Afinidade para Magia', 'raca', 'Fada', 'Soma Sab/Int no PE máximo. A partir do nível 6 ganha duas magias por nível par e +2 PE por nível além da classe.', { raca: 'fada' }),
  c('conexao-natureza-v6', 'Conexão com a Natureza v6', 'raca', 'Fada', 'Em florestas e pântanos ganha uma ação bônus extra por turno, e magias da Afinidade da Natureza custam 1 PE a menos.', { raca: 'fada' }),
  c('santa-floresta-v6', 'Santa da Floresta v6', 'raca', 'Fada', '+2 em Sabedoria. Magias da Natureza custam 1 PE a menos. Vira mestre em Intuição e Percepção e fala com plantas, árvores e animais pequenos em florestas, pântanos e campos de flores. Pré-requisito: Irmã do Rei/Herdeiro do Clã das Fadas.', { raca: 'fada', requisito: true }),
  // ---------- Deusa ----------
  c('arca', 'Arca', 'raca', 'Deusa', 'Cura um número de pessoas igual ao bônus de Sab/Int em 2d8 + nível + Sab/Int (o dobro em dano contra seres das trevas). O dado sobe 1 a cada 2 níveis, até 6d8. Custa 2 PE por alvo.', { raca: 'deusa' }),
  c('adorado-divindade', 'Adorado pela Divindade', 'raca', 'Deusa', 'Treino em 2 perícias adicionais, voo de 16 m com as asas e −1 no custo das magias (a redução sobe 1 a cada 5 níveis).', { raca: 'deusa' }),
  c('guerreiro-luz-v8', 'Guerreiro da Luz v8', 'raca', 'Deusa', 'Recebe Afinidade Mágica Superior da Luz, soma de novo os status de raça (PV e PE) e usa a Arca como ação livre.', { raca: 'deusa' }),
  c('guerreiro-arcano', 'Guerreiro Arcano', 'raca', 'Deusa (Mesclado)', 'Dados de dano de Luz ganham vantagem contra criaturas das trevas. Cada crítico aumenta os dados em +2 contra trevas e +1 contra pessoas normais. A margem de crítico diminui em metade do nível e, a cada dois golpes acertados, o multiplicador aumenta em 1 (até o nível).', { raca: 'deusa', classe: 'mesclado' }),
  c('corpo-divino', 'Corpo Divino', 'habilidade', 'Deusa: Guerreiro Arcano', 'Passivo. +2 em testes de Constituição e troca de arma com ação bônus ou de movimento.', { raca: 'deusa', deClasse: true }),
  c('agilidade-divina', 'Agilidade Divina', 'habilidade', 'Deusa: Guerreiro Arcano', 'Passivo. +3 em testes de Destreza e vantagem no acerto com armas de Destreza em ataques totalmente físicos. Não combina com Corpo Divino.', { raca: 'deusa', deClasse: true }),
  c('lamina-alvorada', 'Lâmina da Alvorada', 'habilidade', 'Deusa: Guerreiro Arcano', '2 PE. Aplica os efeitos da Afinidade da Luz nos ataques com a sua arma, mesmo sem Magias Derivadas.', { raca: 'deusa', deClasse: true }),
  c('usuario-luz', 'Usuário da Luz', 'habilidade', 'Deusa: Guerreiro Arcano', 'Passivo. +2 nos testes de magias da Luz e pode rolar Feitiçaria com vantagem uma vez por combate.', { raca: 'deusa', deClasse: true }),
  c('barreira-celestial', 'Barreira Celestial', 'habilidade', 'Deusa: Guerreiro Arcano', 'Pré-requisito: Usuário da Luz e Nv4. Ao usar Arc/Omega Arc pode criar uma barreira que reduz o dano igual à média do dano da Arc. 3 PE por turno (ação bônus) para manter.', { raca: 'deusa', deClasse: true, nivelMin: 4 }),
  c('asas-ascensao', 'Asas da Ascensão', 'habilidade', 'Deusa: Guerreiro Arcano', 'Pré-requisito: 20 de Constituição e Nv4. +4 m de deslocamento e ataques com as asas (ação comum, totalmente físicos) de Xd10 + nível, X = metade do mod. Con (para cima).', { raca: 'deusa', deClasse: true, nivelMin: 4 }),
  c('aventureiro-ceus', 'Aventureiro dos Céus', 'habilidade', 'Deusa: Guerreiro Arcano', 'Pré-requisito: Agilidade Divina, 20 de Destreza e Nv4. +4 em testes de Destreza, +1 dado de dano voando (+2 em ataques totalmente físicos) e deslocamento igual ao mod. de Destreza em metros.', { raca: 'deusa', deClasse: true, nivelMin: 4 }),
  c('arcano-batalha', 'Arcano para Batalha', 'habilidade', 'Deusa: Guerreiro Arcano', 'Pré-requisito: Corpo Divino, Usuário da Luz e Nv5. Combina a Arc com magias (2 PE, só efeitos) ou com ataques de arma (custo da Arc, efeitos e metade dos dados).', { raca: 'deusa', deClasse: true, nivelMin: 5 }),
  c('vontade-inabalavel', 'Vontade Inabalável', 'habilidade', 'Deusa: Guerreiro Arcano', 'Pré-requisito: Arcano para Batalha. 3 PE: contra efeitos mentais ou de medo, rola Vontade + nível com vantagem. Passivo: +2 em Vontade.', { raca: 'deusa', deClasse: true }),
  c('julgamento-celestial', 'Julgamento Celestial', 'habilidade', 'Deusa: Guerreiro Arcano', '5 PE. Pré-requisito: Lâmina da Alvorada e Arcano para Batalha. Rajada de luz de 6d12 + mod. Sab/Int em todos numa linha reta dentro do seu alcance mágico. Você fica Confuso, e a CD para sair é maior quanto mais impura for a alma afetada.', { raca: 'deusa', deClasse: true }),
  c('convergencia-divina', 'Convergência Divina', 'habilidade', 'Deusa: Guerreiro Arcano', '8 PE. Pré-requisito: Asas da Ascensão e Julgamento Celestial. Aumenta CA e dano da arma de luz e bane inimigos ao redor.', { raca: 'deusa', deClasse: true }),
  c('aura-purificacao', 'Aura de Purificação', 'habilidade', 'Deusa: Guerreiro Arcano', '6 PE. Pré-requisito: Barreira Celestial e Vontade Inabalável. Reduz a margem de crítico, aumenta o multiplicador e remove penalidades.', { raca: 'deusa', deClasse: true }),
  c('santuario-radiante', 'Santuário Radiante', 'habilidade', 'Deusa: Guerreiro Arcano', '7 PE. Pré-requisito: Aura de Purificação. Domínio de luz que impede a entrada de criaturas das trevas.', { raca: 'deusa', deClasse: true }),
  c('ira-sagrada', 'Ira Sagrada', 'habilidade', 'Deusa: Guerreiro Arcano', '8 PE. Pré-requisito: Julgamento Celestial/Afinidade da Luz Superior. Projéteis sagrados que cegam e causam dano massivo.', { raca: 'deusa', deClasse: true }),
  c('bencao-luz-eterna', 'Bênção da Luz Eterna', 'habilidade', 'Deusa: Guerreiro Arcano', '10 PE. Pré-requisito: Convergência Divina. Habilidade de classe (não é uma Bênção de verdade). Aumenta muito a CA, reduz a margem de crítico e dá um grande bônus de dano de luz às armas.', { raca: 'deusa', deClasse: true, requisitoEmRevisao: ['convergencia-divina'] }),
  c('avatar-celestial', 'Avatar Celestial', 'habilidade', 'Deusa: Guerreiro Arcano', '12 PE. Pré-requisito: Bênção da Luz Eterna. Forma divina suprema temporária: aumenta todos os atributos e dá imunidade a maldições.', { raca: 'deusa', deClasse: true }),
  c('dominio-sol', 'Domínio Absoluto do Sol', 'habilidade', 'Deusa: Guerreiro Arcano', '14 PE. Pré-requisito: Santuário Radiante e Ira Sagrada. Zona de luz solar que desintegra inimigos fracos e incapacita os fortes.', { raca: 'deusa', deClasse: true }),
  c('julgamento-deusa-suprema', 'Julgamento da Deusa Suprema', 'habilidade', 'Deusa: Guerreiro Arcano', '20 PE. Pré-requisito: Avatar Celestial e Domínio Absoluto do Sol. Apaga permanentemente forças sombrias numa grande área.', { raca: 'deusa', deClasse: true, requisitoEmRevisao: ['avatar-celestial', 'dominio-sol'] }),
  // ---------- Vampiro ----------
  c('sede-sangue', 'Sede de Sangue', 'raca', 'Vampiro', 'Ao se alimentar de um corpo caído recupera Xd12 + nível/2 de vida (X = bônus de Con). 4 PE: vantagem contra um inimigo ferido, com nível no acerto e dano; ao matá-lo recupera 2 + Sab + PE da raça do inimigo. Com alguém caído morrendo, teste de Vontade (CD 10 + nível do oponente + atributo principal) ou ataca a pessoa.', { raca: 'vampiro' }),
  c('filhos-noite', 'Filhos da Noite', 'raca', 'Vampiro', 'À noite: RD igual ao nível, regeneração de 2× nível + Con (ação bônus) e movimento sem ação de movimento. De dia os efeitos se invertem.', { raca: 'vampiro' }),
  c('vampiro-superior-v4', 'Vampiro Superior v4', 'raca', 'Vampiro', 'No nível 4 escolhe Sugar Sangue ou Forma Original (só uma).', { raca: 'vampiro', escolhaAdiciona: true, escolhas: [
    { id: 'sugar-sangue', nome: 'Sugar Sangue', descricao: 'O alvo faz Fortitude contra sua CD; se falhar, você suga Xd10 + nível de vida (X = mod. Con) e ganha o bônus da raça dele até o fim da cena (permanente se sugar o valor máximo). Sacia a Sede de Sangue até o fim do combate.' },
    { id: 'forma-original', nome: 'Forma Original', descricao: 'Ao assumir a forma original: vida temporária = mod. Con × nível, soma Con em Fortitude, Reflexo e Vontade, +12 de CD e +4 de CA e RD.' },
  ] }),
  c('forma-original', 'Forma Original', 'raca', 'Vampiro', 'Opção do Vampiro Superior (no lugar de Sugar Sangue). Ao assumir a forma original: vida temporária = mod. Con × nível, soma Con nos 3 testes de resistência (Fortitude, Reflexo e Vontade), +12 de CD e +4 de CA e RD.', { raca: 'vampiro' }),
  c('sugar-sangue', 'Sugar Sangue', 'raca', 'Vampiro', 'O alvo faz Fortitude contra sua CD; se falhar, suga Xd10 + nível de vida (X = mod. Con) e ganha o bônus da raça dele até o fim da cena (permanente se sugar o valor máximo). Sacia a Sede de Sangue até o fim do combate.', { raca: 'vampiro' }),
  // ---------- Demônio ----------
  c('corpo-demoniaco', 'Corpo Demoníaco', 'raca', 'Demônio Vermelho', '+2 de RD contra ataques físicos e treino em Fortitude. Permanente, sem custo de PE. Recebe a magia Chamas Negras como base.', { raca: 'demonio', subtipo: 'vermelho' }),
  c('instinto-veloz', 'Instinto Veloz', 'raca', 'Demônio Azul', '+2 em testes de Reflexo e treino em Reflexo. Habilidades raciais de movimento podem dar deslocamento extra. Recebe a magia Reflexo Aprimorado como base.', { raca: 'demonio', subtipo: 'azul' }),
  c('vitalidade-demoniaca', 'Vitalidade Demoníaca', 'raca', 'Demônio Verde', 'Uma vez por combate, abaixo da metade dos PV, recupera 2d6 + nível (até o máximo). Escolha 1 teste para sempre rolar com vantagem.', { raca: 'demonio', subtipo: 'verde' }),
  c('precisao-demoniaca', 'Precisão Demoníaca', 'raca', 'Demônio Cinzento', 'Uma vez por turno, +2 no acerto de um ataque, ou converte em vantagem em outro teste. Treino em Vontade. Recebe as magias Neve Negra e Nebula Sombria como base.', { raca: 'demonio', subtipo: 'cinzento' }),
  c('afinidade-abissal', 'Afinidade Abissal', 'raca', 'Demônio Roxo', 'Uma vez por turno, soma o bônus mental ao dano de uma Magia de Raça (em até metade do bônus de magias). +2 na CD das Magias de Raça. Treino em Feitiçaria.', { raca: 'demonio', subtipo: 'roxo' }),
  c('poder-combate', 'Poder de Combate', 'raca', 'Demônio Bronze', 'Uma vez por turno, +2 de dano ao acertar um ataque físico, sem PE. Usa armas pesadas sem penalidade, +2 no acerto com Força e aprende 1 Estilo de Combate Ofensivo a cada 4 níveis.', { raca: 'demonio', subtipo: 'bronze' }),
  c('potencial-demoniaco', 'Potencial Demoníaco', 'raca', 'Demônio Laranja', 'Uma vez por combate, +2 nos testes de um atributo. Ganha 1 treino de perícia extra.', { raca: 'demonio', subtipo: 'laranja' }),
  c('gigantificacao', 'Gigantificação', 'raca', 'Demônio Laranja', '1 vez por descanso longo cresce 3 m, ganhando Xd8 de vida temporária (X = bônus de Con) e alcance e deslocamento proporcionais.', { raca: 'demonio', subtipo: 'laranja' }),
  c('o-branco', 'O Branco', 'raca', 'Demônio Branco', 'Não pode ter mais que 1 Magia Derivada. Essa magia pode ser usada com custo de ação reduzido uma vez por combate.', { raca: 'demonio', subtipo: 'branco' }),
  // Demônios Superiores
  c('vitalidade-superior', 'Vitalidade Superior', 'raca', 'Demônio Vermelho Superior', '+15 PV por nível e uma resistência adicional da linhagem (exceto luz).', { raca: 'demonio', subtipo: 'vermelho', superior: true }),
  c('fortificacao-demoniaca', 'Fortificação Demoníaca', 'raca', 'Demônio Vermelho Superior', 'A cada turno de combate, +2 de RD, até o dobro do nível.', { raca: 'demonio', subtipo: 'vermelho', superior: true }),
  c('presenca-inabalavel', 'Presença Inabalável', 'raca', 'Demônio Vermelho Superior', 'Vantagem ao usar um Estilo de Combate Defensivo e soma metade do nível em Fortitude.', { raca: 'demonio', subtipo: 'vermelho', superior: true }),
  c('velocidade-sobrenatural', 'Velocidade Sobrenatural', 'raca', 'Demônio Azul Superior', '+2 m de deslocamento por nível (limitado pelo bônus de Des). Deslocamento natural de 14 m.', { raca: 'demonio', subtipo: 'azul', superior: true }),
  c('reflexos-superiores', 'Reflexos Superiores', 'raca', 'Demônio Azul Superior', 'Habilidades de reação somam metade do deslocamento.', { raca: 'demonio', subtipo: 'azul', superior: true }),
  c('dominio-movimentacao', 'Domínio da Movimentação', 'raca', 'Demônio Azul Superior', 'Ao se mover por completo ganha +2 m no próximo turno, e 1 ação de movimento extra a cada 3 turnos.', { raca: 'demonio', subtipo: 'azul', superior: true }),
  c('regeneracao-superior', 'Regeneração Superior', 'raca', 'Demônio Verde Superior', 'As curas podem ser usadas por turno como ação bônus, com Xd6 (X = metade do maior mod. mental).', { raca: 'demonio', subtipo: 'verde', superior: true }),
  c('persistencia-demoniaca', 'Persistência Demoníaca', 'raca', 'Demônio Verde Superior', 'Abaixo de 50% da vida a cura aumenta 50% (uma vez por combate) e a perícia escolhida passa a ter dupla vantagem.', { raca: 'demonio', subtipo: 'verde', superior: true }),
  c('recuperacao-vital', 'Recuperação Vital', 'raca', 'Demônio Verde Superior', 'Em descansos longos guarda 40 PV para usar como cura; ao usar, soma o bônus do atributo principal na perícia escolhida até o fim da cena.', { raca: 'demonio', subtipo: 'verde', superior: true }),
  c('maestria-demoniaca', 'Maestria Demoníaca', 'raca', 'Demônio Cinzento Superior', 'Um Estilo de Combate adicional, ou aumenta pela metade o bônus de um que já tenha.', { raca: 'demonio', subtipo: 'cinzento', superior: true }),
  c('adaptacao-combate', 'Adaptação de Combate', 'raca', 'Demônio Cinzento Superior', 'Vantagem ao usar o Estilo de Combate principal.', { raca: 'demonio', subtipo: 'cinzento', superior: true }),
  c('perfeicao-tecnica', 'Perfeição Técnica', 'raca', 'Demônio Cinzento Superior', '+3 no acerto e dano por nível e metade do nível em Vontade e Intimidação. Recebe Revestimento Sombrio.', { raca: 'demonio', subtipo: 'cinzento', superior: true }),
  c('feiticaria-superior', 'Feitiçaria Superior', 'raca', 'Demônio Roxo Superior', 'Soma metade do nível na CD e em Feitiçaria.', { raca: 'demonio', subtipo: 'roxo', superior: true }),
  c('potencia-abissal', 'Potência Abissal', 'raca', 'Demônio Roxo Superior', 'O mod. mental também soma em magias de fortalecimento; em magias só de dano soma o dobro.', { raca: 'demonio', subtipo: 'roxo', superior: true }),
  c('dominio-trevas', 'Domínio das Trevas', 'raca', 'Demônio Roxo Superior', 'Magias das trevas custam 1 PE a menos (sem afetar o poder) e Feitiçaria com vantagem. Recebe a magia Cubo Perfeito no nível 8.', { raca: 'demonio', subtipo: 'roxo', superior: true }),
  c('poder-destrutivo', 'Poder Destrutivo', 'raca', 'Demônio Bronze Superior', 'O bônus de dano ao acertar golpes físicos sobe para +4.', { raca: 'demonio', subtipo: 'bronze', superior: true }),
  c('forca-combate', 'Força de Combate', 'raca', 'Demônio Bronze Superior', 'Vantagem com Estilos Ofensivos e +3 nos bônus deles. Pode segurar o golpe: +1 dado de dano por turno segurado (até o nível).', { raca: 'demonio', subtipo: 'bronze', superior: true }),
  c('impacto-superior', 'Impacto Superior', 'raca', 'Demônio Bronze Superior', 'A cada dois ataques errados, o terceiro acerta automaticamente (até 3 vezes no turno). O +2 de acerto com Força vira +3.', { raca: 'demonio', subtipo: 'bronze', superior: true }),
  c('supremacia-demoniaca', 'Supremacia Demoníaca', 'raca', 'Demônio Laranja Superior', 'Todo nível par, aumenta um dos três níveis de poder em 40 fixo.', { raca: 'demonio', subtipo: 'laranja', superior: true }),
  c('adaptacao-superior', 'Adaptação Superior', 'raca', 'Demônio Laranja Superior', '4 PE como reação: soma o nível nos testes. Soma metade do nível na perícia adicional escolhida.', { raca: 'demonio', subtipo: 'laranja', superior: true }),
  c('titanificacao', 'Titanificação', 'raca', 'Demônio Laranja Superior', '2 vezes por descanso longo cresce 5 m, com Xd12 + nível de vida temporária e X em CA e dano em golpes totalmente físicos. Ganha 2 treinos de perícia extras.', { raca: 'demonio', subtipo: 'laranja', superior: true }),
  c('evolucao-demoniaca', 'Evolução Demoníaca', 'raca', 'Demônio Branco Superior', 'Escolha uma deformação física vantajosa (membros extras, partes animalescas) ou mais poder na Marca e Afinidade das Trevas Superior.', { raca: 'demonio', subtipo: 'branco', superior: true }),
  c('combinacao-cores', 'Combinação de Todas as Cores', 'raca', 'Demônio Branco Superior', 'Escolha uma cor para receber os bônus raciais e as especializações e uma segunda cor só para as especializações; +1 cor a cada 3 níveis.', { raca: 'demonio', subtipo: 'branco', superior: true }),
  c('branco-superior', 'O Branco Superior', 'raca', 'Demônio Branco Superior', 'Abre mão das passivas do Inferior: +10 PE, +12 PV e uma magia com vantagem uma vez por combate.', { raca: 'demonio', subtipo: 'branco', superior: true }),
  // ---------- Afinidades Mágicas (Extras) ----------
  c('afinidade-luz', 'Afinidade da Luz', 'extra', 'Afinidade Mágica', 'Dobro de dano contra criaturas das trevas. 2 PE: imbui outra magia com a Luz, que ganha os benefícios e +3 no acerto.'),
  c('afinidade-trevas', 'Afinidade das Trevas', 'extra', 'Afinidade Mágica', 'Dobro de dano contra criaturas da natureza. 2 PE: imbui outra magia com as Trevas, que ganha os benefícios e +1 dado de dano.', { racaBase: ['demonio'] }),
  c('afinidade-natureza', 'Afinidade da Natureza', 'extra', 'Afinidade Mágica', 'Dobro de dano contra criaturas divinas. 2 PE: imbui outra magia com a Natureza, que ganha os benefícios e +2 de CD.'),
  c('afinidade-fogo', 'Afinidade de Fogo', 'extra', 'Afinidade Mágica', 'Magias dessa afinidade podem causar a condição Queimado.'),
  c('afinidade-raio', 'Afinidade de Raio', 'extra', 'Afinidade Mágica', '+1d4 de dano elétrico e pode causar Paralisado se o alvo falhar em Fortitude contra sua CD.'),
  c('afinidade-vento', 'Afinidade de Vento', 'extra', 'Afinidade Mágica', 'Alcance aumentado pela metade e 1d6 + mod. Int/Sab de dano em alvos próximos ao principal (até metade do nível).'),
  c('afinidade-terra', 'Afinidade da Terra', 'extra', 'Afinidade Mágica', 'Nega RD igual a metade do bônus mental mais forte (totalmente mágicas) ou ao bônus inteiro (parcialmente mágicas). Custam 1 PE a menos.', { racaBase: ['gigante'] }),
  c('afinidade-gelo', 'Afinidade do Gelo', 'extra', 'Afinidade Mágica', 'Magias dessa afinidade podem causar a condição Congelado.'),
  c('resistencia', 'Resistência', 'extra', 'Resistência', 'Contra um tipo de dano: corta o dano pela metade (para baixo) e dobra a RD. Pode ser escolhida mais de uma vez, uma para cada tipo de dano.', { repetivel: true, pedeTipo: 'Tipo de dano' }),
  c('resistencia-superior', 'Resistência Superior', 'extra', 'Resistência', 'Contra um tipo de dano: corta 60% do dano (você leva 40%), dobra a RD e nega o efeito da afinidade daquele tipo. Pode ser escolhida mais de uma vez, uma para cada tipo de dano.', { repetivel: true, pedeTipo: 'Tipo de dano' }),
  // ---------- Características da Magia (Especiais) ----------
  c('tipo-destruicao', 'Tipo Destruição', 'magica', 'Característica da Magia', 'Poder mágico com propriedades destrutivas, como trovão, chama ou uma força sombria.'),
  c('tipo-mudanca', 'Tipo de Mudança', 'magica', 'Característica da Magia', 'Modifica as propriedades da matéria ou da magia (peso, dureza, água em gelo...).'),
  c('tipo-encantamento', 'Tipo Encantamento', 'magica', 'Característica da Magia', 'Imbui coisas com magia (punhos, armas) para fortalecê-las ou dar as propriedades da magia.'),
  c('tipo-oraculo', 'Tipo Oráculo', 'magica', 'Característica da Magia', 'Prevê o tempo ou eventos futuros. A mais rara de todas.'),
  c('tipo-heroi', 'Tipo Herói', 'magica', 'Característica da Magia', 'Protetores do povo: a força aumenta em prol do povo.'),
  // ---------- Habilidades de classe e estilos (sem bônus no Espírito) ----------
  c('mao-leve', 'Mão Leve', 'habilidade', 'Desbravador (Destreza)', 'Roubar sem ser percebido, desarmar armadilhas ou ataque furtivo: soma 2 + metade do nível e pode fazer como ação bônus. Errar um furtivo reduz 1 da defesa; acertar dá +1 (até o nível). Nv4: Estilo Furtivo e RD igual ao nível.', { classe: 'desbravador' }),
  c('olhar-estudador', 'Olhar de um Estudador', 'habilidade', 'Desbravador (Inteligência)', 'Teste de Investigação contra a CD de um objeto revela status e efeitos. Ofício Ferreiro com vantagem para criar/aprimorar equipamentos. Soma Int na CD. Nv4: aprimora equipamentos com Ferreiro e soma o nível em Ferreiro.', { classe: 'desbravador' }),
  c('em-cada-canto', 'Em Cada Canto um Canto', 'habilidade', 'Desbravador (Carisma)', 'Testes de Carisma com vantagem em lugares onde já esteve. 2 PE: soma Carisma em outra perícia. +2 em Enganação e Persuasão (+4 no Nv4, que também aumenta o alcance mágico em 50%).', { classe: 'desbravador' }),
  c('estilo-destruidor', 'Estilo Destruidor', 'habilidade', 'Estilo de Combate', 'Soma o dobro do bônus de Força no dano da arma e nega RD igual ao nível. (Machado, Martelo, Glaive)', { estilo: true }),
  c('estilo-veloz', 'Estilo Veloz', 'habilidade', 'Estilo de Combate', 'Soma metade do nível em Reflexo e pode fazer ataques de oportunidade quando um oponente no alcance erra. (Espadas, Adagas)', { estilo: true }),
  c('estilo-defensivo', 'Estilo Defensivo', 'habilidade', 'Estilo de Combate', 'Dobro de RD contra um tipo de dano físico e usa qualquer escudo ou armadura sem penalidade.', { estilo: true }),
  c('estilo-duplo', 'Estilo Duplo', 'habilidade', 'Estilo de Combate', 'Ataca com duas armas numa ação comum; se o acerto falhar, os dois erram. (Espada, Lança)', { estilo: true }),
  c('estilo-certeiro', 'Estilo Certeiro', 'habilidade', 'Estilo de Combate', 'Alcance da arma aumenta pela metade, soma o nível em Pontaria e metade em Percepção. (Lança, Arco)', { estilo: true }),
  c('estilo-furtivo', 'Estilo Furtivo', 'habilidade', 'Estilo de Combate', 'Dois ataques furtivos por turno, soma o nível neles e ganha bônus de Atenção igual ao bônus de Des. (Adaga, Arco)', { estilo: true }),
  c('estilo-pugilista', 'Estilo Pugilista', 'habilidade', 'Estilo de Combate', 'Socos sobem uma categoria de dano, podem atordoar (Fortitude contra sua CD) e têm crítico ×3. (Punhos, Soco inglês)', { estilo: true }),
  // Evoluções dos estilos (evolui: o estilo que ela substitui; o antigo fica na ficha, mas sem efeito).
  c('estilo-aniquilacao', 'Estilo de Aniquilação', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Destruidor. Triplo do bônus de Força no dano da arma, nega RD igual ao nível e a margem de crítico das armas melhora em 2. Atropelar: o dano que passa da defesa (escudo, armadura, magia defensiva ou cobertura) vai para o adversário. (Machado, Martelo, Glaive)', { estilo: true, evolui: 'estilo-destruidor', requer: ['estilo-destruidor'] }),
  c('estilo-hawks', 'Estilo Hawks', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Certeiro. Triplo do alcance da arma, soma o dobro do nível em Pontaria e o nível inteiro em Percepção. Os ataques ignoram cobertura (parcial ou total) e camuflagem. (Lança, Arco)', { estilo: true, evolui: 'estilo-certeiro', requer: ['estilo-certeiro'] }),
  c('estilo-fantasma', 'Estilo Fantasma', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Furtivo. Três ataques furtivos por turno, com o dobro do nível no dano deles, e bônus de Atenção igual ao dobro do bônus de Des. Ao acertar um furtivo, anda até metade do movimento e fica invisível até o começo do próximo turno. (Adaga, Arco)', { estilo: true, evolui: 'estilo-furtivo', requer: ['estilo-furtivo'] }),
  c('estilo-inquebravel', 'Estilo Inquebrável', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Defensivo. RD ×4 contra um tipo de dano físico e metade do bônus de Con na CA. Usa qualquer escudo ou armadura sem penalidade e ataca com o escudo erguido sem perder acerto. Ao passar o turno, pode entrar na frente de um ataque contra um aliado dentro do seu deslocamento.', { estilo: true, evolui: 'estilo-defensivo', requer: ['estilo-defensivo'] }),
  c('estilo-campeao', 'Estilo Campeão', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Pugilista. Socos sobem 3 categorias de dano e ganham +2 no multiplicador de crítico. O alvo testa Fortitude contra sua CD: se falhar fica Confuso; se passar, fica Atordoado. (Punhos, Soco inglês)', { estilo: true, evolui: 'estilo-pugilista', requer: ['estilo-pugilista'] }),
  c('estilo-ultra-veloz', 'Estilo Ultra-Veloz', 'habilidade', 'Estilo de Combate (evolução)', 'Evolução do Estilo Veloz. Soma o nível em Reflexo e metade do nível na Iniciativa, tem vantagem em ataques de oportunidade e +1 Reação. (Espadas, Adagas)', { estilo: true, evolui: 'estilo-veloz', requer: ['estilo-veloz'] }),
  ...VARIACOES.map(([id, nome, tipo, categoria, descricao, extra]) => c(id, nome, tipo, categoria, descricao, extra)),
];

// Características que toda ficha da raça (e cor/classificação do demônio) já começa tendo.
const BASE_RACA = {
  gigante: ['danca-terra', 'pele-ferro', 'afinidade-com-terra', 'afinidade-terra'],
  humano: ['treino-focado', 'linhagem-rara'],
  espirito: ['equilibrio', 'afinidade-espiritual'],
  dragonico: ['bafos', 'formas'],
  fada: ['ler-mentes', 'afinidade-para-magia'],
  deusa: ['arca', 'adorado-divindade'],
  vampiro: ['sede-sangue', 'filhos-noite'],
  demonio: ['afinidade-trevas'],
};
const BASE_DEMONIO = {
  vermelho: ['corpo-demoniaco'],
  azul: ['instinto-veloz'],
  verde: ['vitalidade-demoniaca'],
  cinzento: ['precisao-demoniaca'],
  roxo: ['afinidade-abissal'],
  bronze: ['poder-combate'],
  laranja: ['potencial-demoniaco', 'gigantificacao'],
  branco: ['o-branco'],
};

export const porId = (id) => CARACTERISTICAS.find((x) => x.id === id);

// Convergência Divina, Avatar Celestial e Domínio Absoluto do Sol estão em revisão pelo grupo (02/01/2027).
// As habilidades que pedem alguma delas mostram este lembrete.
export function lembreteRevisao(x) {
  const nomes = (x?.requisitoEmRevisao || []).map((id) => porId(id)?.nome).filter(Boolean);
  return nomes.length ? (nomes.length > 1 ? `Lembrete: os pré-requisitos ${nomes.join(' e ')} estão em revisão e podem mudar.` : `Lembrete: o pré-requisito ${nomes[0]} está em revisão e pode mudar.`) : '';
}

// Lista de ids das características base para a raça/cor/classificação da ficha.
export function caracteristicasBase(ficha) {
  const ids = [...(BASE_RACA[ficha.raca] || [])];
  if (ficha.raca === 'demonio') {
    const superior = ficha.classificacao === 'superior' || ficha.classificacao === 'supremo';
    // O Branco Superior abre mão das passivas do Inferior.
    if (!(superior && ficha.subtipo === 'branco')) ids.push(...(BASE_DEMONIO[ficha.subtipo] || []));
    if (superior) ids.push(...CARACTERISTICAS.filter((x) => x.superior && x.subtipo === ficha.subtipo).map((x) => x.id));
  }
  // Evoluções da raça (nome com vX): entram sozinhas quando a ficha chega no nível X.
  // As que têm pré-requisito (ex.: Santa da Floresta) continuam sendo escolhidas à mão.
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  ids.push(...CARACTERISTICAS.filter((x) => x.raca === ficha.raca && !x.requisito && !x.classe && !x.deClasse && !x.superior
    && (!x.subtipo || x.subtipo === ficha.subtipo) && Number(x.id.match(/-v(\d+)$/)?.[1]) <= nivel).map((x) => x.id));
  // Escolhas que viram característica (ex.: Vampiro Superior → Sugar Sangue ou Forma Original).
  for (const c of ficha.caracteristicas || []) {
    const x = c.catalogo && porId(c.catalogo);
    if (x?.escolhaAdiciona && c.opcao && ids.includes(x.id) && porId(c.opcao)) ids.push(c.opcao);
  }
  // Habilidade de Classe Base de variações de raça + classe (ex.: Mesclado Dracônico).
  ids.push(...CARACTERISTICAS.filter((x) => x.baseClasse && x.raca === ficha.raca && x.classe === ficha.classe).map((x) => x.id));
  return ids;
}

// Características da ficha com uma escolha ainda em aberto (Treino Focado, Vampiro Superior...).
export function escolhasPendentes(ficha) {
  const lista = ficha.caracteristicas || [];
  return lista.filter((c) => {
    const x = c.catalogo && porId(c.catalogo);
    if (!x?.escolhas || c.opcao) return false;
    // Fichas antigas que já pegaram a opção à mão (ex.: Forma Original) não precisam escolher de novo.
    if (x.escolhaAdiciona && x.escolhas.some((o) => lista.some((y) => y.catalogo === o.id))) return false;
    return true;
  });
}

// Nome começando com "Bênção" sempre conta como Característica Especial (+60), regra do Arthur.
// Exceção: Bênção da Luz Eterna é habilidade de classe do Guerreiro Arcano, não uma Bênção de verdade.
export const ehBencao = (nome) => /^\s*b[eê]n[cç][aã]o\b/i.test(nome || '') && !/luz eterna/i.test(nome || '');

// ---------- Itens do livro ----------
const it = (nome, tipo, dano, alcance, ca, notas, extra = {}) => ({ nome, tipo, dano, alcance, ca, notas, ...extra });
export const ITENS = [
  it('Espada Média', 'arma', '1d10+Mod.Des/For', '+1,5 m', 0, 'Dano cortante.'),
  it('Espada Grande', 'arma', '1d12+Mod.Des/For', '+2 m', 0, 'Dano cortante. Pré-requisito: 16 For; −2 em Reflexo e Deslocamento.'),
  it('Espada Curta', 'arma', '1d8+Mod.Des/For', '+1 m', 0, 'Dano cortante.'),
  it('Adaga Comum', 'arma', '1d6+Mod.Des/For', '+1 m', 0, 'Dano cortante.'),
  it('Adaga Longa', 'arma', '1d8+Mod.Des/For', '+1,5 m', 0, 'Dano cortante.'),
  it('Clava de Madeira', 'arma', '1d10+Mod.For', '+0,5 m em área', 0, 'Dano de impacto. Pré-requisito: 16 For; −2 em Fortitude.'),
  it('Clava de Aço', 'arma', '1d12+Mod.For', '+1 m em área', 0, 'Dano de impacto. Pré-requisito: 18 For; −4 em Fortitude.'),
  it('Lança de Ferro', 'arma', '1d8+Mod.Des', '+2 m', 0, 'Dano perfurante.'),
  it('Lança de Prata', 'arma', '1d10+Mod.Des', '+2,5 m', 0, 'Dano perfurante. Pré-requisito: 18 Des; −6 em Reflexo.'),
  it('Arco', 'arma', '1d8+Mod.For/Des', '+4,5 m', 0, 'Dano perfurante.'),
  it('Machado Leve', 'arma', '1d10+Mod.For', '+1,5 m', 0, 'Dano cortante.'),
  it('Machado Pesado', 'arma', '1d12+Mod.For', '+2 m', 0, 'Dano cortante, nega 2 de RD. Pré-requisito: 16 For e 16 Con; −6 em acerto e deslocamento.'),
  it('Martelo de Aço', 'arma', '1d12+Fortitude', '+3 m', 0, 'Dano de impacto; soma Fortitude no dano no lugar do mod. For. Pré-requisito: 20 For ou Con; perde metade do deslocamento e fica atordoado.'),
  it('Armadura de Couro', 'armadura', '', '', 2, '+2 em RD contra fogo.'),
  it('Peitoral de Ferro', 'armadura', '', '', 3, '+1 em testes de Fortitude.'),
  it('Armadura de Ferro', 'armadura', '', '', 5, '+2 em Fortitude. Pré-requisito: 16 Con; −3 m de deslocamento.'),
  it('Malha de Aço', 'armadura', '', '', 4, '+3 em RD contra dano cortante. Pré-requisito: 14 Con; −2 em Reflexo.'),
  it('Peitoral de Prata', 'armadura', '', '', 4, '+2 na RD contra danos físicos.'),
  it('Armadura de Prata', 'armadura', '', '', 6, '+4 na RD contra danos físicos. Pré-requisito: 18 Con; −3 em Reflexo e −3 m de deslocamento.'),
  it('Revestimento de Couro', 'armadura', '', '', 1, '+1 em Fortitude e +2 em RD contra fogo.'),
  it('Escudo de Madeira', 'escudo', '', '', 1, 'Não pede proficiência. Erguer: ação bônus ou de movimento.', { bonus: [{ alvo: 'rd', valor: 2 }], rdEscudo: 2, pvMax: 50, pedeProf: false, conMin: 0 }),
  it('Escudo de Madeira Reforçada', 'escudo', '', '', 3, 'Pede proficiência (sem ela, não dá para usar magias). Erguer: ação bônus ou de movimento.', { bonus: [{ alvo: 'rd', valor: 4 }], rdEscudo: 4, pvMax: 100, pedeProf: true, conMin: 0 }),
  it('Escudo de Ferro', 'escudo', '', '', 5, 'Pede proficiência (sem ela, não dá para usar magias) e 18 de Con (sem ela, metade do deslocamento e do alcance físico). Erguer: ação bônus ou de movimento.', { bonus: [{ alvo: 'rd', valor: 6 }], rdEscudo: 6, pvMax: 150, pedeProf: true, conMin: 18 }),
  it('Escudo Pesado', 'escudo', '', '', 8, 'Pede proficiência (sem ela, não dá para usar magias) e mais de 20 de Con (sem ela, metade do deslocamento e do alcance físico). Erguer: ação bônus ou de movimento.', { bonus: [{ alvo: 'rd', valor: 10 }], rdEscudo: 10, pvMax: 250, pedeProf: true, conMin: 21 }),
  it('Pedra Mágica Verde (Cura)', 'equipamento', '', '', 0, 'Restaura 20 PV num raio de 0,5 m e pequenas partes do corpo. Uso único.'),
  it('Pedra Mágica Azul (Comunicação)', 'equipamento', '', '', 0, 'Quem estiver num raio de 16 m escuta o que for dito na pedra. Mais pedras somam a distância.'),
  it('Pedra Mágica Roxa (Barreira)', 'equipamento', '', '', 0, 'Barreira de 100 PV num raio de 8 m que impede magias totalmente mágicas dentro dela. Uso único.'),
  it('Bola de Cristal', 'equipamento', '', '', 0, 'Localiza e vê pessoas a grandes distâncias e amplia magias de previsão.'),
  it('Anel da Solidão Eterna', 'equipamento', '', '', 0, 'Enquanto usar o anel: +2 slots de magia (relacionadas ou não à sua inata). Enquanto estiver sozinho, sua Afinidade das Trevas vira Afinidade Superior das Trevas. Na lua cheia, ganha PE temporário igual à metade do seu PE total.', { bonus: [{ alvo: 'slots', valor: 2 }], especial: 'anel-solidao' }),
  it('Pedra de Maldição (Vermelha)', 'equipamento', '', '', 0, 'Cristal que guarda magias antigas, poderes e a vontade de quem os selou. Recitar o mesmo cântico liberta a maldição e muda a personalidade, o poder mágico e até o corpo. Quanto mais antiga e forte, mais difícil de tirar: falhar pode quebrar parte da alma.'),
  it('Cetro Mágico', 'equipamento', '', '', 0, '+3 de CD e dobro do alcance das magias. +4 PE: +1 dado de dano e +5 de CD. Pré-requisito: Mago e 16 Sab.'),
];
export const TIPOS_ITEM = { arma: 'Arma', armadura: 'Armadura', escudo: 'Escudo', equipamento: 'Equipamento', outro: 'Outro' };
