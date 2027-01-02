// Efeitos das características que entram nos cálculos da ficha.
// - Passivos: valem sempre que a característica está na ficha (e entram no Nível de Poder).
// - Ativáveis: só valem com "Ativar" ligado; mudam os valores de combate, não o Nível de Poder.
//
// Cada efeito recebe ctx = { nivel, M(attr), valor, opcao, base, nivelPego } e devolve modificadores:
//   pv, pe, ca, rd, cd, atencao, atributos: {for: n}, pericias: {id: n},
//   acerto, dano (fixo), dados (dados de dano extras), notas: [texto]
// `base` (só nos ativáveis) traz os valores já calculados: pvMax, peMax, ca, rd, cd e pericia(id).
// `passivo` (opcional, nos ativáveis) é a parte que vale sempre, mesmo desligado.

const metade = (n) => Math.floor(n / 2);

// Regeneração dos Filhos da Noite: dobro do nível + Con. Governante da Noite soma 50% primeiro;
// depois o Vampiro Primordial dobra o resultado.
function regeneracaoNoite({ nivel, M, tem }) {
  let v = Math.max(0, 2 * nivel + M('con'));
  if (tem?.('governante-noite')) v += metade(v);
  if (tem?.('vampiro-primordial')) v *= 2;
  return v;
}

export const superRegeneracao = ({ nivel, M }) => Math.max(0, nivel * M('con'));
const dadosVeneno = (nivel, turno) => Math.max(1, Math.min(metade(nivel), Number(turno ?? 1) || 1));
export const rdEscamas = (ataque) => 2 * Math.max(0, Number(ataque?.vezes) || 0);
export const rabosDeCavalo = (valor) => Math.max(0, Math.floor(Number(valor ?? 1) || 0));

// Poder do Ódio (e a Autoridade da Ira, que recebe os mesmos efeitos passivos da forma antecessora).
// Contra um oponente com Nível de Poder total maior: PV, PE, RD e acerto +50%; +2×nível em CA, CD e dano.
// Sozinho contra vários: +1 ponto de atributo temporário (no atributo principal) a cada 2 oponentes.
function poderDoOdio(nome) {
  return {
    ativavel: { rotulo: 'Contra oponente com Nível de Poder maior', valor: 'Oponentes (sozinho)', padrao: () => 0 },
    efeito: ({ nivel, valor, base }) => {
      const dobro = 2 * nivel;
      const luta = base.pericia('luta');
      const pontos = Math.floor((Number(valor) || 0) / 2);
      return {
        pv: metade(base.pvMax), pe: metade(base.peMax), rd: metade(base.rd), acerto: Math.max(0, metade(luta)),
        ca: dobro, cd: dobro, dano: dobro,
        notas: [
          `${nome}: +50% de PV, PE, RD e acerto; +${dobro} em CA, CD e dano.`,
          ...(pontos ? [`${nome}: sozinho contra ${Number(valor)} oponentes, +${pontos} ponto(s) de atributo temporário no atributo principal.`] : []),
        ],
      };
    },
  };
}

