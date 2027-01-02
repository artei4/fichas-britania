// Mimetismo e Transformações: cada forma tem raça, classe, atributos e características próprias;
// nível, perícias, magias e itens continuam os do personagem.
// ficha.transformacoes = [forma]; ficha.formaAtiva = id da forma (ou null, na forma original).
import { derivados, efeitoDe, mod, temCarac, tipoEfetivo, valorAtributo, peMesclado } from './rules.js';

export const PE_MIMETIZAR = 4; // usar uma característica ativa da forma original em outra forma (mais uma Ação)
export const PV_MINIMO = 0.2; // abaixo disso a transformação acaba sozinha

export const temMimetismo = (ficha) => temCarac(ficha, 'mimetismo');
export const formaAtiva = (ficha) => (temMimetismo(ficha) && (ficha.transformacoes || []).find((t) => t.id === ficha.formaAtiva)) || null;

// Passiva: vale em qualquer forma. Ativa: precisa ser mimetizada. Sem escolha na ficha, as que têm botão de ligar são ativas.
export const ehPassiva = (c) => (c.modo ? c.modo === 'passiva' : !efeitoDe(c)?.ativavel);
// Únicas e Especiais não podem ser mimetizadas.
export const podeMimetizar = (c) => ['habilidade', 'raca', 'extra'].includes(tipoEfetivo(c));

export const novaForma = (id) => ({
  id, nome: '', raca: '', subtipo: '', classificacao: 'inferior', classe: 'nenhuma', nivelEm: 'ca',
  atributos: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
  ajustes: { pv: 0, pe: 0, ca: 0, rd: 0, cd: 0 },
  deslocamento: '9m', altura: '', caracteristicas: [], mimetizadas: [],
});

// A ficha que vale agora: a original ou a da forma (sem forma passada, usa a ativa).
export function fichaNaForma(ficha, forma = formaAtiva(ficha)) {
  if (!temMimetismo(ficha)) return ficha;
  const originais = ficha.caracteristicas || [];
  if (!forma) {
    // A forma original usa as Habilidades de Classe de todas as outras formas.
    const nomes = new Set(originais.map((c) => c.nome));
    const deClasse = (ficha.transformacoes || []).flatMap((t) => t.caracteristicas || [])
      .filter((c) => c.deClasse && !nomes.has(c.nome) && nomes.add(c.nome));
    return deClasse.length ? { ...ficha, caracteristicas: [...originais, ...deClasse] } : ficha;
  }
  const mimetizadas = new Set(forma.mimetizadas || []);
  const nomes = new Set((forma.caracteristicas || []).map((c) => c.nome).filter(Boolean));
  const daOriginal = originais.filter((c) => !nomes.has(c.nome)).flatMap((c) => {
    if (ehPassiva(c) || mimetizadas.has(c.id)) return [c];
    // Ativa não mimetizada: só a parte passiva dela continua valendo.
    return efeitoDe(c)?.passivo ? [{ ...c, ativo: false, bloqueada: true }] : [];
  });
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  const ajustes = { ...(forma.ajustes || {}) };
  if (forma.classe === 'nenhuma') {
    const k = forma.nivelEm === 'rd' ? 'rd' : 'ca';
    ajustes[k] = (Number(ajustes[k]) || 0) + nivel;
  }
  const treina = (k) => new Set((forma.caracteristicas || []).flatMap((c) => c[k] || []));
  const treino = treina('treinoEm');
  const mestre = treina('mestreEm');
  return {
    ...ficha,
    raca: forma.raca, subtipo: forma.subtipo, classificacao: forma.classificacao, classe: forma.classe,
    atributos: forma.atributos, bonusRaca: {}, ajustes, manual: {},
    deslocamento: forma.deslocamento, altura: forma.altura || '', alcanceFisicoManual: false, alcanceMagicoManual: false, iniciativaManual: false,
    pericias: (ficha.pericias || []).map((p) => (mestre.has(p.id) && !p.mestre ? { ...p, treinado: true, mestre: true, nivelMestre: nivel } : treino.has(p.id) && !p.treinado ? { ...p, treinado: true } : p)),
    caracteristicas: [...(forma.caracteristicas || []), ...daOriginal],
  };
}

