import { ehBencao, CARACTERISTICAS } from './catalogo.js';
import { EFEITOS, VAZIO, soma, marcaFonte } from './efeitos.js';
import { penalidades } from './condicoes.js';

// Regras do sistema de Britânia, tiradas do livro de regras do grupo.
// Onde o livro não define algo, há uma SUPOSIÇÃO marcada — o valor fica editável na ficha.

export const ATRIBUTOS = [
  { id: 'for', nome: 'Força', tipo: 'fisico' },
  { id: 'des', nome: 'Destreza', tipo: 'fisico' },
  { id: 'con', nome: 'Constituição', tipo: 'fisico' },
  { id: 'int', nome: 'Inteligência', tipo: 'mental' },
  { id: 'sab', nome: 'Sabedoria', tipo: 'mental' },
  { id: 'car', nome: 'Carisma', tipo: 'mental' },
];

export const PONTOS_INICIAIS = 24; // "Todos tem 10 base / 24 pontos iniciais para distribuir"
export const MAX_CRIACAO = 20; // máximo inicial de um atributo
export const MAX_ATRIBUTO = 30; // limite geral

// Livro: "10-0, 11-12 -1, 13-14 -2, continua..."
// SUPOSIÇÃO: lido como modificador = +1 a cada 2 pontos acima de 10 (11-12 → +1, 13-14 → +2...),
// e abaixo de 10 negativo na mesma proporção (8-9 → -1).
export function mod(valor) {
  const v = Number(valor) || 0;
  return v >= 10 ? Math.ceil((v - 10) / 2) : -Math.ceil((10 - v) / 2);
}

// Atributos de cada perícia (definidos pelo Arthur). Quando há mais de uma opção, o jogador escolhe na ficha.
export const PERICIAS_BASE = [
  { id: 'fortitude', nome: 'Fortitude', opcoes: ['con'] },
  { id: 'atletismo', nome: 'Atletismo', opcoes: ['con', 'des'] },
  { id: 'acrobacia', nome: 'Acrobacia', opcoes: ['des'] },
  { id: 'furtividade', nome: 'Furtividade', opcoes: ['des'] },
  { id: 'luta', nome: 'Luta', opcoes: ['des', 'for'] },
  { id: 'feiticaria', nome: 'Feitiçaria', opcoes: ['sab', 'int'] },
  { id: 'historia', nome: 'História', opcoes: ['sab'] },
  { id: 'investigacao', nome: 'Investigação', opcoes: ['int'] },
  { id: 'direcao', nome: 'Direção', opcoes: ['sab'] },
  { id: 'intuicao', nome: 'Intuição', opcoes: ['int'] },
  { id: 'percepcao', nome: 'Percepção', opcoes: ['sab'] },
  { id: 'vontade', nome: 'Vontade', opcoes: ['sab', 'car'] },
  { id: 'ferreiro', nome: 'Ferreiro', opcoes: ['int'] },
  { id: 'persuasao', nome: 'Persuasão', opcoes: ['car'] },
  { id: 'enganacao', nome: 'Enganação', opcoes: ['car'] },
  { id: 'intimidacao', nome: 'Intimidação', opcoes: ['car'] },
  { id: 'oficio', nome: 'Ofício', opcoes: ['int', 'car', 'for'], especializacao: '' },
  { id: 'reflexo', nome: 'Reflexo', opcoes: ['des'] },
].map((p) => ({ ...p, atributo: p.opcoes[0] }));

// Teste para virar mestre: 1d20 ≥ 18 (ou ≥ 17 se o teste anterior deu 17, "no caminho").
export const ALVO_MAESTRIA = 18;
export function resultadoMaestria(valor, alvo = ALVO_MAESTRIA) {
  if (valor >= 20) return { sucesso: true, texto: 'Aprendeu melhor que quem ensinou!' };
  if (valor === 19) return { sucesso: true, texto: 'Aprendeu tão bem quanto quem ensinou.' };
  if (valor >= alvo) return { sucesso: true, texto: 'Aprendeu! Agora é mestre.' };
  if (valor === 17) return { sucesso: false, noCaminho: true, texto: 'No caminho: no próximo teste basta 17 ou mais.' };
  return { sucesso: false, texto: 'Ainda não foi desta vez.' };
}

// ---------- Raças ----------
// bonus: bônus fixos de atributo. escolha: texto explicando bônus que o jogador escolhe.
export const RACAS = {
  gigante: {
    nome: 'Gigante', vida: 8, pe: 0, bonus: { con: 3, for: 3, des: -2 },
    notas: 'Dança da Terra, Pele de Ferro (5 RD base + nível; For na RD), soma For+Con na CA no lugar de Des. Afinidade da Terra.',
  },
  humano: {
    nome: 'Humano', vida: 5, pe: 0, bonus: {}, escolha: '+1 em um atributo mental e +1 em um físico.',
    notas: 'Treino Focado (Mana ou Resistência), Linhagem Rara (Homem Fera / Druida).',
  },
  espirito: {
    nome: 'Espírito', vida: 0, pe: 0, bonus: {}, escolha: '+2 em todos os atributos, ou +4 em dois deles.',
    subtipos: {
      vida: { nome: 'Espírito da Vida', vida: 8, pe: 6 },
      raio_gelo: { nome: 'Espírito de Raio/Gelo', vida: 4, pe: 4 },
      fogo_vento: { nome: 'Espírito de Fogo/Vento', vida: 6, pe: 2 },
      morte: { nome: 'Espírito da Morte', vida: 0, pe: 0 },
    },
    notas: 'Magias da própria afinidade custam metade (arredondado para cima).',
  },
  dragonico: {
    nome: 'Dragônico', vida: 8, pe: 0, bonus: { for: 3, con: 2, des: -2 },
    notas: 'Bafos elementais (1 inicial, +1 a cada 3 níveis), formas Humanoide e Bestial.',
  },
  fada: {
    nome: 'Fada', vida: 3, pe: 6, bonus: {}, peSomaMental: true,
    notas: 'Ler Mentes (vantagem e +2 em Intuição e Percepção). Soma Sab/Int no PE máximo; +2 PE por nível a partir do nível 6.',
  },
  deusa: {
    nome: 'Deusa', vida: 8, pe: 6, bonus: {}, periciasExtras: 2,
    notas: 'Arca (cura 2d8+nível+Sab/Int). Adorado pela Divindade: +2 perícias treinadas, voo 16m.',
  },
  vampiro: {
    nome: 'Vampiro', vida: 5, pe: 0, pePorNivel: 2, bonus: {}, escolha: '+2 em um atributo mental e +2 em um físico.',
    notas: 'Sede de Sangue, Filhos da Noite, Vampiro Superior no nível 4.',
  },
  demonio: {
    nome: 'Demônio', vida: 0, pe: 0, pvPorNivel: 10, pePorNivel: 6, bonus: {}, periciaGratis: ['intimidacao'],
    notas: 'Afinidade das Trevas. Treino base em Intimidação. Superior: +15 PV e +8 PE por nível.',
    // Classificação do demônio (Supremo fica de fora por enquanto, pedido do Arthur).
    classificacoes: {
      inferior: { nome: 'Inferior', pvPorNivel: 10, pePorNivel: 6 },
      superior: { nome: 'Superior', pvPorNivel: 15, pePorNivel: 8 },
    },
    subtipos: {
      vermelho: { nome: 'Vermelho', bonus: { con: 4, for: 2 }, rd: 2, periciaGratis: ['fortitude'] },
      azul: { nome: 'Azul', bonus: { des: 4, con: 2 }, periciaGratis: ['reflexo'] },
      verde: { nome: 'Verde', bonus: { sab: 4, con: 2 }, pvPorNivelExtra: 2 },
      cinzento: { nome: 'Cinzento', bonus: { des: 4, int: 2 }, periciaGratis: ['vontade'] },
      roxo: { nome: 'Roxo', bonus: { int: 4, sab: 2 }, periciaGratis: ['feiticaria'] },
      bronze: { nome: 'Bronze', bonus: { for: 4, con: 2 } },
      laranja: { nome: 'Laranja', bonus: { for: 2, des: 2, con: 2 }, escolha: '+2 em um atributo mental.', periciasExtras: 1 },
      branco: { nome: 'Branco', bonus: { con: 1, des: 1 }, escolha: '+1 em um atributo mental.' },
    },
  },
};

// ---------- Classes ----------
export const CLASSES = {
  lutador: { nome: 'Lutador', pericias: 4, vidaBase: 16, pePorNivel: 4 },
  mesclado: { nome: 'Mesclado', pericias: 5, vidaBase: 12, pePorNivel: 5 },
  mago: { nome: 'Mago', pericias: 6, vidaBase: 8, pePorNivel: 6 },
  desbravador: { nome: 'Desbravador', pericias: 8, vidaBase: 10, pePorNivel: 5 },
};

// Transformações sem classe (Mimetismo): não somam nada de classe. Não aparece na escolha de classe da ficha.
const SEM_CLASSE = { nome: 'Sem classe', pericias: 0, vidaBase: 0, pePorNivel: 0 };
const classeDe = (ficha) => (ficha.classe === 'nenhuma' ? SEM_CLASSE : CLASSES[ficha.classe] || CLASSES.lutador);

// Bônus de Nível de Espírito por tipo de característica (somado fora da multiplicação).
export const TIPOS_CARACTERISTICA = {
  raca: { nome: 'De Raça', bonus: 30 },
  extra: { nome: 'Extra', bonus: 40 },
  unica: { nome: 'Única', bonus: 50 },
  especial: { nome: 'Especial', bonus: 60 },
  magica: { nome: 'Mágica (Especial)', bonus: 60 },
  definitiva: { nome: 'Definitiva', bonus: 100 },
  habilidade: { nome: 'Habilidade (sem bônus)', bonus: 0 },
};

// Abas de características por escala (do menor para o maior bônus no Nível de Poder).
export const ESCALAS_CARACTERISTICA = [
  { id: 'habilidade', nome: 'Habilidades', tipos: ['habilidade'] },
  { id: 'raca', nome: 'De Raça', tipos: ['raca'] },
  { id: 'extra', nome: 'Extra', tipos: ['extra'] },
  { id: 'unica', nome: 'Única', tipos: ['unica'] },
  { id: 'especial', nome: 'Especial e Mágica', tipos: ['especial', 'magica'] },
  { id: 'definitiva', nome: 'Definitiva', tipos: ['definitiva'] },
];
// Tipo que vale no cálculo: "Bênção ..." é sempre Especial.
export const tipoEfetivo = (c) => (ehBencao(c.nome) ? 'especial' : c.tipo);