export const EFEITOS = {
  // ---------- Bênçãos ----------
  'bencao-arma-viva': {
    ativavel: { rotulo: 'Ativar', valor: 'PE reduzidos', padrao: (b) => Math.max(0, b.peMax - 1), max: (b) => Math.max(0, b.peMax - 1) },
    efeito: ({ nivel, valor, base }) => {
      const x = Math.max(0, Math.min(Number(valor) || 0, base.peMax - 1));
      const k = Math.floor(x / 3);
      // Nv5 (regra do Arthur): o bônus de CD/RD só conta o PE reduzido que veio do nível 5 em diante,
      // ou seja, a parte do PE máximo acima do que a ficha tinha no nível 4.
      const pe5 = nivel >= 5 ? Math.max(0, base.peMax - base.pe4) : 0;
      const k5 = Math.floor(Math.min(x, pe5) / 3);
      return {
        pe: -x, pv: x, ca: metade(x),
        acerto: 4 * k, dados: k,
        cd: 2 * k5, rd: k5,
        notas: [`Arma Viva: −${x} PE, +${x} PV, +${metade(x)} CA${k ? `, +${k} dado(s) de dano e +${4 * k} em Luta (acerto)` : ''}${k5 ? `, +${2 * k5} CD e +${k5} RD (conta ${Math.min(x, pe5)} PE do nível 5 em diante)` : ''}.`],
      };
    },
  },
  'bencao-protecao-espiritos': {
    // Redução no calculador de dano.
    reducao: ({ nivel }, dano, tipo) =>
      tipo === 'parcial' ? Math.floor(dano / 4) + 2 * nivel : tipo === 'magico' ? Math.floor(dano / 2) + nivel : 0,
    efeito: ({ nivel }) => ({
      notas: [`Proteção dos Espíritos: ataques parcialmente mágicos −(¼ do dano + ${2 * nivel}); totalmente mágicos −(metade do dano + ${nivel}).`],
    }),
  },

  // ---------- Gigante ----------
  'pele-ferro': {
    ativavel: { rotulo: 'Metal Pesado (4 PE, 1 PE/turno)' },
    efeito: ({ nivel, base }) => ({
      rd: base.rd,
      pericias: { fortitude: base.pericia('fortitude') + nivel },
      notas: ['Metal Pesado: RD e bônus de Fortitude dobrados, + nível em Fortitude.'],
    }),
  },
  'danca-terra': danca(1, (n) => metade(n), false),
  'danca-terra-v3': danca(2, (n) => n, false),
  'danca-terra-v6': danca(4, (n, M) => n + M('car'), true),

  // ---------- Humano ----------
  'treino-focado': {
    opcoes: { mana: 'Mana', resistencia: 'Resistência' },
    efeito: ({ nivel, opcao, peClasse, vidaBase, vidaNivel, tem }) => {
      const n6 = nivel >= 6;
      // Regra do Arthur: soma o PE da classe mais uma vez; no nível 6 soma duas vezes (ex.: Lutador 4 → 8).
      const mana = { pe: n6 ? 2 * peClasse : peClasse, pericias: n6 ? { feiticaria: 4 } : {}, cd: n6 ? 4 : 0, notas: n6 ? ['Treino Focado (Mana): +4 em Feitiçaria e na CD das magias.'] : [] };
      const resist = { pv: vidaBase + (n6 ? metade(vidaNivel) * nivel : 0), pericias: n6 ? { fortitude: 4, reflexo: 4, vontade: 4 } : {} };
      if (!opcao) return { notas: ['Treino Focado: escolha Mana ou Resistência na característica.'] };
      // Mente Disciplinada v10: recebe também o Treino Focado que não tinha escolhido.
      if (tem?.('mente-disciplinada-v10')) {
        return { pv: resist.pv, pe: mana.pe, cd: mana.cd, pericias: { ...mana.pericias, ...resist.pericias }, notas: mana.notas };
      }
      return opcao === 'mana' ? mana : resist;
    },
  },
  'mente-disciplinada-v10': { efeito: () => ({ cd: 3, notas: ['Mente Disciplinada: recebe também o outro Treino Focado.'] }) },
  'flexibilidade-sobre-humana': { efeito: ({ nivel }) => ({ atributos: { des: 2 }, pericias: { reflexo: nivel, atletismo: nivel } }) },

  'conexao-espiritual-v8': {
    // Resistência à afinidade escolhida: soma Sab/Int + nível na RD contra ela.
    resistencia: ({ nivel, M }) => Math.max(M('sab'), M('int')) + nivel,
    efeito: () => ({ notas: ['Conexão Espiritual: resistência a uma afinidade (use no calculador de dano).'] }),
  },

  // ---------- Fada ----------
  'ler-mentes': { efeito: () => ({ pericias: { intuicao: 2, percepcao: 2 }, notas: ['Ler Mentes: vantagem em Intuição e Percepção.'] }) },
  'santa-floresta-v6': { efeito: () => ({ atributos: { sab: 2 } }) },
  'conexao-natureza-v6': {
    ativavel: { rotulo: 'Em floresta/pântano' },
    efeito: () => ({ notas: ['Conexão com a Natureza: +1 ação bônus por turno; magias da Natureza custam 1 PE a menos.'] }),
  },

  // ---------- Deusa ----------
  'guerreiro-luz-v8': { efeito: ({ nivel, racaVida, racaPe }) => ({ pv: racaVida * nivel, pe: racaPe }) },
  'corpo-divino': { efeito: () => ({ notas: ['Corpo Divino: +2 em testes de Constituição.'] }) },
  'agilidade-divina': { efeito: () => ({ notas: ['Agilidade Divina: +3 em testes de Destreza; vantagem no acerto com armas de Destreza.'] }) },
  'vontade-inabalavel': { efeito: () => ({ pericias: { vontade: 2 } }) },
  'asas-ascensao': {
    acoes: [{ rotulo: 'Ataque com as asas', rolar: ({ nivel, M }) => `${Math.max(1, Math.ceil(M('con') / 2))}d10+${nivel}` }],
    efeito: () => ({ notas: ['Asas da Ascensão: +4 m de deslocamento.'] }),
  },
  'aventureiro-ceus': { efeito: ({ M }) => ({ notas: [`Aventureiro dos Céus: +4 em testes de Destreza, +${Math.max(0, M('des'))} m de deslocamento; voando, +1 dado de dano (+2 em ataques totalmente físicos).`] }) },
  'julgamento-celestial': {
    acoes: [{ rotulo: 'Julgamento Celestial', rolar: ({ M }) => { const m = Math.max(M('sab'), M('int')); return `6d12${m ? (m > 0 ? '+' : '') + m : ''}`; } }],
    efeito: () => ({ notas: ['Julgamento Celestial (5 PE): atinge todos numa linha reta dentro do alcance mágico; depois você fica Confuso.'] }),
  },
  'usuario-luz': { efeito: () => ({ notas: ['Usuário da Luz: +2 nos testes de magias da Luz.'] }) },

  // ---------- Restritas (só com permissão) ----------
  'poder-odio': poderDoOdio('Poder do Ódio'),
  'autoridade-ira': poderDoOdio('Autoridade da Ira'),

  // ---------- O Escolhido e Rei Herói (restritas) ----------
  // O Escolhido: Feitiçaria no acerto (Luta) e na CD fica em rules.js (bonusPericia e derivados).
  'o-escolhido': {
    // Sab + Int em tudo que soma Sab ou Int fica em rules.js (bonusPericia e derivados).
    efeito: () => ({
      slots: 1,
      notas: ['O Escolhido: +1 slot de magia; perícias e status que somam Sabedoria ou Inteligência somam as duas (já somado); Feitiçaria somada no acerto (Luta) e na CD. Ao vencer um inimigo de nível próximo ou maior, role 1d20 para tentar ganhar uma característica de Rei Herói.'],
    }),
  },
  'ultimo-dragonico': {
    efeito: ({ M }) => ({
      rd: M('con'), acerto: M('sab'),
      notas: ['Último Dragônico: + Con na RD e + Sab no acerto (já somados). Adicione a Resistência da afinidade escolhida pelo catálogo. Modo Selvagem como ação comum (buffs da forma bestial sem perder os da humanoide); ao entrar, teste de Vontade contra a sua CD: se falhar, 2 turnos controlado pelo Mestre.'],
    }),
  },
  'rei-heroi': {
    ativavel: { rotulo: 'Em combate', valor: 'Inimigos', padrao: () => 1 },
    passivo: () => ({ notas: ['Rei Herói: mestre em uma perícia que você possua (menos Luta). Perdeu um teste de Vontade: pague 2 PE e role de novo com vantagem (não acumula). Imune a Sugar Alma.'] }),
    efeito: ({ valor }) => {
      const n = Math.max(0, Number(valor) || 0);
      return { dados: n, notas: [`Rei Herói: +${n} dado(s) de dano (1 por inimigo enfrentado).`] };
    },
  },
  'forca-incomparavel': {
    // +1 de Força ao pegar e +1 a cada dois níveis subidos depois disso (pode passar de 30, até 35).
    efeito: ({ nivel, nivelPego }) => {
      const desde = Math.max(1, Number(nivelPego) || nivel);
      const forca = 1 + metade(Math.max(0, nivel - desde));
      return {
        atributos: { for: forca },
        notas: [`Força Incomparável: +${forca} de Força (limite 35). Testes que usam Des podem usar o dobro da For; testes de For e Con somam o dobro do modificador (o triplo se já somavam o dobro). Ganha um estilo de luta se não tiver. Imune a Purificar Alma.`],
      };
    },
  },
  'domador-magia': {
    efeito: () => ({
      slots: 1,
      notas: ['Domador de Magia: +1 slot de magia e +⅓ do PE máximo do nível em que foi pego (já somados; não cresce depois). Duas magias à sua escolha custam 2 PE a menos ao usar (ligue o bloco do Domador na aba Magias; mantêm Nível de Custo e Cálculo de Magia). Uma vez por sessão: uma magia de ação comum a mais no turno (totalmente mágica). Imune a Ler Mente.'],
    }),
  },
  'raizes-fortes': {
    ativavel: { rotulo: 'Em floresta, montanha ou lago' },
    passivo: ({ nivel }) => ({ rd: nivel, notas: [`Raízes Fortes: +${nivel} de RD (já somado). Magias da Natureza custam 1 PE a menos, com efeito 1 nível acima, e você tem +1 ação comum só para elas.`] }),
    efeito: () => ({ pe: 10, pericias: { feiticaria: 10 }, notas: ['Raízes Fortes: +10 PE e +10 em Feitiçaria (floresta, montanha ou lago).'] }),
  },
  'lider-louvado': {
    efeito: () => ({ notas: ['Líder Louvado: uma vez por descanso longo, troque 1 Status com cada liderado que te aceita como líder (destroca no próximo descanso longo). Imune a Sugar Sangue.'] }),
  },
  'aura-rei': {
    efeito: ({ nivel, nivelPego }) => {
      const desde = Math.max(1, Number(nivelPego) || nivel);
      const porNivel = Math.max(0, nivel - desde);
      return {
        pe: porNivel, pePct: 0.3, margemCritica: 1,
        notas: [`Aura de Rei: +30% de PE${porNivel ? ` e +${porNivel} PE dos níveis subidos` : ''} (já somados), margem de crítico −1. Imune a Desastre.`],
      };
    },
  },

  // ---------- Restritas de criaturas e de NPCs ----------
  // As resistências e a imunidade são aplicadas no calculador de dano (perfilResistencia em rules.js).
  'analise': { efeito: () => ({ pericias: { percepcao: 10 }, notas: ['Análise (ação bônus): Percepção contra a CD do alvo; automática se a CD dele for menor que a sua Atenção. Revela Características, Magias, Estilos de Combate e Perícias Treinadas. +10 em Percepção (já somado).'] }) },
  'resistencia-superior-calor': { efeito: () => ({ notas: ['Resistência Superior ao Calor: leva só 2/5 do dano de Fogo ou Gelo e dobra a RD (escolha no calculador de dano).'] }) },
  'resistencia-superior-fisica': { efeito: () => ({ notas: ['Resistência Superior Física: metade do dano e RD ×3 contra os dois tipos escolhidos, em ataques físicos ou parcialmente mágicos (escolha no calculador de dano).'] }) },
  'imunidade-venenos-acidos': { efeito: () => ({ notas: ['Imune a dano de veneno e de ácido.'] }) },
  'teia-pegajosa': { efeito: () => ({ notas: ['Teia Pegajosa (ação de movimento): quem passar pela teia testa Fortitude; se falhar fica preso, com −5 em testes e Defesa por Teia.'] }) },
  'fuga-esguio': { efeito: () => ({ notas: ['Fuga Esguio: uma vez por combate, um teste de Furtividade e um de Reflexo com vantagem.'] }) },
  'carapaca-espinhosa': {
    acoes: [{ rotulo: 'Dano no atacante', rolar: ({ M }) => `1d12${M('con') ? (M('con') > 0 ? '+' : '') + M('con') : ''}` }],
    efeito: () => ({ notas: ['Carapaça Espinhosa: quem te atacar fisicamente dentro do seu Alcance Físico recebe 1d12 + Con de dano perfurante.'] }),
  },
  'comandante-alcateia': { efeito: () => ({ notas: ['Comandante da Alcateia: dá ordens e controla membros da sua Alcateia pelo pensamento.'] }) },
  'grito-ajuda': { efeito: () => ({ notas: ['Grito de Ajuda (ação bônus): chama outros Demônios Azuis a até 3× o seu deslocamento.'] }) },
  // +0,5 m por pata no Deslocamento e no Alcance Físico: METROS_PATAS em rules.js.
  'oito-patas': { efeito: ({ nivel }) => ({ pericias: { atletismo: nivel, acrobacia: nivel, fortitude: nivel }, notas: ['8 Patas: +4 m de Deslocamento e de Alcance Físico.'] }) },
  // Rabos de cavalo: começa com 1, +1 a cada 2 vitórias um contra um, −1 a cada derrota.
  'honra-gordrak': {
    duelos: true,
    efeito: ({ valor }) => {
      const n = rabosDeCavalo(valor);
      return {
        ca: 3 * n, cd: 3 * n, acerto: 2 * n, dano: 2 * n,
        pericias: { fortitude: 2 * n, reflexo: 2 * n, vontade: 2 * n },
        notas: [`Honra Gordrak: ${n} rabo(s) de cavalo, +${3 * n} em CA e CD e +${2 * n} em Fortitude, Reflexo, Vontade, acerto e dano (já somados). Não pode usar armaduras médias ou pesadas; armas de Destreza podem usar a Força.`],
      };
    },
  },
  // Cura no começo do turno sempre; a cura ao cair para metade dos PV é automática no calculador de dano (SheetEditor).
  'super-regeneracao': {
    acoes: [{ rotulo: 'Regenerar (começo do turno)', cura: 'pv', valor: superRegeneracao }],
    efeito: (ctx) => ({ notas: [`Super Regeneração: recupera ${superRegeneracao(ctx)} PV no começo de cada turno e sempre que seus PV caem para metade ou menos.`] }),
  },
  // Veneno: 1d6 por turno, +1d6 a cada turno, até metade do nível em dados (no mínimo 1).
  'presas-venenosas': {
    ativavel: { rotulo: 'Alvo envenenado', valor: 'Turno do veneno', padrao: () => 1, max: (_base, ctx) => (ctx ? dadosVeneno(ctx.nivel, Infinity) : undefined) },
    acoes: [
      { rotulo: 'Dano venenoso do ataque', rolar: () => '1d10' },
      { rotulo: 'Veneno neste turno', soAtivo: true, rolar: ({ nivel, valor }) => `${dadosVeneno(nivel, valor)}d6` },
    ],
    passivo: ({ nivel }) => ({ notas: [`Presas Venenosas: +1d10 de dano venenoso nos ataques físicos e deixa o alvo com o veneno das presas, que não é a condição Envenenado (1d6 por turno, subindo até ${dadosVeneno(nivel, Infinity)}d6).`] }),
    efeito: () => ({}),
  },
  // Cada ataque já recebido dá +2 de RD contra ele por vez; a lista fica em c.ataques e entra no calculador de dano.
  'escamas-reptil': { escamas: true, efeito: () => ({ notas: ['Escamas de Réptil: +2 de RD contra um ataque para cada vez que você já o recebeu (escolha o ataque no calculador de dano).'] }) },
  'resistencia-mental-superior': { efeito: () => ({ notas: ['Resistência Mental Superior: efeitos na mente são reduzidos ao mínimo, e o resultado do seu teste para resistir a eles é dobrado.'] }) },
  'armadura-corporal': { efeito: ({ nivel, M }) => ({ ca: 3 * nivel + M('con'), notas: ['Armadura Corporal: Resistência ao tipo de dano físico escolhido (use no calculador de dano) e imune a Atordoado sem fazer teste.'] }) },
  'olhos-multiplos': { efeito: ({ nivel }) => ({ pericias: { percepcao: 8 * metade(nivel) } }) },
  // Trocas permanentes: −5 PE máx. por +2 em Força ou Constituição, até o nível em trocas (c.trocasFor e c.trocasCon).
  'musculacao-avancada': {
    musculacao: true,
    efeito: ({ nivel, carac }) => {
      const f = Math.min(nivel, Number(carac?.trocasFor) || 0);
      const c = Math.min(nivel - f, Number(carac?.trocasCon) || 0);
      return f + c ? { pe: -5 * (f + c), atributos: { for: 2 * f, con: 2 * c } } : {};
    },
  },
  // A troca de forma fica em formas.js e na aba Transformações.
  'mimetismo': { efeito: () => ({ notas: ['Mimetismo: use a aba Transformações para criar formas e se transformar.'] }) },
  // O aviso de ligada/desligada depende dos PV atuais e fica em derivados (rules.js).
  'vontade-vencer': { efeito: () => ({}) },

  // ---------- Dragônico ----------
  // Predestinado pelo Sangue (restrita de raça): ao pegar, o Reflexo vira mestre na ficha (mestreEm no catálogo).
  'predestinado-sangue': {
    efeito: ({ nivel, M }) => ({
      pe: nivel, rd: 2 * nivel + M('for'), ca: M('for'),
      notas: [`Predestinado pelo Sangue: +${nivel} PE, +${2 * nivel + M('for')} RD e ${M('for') >= 0 ? '+' : ''}${M('for')} CA (já somados); mestre em Reflexo; perícias de Destreza usam a Força e somam o dobro do modificador.`],
    }),
  },
  formas: {
    // Forma Bestial: Xd6 de vida temporária ao transformar (X = mod. Con; o dobro com Dragão Original).
    ativavel: { rotulo: 'Transformar', rolar: ({ M, opcao, tem }) => (opcao === 'bestial' ? `${Math.max(1, M('con')) * (tem?.('dragao-original') ? 2 : 1)}d6` : null), escolha: { humanoide: 'Forma Humanoide (híbrida)', bestial: 'Forma Bestial (completa)' }, padraoEscolha: 'humanoide' },
    // Garras de Dragão: Xd10 + nível (X = mod. For ou Con, o maior).
    acoes: [{ rotulo: 'Garras de Dragão', soAtivo: true, se: ({ opcao }) => opcao === 'bestial', rolar: ({ nivel, M }) => `${Math.max(1, M('for'), M('con'))}d10+${nivel}` }],
    efeito: ({ nivel, opcao, tem, valor }) => {
      const meio = metade(nivel);
      const pv = Number(valor) || 0;
      const vida = pv ? ` +${pv} de vida temporária.` : '';
      // Dragão Original (Única): híbrida com o melhor das duas formas; forma dragão com o dobro dos bônus e sem debuffs.
      const original = tem?.('dragao-original');
      if (opcao === 'bestial') {
        if (original) {
          return {
            pv, rd: 2 * nivel,
            pericias: { fortitude: nivel, luta: nivel },
            notas: [`Forma Bestial (Dragão Original): RD +${2 * nivel}, deslocamento 36 m, bafos com +80% dos dados, +${nivel} em Fortitude e Luta. Sem os debuffs (não fica mais fácil de acertar e usa feitiços sem teste de Feitiçaria).${vida}`],
          };
        }
        return {
          pv, rd: nivel,
          pericias: { fortitude: meio, luta: meio },
          notas: [`Forma Bestial: RD +${nivel}, deslocamento 18 m, bafos com +40% dos dados, +${meio} em Fortitude e Luta. Mais fácil de ser acertado; precisa de teste de Feitiçaria para usar feitiços.${vida}`],
        };
      }
      if (original) {
        return {
          rd: nivel,
          pericias: { feiticaria: meio, fortitude: meio, luta: meio },
          notas: [`Forma Humanoide (Dragão Original): RD +${nivel}, voo 9 m e deslocamento 18 m, todos os bafos com +40% dos dados, mistura bafos e magias, +${meio} em Feitiçaria, Fortitude e Luta.`],
        };
      }
      return {
        rd: meio,
        pericias: { feiticaria: meio },
        notas: [`Forma Humanoide: RD +${meio}, voo 9 m, só metade dos bafos, bafos com −40% dos dados, mistura bafos e magias (paga os dois custos), +${meio} em Feitiçaria.`],
      };
    },
  },

  // ---------- Vampiro ----------
  'sede-sangue': {
    ativavel: { rotulo: 'Contra inimigo ferido (gasta 4 PE): vantagem, nível no acerto e no dano', custoPe: 4 },
    // Botões de cura/recuperação (valem mesmo sem ativar).
    acoes: [
      // Vampiro Primordial: cura em dobro.
      { rotulo: 'Comer um corpo caído', cura: 'pv', rolar: ({ nivel, M, tem }) => { const k = tem?.('vampiro-primordial') ? 2 : 1; return `${k * Math.max(1, M('con'))}d12+${k * metade(nivel)}`; } },
      // "PE da raça" é o bônus de PE da raça do inimigo morto (não o do vampiro).
      { rotulo: 'Matou o inimigo', cura: 'pe', escolheRaca: true, valor: ({ M }, extra = {}) => Math.max(0, 2 + M('sab') + (Number(extra.racaPe) || 0)) },
    ],
    efeito: ({ nivel }) => ({ acerto: nivel, dano: nivel, notas: [`Sede de Sangue: vantagem contra o inimigo ferido, +${nivel} no acerto (Luta) e no dano.`] }),
  },
  'forma-original': {
    ativavel: { rotulo: 'Assumir a forma original', vidaTemp: ({ nivel, M }) => M('con') * nivel },
    efeito: ({ M, valor }) => {
      const con = M('con');
      return {
        pv: Number(valor) || 0,
        cd: 12, ca: 4, rd: 4,
        pericias: { fortitude: con, reflexo: con, vontade: con },
        notas: [`Forma Original: +12 CD, +4 CA e RD, ${con >= 0 ? '+' : ''}${con} (Con) em Fortitude, Reflexo e Vontade; vida temporária ganha ao ativar.`],
      };
    },
  },
  'filhos-noite': {
    ativavel: { rotulo: 'É noite' },
    acoes: [{ rotulo: 'Regenerar (ação bônus)', cura: 'pv', soAtivo: true, valor: (ctx) => regeneracaoNoite(ctx) }],
    efeito: (ctx) => {
      // Governante da Noite: + Nível + Con na RD, só à noite (usa o "É noite" daqui).
      const gov = ctx.tem?.('governante-noite') ? ctx.nivel + ctx.M('con') : 0;
      const notas = [`Filhos da Noite: regeneração de ${regeneracaoNoite(ctx)} (ação bônus) e movimento livre.`];
      if (gov) notas.push(`Governante da Noite: +${gov} de RD à noite.`);
      return { rd: ctx.nivel + gov, notas };
    },
  },
  // Governante da Noite (Única): Nível + Con na RD à noite (somado no "É noite" dos Filhos da Noite);
  // a regeneração dos Filhos da Noite +50% (somado em regeneracaoNoite).
  'governante-noite': {
    efeito: ({ nivel, M }) => {
      const controla = Math.max(0, M('sab'), M('int'));
      return {
        notas: [
          `Governante da Noite: +${nivel + M('con')} de RD à noite (ligue "É noite" nos Filhos da Noite); regeneração dos Filhos da Noite +50%.`,
          `À noite: vantagem em todas as ações que não sejam de ataque; controla até ${controla} vampiro(s) com Nível de Poder de um sexto do seu ou menos (dar ordens em combate é ação bônus). Se usar o controle, desvantagem em todos os testes no dia seguinte.`,
        ],
      };
    },
  },

  // ---------- Demônio ----------
  'instinto-veloz': { efeito: () => ({ pericias: { reflexo: 2 } }) },
  'corpo-demoniaco': { efeito: () => ({ notas: ['Corpo Demoníaco: +2 de RD contra ataques físicos (já somado na RD).'] }) },
  'precisao-demoniaca': { efeito: () => ({ notas: ['Precisão Demoníaca: +2 no acerto uma vez por turno (ou vantagem em outro teste).'] }) },
  'poder-combate': { efeito: () => ({ notas: ['Poder de Combate: +2 de dano físico uma vez por turno; +2 no acerto com Força.'] }) },
  'potencial-demoniaco': { efeito: () => ({ notas: ['Potencial Demoníaco: +2 nos testes de um atributo, uma vez por combate.'] }) },
  gigantificacao: {
    // Ao ativar, rola Xd8 (X = bônus de Con) e guarda o resultado como vida temporária.
    ativavel: { rotulo: 'Gigante (3 m)', rolar: ({ M }) => `${Math.max(1, M('con'))}d8`, valor: 'Vida temporária' },
    efeito: ({ valor }) => ({ pv: Number(valor) || 0, notas: [`Gigantificação: +${Number(valor) || 0} de vida temporária; alcance e deslocamento maiores.`] }),
  },
  'fortificacao-demoniaca': {
    ativavel: { rotulo: 'Em combate', valor: 'Turnos' },
    efeito: ({ nivel, valor }) => ({ rd: Math.min(2 * (Number(valor) || 0), 2 * nivel) }),
  },
  'presenca-inabalavel': { efeito: ({ nivel }) => ({ pericias: { fortitude: metade(nivel) } }) },
  'perfeicao-tecnica': { efeito: ({ nivel }) => ({ pericias: { vontade: metade(nivel), intimidacao: metade(nivel) }, acerto: 3 * nivel, dano: 3 * nivel }) },
  'feiticaria-superior': { efeito: ({ nivel }) => ({ pericias: { feiticaria: metade(nivel) }, cd: metade(nivel) }) },
  'poder-destrutivo': { efeito: () => ({ notas: ['Poder Destrutivo: +4 de dano ao acertar golpes físicos.'] }) },
  titanificacao: {
    // Ao ativar, rola Xd12 + nível (X = bônus de Con) como vida temporária; +X de CA e de dano.
    ativavel: { rotulo: 'Titã (5 m)', rolar: ({ nivel, M }) => `${Math.max(1, M('con'))}d12+${nivel}`, valor: 'Vida temporária' },
    efeito: ({ valor, M }) => {
      const x = Math.max(1, M('con'));
      const v = Number(valor) || 0;
      return { pv: v, ca: x, dano: x, notas: [`Titanificação: +${v} de vida temporária; +${x} de CA e de dano em golpes totalmente físicos.`] };
    },
  },
  'branco-superior': { efeito: () => ({ notas: ['O Branco Superior: +10 PE e +12 PV (já somados).'] }) },

  // ---------- Estilos de combate ----------
  'estilo-veloz': { efeito: ({ nivel }) => ({ pericias: { reflexo: metade(nivel) } }) },
  'estilo-certeiro': { efeito: ({ nivel }) => ({ pericias: { percepcao: metade(nivel) }, notas: [`Estilo Certeiro: alcance da arma +50% e +${nivel} em Pontaria.`] }) },
  'estilo-furtivo': { efeito: ({ nivel, M }) => ({ atencao: M('des'), notas: [`Estilo Furtivo: dois ataques furtivos por turno, +${nivel} neles.`] }) },
  'estilo-destruidor': { efeito: ({ nivel, M }) => ({ dano: M('for'), notas: [`Estilo Destruidor: nega ${nivel} de RD.`] }) },
  'estilo-defensivo': { dobraRd: true, efeito: () => ({ notas: ['Estilo Defensivo: dobro de RD contra um tipo de dano físico; escudos e armaduras sem penalidade.'] }) },
  // Evoluções dos estilos: o dano base da arma já soma a Força uma vez, então o triplo entra como +2× o mod.
  'estilo-aniquilacao': { efeito: ({ nivel, M }) => ({ dano: 2 * M('for'), margemCritica: 2, notas: [`Estilo de Aniquilação: nega ${nivel} de RD; o dano que passa da defesa (escudo, armadura, magia, cobertura) vai para o adversário.`] }) },
  'estilo-hawks': { efeito: ({ nivel }) => ({ pericias: { percepcao: nivel }, notas: [`Estilo Hawks: alcance da arma ×3, +${2 * nivel} em Pontaria, ignora cobertura e camuflagem.`] }) },
  'estilo-fantasma': { efeito: ({ nivel, M }) => ({ atencao: 2 * M('des'), notas: [`Estilo Fantasma: três ataques furtivos por turno, +${2 * nivel} de dano neles; ao acertar um, anda metade do movimento e fica invisível até o próximo turno.`] }) },
  'estilo-inquebravel': { dobraRd: 4, efeito: ({ M }) => ({ ca: Math.max(0, metade(M('con'))), notas: ['Estilo Inquebrável: RD ×4 contra um tipo de dano físico; ataca com o escudo erguido sem penalidade; ao passar o turno, protege um aliado dentro do deslocamento.'] }) },
  'estilo-campeao': { efeito: () => ({ notas: ['Estilo Campeão: socos sobem 3 categorias de dano, +2 no multiplicador de crítico dos punhos; Fortitude contra sua CD: falhou, Confuso; passou, Atordoado.'] }) },
  'estilo-ultra-veloz': { efeito: ({ nivel }) => ({ pericias: { reflexo: nivel }, notas: ['Estilo Ultra-Veloz: vantagem em ataques de oportunidade, +1 Reação e metade do nível na Iniciativa (já somado).'] }) },

  // ---------- Variações de classe ----------
  // Couraça Quebra-Guarda: o maior entre For e Con na CA.
  'lutador-dragao-base': { efeito: ({ M }) => ({ ca: Math.max(0, M('for'), M('con')) }) },
};