// O que a classe soma além da base (Lutador: nível e, no nível 4, Con de novo; Mesclado e Mago: mod. mental no PE).
// Ao se transformar, a proporção ajusta o resto e isto entra inteiro por cima (regra do Arthur).
export function acrescimoClasse(fx) {
  const nivel = Math.max(1, Number(fx.nivel) || 1);
  const M = (a) => mod(valorAtributo(fx, a));
  const escolhido = temCarac(fx, 'o-escolhido');
  const pv = fx.classe === 'lutador' ? nivel + (nivel >= 4 ? M('con') * nivel : 0) : 0;
  let pe = 0;
  if (fx.classe === 'mesclado') pe = escolhido ? peMesclado(M('sab')) + peMesclado(M('int')) : peMesclado(Math.max(M('sab'), M('int')));
  if (fx.classe === 'mago') pe = escolhido ? M('sab') + M('int') : Math.max(M('sab'), M('int'));
  return { pv: Math.max(0, pv), pe: Math.max(0, pe * nivel) };
}

const proporcao = (atual, max) => (max > 0 ? Math.max(0, Math.min(1, (atual ?? max) / max)) : 1);
export function porcentagemPv(ficha) {
  return proporcao(ficha.pvAtual, derivados(fichaNaForma(ficha)).combate.pvMax);
}
export const deveDestransformar = (ficha) => !!formaAtiva(ficha) && porcentagemPv(ficha) < PV_MINIMO;

// Entra numa forma (id) ou volta à original (null), mantendo a proporção de PV e PE.
export function trocaForma(ficha, id) {
  const antes = derivados(fichaNaForma(ficha)).combate;
  const nova = {
    ...ficha,
    formaAtiva: id || null,
    // As mimetizadas valem só enquanto a transformação dura.
    transformacoes: (ficha.transformacoes || []).map((t) => (t.mimetizadas?.length ? { ...t, mimetizadas: [] } : t)),
  };
  const fx = fichaNaForma(nova);
  const depois = derivados(fx).combate;
  const extra = id ? acrescimoClasse(fx) : { pv: 0, pe: 0 };
  const ajusta = (atual, maxAntes, max, ex) => {
    const r = proporcao(atual, maxAntes);
    if (!r) return 0;
    return Math.min(max, Math.max(1, Math.floor(r * Math.max(0, max - ex) + 1e-9) + ex));
  };
  return {
    ...nova,
    pvAtual: ajusta(ficha.pvAtual, antes.pvMax, depois.pvMax, extra.pv),
    peAtual: ajusta(ficha.peAtual, antes.peMax, depois.peMax, extra.pe),
  };
}

// Capacidade Máxima: até Nível + 1 sem gastar PE. Passando disso, o limite vira Nível/2 + 1
// e cada característica acima do novo limite custa 1 PE para ficar ligada.
export function capacidade(ficha, n) {
  const nivel = Math.max(1, Number(ficha.nivel) || 1);
  const livre = nivel + 1;
  const limite = n > livre ? Math.floor(nivel / 2) + 1 : livre;
  return { n, livre, limite, custo: Math.max(0, n - limite) };
}

// Aplica uma mudança numa característica, esteja ela na ficha original ou numa das formas.
export function mudaCarac(ficha, fn) {
  return {
    ...ficha,
    caracteristicas: (ficha.caracteristicas || []).map(fn),
    ...(ficha.transformacoes ? { transformacoes: ficha.transformacoes.map((t) => ({ ...t, caracteristicas: (t.caracteristicas || []).map(fn) })) } : {}),
  };
}