export function novaFicha() {
  return {
    nome: '',
    raca: 'humano',
    subtipo: '',
    classificacao: 'inferior',
    classe: 'lutador',
    nivel: 1,
    retrato: '',
    atributos: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
    bonusRaca: { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 },
    pericias: PERICIAS_BASE.map((p) => ({ ...p, treinado: false, treinos: 0, mestre: false, nivelMestre: null, outros: 0, custom: false })),
    caracteristicas: [],
    magias: [],
    itens: [],
    criacaoCompleta: false,
    pvAtual: null,
    peAtual: null,
    ajustes: { pv: 0, pe: 0, ca: 0, rd: 0, cd: 0 },
    manual: { pv: null, pe: null, ca: null, rd: null, cd: null },
    deslocamento: '9m',
    altura: '',
    alcanceFisico: '',
    alcanceMagico: '',
    limiteAtributo: MAX_ATRIBUTO,
    cdAtributos: ['des', 'for'],
    notas: '',
  };
}

// Bônus racial fixo sugerido (raça + subtipo)
export function bonusRacialSugerido(ficha) {
  const r = RACAS[ficha.raca];
  const out = { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 };
  if (!r) return out;
  const sub = r.subtipos?.[ficha.subtipo];
  for (const src of [r.bonus, sub?.bonus]) for (const k in src || {}) out[k] += src[k];
  return out;
}

function valorBruto(ficha, a) {
  return (Number(ficha.atributos?.[a]) || 0) + (Number(ficha.bonusRaca?.[a]) || 0);
}
export function valorAtributo(ficha, a) {
  return valorBruto(ficha, a) + (efeitosPassivos(ficha).atributos[a] || 0);
}

// ---------- Efeitos das características ----------
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const ID_POR_NOME = Object.fromEntries(CARACTERISTICAS.map((x) => [semAcento(x.nome), x.id]));
// As Bênçãos ficam no servidor (catálogo restrito); o efeito ainda é achado pelo nome.
Object.assign(ID_POR_NOME, {
  'bencao da arma viva': 'bencao-arma-viva',
  'bencao da protecao dos espiritos': 'bencao-protecao-espiritos',
  'autoridade da ira': 'autoridade-ira',
  'poder do odio': 'poder-odio',
  // Restritas de O Escolhido e afins (para fichas em que foram escritas à mão, sem vir do catálogo).
  'o escolhido': 'o-escolhido',
  'ultimo dragonico': 'ultimo-dragonico',
  'rei heroi': 'rei-heroi',
  'forca incomparavel': 'forca-incomparavel',
  'domador de magia': 'domador-magia',
  'raizes fortes': 'raizes-fortes',
  'lider louvado': 'lider-louvado',
  'aura de rei': 'aura-rei',
  'predestinado pelo sangue': 'predestinado-sangue',
  // Restritas de criaturas e de NPCs.
  'analise': 'analise',
  'resistencia superior ao calor': 'resistencia-superior-calor',
  'resistencia superior fisica': 'resistencia-superior-fisica',
  'imunidade a venenos e acidos': 'imunidade-venenos-acidos',
  'teia pegajosa': 'teia-pegajosa',
  'fuga esguio': 'fuga-esguio',
  'carapaca espinhosa': 'carapaca-espinhosa',
  'comandante da alcateia': 'comandante-alcateia',
  'grito de ajuda': 'grito-ajuda',
  '8 patas': 'oito-patas',
  'super regeneracao': 'super-regeneracao',
  'presas venenosas': 'presas-venenosas',
  'escamas de reptil': 'escamas-reptil',
  'honra gordrak': 'honra-gordrak',
  'vontade de vencer': 'vontade-vencer',
  'resistencia mental superior': 'resistencia-mental-superior',
  'armadura corporal': 'armadura-corporal',
  'olhos multiplos': 'olhos-multiplos',
  'musculacao avancada': 'musculacao-avancada',
  'mimetismo': 'mimetismo',
});
// Id da característica: o do catálogo ou, se foi escrita à mão, o achado pelo nome.
// Também aceita o nome com observações entre parênteses ou depois de ":" (ex.: "O Escolhido (Única)").
const idCarac = (x) => x.catalogo || ID_POR_NOME[semAcento(x.nome)] || ID_POR_NOME[semAcento(String(x.nome || '').replace(/\(.*?\)/g, '').split(':')[0])];
export function efeitoDe(c) {
  const id = c.catalogo || ID_POR_NOME[semAcento(c.nome)];
  return id ? EFEITOS[id] : null;
}
// Evoluções (Dança da Terra, v3, v6...): só a maior versão vale; as anteriores ficam de lado.
const idEvolucao = (c) => c.catalogo || ID_POR_NOME[semAcento(c.nome)] || '';
// Bases que têm evoluções no catálogo (ex.: danca-terra → danca-terra-v3, danca-terra-v6).
const BASES_EVOLUCAO = new Set(CARACTERISTICAS.filter((x) => /-v\d+$/.test(x.id)).map((x) => x.id.replace(/-v\d+$/, '')));
export const chaveEvolucao = (c) => {
  const nomeSemV = semAcento(c.nome).replace(/\s*\(?v\.?\s*\d+\)?$/, '');
  const id = (idEvolucao(c) || ID_POR_NOME[nomeSemV] || '').replace(/-v\d+$/, '');
  return BASES_EVOLUCAO.has(id) ? 'evo:' + id : nomeSemV;
};
const versaoEvolucao = (c) => Number((idEvolucao(c) || semAcento(c.nome)).match(/v\.?\s*(\d+)\)?$/)?.[1]) || 1;
// Estilos: a evolução (campo evolui do catálogo) substitui o estilo antigo.
const EVOLUI = Object.fromEntries(CARACTERISTICAS.filter((x) => x.evolui).map((x) => [x.id, x.evolui]));
export const superadaPorEvolucao = (ficha, c) =>
  (ficha.caracteristicas || []).some((o) => o !== c && EVOLUI[idCarac(o)] && EVOLUI[idCarac(o)] === idCarac(c)) ||
  (ficha.caracteristicas || []).some((o) => o !== c && o.nome?.trim() && chaveEvolucao(o) === chaveEvolucao(c) && versaoEvolucao(o) > versaoEvolucao(c));
export function ctxEfeitos(ficha) {
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  const M = (a) => mod(valorBruto(ficha, a));
  const c = classeDe(ficha);
  const r = RACAS[ficha.raca] || {};
  const sub = r.subtipos?.[ficha.subtipo] || {};
  return {
    nivel, M,
    peClasse: c.pePorNivel, vidaBase: c.vidaBase,
    vidaNivel: (r.vida || 0) + (sub.vida || 0) + M('con'),
    racaVida: (r.vida || 0) + (sub.vida || 0), racaPe: (r.pe || 0) + (sub.pe || 0),
    tem: (id) => (ficha.caracteristicas || []).some((x) => idCarac(x) === id),
  };
}
// Regra do Arthur: "acerto" é a perícia Luta.
function acertoEmLuta(t) {
  if (t.acerto) t.pericias.luta = (t.pericias.luta || 0) + t.acerto;
  return t;
}
const cachePassivos = new WeakMap();
// Efeitos passivos (sempre valem e entram no Nível de Poder).
export function efeitosPassivos(ficha) {
  if (cachePassivos.has(ficha)) return cachePassivos.get(ficha);
  const total = VAZIO();
  const ctx = ctxEfeitos(ficha);
  for (const c of ficha.caracteristicas || []) {
    const e = efeitoDe(c);
    if (!e || superadaPorEvolucao(ficha, c)) continue;
    const cx = { ...ctx, valor: c.valor, opcao: c.opcao, nivelPego: c.nivelPego, carac: c };
    if (!e.ativavel) soma(total, marcaFonte(c.nome || 'Característica', e.efeito(cx)));
    else if (e.passivo) soma(total, marcaFonte(c.nome || 'Característica', e.passivo(cx)));
  }
  acertoEmLuta(total);
  cachePassivos.set(ficha, total);
  return total;
}
// O que uma magia ativa pode somar na ficha.
export const BONUS_MAGIA = {
  acerto: 'Luta (acerto)', dano: 'Dano (todos os tipos)', danoFisico: 'Dano físico', danoParcial: 'Dano parcialmente mágico',
  danoMagico: 'Dano mágico', dados: 'Dados de dano', margemCritica: 'Margem de crítico (diminui)', multCritico: 'Multiplicador de crítico',
  rd: 'RD', ca: 'Defesa (CA)',
  pv: 'Vida (PV máx.)', pe: 'PE máx.', cd: 'CD', atencao: 'Atenção',
};
// Magias que acumulam (stacks): o bônus é multiplicado pelo número de stacks.
export const stacksDaMagia = (m) => (m.acumula ? Math.max(1, Number(m.stacks) || 1) : 1);
// Cada bônus pode ficar fora do acúmulo (acumula: false): soma uma vez só, qualquer que seja o número de stacks.
export const stacksDoBonus = (m, b) => (b.acumula === false ? 1 : stacksDaMagia(m));
export function bonusDaMagia(m) {
  const t = VAZIO();
  for (const b of m.bonus || []) {
    if (b.ligado === false) continue; // bônus desligado (a magia foi usada de outra forma)
    const v = (Number(b.valor) || 0) * stacksDoBonus(m, b);
    if (!v || !b.alvo) continue;
    if (b.alvo.startsWith('per:')) t.pericias[b.alvo.slice(4)] = (t.pericias[b.alvo.slice(4)] || 0) + v;
    else if (b.alvo in t && typeof t[b.alvo] === 'number') t[b.alvo] += v;
  }
  return t;
}
// ---------- Escudos (livro, 02/01/2027) ----------
// Campos do item: pvMax, pvAtual, rdEscudo (RD do próprio escudo), pedeProf, conMin, proficiente, completa (Defesa Completa).
export const ehEscudo = (it) => it.tipo === 'escudo';
export const pvEscudo = (it) => Math.max(0, Math.min(Number(it.pvMax) || 0, Number(it.pvAtual ?? it.pvMax) || 0));
// Com 0 PV o escudo quebra: não dá mais CA, RD nem absorção até ser reparado. Sem PV máximo (escudos antigos), nunca quebra.
export const escudoQuebrado = (it) => ehEscudo(it) && Number(it.pvMax) > 0 && pvEscudo(it) === 0;
const caDoItem = (it) => (it.equipado && !escudoQuebrado(it) ? Number(it.ca) || 0 : 0);
export const escudoAtivo = (ficha) => (ficha.itens || []).find((it) => it.equipado && ehEscudo(it) && Number(it.pvMax) > 0 && !escudoQuebrado(it)) || null;
// O Estilo Defensivo (e a evolução) conta como proficiência e tira as penalidades.
const semPenalidadeEscudo = (ficha) => temCarac(ficha, 'estilo-defensivo') || temCarac(ficha, 'estilo-inquebravel');
export function problemasEscudo(ficha, it) {
  if (!it.equipado || !ehEscudo(it) || semPenalidadeEscudo(ficha)) return {};
  return {
    semMagia: !!it.pedeProf && !it.proficiente,
    metade: Number(it.conMin) > 0 && valorAtributo(ficha, 'con') < Number(it.conMin),
  };
}
const escudoPesado = (ficha) => (ficha.itens || []).find((it) => problemasEscudo(ficha, it).metade);