// Dança da Terra: acumula a cada acerto.
function danca(porAcerto, limite, comDefesa) {
  return {
    ativavel: { rotulo: 'Acumulando', valor: 'Acertos', max: (_base, ctx) => (ctx ? limite(ctx.nivel, ctx.M) : undefined) },
    efeito: ({ nivel, valor, M }) => {
      const n = Math.max(0, Math.min(Number(valor) || 0, limite(nivel, M)));
      const b = n * porAcerto;
      return { acerto: b, dano: b, rd: b, ca: comDefesa ? b : 0, notas: n ? [`Dança da Terra: ${n} acúmulo(s), +${b} em acerto, dano e RD${comDefesa ? ' e defesa' : ''}.`] : [] };
    },
  };
}

// Chaves numéricas que se somam. `dano` vale para os três tipos; danoFisico/danoParcial/danoMagico só para o seu.
// margemCritica: quanto a margem de crítico das armas diminui; multCritico: quanto o multiplicador aumenta.
// pePct: fração do PE total somada no fim (ex.: 0.3 = +30%); slots: slots de magia extras.
export const CHAVES_SOMA = ['pv', 'pe', 'ca', 'rd', 'cd', 'atencao', 'acerto', 'dano', 'danoFisico', 'danoParcial', 'danoMagico', 'dados', 'margemCritica', 'multCritico', 'pePct', 'slots'];
export const CHAVES_DANO = ['dano', 'danoFisico', 'danoParcial', 'danoMagico', 'dados', 'margemCritica', 'multCritico'];
export const CHAVES_STATUS = ['pv', 'pe', 'ca', 'rd', 'cd', 'atencao', 'pePct'];
export const VAZIO = () => ({ ...Object.fromEntries(CHAVES_SOMA.map((k) => [k, 0])), atributos: {}, pericias: {}, notas: [], fontesDano: [], fontesStatus: [], fontesPericias: [] });