// Efeitos ativados (só nos valores de combate).
function efeitosAtivos(ficha, base) {
  const total = VAZIO();
  const ctx = ctxEfeitos(ficha);
  for (const c of ficha.caracteristicas || []) {
    const e = efeitoDe(c);
    if (e?.ativavel && c.ativo && !superadaPorEvolucao(ficha, c)) {
      const valor = c.valor ?? e.ativavel.padrao?.(base);
      soma(total, marcaFonte(`${c.nome || 'Característica'} (ativa)`, e.efeito({ ...ctx, valor, opcao: c.opcao || e.ativavel.padraoEscolha, base, nivelPego: c.nivelPego })));
    }
  }
  // Itens equipados com bônus. total.itens guarda o que eles deram de CA, RD e CD, que fica fora do Nível de Poder.
  total.itens = { ca: 0, rd: 0, cd: 0 };
  for (const it of ficha.itens || []) {
    if (!it.equipado) continue;
    if (escudoQuebrado(it)) { total.notas.push(`${it.nome || 'Escudo'}: quebrado, sem CA, RD nem absorção até ser reparado na forja.`); continue; }
    const b = bonusDaMagia(it);
    const problemas = problemasEscudo(ficha, it);
    if (problemas.semMagia) b.notas.push(`${it.nome}: sem proficiência, você não consegue usar magias com ele na mão.`);
    if (problemas.metade) b.notas.push(`${it.nome}: Constituição abaixo de ${it.conMin}, metade do deslocamento e do alcance físico.`);
    // Defesa Completa: o bônus passivo do escudo entra de novo.
    if (ehEscudo(it) && it.completa) {
      b.ca = 2 * b.ca + (Number(it.ca) || 0);
      b.rd *= 2;
      b.notas.push(`${it.nome || 'Escudo'} em Defesa Completa: CA e RD do escudo entram de novo, ele leva todo o dano e você não ataca neste turno.`);
    }
    const partes = (it.bonus || []).filter((x) => Number(x.valor) && x.alvo && x.alvo !== 'slots').map((x) => {
      const nome = x.alvo.startsWith('per:') ? (periciaPorId(ficha, x.alvo.slice(4))?.nome || x.alvo.slice(4)) : BONUS_MAGIA[x.alvo];
      return `${fmt(Number(x.valor))} ${nome}`;
    });
    if (partes.length) b.notas.push(`${it.nome || 'Item'} (equipado): ${partes.join(', ')}.`);
    if (it.especial === 'anel-solidao' && it.sozinho) b.notas.push(`${it.nome}: sozinho, sua Afinidade das Trevas vira Afinidade Superior das Trevas.`);

    for (const k of ['ca', 'rd', 'cd']) total.itens[k] += b[k];
    soma(total, marcaFonte(`${it.nome || 'Item'} (equipado)`, b));
  }
  // Magias ativas que dão bônus (o jogador escolhe o que cada uma soma).
  for (const m of ficha.magias || []) {
    if (!m.ativa || !(m.bonus || []).length) continue;
    const b = bonusDaMagia(m);
    const partes = (m.bonus || []).filter((x) => Number(x.valor) && x.alvo && x.ligado !== false).map((x) => {
      const nome = x.alvo.startsWith('per:') ? (periciaPorId(ficha, x.alvo.slice(4))?.nome || x.alvo.slice(4)) : BONUS_MAGIA[x.alvo];
      return `${fmt(Number(x.valor) * stacksDoBonus(m, x))} ${nome}${m.acumula && x.acumula === false ? ' (fixo)' : ''}`;
    });
    const st = m.acumula ? `, ${stacksDaMagia(m)} stack(s)` : '';
    if (partes.length) b.notas.push(`${m.nome || 'Magia'} (ativa${st}): ${partes.join(', ')}.`);
    soma(total, marcaFonte(`${m.nome || 'Magia'} (magia ativa)`, b));
  }
  // Lua cheia do Anel da Solidão Eterna: metade do PE máximo do momento (já com os outros efeitos ligados).
  const anel = (ficha.itens || []).find((it) => it.equipado && it.especial === 'anel-solidao' && it.luaCheia);
  total.luaCheia = 0;
  if (anel) {
    const v = Math.floor(Math.max(0, base.peMax + total.pe) / 2);
    total.pe += v;
    total.luaCheia = v;
    total.notas.push(`${anel.nome}: lua cheia, +${v} PE temporário (metade do PE máximo do momento).`);
  }
  return acertoEmLuta(total);
}

export function pontosGastos(ficha) {
  return ATRIBUTOS.reduce((s, a) => s + ((Number(ficha.atributos?.[a.id]) || 10) - 10), 0);
}

// Valor total de uma perícia.
// Sem treino: mod. Treinado: mod + 5. Mestre: 2×mod + 8 + (nível atual − nível em que virou mestre).
export function bonusPericia(ficha, p) {
  // Predestinado pelo Sangue: perícias de Destreza usam a Força e somam o dobro do modificador
  // (no mestre, que já soma o dobro, continua o dobro).
  const predestinado = p.atributo === 'des' && temCarac(ficha, 'predestinado-sangue');
  // O Escolhido: perícias de Sabedoria ou Inteligência somam as duas.
  const escolhidoMental = (p.atributo === 'sab' || p.atributo === 'int') && temCarac(ficha, 'o-escolhido');
  const m = predestinado ? mod(valorAtributo(ficha, 'for')) * (p.mestre ? 1 : 2)
    : escolhidoMental ? mod(valorAtributo(ficha, 'sab')) + mod(valorAtributo(ficha, 'int'))
    : mod(valorAtributo(ficha, p.atributo));
  const outros = Number(p.outros) || 0;
  const ef = efeitosPassivos(ficha).pericias[p.id] || 0;
  // O Escolhido: Feitiçaria somada no acerto (Luta).
  const escolhido = p.id === 'luta' && temCarac(ficha, 'o-escolhido') ? bonusFeiticaria(ficha) : 0;
  if (p.mestre) {
    const desde = Number(p.nivelMestre ?? ficha.nivel) || 0;
    return 2 * m + 8 + Math.max(0, (Number(ficha.nivel) || 1) - desde) + outros + ef + escolhido;
  }
  if (p.treinado) return m + 5 + outros + ef + escolhido;
  return m + outros + ef + escolhido;
}
export const temCarac = (ficha, id) => (ficha.caracteristicas || []).some((x) => idCarac(x) === id);
const bonusFeiticaria = (ficha) => bonusPericia(ficha, periciaPorId(ficha, 'feiticaria') || { id: 'feiticaria', atributo: 'sab' });

// Como uma perícia foi calculada, linha por linha (a seta "ver cálculo" das perícias).
// Mesmo formato do cálculo dos status: { base, manual, sugerido, combate, total }.
export function explicaPericia(ficha, p, d) {
  const base = [];
  const S = (texto, valor) => base.push({ texto, valor: valor || 0 });
  const L = (lista, texto, valor) => { if (valor) lista.push({ texto, valor }); };
  const NOME = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma' };
  const Mv = (a) => mod(valorAtributo(ficha, a));
  const predestinado = p.atributo === 'des' && temCarac(ficha, 'predestinado-sangue');
  const escolhidoMental = (p.atributo === 'sab' || p.atributo === 'int') && temCarac(ficha, 'o-escolhido');
  let txt, m;
  if (predestinado) { m = Mv('for') * (p.mestre ? 1 : 2); txt = `Mod. Força ${fmt(Mv('for'))}${p.mestre ? '' : ' × 2'} (Predestinado pelo Sangue, no lugar da Destreza)`; }
  else if (escolhidoMental) { m = Mv('sab') + Mv('int'); txt = `Mod. Sabedoria ${fmt(Mv('sab'))} + mod. Inteligência ${fmt(Mv('int'))} (O Escolhido)`; }
  else { m = Mv(p.atributo); txt = `Mod. ${NOME[p.atributo] || p.atributo}`; }
  if (p.mestre) {
    const nivel = Number(ficha.nivel) || 1;
    const desde = Number(p.nivelMestre ?? ficha.nivel) || 0;
    S(`${txt} × 2 (Mestre)`, 2 * m);
    S('Mestre', 8);
    L(base, `Níveis desde que virou mestre (Nv ${desde} → ${nivel})`, Math.max(0, nivel - desde));
  } else {
    S(txt, m);
    if (p.treinado) S('Treinado', 5);
  }
  L(base, 'Outros (somado à mão)', Number(p.outros) || 0);
  for (const f of efeitosPassivos(ficha).fontesPericias || []) if (f.id === p.id) L(base, f.nome, f.valor);
  if (p.id === 'luta' && temCarac(ficha, 'o-escolhido')) L(base, 'O Escolhido: Feitiçaria no acerto', bonusFeiticaria(ficha));
  const sugerido = bonusPericia(ficha, p);
  const combate = [];
  for (const f of d?.combate?.fontesPericias || []) if (f.id === p.id) L(combate, f.nome, f.valor);
  const extraCombate = d?.combate?.pericias?.[p.id] || 0;
  return { base, manual: null, sugerido, combate, total: sugerido + extraCombate };
}

export function periciaPorId(ficha, id) {
  return ficha.pericias?.find((p) => p.id === id);
}

// Quantas perícias treinadas a ficha deveria escolher na criação (classe + extras de raça).
export function limitePericiasTreinadas(ficha) {
  const c = CLASSES[ficha.classe];
  const r = RACAS[ficha.raca];
  const sub = r?.subtipos?.[ficha.subtipo];
  return (c?.pericias || 0) + (r?.periciasExtras || 0) + (sub?.periciasExtras || 0);
}

export function periciasGratisDaRaca(ficha) {
  const r = RACAS[ficha.raca];
  const sub = r?.subtipos?.[ficha.subtipo];
  return [...(r?.periciaGratis || []), ...(sub?.periciaGratis || [])];
}

// Status derivados. Cada um tem um valor "sugerido" e pode ser sobrescrito manualmente.
export function derivados(ficha) {
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  const v = (a) => valorAtributo(ficha, a);
  const M = (a) => mod(v(a));
  // O Escolhido: onde somaria Sabedoria ou Inteligência, soma as duas.
  const escolhido = temCarac(ficha, 'o-escolhido');
  const ehMental = (a) => a === 'int' || a === 'sab';
  const Ms = (a) => (escolhido && ehMental(a) ? M('int') + M('sab') : M(a));
  const mental = escolhido ? M('int') + M('sab') : Math.max(M('int'), M('sab'));
  const c = classeDe(ficha);
  const r = RACAS[ficha.raca] || {};
  const sub = r.subtipos?.[ficha.subtipo] || {};
  const aj = ficha.ajustes || {};

  // PV (regra confirmada pelo Arthur): a vida base da classe entra uma vez só;
  // a cada nível soma a vida da raça + mod. Con. Lutador ainda soma o nível (e no Nv4 o bônus de Con de novo);
  // Demônios somam PV por nível da raça.
  const cls = r.classificacoes?.[ficha.classificacao] || r.classificacoes?.inferior || {};
  const pvRacaNivel = cls.pvPorNivel ?? r.pvPorNivel ?? 0;
  const peRacaNivel = cls.pePorNivel ?? r.pePorNivel ?? 0;
  const brancoSuperior = ficha.raca === 'demonio' && ficha.subtipo === 'branco' && ficha.classificacao && ficha.classificacao !== 'inferior';
  const vidaRaca = (r.vida || 0) + (sub.vida || 0) + pvRacaNivel + (sub.pvPorNivelExtra || 0);
  let pv = c.vidaBase + (vidaRaca + M('con')) * nivel;
  if (ficha.classe === 'lutador') pv += nivel + (nivel >= 4 ? M('con') * nivel : 0);
  if (brancoSuperior) pv += 12;
  pv += Number(aj.pv) || 0;

  // PE — 6 de base (todo ser) + PE por nível da classe × nível (+ bônus mental da classe) + PE da raça.
  let pePorNivel = c.pePorNivel;
  // O Escolhido: metade de cada um (Sab e Int, cada um com o mínimo de +1) e depois soma.
  if (ficha.classe === 'mesclado') pePorNivel += escolhido ? peMesclado(M('sab')) + peMesclado(M('int')) : peMesclado(mental);
  if (ficha.classe === 'mago') pePorNivel += mental;
  let pe = PE_BASE + pePorNivel * nivel + (r.pe || 0) + (sub.pe || 0) + peRacaNivel * nivel + (brancoSuperior ? 10 : 0);
  if (r.peSomaMental) pe += mental + (nivel >= 6 ? 2 * nivel : 0);
  pe += Number(aj.pe) || 0;

  // RD base
  let rd = 0;
  if (ficha.classe === 'lutador') rd = nivel + M('des') + M('con');
  if (ficha.classe === 'mesclado') rd = M('des');
  if (ficha.classe === 'mago' && nivel >= 4) rd = mental;
  if (ficha.classe === 'desbravador' && nivel >= 4 && ficha.desbravadorDes) rd = nivel;
  if (ficha.raca === 'gigante') rd += 5 + nivel + M('for'); // Pele de Ferro + bônus de Força
  rd += sub.rd || 0; // Demônio Vermelho: +2 RD
  rd += Number(aj.rd) || 0;

  // CA base = 8 + Nível + mod Con + mod Des (Gigante soma For no lugar de Des).
  // Regra do Arthur: os modificadores negativos nunca deixam a CA base abaixo de 8 + Nível.
  // Mestre nos testes de resistência (regra do Arthur):
  // Vontade → nível ×3 na CD (no lugar de ×2); Reflexo → +1 Reação; Fortitude → mod. Con ×2 na CA.
  const mestreEm = (id) => !!(ficha.pericias || []).find((p) => p.id === id)?.mestre;
  const conCa = mestreEm('fortitude') ? 2 * M('con') : M('con');
  let ca = 8 + nivel + Math.max(0, conCa + (ficha.raca === 'gigante' ? M('for') : M('des')));
  ca += Number(aj.ca) || 0;
  // Armaduras e escudos equipados somam na CA mostrada (não entram na CA base do cálculo de poder).
  const caItens = (ficha.itens || []).reduce((s, i) => s + caDoItem(i), 0);

  // CD base = 10 + 2×Nível + mod Des + mod For. Os dois atributos podem ser trocados na ficha
  // (algumas classes substituem o modificador). Bônus de classe do livro somam por cima.
  const [cdA, cdB] = ficha.cdAtributos || ['des', 'for'];
  const cdMods = escolhido && ehMental(cdA) && ehMental(cdB) ? M('int') + M('sab') : Ms(cdA) + Ms(cdB);
  let cd = 10 + (mestreEm('vontade') ? 3 : 2) * nivel + cdMods;
  if (ficha.classe === 'mesclado') cd += mental;
  if (ficha.classe === 'mago') cd += M('int') + M('sab');
  if (ficha.classe === 'desbravador' && ficha.desbravadorInt) cd += M('int');
  cd += Number(aj.cd) || 0;
  // Somas extras na CD escolhidas pelo jogador (bônus do mestre, perícias etc.).
  const cdExtras = [];
  for (const x of ficha.cdExtras || []) {
    let val = 0;
    if (x.fonte === 'fixo') val = Number(x.valor) || 0;
    else if (x.fonte === 'nivel') val = nivel;
    else if (x.fonte?.startsWith('mod:')) val = Ms(x.fonte.slice(4));
    else if (x.fonte?.startsWith('per:')) {
      const p = periciaPorId(ficha, x.fonte.slice(4));
      val = p ? bonusPericia(ficha, p) : 0;
    }
    if (x.fonte !== 'fixo') val *= Number(x.vezes) || 1;
    cdExtras.push({ ...x, total: val });
    cd += val;
  }

  // Efeitos passivos das características
  const ep = efeitosPassivos(ficha);
  pv += ep.pv; pe += ep.pe; ca += ep.ca; rd += ep.rd; cd += ep.cd;
  // Aumentos em porcentagem do PE total (Aura de Rei +30%), por cima de tudo.
  if (ep.pePct) pe += Math.floor(pe * ep.pePct);
  // Domador de Magia (regra do Arthur): +⅓ do PE máximo que a ficha tinha no nível em que pegou a característica,
  // depois de todas as somas daquele nível. O valor fica fixo e não cresce nos níveis seguintes.
  const domador = domadorPe(ficha, nivel, pe);
  pe += domador.valor;
  // O Escolhido: Feitiçaria somada na CD.
  if (temCarac(ficha, 'o-escolhido')) cd += bonusFeiticaria(ficha);

  const man = ficha.manual || {};
  const pick = (k, val) => (man[k] !== null && man[k] !== undefined && man[k] !== '' ? Number(man[k]) : val);

  const out = {
    nivel,
    pvMax: pick('pv', pv),
    peMax: pick('pe', pe),
    rd: pick('rd', rd),
    ca: pick('ca', ca),
    caItens,
    caTotal: pick('ca', ca) + caItens,
    cd: pick('cd', cd),
    sugerido: { pv, pe, rd, ca, cd },
    cdExtras,
  };
  out.atencao = 10 + bonusPericia(ficha, periciaPorId(ficha, 'percepcao') || { atributo: 'sab' }) + ep.atencao;
  // Valores de combate: base + itens equipados + efeitos ativados (não mudam o Nível de Poder).
  const base = {
    pvMax: out.pvMax, peMax: out.peMax, ca: out.ca, rd: out.rd, cd: out.cd,
    // PE máximo que a ficha teria no nível 4 (para efeitos que só contam o PE ganho do nível 5 em diante).
    get pe4() {
      return nivel >= 5 ? derivados({ ...ficha, nivel: 4, caracteristicas: (ficha.caracteristicas || []).map((c) => ({ ...c, ativo: false })) }).peMax : out.peMax;
    },
    pericia: (id) => bonusPericia(ficha, periciaPorId(ficha, id) || { atributo: 'con' }),
  };
  const ea = efeitosAtivos(ficha, base);
  // Condições (Atordoado, Queimado...): penalidades só nos valores de combate, fora do Nível de Poder.
  const pen = penalidades(ficha, {
    nivel, rd: out.rd + ea.rd, atencao: out.atencao + ea.atencao + (ea.pericias.percepcao || 0),
  });
  const ec = soma(VAZIO(), ea);
  for (const { nome, ...p } of pen.partes) soma(ec, marcaFonte(nome, p));
  out.combate = {
    pvMax: out.pvMax + ea.pv,
    peMax: Math.max(0, out.peMax + ea.pe),
    ca: out.caTotal + ec.ca,
    rd: out.rd + ec.rd,
    cd: out.cd + ea.cd,
    atencao: out.atencao + ec.atencao + (ec.pericias.percepcao || 0),
    pericias: ec.pericias,
    fontesPericias: ec.fontesPericias,
    desvantagem: pen.desvantagem,
    acerto: ep.acerto + ea.acerto,
    dano: ep.dano + ea.dano,
    danoFisico: ep.danoFisico + ea.danoFisico,
    danoParcial: ep.danoParcial + ea.danoParcial,
    danoMagico: ep.danoMagico + ea.danoMagico,
    dados: ep.dados + ea.dados,
    margemCritica: ep.margemCritica + ea.margemCritica,
    multCritico: ep.multCritico + ea.multCritico,
    fontesDano: [...ep.fontesDano, ...ea.fontesDano],
    notas: [
      ...(mestreEm('vontade') ? [`Mestre em Vontade: nível ×3 na CD (+${nivel}).`] : []),
      ...(mestreEm('reflexo') ? ['Mestre em Reflexo: você tem uma Reação adicional.'] : []),
      ...(mestreEm('fortitude') ? [`Mestre em Fortitude: mod. de Constituição ×2 na CA.`] : []),
      ...ep.notas, ...ea.notas, ...pen.notas,
    ],
    luaCheia: ea.luaCheia || 0,
  };
  // Vontade de Vencer: liga sozinha com menos da metade dos PV máximos.
  if (temCarac(ficha, 'vontade-vencer')) {
    const baixo = (ficha.pvAtual ?? out.combate.pvMax) < out.combate.pvMax / 2;
    out.combate.notas.push(baixo ? 'Vontade de Vencer LIGADA: vantagem em testes de ataque e na CD.' : 'Vontade de Vencer: liga com menos da metade dos PV (vantagem em testes de ataque e na CD).');
  }
  // O Nível de Poder usa os valores com os efeitos ativados e os itens equipados
  // Regra do Arthur (02/01/2027): CA, RD e CD contam o valor base mais o que magias e características aumentam;
  // nenhum item conta nesses três. Vida e PE de itens continuam contando.
  const armaduras = (ficha.itens || []).filter((i) => i.equipado && (i.tipo === 'armadura' || i.tipo === 'escudo'));
  const bonusArmadura = (alvo) => armaduras.reduce((s, i) => s + (i.bonus || []).filter((b) => b.alvo === alvo).reduce((t, b) => t + (Number(b.valor) || 0), 0), 0);
  // Testes de resistência dados por armaduras e escudos também ficam fora do poder.
  const periciasPoder = { ...ea.pericias };
  for (const id of ['fortitude', 'reflexo', 'vontade']) {
    const b = bonusArmadura('per:' + id);
    if (b) periciasPoder[id] = (periciasPoder[id] || 0) - b;
  }
  out.calc = {
    nivel,
    pvMax: out.pvMax + ea.pv,
    peMax: Math.max(0, out.peMax + ea.pe),
    ca: out.ca + ea.ca - ea.itens.ca,
    rd: out.rd + ea.rd - ea.itens.rd,
    cd: out.cd + ea.cd - ea.itens.cd,
    periciasExtra: periciasPoder,
  };
  out.poder = calculoPoder(ficha, out.calc);
  out.iniciativa = iniciativa(ficha);
  out.explica = explicaStatus({
    ficha, nivel, M, mental, c, r, sub, aj, ep, ea: { ...ec, luaCheia: ea.luaCheia }, out, man, mestreEm,
    vidaRaca, pvRacaNivel, peRacaNivel, brancoSuperior, pePorNivel, conCa, cdA, cdB, cdExtras, domador,
  });
  return out;
}