// Guarda de onde veio cada bônus de dano/crítico, para mostrar na aba Atributos.
export function marcaFonte(nome, r) {
  if (!r) return r;
  const v = {};
  for (const k of CHAVES_DANO) if (Number(r[k])) v[k] = Number(r[k]);
  if (Object.keys(v).length) r.fontesDano = [...(r.fontesDano || []), { nome, ...v }];
  // Também guarda de onde veio cada bônus de PV, PE, CA, RD, CD e Atenção (para mostrar o cálculo dos status).
  const st = {};
  for (const k of CHAVES_STATUS) if (Number(r[k])) st[k] = Number(r[k]);
  if (Number(r.pericias?.percepcao)) st.percepcao = Number(r.pericias.percepcao);
  if (Object.keys(st).length) r.fontesStatus = [...(r.fontesStatus || []), { nome, ...st }];
  // E de onde veio cada bônus de perícia (o acerto entra na Luta), para mostrar o cálculo das perícias.
  const per = { ...(r.pericias || {}) };
  if (Number(r.acerto)) per.luta = (Number(per.luta) || 0) + Number(r.acerto);
  const fp = Object.entries(per).filter(([, v]) => Number(v)).map(([id, v]) => ({ nome, id, valor: Number(v) }));
  if (fp.length) r.fontesPericias = [...(r.fontesPericias || []), ...fp];
  return r;
}

export function soma(a, b) {
  if (!b) return a;
  for (const k of CHAVES_SOMA) a[k] += Number(b[k]) || 0;
  for (const k in b.atributos || {}) a.atributos[k] = (a.atributos[k] || 0) + b.atributos[k];
  for (const k in b.pericias || {}) a.pericias[k] = (a.pericias[k] || 0) + b.pericias[k];
  if (b.notas) a.notas.push(...b.notas);
  if (b.fontesDano) a.fontesDano.push(...b.fontesDano);
  if (b.fontesStatus) a.fontesStatus.push(...b.fontesStatus);
  if (b.fontesPericias) a.fontesPericias.push(...b.fontesPericias);
  return a;
}