// Mesclado: soma por nível a metade do maior mod. mental (para baixo); com mod. positivo, no mínimo +1 (regra do Arthur).
export const peMesclado = (mental) => (mental > 0 ? Math.max(1, Math.floor(mental / 2)) : Math.floor(mental / 2));

// Domador de Magia: ⅓ do PE máximo (sem o próprio Domador) no nível em que foi pego.
const ehDomador = (c) => c.catalogo === 'domador-magia' || semAcento(c.nome) === 'domador de magia';
function domadorPe(ficha, nivel, peAgora) {
  const c = (ficha.caracteristicas || []).find(ehDomador);
  if (!c) return { valor: 0 };
  const nivelPego = Math.min(nivel, Math.max(1, Number(c.nivelPego) || nivel));
  const base = nivelPego === nivel
    ? peAgora
    : derivados({ ...ficha, nivel: nivelPego, manual: { ...(ficha.manual || {}), pe: null }, caracteristicas: (ficha.caracteristicas || []).filter((x) => !ehDomador(x)).map((x) => ({ ...x, ativo: false })) }).sugerido.pe;
  return { valor: Math.floor(base / 3), base, nivel: nivelPego };
}

// Bônus de Iniciativa: automático (mod. de Destreza) ou digitado pela pessoa.
export function iniciativa(ficha) {
  // Estilo Ultra-Veloz: + metade do nível.
  const estilo = temCarac(ficha, 'estilo-ultra-veloz') ? Math.floor((Number(ficha.nivel) || 1) / 2) : 0;
  const auto = mod(valorAtributo(ficha, 'des')) + estilo;
  const manual = !!ficha.iniciativaManual;
  return { auto, estilo, manual, valor: manual ? Number(ficha.iniciativa) || 0 : auto };
}

const NOME_ATR = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma' };
// Como cada status foi calculado, linha por linha (a seta "ver cálculo" da ficha).
// Cada status: { base: [{texto, valor}], manual (valor digitado ou null), sugerido, combate: [{texto, valor}], total }.
function explicaStatus(x) {
  const { ficha, nivel, M, mental, c, r, sub, aj, ep, ea, out, man, mestreEm } = x;
  const L = (lista, texto, valor) => { if (valor) lista.push({ texto, valor }); };
  const S = (lista, texto, valor) => lista.push({ texto, valor: valor || 0 }); // mostra mesmo quando é 0
  const fontes = (lista, fs, k, sufixo = '') => { for (const f of fs || []) L(lista, f.nome + sufixo, f[k] || 0); };
  const manualDe = (k) => (man[k] !== null && man[k] !== undefined && man[k] !== '' ? Number(man[k]) : null);
  const nomeRaca = [r.nome, sub.nome].filter(Boolean).join(' · ') || 'raça';
  const escolhido = temCarac(ficha, 'o-escolhido');
  const maiorMental = escolhido ? 'Sab + Int, O Escolhido' : M('int') >= M('sab') ? 'Int' : 'Sab';

  // PV
  const pv = [];
  L(pv, `Vida base da classe (${c.nome})`, c.vidaBase);
  L(pv, `Vida da raça por nível (${nomeRaca}: ${x.vidaRaca}) × Nv ${nivel}`, x.vidaRaca * nivel);
  S(pv, `Mod. Con (${fmt(M('con'))}) × Nv ${nivel}`, M('con') * nivel);
  if (ficha.classe === 'lutador') {
    L(pv, `Lutador: + Nível`, nivel);
    if (nivel >= 4) L(pv, `Lutador (Nv 4+): mod. Con (${fmt(M('con'))}) × Nv ${nivel} de novo`, M('con') * nivel);
  }
  if (x.brancoSuperior) L(pv, 'Demônio Branco Superior', 12);
  L(pv, 'Ajuste na aba Ajustes', Number(aj.pv) || 0);
  fontes(pv, ep.fontesStatus, 'pv');

  // PE
  const pe = [];
  L(pe, 'PE base (todo ser)', PE_BASE);
  L(pe, `PE por nível da classe (${c.nome}: ${c.pePorNivel}) × Nv ${nivel}`, c.pePorNivel * nivel);
  if (ficha.classe === 'mesclado') {
    if (escolhido) {
      const ps = peMesclado(M('sab'));
      const pi = peMesclado(M('int'));
      S(pe, `Mesclado (O Escolhido): metade de cada mod. mental, mínimo 1 (Sab ${fmt(M('sab'))} → ${ps}, Int ${fmt(M('int'))} → ${pi}) × Nv ${nivel}`, (ps + pi) * nivel);
    } else S(pe, `Mesclado: metade do maior mod. mental, mínimo 1 (${maiorMental} ${fmt(mental)} → ${peMesclado(mental)}) × Nv ${nivel}`, peMesclado(mental) * nivel);
  }
  if (ficha.classe === 'mago') L(pe, `Mago: ${escolhido ? '' : 'maior '}mod. mental (${maiorMental} ${fmt(mental)}) × Nv ${nivel}`, mental * nivel);
  L(pe, `PE da raça (${nomeRaca})`, (r.pe || 0) + (sub.pe || 0));
  L(pe, `PE por nível da raça (${x.peRacaNivel}) × Nv ${nivel}`, x.peRacaNivel * nivel);
  if (x.brancoSuperior) L(pe, 'Demônio Branco Superior', 10);
  if (r.peSomaMental) {
    L(pe, `${r.nome}: ${escolhido ? '' : 'maior '}mod. mental (${maiorMental})`, mental);
    if (nivel >= 6) L(pe, `${r.nome} (Nv 6+): 2 × Nv ${nivel}`, 2 * nivel);
  }
  L(pe, 'Ajuste na aba Ajustes', Number(aj.pe) || 0);
  fontes(pe, ep.fontesStatus, 'pe');
  if (ep.pePct) {
    const antes = pe.reduce((s, l) => s + l.valor, 0);
    const nomes = (ep.fontesStatus || []).filter((f) => f.pePct).map((f) => `${f.nome} +${Math.round(f.pePct * 100)}%`).join(', ');
    L(pe, `${nomes} (sobre ${antes})`, Math.floor(antes * ep.pePct));
  }
  if (x.domador.valor) L(pe, `Domador de Magia: ⅓ de ${x.domador.base} PE (PE máximo no Nv ${x.domador.nivel}, quando foi pego)`, x.domador.valor);

  // CA
  const ca = [];
  L(ca, 'Base', 8);
  L(ca, 'Nível', nivel);
  const segundo = ficha.raca === 'gigante' ? 'For' : 'Des';
  const somaMods = x.conCa + (ficha.raca === 'gigante' ? M('for') : M('des'));
  const txtCon = mestreEm('fortitude') ? `Mod. Con ×2 (Mestre em Fortitude) ${fmt(x.conCa)}` : `Mod. Con ${fmt(x.conCa)}`;
  const txtSeg = `mod. ${segundo} ${fmt(ficha.raca === 'gigante' ? M('for') : M('des'))}${ficha.raca === 'gigante' ? ' (Gigante usa For no lugar de Des)' : ''}`;
  ca.push({ texto: `${txtCon} + ${txtSeg}${somaMods < 0 ? ' (negativo conta como 0)' : ''}`, valor: Math.max(0, somaMods) });
  L(ca, 'Ajuste na aba Ajustes', Number(aj.ca) || 0);
  fontes(ca, ep.fontesStatus, 'ca');

  // RD
  const rd = [];
  if (ficha.classe === 'lutador') { L(rd, 'Lutador: Nível', nivel); L(rd, `Lutador: mod. Des`, M('des')); L(rd, `Lutador: mod. Con`, M('con')); }
  if (ficha.classe === 'mesclado') L(rd, 'Mesclado: mod. Des', M('des'));
  if (ficha.classe === 'mago' && nivel >= 4) L(rd, `Mago (Nv 4+): ${escolhido ? '' : 'maior '}mod. mental (${maiorMental})`, mental);
  if (ficha.classe === 'desbravador' && nivel >= 4 && ficha.desbravadorDes) L(rd, 'Desbravador (Nv 4+): Nível', nivel);
  if (ficha.raca === 'gigante') { L(rd, 'Pele de Ferro (Gigante)', 5); L(rd, 'Pele de Ferro: Nível', nivel); L(rd, 'Pele de Ferro: mod. For', M('for')); }
  L(rd, `${nomeRaca}`, sub.rd || 0);
  L(rd, 'Ajuste na aba Ajustes', Number(aj.rd) || 0);
  fontes(rd, ep.fontesStatus, 'rd');

  // CD
  const cd = [];
  L(cd, 'Base', 10);
  L(cd, mestreEm('vontade') ? `Nível × 3 (Mestre em Vontade)` : 'Nível × 2', (mestreEm('vontade') ? 3 : 2) * nivel);
  if (escolhido && ['int', 'sab'].includes(x.cdA) && ['int', 'sab'].includes(x.cdB)) S(cd, 'Mod. Sab + Int (O Escolhido)', M('int') + M('sab'));
  else for (const a of [x.cdA, x.cdB]) {
    const mental2 = escolhido && (a === 'int' || a === 'sab');
    S(cd, mental2 ? `Mod. ${NOME_ATR[a]} → Sab + Int (O Escolhido)` : `Mod. ${NOME_ATR[a] || a}`, mental2 ? M('int') + M('sab') : M(a));
  }
  if (ficha.classe === 'mesclado') L(cd, `Mesclado: ${escolhido ? '' : 'maior '}mod. mental (${maiorMental})`, mental);
  if (ficha.classe === 'mago') { L(cd, 'Mago: mod. Int', M('int')); L(cd, 'Mago: mod. Sab', M('sab')); }
  if (ficha.classe === 'desbravador' && ficha.desbravadorInt) L(cd, 'Desbravador: mod. Int', M('int'));
  L(cd, 'Ajuste na aba Ajustes', Number(aj.cd) || 0);
  for (const e of x.cdExtras) {
    const nome = e.fonte === 'fixo' ? 'Valor fixo' : e.fonte === 'nivel' ? 'Nível' : e.fonte?.startsWith('mod:') ? `Mod. ${NOME_ATR[e.fonte.slice(4)] || e.fonte.slice(4)}` : `Perícia ${periciaPorId(ficha, e.fonte?.slice(4))?.nome || ''}`;
    const vezes = e.fonte !== 'fixo' && (Number(e.vezes) || 1) !== 1 ? ` × ${e.vezes}` : '';
    L(cd, `Soma na CD: ${nome}${vezes}${e.motivo ? ` (${e.motivo})` : ''}`, e.total);
  }
  fontes(cd, ep.fontesStatus, 'cd');
  if (temCarac(ficha, 'o-escolhido')) L(cd, 'O Escolhido: Feitiçaria', bonusFeiticaria(ficha));

  // Atenção
  const at = [];
  L(at, 'Base', 10);
  S(at, 'Perícia Percepção', bonusPericia(ficha, periciaPorId(ficha, 'percepcao') || { atributo: 'sab' }));
  fontes(at, ep.fontesStatus, 'atencao');

  // Combate (itens equipados e efeitos ligados)
  const comb = (k, extraK) => {
    const l = [];
    fontes(l, ea.fontesStatus, k);
    if (extraK) fontes(l, ea.fontesStatus, extraK, ' (Percepção)');
    return l;
  };
  const caComb = [];
  for (const it of ficha.itens || []) L(caComb, `${it.nome || 'Item'} (CA da armadura/escudo)`, caDoItem(it));
  caComb.push(...comb('ca'));
  const peComb = comb('pe');
  if (ea.luaCheia) L(peComb, 'Anel da Solidão Eterna (lua cheia): metade do PE máximo', ea.luaCheia);

  const monta = (k, base, combate, total) => ({ base, manual: manualDe(k), sugerido: out.sugerido[k], combate, total });
  const ini = iniciativa(ficha);
  return {
    pv: monta('pv', pv, comb('pv'), out.combate.pvMax),
    pe: monta('pe', pe, peComb, out.combate.peMax),
    ca: monta('ca', ca, caComb, out.combate.ca),
    rd: monta('rd', rd, comb('rd'), out.combate.rd),
    cd: monta('cd', cd, comb('cd'), out.combate.cd),
    atencao: { base: at, manual: null, sugerido: out.atencao, combate: comb('atencao', 'percepcao'), total: out.combate.atencao },
    iniciativa: { base: ini.manual ? [] : [{ texto: 'Mod. Destreza', valor: ini.auto - ini.estilo }, ...(ini.estilo ? [{ texto: 'Estilo Ultra-Veloz (metade do nível)', valor: ini.estilo }] : [])], manual: ini.manual ? ini.valor : null, sugerido: ini.auto, combate: [], total: ini.valor },
  };
}

// Cálculo de Poder (livro):
// Força = (PV + pontos de Con e For + CA base + Fortitude) × Nível
export const PE_BASE = 6;

// Magia = (PE + pontos de Int e Sab + soma do custo das Magias + Feitiçaria) × Nível
// Espírito = CD base + (pontos de Des e Car + nº de perícias treinadas + RD base + Vontade) × Nível
//            + bônus fixos das Características (fora da multiplicação)
// Mestre em uma perícia conta como duas perícias treinadas.
export function calculoPoder(ficha, d) {
  const nivel = d.nivel;
  const v = (a) => valorAtributo(ficha, a);
  const per = (id) => {
    const p = periciaPorId(ficha, id);
    return (p ? bonusPericia(ficha, p) : 0) + (d.periciasExtra?.[id] || 0);
  };
  const treinadas = (ficha.pericias || []).reduce((s, p) => s + (p.mestre ? 2 : p.treinado ? 1 : 0), 0);
  // Soma o PE das magias (cada ponto de custo = 2 PE), não o número do custo.
  const custoMagias = (ficha.magias || []).reduce((s, m) => s + (Number(m.custo) || 0) * 2, 0);
  // Evoluções com o mesmo nome (Dança da Terra, v3, v6) contam uma vez só: vale o maior bônus.
  const porNome = {};
  for (const c of ficha.caracteristicas || []) {
    if (!c.nome?.trim()) continue;
    const chave = chaveEvolucao(c);
    porNome[chave] = Math.max(porNome[chave] || 0, TIPOS_CARACTERISTICA[tipoEfetivo(c)]?.bonus || 0);
  }
  const bonusCarac = Object.values(porNome).reduce((s, b) => s + b, 0);

  // Ajustes pessoais do cálculo (características caseiras do mestre).
  const pc = ficha.poderCustom || {};
  const valorFonte = (f) => {
    if (!f) return 0;
    if (f.startsWith('attr:')) return v(f.slice(5));
    if (f.startsWith('per:')) return per(f.slice(4));
    return { pv: d.pvMax, pe: d.peMax, ca: d.ca, rd: d.rd, cd: d.cd, nivel }[f] ?? 0;
  };
  const extra = { forca: { dentro: 0, fora: 0 }, magia: { dentro: 0, fora: 0 }, espirito: { dentro: 0, fora: 0 } };
  for (const x of pc.extras || []) {
    const alvo = extra[x.nivel];
    if (!alvo) continue;
    const val = x.fonte === 'fixo' ? Number(x.valor) || 0 : valorFonte(x.fonte) * (Number(x.vezes) || 1);
    alvo[x.dentro ? 'dentro' : 'fora'] += val;
  }
  const cdDentro = !!pc.cdDentro;

  const forca = (d.pvMax + v('con') + v('for') + d.ca + per('fortitude') + extra.forca.dentro) * nivel + extra.forca.fora;
  const magia = (d.peMax + v('int') + v('sab') + custoMagias + per('feiticaria') + extra.magia.dentro) * nivel + extra.magia.fora;
  const espirito = (cdDentro ? 0 : d.cd) + (v('des') + v('car') + treinadas + d.rd + per('vontade') + (cdDentro ? d.cd : 0) + extra.espirito.dentro) * nivel + bonusCarac + extra.espirito.fora;
  return { forca, magia, espirito, total: forca + magia + espirito, treinadas, custoMagias, bonusCarac, extra, cdDentro };
}

// Comparação de poder entre dois totais (Bônus de Poder / Bônus de Poder Avançado)
export function comparaPoder(meu, outro) {
  if (!meu || !outro) return null;
  if (outro >= meu * 4) return 'O oponente tem 4× ou mais do seu poder: −4 em acerto e Reflexo.';
  if (outro > meu * 2) return 'O oponente tem mais que o dobro do seu poder: −2 em testes de acerto.';
  if (meu >= outro * 4) return 'Você tem 4× ou mais do poder do oponente: dupla vantagem nos ataques, +2 CD e RD por inimigo.';
  if (meu > outro * 2) return 'Você tem mais que o dobro do poder do oponente: vantagem nos ataques e +1 CD por inimigo.';
  return 'Poderes equilibrados: sem bônus de poder.';
}

// Proporção de Poder (livro): magias com teste contra a CD comparam o nível de poder ligado ao atributo do teste.
// Força → Constituição e Força; Magia → Inteligência e Sabedoria; Espírito → Destreza e Carisma.
export const NIVEIS_PROPORCAO = [
  { id: 'forca', nome: 'Força', atributos: 'Con e For' },
  { id: 'magia', nome: 'Magia', atributos: 'Int e Sab' },
  { id: 'espirito', nome: 'Espírito', atributos: 'Des e Car' },
];
export function proporcaoPoder(meu, alvo) {
  if (!meu || !alvo) return null;
  if (alvo > meu * 4) return 'mais de 4× o seu: o alvo não é afetado, e você faz o mesmo teste para ver se a sua própria magia te atinge.';
  if (alvo >= meu * 2) return '2× o seu ou mais: o alvo não é afetado pela magia.';
  return 'a magia funciona normalmente.';
}

// Luz, Trevas e Natureza são opostas: em situações normais não ficam juntas na mesma pessoa.
export function afinidadesOpostas(ficha) {
  const nomes = (ficha.caracteristicas || []).map((c) => semAcento(c.nome)).filter((n) => n.startsWith('afinidade'));
  const tem = [['Luz', 'luz'], ['Trevas', 'trevas'], ['Natureza', 'natureza']].filter(([, k]) => nomes.some((n) => new RegExp(`\\b${k}\\b`).test(n))).map(([n]) => n);
  return tem.length > 1 ? tem : [];
}

// Magias Integradas (livro): cada nova custa 2 slots de Magia Derivada ou 3 upgrades já feitos.
// ficha.inata.integradas = [{ id, nome, efeito, paga: 'slots' | 'upgrades', de: [ids das magias que perderam upgrade] }].
// Os upgrades sacrificados saem das magias, mas os slots deles continuam gastos.
export const INTEGRADA_SLOTS = 2;
export const INTEGRADA_UPGRADES = 3;
export const slotsIntegradas = (ficha) =>
  (ficha.inata?.integradas || []).reduce((t, x) => t + (x.paga === 'upgrades' ? INTEGRADA_UPGRADES : INTEGRADA_SLOTS), 0);
const mudaUpgrades = (magias, ids, n) => magias.map((m) => {
  const k = ids.filter((id) => id === m.id).length;
  return k ? { ...m, melhorias: Math.max(0, melhoriasMagia(m) + n * k) } : m;
});
export function criaIntegrada(ficha, nova) {
  const de = nova.paga === 'upgrades' ? nova.de : [];
  return {
    ...ficha,
    magias: mudaUpgrades(ficha.magias || [], de, -1),
    inata: { ...(ficha.inata || {}), integradas: [...(ficha.inata?.integradas || []), { ...nova, de }] },
  };
}
// Apagar devolve os slots ou os upgrades.
export function tiraIntegrada(ficha, id) {
  const x = (ficha.inata?.integradas || []).find((i) => i.id === id);
  if (!x) return ficha;
  return {
    ...ficha,
    magias: mudaUpgrades(ficha.magias || [], x.de || [], 1),
    inata: { ...ficha.inata, integradas: ficha.inata.integradas.filter((i) => i.id !== id) },
  };
}

// Nível de custo máximo de magia: 3 no nível 1, +1 a cada 3 níveis (4 no nível 4, 5 no 7...).
export function custoMaximoMagia(nivel) {
  return 3 + Math.floor((Math.max(1, nivel) - 1) / 3);
}

// Slots de Magia Derivada (livro + regra do Arthur):
// - 3 magias no nível 1; cada nível par dá +1 slot (Fadas: +2 por nível par a partir do nível 6).
// - Demônio Branco: no máximo 1 Magia Derivada.
// - Em vez de criar magia nova, o slot pode ser sacrificado para melhorar uma magia existente. Cada magia guarda quantos
//   upgrades recebeu em `melhorias`; `slotsMelhoria` são os das fichas antigas, contados sem dizer em qual magia foram.
// - Magias de raça/base (ex.: Chamas Negras do Demônio Vermelho) não ocupam slot.
export const SLOTS_INICIAIS = 3;
export const melhoriasMagia = (m) => Math.max(0, Number(m?.melhorias) || 0);
// Soma ou tira um upgrade da magia. Se a ficha tem upgrades antigos sem magia marcada, usa um deles em vez de gastar outro slot.
export function mudaMelhoria(ficha, id, delta) {
  const semMagia = Math.max(0, Number(ficha.slotsMelhoria) || 0);
  return {
    ...ficha,
    magias: ficha.magias.map((m) => (m.id === id ? { ...m, melhorias: Math.max(0, melhoriasMagia(m) + delta) } : m)),
    ...(delta > 0 && semMagia > 0 ? { slotsMelhoria: Math.max(0, semMagia - delta) } : {}),
  };
}
export function slotsMagia(ficha) {
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  let porNivel = 0;
  let racial = 0;
  for (let l = 2; l <= nivel; l += 2) {
    porNivel += 1;
    if (ficha.raca === 'fada' && l >= 6) racial += 1;
  }
  const ajuste = Number(ficha.ajustes?.slots) || 0;
  // Itens equipados que dão slots de magia (ex.: Anel da Solidão Eterna).
  const slotsItens = (ficha.itens || []).filter((i) => i.equipado).reduce((t, i) => t + (i.bonus || []).filter((b) => b.alvo === 'slots').reduce((u, b) => u + (Number(b.valor) || 0), 0), 0);
  // Características que dão slots (O Escolhido, Domador de Magia).
  const slotsCarac = efeitosPassivos(ficha).slots || 0;
  let total = SLOTS_INICIAIS + porNivel + racial + ajuste + slotsItens + slotsCarac;
  const branco = ficha.raca === 'demonio' && ficha.subtipo === 'branco';
  if (branco) total = Math.min(total, 1);
  const semMagia = Math.max(0, Number(ficha.slotsMelhoria) || 0);
  const melhoradas = (ficha.magias || []).filter((m) => melhoriasMagia(m) > 0);
  const melhorias = semMagia + melhoradas.reduce((t, m) => t + melhoriasMagia(m), 0);
  const magias = (ficha.magias || []).filter((m) => !m.racial).length;
  const integradas = slotsIntegradas(ficha);
  const proximoNivel = nivel % 2 === 0 ? nivel + 2 : nivel + 1;
  const ganhoProximo = ficha.raca === 'fada' && proximoNivel >= 6 ? 2 : 1;
  return { total, porNivel, racial, ajuste, slotsItens, slotsCarac, branco, melhorias, melhoradas, semMagia, magias, integradas, usados: magias + melhorias + integradas, livres: total - magias - melhorias - integradas, proximoNivel, ganhoProximo };
}

// Domador de Magia: duas magias escolhidas (bloco ligado na magia) gastam 2 PE a menos ao usar.
// Só o PE gasto muda: o Nível de Custo e o PE da magia no Cálculo de Poder continuam o mesmo.
export const DOMADOR_MAX = 2;
export const DOMADOR_REDUCAO = 2;
export const temDomador = (ficha) => (ficha.caracteristicas || []).some(ehDomador);
export function peGastoMagia(ficha, m) {
  const cheio = (Number(m.custo) || 0) * 2;
  return m.domador && temDomador(ficha) ? Math.max(0, cheio - DOMADOR_REDUCAO) : cheio;
}

// Custo máximo de uma magia NOVA criada num slot: máximo − 1 (Magos podem criar já no máximo).
export function custoMaximoNovaMagia(ficha) {
  const max = custoMaximoMagia(Number(ficha.nivel) || 1);
  return ficha.classe === 'mago' ? max : max - 1;
}

export const fmt = (n) => (n >= 0 ? '+' + n : String(n));

// ---------- Criação e evolução ----------
// Classes que recebem um Estilo de Combate no nível 4.
const ESTILO_NV4 = ['lutador', 'mesclado'];

// O que falta fazer na ficha. nivel1: só o que é da criação do personagem.
export function pendencias(ficha, { nivel1 = false } = {}) {
  const out = [];
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  if (!ficha.nome?.trim()) out.push({ aba: 'inicio', texto: 'Dê um nome ao personagem.' });
  const gastos = pontosGastos(ficha);
  if (nivel1) {
    // Pontos iniciais só importam na criação do nível 1.
    if (gastos < PONTOS_INICIAIS) out.push({ aba: 'atributos', texto: `Distribua ${PONTOS_INICIAIS - gastos} ponto(s) de atributo.` });
    if (gastos > PONTOS_INICIAIS) out.push({ aba: 'atributos', texto: `Você usou ${gastos - PONTOS_INICIAIS} ponto(s) de atributo a mais.` });
  } else {
    // Depois do nível 1: só avisa se algum atributo passar do limite (30, ou o que a ficha definir).
    const lim = Math.max(MAX_ATRIBUTO, Number(ficha.limiteAtributo) || MAX_ATRIBUTO);
    // Força Incomparável: a Força pode ir até 35.
    const forca35 = temCarac(ficha, 'forca-incomparavel');
    const acima = ATRIBUTOS.filter((a) => valorBruto(ficha, a.id) > lim && !(forca35 && a.id === 'for')).map((a) => a.nome);
    if (acima.length) out.push({ aba: 'atributos', texto: `${acima.join(', ')} passa${acima.length > 1 ? 'm' : ''} do limite de ${lim}.` });
    if (forca35 && valorAtributo(ficha, 'for') > Math.max(lim, 35)) out.push({ aba: 'atributos', texto: `Força passa do limite de ${Math.max(lim, 35)} (Força Incomparável).` });
  }
  const gratis = periciasGratisDaRaca(ficha);
  const escolhidas = (ficha.pericias || []).filter((p) => (p.treinado || p.mestre) && !gratis.includes(p.id)).length;
  const limite = limitePericiasTreinadas(ficha);
  if (escolhidas < limite) out.push({ aba: 'pericias', texto: `Escolha ${limite - escolhidas} perícia(s) treinada(s).` });
  const carac = ficha.caracteristicas || [];
  const s = slotsMagia(ficha);
  if (s.livres > 0) out.push({ aba: 'magias', texto: `Você tem ${s.livres} espaço(s) de magia para usar.` });
  if (nivel1) return out;
  // Habilidade de Classe: uma por nível a partir do nível 3.
  if (nivel >= 3) {
    const esperadas = nivel - 2;
    const feitas = carac.filter((c) => c.deClasse).length;
    if (feitas < esperadas) out.push({ aba: 'caracteristicas', texto: `Escolha ${esperadas - feitas} Habilidade(s) de Classe (ou Poder Geral).` });
  }
  if (nivel >= 4 && ESTILO_NV4.includes(ficha.classe) && !carac.some((c) => /^estilo\b/i.test(c.nome || ''))) {
    out.push({ aba: 'caracteristicas', texto: 'Escolha o seu Estilo de Combate (nível 4).' });
  }
  return out;
}

// ---------- Calculador de dano recebido ----------
// tipo: 'fisico' | 'parcial' (parcialmente mágico) | 'magico' (totalmente mágico)
// opts: { rdNegada, extra, defensivo (dano do tipo do Estilo Defensivo), resistencia (contra a afinidade resistida), semRd }
// Características de Resistência a um tipo de dano (do catálogo ou escritas como "Resistência ...").
export const resistenciasDaFicha = (ficha) =>
  (ficha.caracteristicas || []).filter((c) => idCarac(c) !== 'resistencia-mental-superior' && (c.catalogo === 'resistencia' || c.catalogo === 'resistencia-superior' || /^resistencia\b/.test(semAcento(c.nome)) || ['imunidade-venenos-acidos', 'armadura-corporal'].includes(idCarac(c))));
export const ehResistenciaSuperior = (c) => c.catalogo === 'resistencia-superior' || /^resistencia superior\b/.test(semAcento(c.nome));
// O que cada resistência faz: fica = parte do dano que sobra; rd = quanto multiplica a RD.
function perfilResistencia(c) {
  const id = idCarac(c);
  const nome = semAcento(c.nome);
  if (id === 'imunidade-venenos-acidos') return { fica: 0, rd: 1, rotulo: 'Imunidade', texto: 'imune' };
  if (id === 'resistencia-superior-fisica' || nome.startsWith('resistencia superior fisica')) return { fica: 0.5, rd: 3, rotulo: 'Resistência Superior Física', texto: 'metade do dano', semMagico: true };
  if (id === 'resistencia-superior-calor') return { fica: 0.4, rd: 2, rotulo: 'Resistência Superior ao Calor', texto: 'leva 2/5 do dano' };
  if (id === 'armadura-corporal') return { fica: 0.5, rd: 2, rotulo: 'Armadura Corporal', texto: 'metade do dano', semMagico: true };
  if (ehResistenciaSuperior(c)) return { fica: 0.4, rd: 2, rotulo: 'Resistência Superior', texto: 'corta 60% do dano, nega o efeito da afinidade', nega: true };
  return { fica: 0.5, rd: 2, rotulo: 'Resistência', texto: 'metade do dano' };
}

// Bafos do Dragônico (livro): 1 no nível 1 e mais 1 a cada 3 níveis (1, 4, 7, 10...).
export const bafosConhecidos = (nivel) => 1 + Math.floor((Math.max(1, Number(nivel) || 1) - 1) / 3);

export function calculaDano(ficha, d, dano, tipo, opts = {}) {
  const passos = [];
  let restante = Math.max(0, Number(dano) || 0);
  // Escudo erguido: na Defesa Passiva leva 20% do dano bruto de contato; na Completa leva tudo.
  // Cada um aplica a própria RD, e o que passa dos PV do escudo não vai para a pessoa.
  let escudo = null;
  const item = opts.escudo && escudoAtivo(ficha);
  if (item && restante > 0) {
    const bruto = item.completa ? restante : Math.floor(restante / 5);
    const perde = Math.min(pvEscudo(item), Math.max(0, bruto - (Number(item.rdEscudo) || 0)));
    escudo = { id: item.id, nome: item.nome || 'Escudo', bruto, perde, quebra: perde >= pvEscudo(item) };
    passos.push({ texto: `${escudo.nome}: ${item.completa ? 'Defesa Completa, leva todo o dano' : '20% do dano de contato'}`, valor: bruto });
    restante -= bruto;
  }
  const ctx = ctxEfeitos(ficha);
  for (const c of ficha.caracteristicas || []) {
    const e = efeitoDe(c);
    if (e?.reducao) {
      const r = Math.min(restante, e.reducao(ctx, restante, tipo));
      if (r > 0) { passos.push({ texto: c.nome, valor: r }); restante -= r; }
    }
  }
  // Resistências ao tipo do dano (pode haver mais de uma, ex.: dano totalmente mágico com duas afinidades).
  // Normal: corta o dano pela metade (para baixo). Superior: corta 60% (leva 40%) e nega o efeito da afinidade.
  // Cada uma aplica em sequência e dobra a RD separadamente.
  const ids = [...new Set([...(opts.resistenciaIds || []), opts.resistenciaId].filter(Boolean))];
  const resists = ids.map((id) => (ficha.caracteristicas || []).find((c) => c.id === id)).filter(Boolean)
    // A Resistência Superior Física e a da Armadura Corporal não valem para dano totalmente mágico.
    .filter((c) => !(tipo === 'magico' && perfilResistencia(c).semMagico));
  for (const resist of resists) {
    const perfil = perfilResistencia(resist);
    const r = restante - Math.floor(restante * perfil.fica);
    const nome = resist.nome || perfil.rotulo;
    if (r > 0) { passos.push({ texto: `${nome}: ${perfil.texto}`, valor: r }); restante -= r; }
    else if (perfil.nega) passos.push({ texto: `${nome}: nega o efeito da afinidade`, valor: 0 });
  }
  if (!opts.semRd) {
    let rd = Math.max(0, d.combate.rd + (Number(opts.rdEscamas) || 0) - Math.max(0, Number(opts.rdNegada) || 0));
    const estilo = opts.defensivo && tipo === 'fisico' && (ficha.caracteristicas || []).find((c) => efeitoDe(c)?.dobraRd && !superadaPorEvolucao(ficha, c));
    const defensivo = estilo ? Number(efeitoDe(estilo).dobraRd === true ? 2 : efeitoDe(estilo).dobraRd) : 0;
    // Cada fonte multiplica a RD separadamente (Resistência + Estilo Defensivo = RD × 4).
    const perfis = resists.map(perfilResistencia).filter((p) => p.rd > 1);
    const fontes = [...perfis.map((p) => p.rotulo), defensivo && (estilo.nome || 'Estilo Defensivo')].filter(Boolean);
    const vezes = perfis.reduce((t, p) => t * p.rd, defensivo || 1);
    rd *= vezes;
    const nomes = [...new Set(fontes)].map((f) => { const n = fontes.filter((x) => x === f).length; return n > 1 ? `${f} ×${n}` : f; });
    const r = Math.min(restante, rd);
    if (r > 0) { passos.push({ texto: 'RD' + (fontes.length ? ` (${vezes === 2 ? 'dobrada' : '×' + vezes} por ${nomes.join(' e ')})` : '') + (opts.rdEscamas ? ` (+${opts.rdEscamas} das Escamas)` : '') + (opts.rdNegada ? ` (−${opts.rdNegada} negada)` : ''), valor: r }); restante -= r; }
  }
  if (opts.resistencia) {
    for (const c of ficha.caracteristicas || []) {
      const e = efeitoDe(c);
      if (e?.resistencia) {
        const r = Math.min(restante, e.resistencia(ctx));
        if (r > 0) { passos.push({ texto: c.nome, valor: r }); restante -= r; }
      }
    }
  }
  const extra = Math.min(restante, Math.max(0, Number(opts.extra) || 0));
  if (extra > 0) { passos.push({ texto: 'Outras reduções', valor: extra }); restante -= extra; }
  return { final: restante, passos, escudo };
}

// 8 Patas: +0,5 m por pata no Deslocamento e no Alcance Físico.
export const metrosPatas = (ficha) => (temCarac(ficha, 'oito-patas') ? 8 * 0.5 : 0);
// Deslocamento que vale agora, a partir do que foi digitado na ficha ("9m"): soma as 8 Patas e tira o das condições.
// null se nada muda ou se não dá para ler o número.
export function deslocamentoAtual(ficha) {
  const v = parseFloat(String(ficha.deslocamento || '').replace(',', '.'));
  const pesado = escudoPesado(ficha);
  const desloc = [...penalidades(ficha, { nivel: 1, rd: 0, atencao: 0 }).desloc, ...(pesado ? [{ nome: pesado.nome || 'Escudo', fn: (x) => x / 2 }] : [])];
  if (!Number.isFinite(v) || (!metrosPatas(ficha) && !desloc.length)) return null;
  let valor = v + metrosPatas(ficha);
  const motivos = metrosPatas(ficha) ? ['8 Patas'] : [];
  let zerado = '';
  for (const d of desloc) {
    valor = Math.max(0, d.fn(valor));
    if (d.fn(1000) !== 1000) motivos.push(d.nome);
    if (valor === 0 && d.zerado && d.fn(1000) !== 1000) zerado = d.zerado;
  }
  return motivos.length ? { valor: Math.round(valor * 100) / 100, motivos, zerado } : null;
}

// Altura em metros: o que foi digitado ("1,70", "170 cm") mais o que as formas de gigante do Demônio Laranja aumentam.
export function alturaDaFicha(ficha) {
  const t = String(ficha.altura ?? '').replace(',', '.');
  let v = parseFloat(t);
  if (!(v > 0)) return 0;
  if (/cm/i.test(t) || v >= 50) v /= 100;
  const ligada = (id) => (ficha.caracteristicas || []).some((c) => idCarac(c) === id && c.ativo);
  return v + (ligada('titanificacao') ? 5 : ligada('gigantificacao') ? 3 : 0);
}
// Livro: 0,10 m a 0,45 m de altura = 0,3 m; +0,3 m a cada 0,36 m.
export const alcancePelaAltura = (m) => Math.round(3 * Math.max(1, Math.floor((Math.round(m * 100) - 10) / 36) + 1)) / 10;

// Alcances.
// Físico (livro, 02/01/2027): pela altura + alcance da arma equipada. Sem altura na ficha, vale o valor antigo
// da raça: 3 m (Fada 1 m, Gigante 5,5 m).
// Mágico pela classe: Lutador e Desbravador = físico + metade; Mesclado = 2× físico; Mago = 4× físico.
// Mesclado e Mago no nível 4: +50% no mágico. Fada soma +2 m no mágico, de qualquer classe.
export function alcances(ficha) {
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  const altura = alturaDaFicha(ficha);
  const base = altura ? alcancePelaAltura(altura) : ficha.raca === 'fada' ? 1 : ficha.raca === 'gigante' ? 5.5 : 3;
  // Arma equipada soma no físico (vale a de maior alcance) e o mágico é calculado em cima disso.
  const armas = (ficha.itens || []).filter((i) => i.equipado && i.tipo === 'arma').map((i) => {
    const m = String(i.alcance || '').match(/\+?\s*(\d+(?:[.,]\d+)?)\s*m/i);
    return { nome: i.nome || 'Arma', valor: m ? Number(m[1].replace(',', '.')) : 0 };
  }).filter((a) => a.valor > 0);
  const arma = armas.sort((a, b) => b.valor - a.valor)[0] || null;
  const semPatas = Math.round((base + (arma?.valor || 0)) * 100) / 100;
  // 8 Patas: +4 m só no alcance físico (o mágico continua calculado sem elas).
  const patas = metrosPatas(ficha);
  // Corcunda: metade do alcance físico (o mágico não muda).
  const corcunda = (ficha.condicoes || []).some((c) => c.id === 'corcunda');
  const pesado = escudoPesado(ficha)?.nome;
  const fisico = Math.round((semPatas + patas) * 100 * (corcunda ? 0.5 : 1) * (pesado ? 0.5 : 1)) / 100;
  const mult = { lutador: 1.5, desbravador: 1.5, mesclado: 2, mago: 4 }[ficha.classe] ?? 1.5;
  let magico = semPatas * mult;
  if (nivel >= 4 && (ficha.classe === 'mesclado' || ficha.classe === 'mago')) magico *= 1.5;
  if (ficha.raca === 'fada') magico += 2;
  return { base, altura, arma, patas, corcunda, pesado, fisico, magico: Math.round(magico * 100) / 100 };
}
export const fmtMetros = (n) => String(n).replace('.', ',') + 'm';

// Demônio Inferior: vai até o nível 4. Vira Superior no nível 4 depois de cumprir o requisito do livro
// (2 descansos longos sem perder metade do PV; o Branco: 4 descansos longos com menos de 10% do PV).
export const NIVEL_MAX_INFERIOR = 4;
export function podeEvoluirSuperior(ficha) {
  return ficha.raca === 'demonio' && (ficha.classificacao || 'inferior') === 'inferior' && Number(ficha.nivel) >= NIVEL_MAX_INFERIOR && !!ficha.preSuperior;
}

// ---------- Blocos de dano (aba Atributos) ----------
// Três tipos de dano; cada um soma o mod. de um atributo escolhido pelo jogador,
// o bônus de dano geral (vale para todos), o bônus só daquele tipo e um valor extra manual.
export const TIPOS_DANO = [
  { id: 'fisico', nome: 'Dano físico', chave: 'danoFisico', atributo: 'for' },
  { id: 'parcial', nome: 'Dano parcialmente mágico', chave: 'danoParcial', atributo: 'des' },
  { id: 'magico', nome: 'Dano mágico', chave: 'danoMagico', atributo: 'int' },
];
export function blocosDano(ficha, d) {
  const cb = d.combate;
  const cfg = ficha.danos || {};
  const tipos = TIPOS_DANO.map((t) => {
    const c = cfg[t.id] || {};
    const atributo = ATRIBUTOS.some((a) => a.id === c.atributo) ? c.atributo : t.atributo;
    const modAttr = mod(valorAtributo(ficha, atributo));
    const geral = cb.dano || 0;
    const proprio = cb[t.chave] || 0;
    const outros = Number(c.outros) || 0;
    const fontes = cb.fontesDano.filter((f) => f.dano || f[t.chave]).map((f) => ({ nome: f.nome, valor: (f.dano || 0) + (f[t.chave] || 0) }));
    return { ...t, atributo, mod: modAttr, geral, proprio, outros, dado: c.dado || '', fontes, total: modAttr + geral + proprio + outros };
  });
  const dadosOutros = Number(cfg.dadosOutros) || 0;
  const dados = {
    efeitos: cb.dados || 0,
    outros: dadosOutros,
    total: (cb.dados || 0) + dadosOutros,
    fontes: cb.fontesDano.filter((f) => f.dados).map((f) => ({ nome: f.nome, valor: f.dados })),
  };
  return { tipos, dados };
}
// "1d10" + 2 dados extras → "3d10"; depois soma o bônus fixo.
export function exprDano(dado, extras, bonus) {
  let base = String(dado || '').replace(/\s+/g, '');
  const m = base.match(/^(\d*)d(\d+)(.*)$/i);
  if (m && extras) base = `${Math.max(1, Number(m[1] || 1) + extras)}d${m[2]}${m[3]}`;
  return base + (bonus ? fmt(bonus) : '');
}

// ---------- Crítico das armas ----------
// Margem: o menor número do d20 que já é crítico (20 = só no 20). Bônus de magias/itens diminuem a margem
// e aumentam o multiplicador. A margem nunca passa de 2 (1 natural nunca é crítico).
export function criticoDaArma(arma, cb) {
  const margemBase = Math.min(20, Math.max(2, Number(arma.margemCritica) || 20));
  const multBase = Math.max(1, Number(arma.multCritico) || 2);
  const margem = Math.min(20, Math.max(2, margemBase - (cb?.margemCritica || 0)));
  const mult = Math.max(1, multBase + (cb?.multCritico || 0));
  return { margemBase, multBase, margem, mult, texto: `${margem < 20 ? `${margem}–20` : '20'} / ×${mult}` };
}
