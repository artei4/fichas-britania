// Condições e penalidades do livro. ficha.condicoes = [{ id, ...contadores }], uma entrada por condição.
// As penalidades entram só nos valores de combate: o Nível de Poder não muda.
//
// contador: o que a pessoa conta na ficha. passa: o botão do dano do turno também soma 1 no contador.
// turno: dano no começo do turno. tipoDano: palavras das resistências que valem contra esse dano.
// teste: perícia que livra da condição. efeito(c, x) devolve penalidades; x = { nivel, pericias }.

const todas = (pericias, v, filtro = () => true) => Object.fromEntries(pericias.filter(filtro).map((p) => [p.id, v]));
const num = (v, min = 0) => Math.max(min, Math.floor(Number(v) || 0));
const cada = (ids, v) => Object.fromEntries(ids.map((id) => [id, v]));

export const CONDICOES = [
  {
    id: 'atordoado', nome: 'Atordoado',
    texto: 'Vem de falhar em Fortitude contra a CD do inimigo. −2 em todos os testes até ser acertado por um ataque mais forte do que o que causou a condição, ou até ter a Vida restaurada ao máximo (por um aliado, Magia Derivada própria ou item mágico).',
    efeito: (c, { pericias }) => ({ pericias: todas(pericias, -2) }),
  },
  {
    id: 'amedrontado', nome: 'Amedrontado', contador: 'Turnos com medo', soContra: true,
    teste: 'vontade', textoTeste: (c) => `contra a CD do inimigo + ${num(c.n)}`,
    texto: 'Contra quem te amedrontou: −2 de CA e −3 de acerto em Luta e Feitiçaria. No início de cada turno pode rolar Vontade contra a CD do inimigo + o número de turnos com a condição.',
    efeito: (c) => (c.semAlvo ? {} : { ca: -2, pericias: { luta: -3, feiticaria: -3 } }),
  },
  {
    id: 'confuso', nome: 'Confuso', confuso: true,
    texto: 'Para se deslocar, role 1d20 + mod. Int: com menos de 15, você vai a mesma distância para o lado contrário e, nesse caso, ao usar Magia Derivada em alguém que não seja você, role 1dN na ordem de iniciativa (pulando você) para ver quem recebe. Acaba se quem te confundiu ficar inconsciente ou tirar o efeito, ou se o artefato for quebrado.',
  },
  {
    id: 'queimado', nome: 'Queimado', contador: 'Dados de fogo', minimo: 1, turno: (c) => `${num(c.n, 1)}d6`, tipoDano: ['fogo', 'calor', 'queimad'],
    texto: '1d6 de dano de fogo por turno até se livrar do fogo. Acumula: cada nova queimadura soma 1 dado. Ignora a RD normal; só valem reduções específicas contra fogo.',
  },
  {
    id: 'paralisado', nome: 'Paralisado', teste: 'fortitude', textoTeste: () => 'contra a CD de quem causou, gastando uma ação',
    texto: 'Não pode executar nenhuma ação até se livrar: use qualquer ação que tenha para um teste de Fortitude contra a CD de quem aplicou o efeito.',
  },
  {
    id: 'congelado', nome: 'Congelado', contador: 'Turnos congelado', passa: true, turno: () => '1d6', tipoDano: ['gelo', 'frio', 'superior ao calor'],
    texto: '1d6 de dano de gelo por turno até se livrar do gelo. Cada turno congelado tira 1 m de Deslocamento e 2 em Reflexo. Com o Deslocamento em 0, fica totalmente Congelado e não consegue se mexer.',
    efeito: (c) => ({ pericias: { reflexo: -2 * num(c.n) }, desloc: (v) => v - num(c.n), zerado: 'Totalmente Congelado: não consegue se mexer.' }),
  },
  {
    id: 'envenenado', nome: 'Envenenado', contador: 'Turnos com o veneno', passa: true, turno: () => '1d8', tipoDano: ['veneno'],
    texto: '1d8 de dano por turno, sem redução por RD ou Afinidade que não seja para veneno. Cada turno com o veneno no corpo dá −2 em testes de Constituição e −2 na RD. Só sai com o antídoto ou retirando todo o veneno.',
    efeito: (c, { pericias }) => ({ rd: -2 * num(c.n), pericias: todas(pericias, -2 * num(c.n), (p) => p.atributo === 'con') }),
  },
  {
    id: 'desmembrado', nome: 'Desmembrado', membros: true, turno: () => '1d8',
    texto: 'Braço ou mão: não usa armas de duas mãos nem escudos e tem −4 em testes de Destreza e no acerto manual; sem os dois, não faz os gestos das Magias Derivadas. Perna ou pé: metade do Deslocamento e desvantagem em Reflexo, Acrobacia e Atletismo; sem as duas, −4 na CA e Deslocamento 0. Além disso, 1d8 de dano por turno sem RD, e fica Sangrando. Só sai com cirurgia avançada, Magia Derivada de Regeneração de alto nível ou prótese.',
    efeito: (c, { pericias }) => {
      const b = num(c.bracos);
      const p = num(c.pernas);
      return {
        ca: p >= 2 ? -4 : 0,
        pericias: b ? { ...todas(pericias, -4, (x) => x.atributo === 'des'), luta: -4 } : {},
        desvantagem: p ? cada(['reflexo', 'acrobacia', 'atletismo'], 1) : {},
        desloc: p ? (v) => (p >= 2 ? 0 : v / 2) : null,
        zerado: 'Sem as duas pernas, não se desloca.',
        notas: [
          ...(b ? [`Desmembrado (braço): não usa armas de duas mãos nem escudos${b >= 2 ? ', e não faz os gestos das Magias Derivadas' : ''}.`] : []),
        ],
      };
    },
  },
  {
    id: 'cegueira', nome: 'Cegueira',
    texto: 'Perde metade do valor total de Atenção, tem desvantagem no acerto (Luta e Feitiçaria) e perde ¼ do Deslocamento. Some depois de um descanso curto, ou antes com magias de cura e itens mágicos.',
    efeito: () => ({ meiaAtencao: true, desvantagem: cada(['luta', 'feiticaria'], 1), desloc: (v) => v * 0.75 }),
  },
  {
    id: 'sangrando', nome: 'Sangrando', turno: (c, { con }) => `1d4${con ? (con > 0 ? '+' + con : con) : ''}`, tipoDano: ['sangr'], porAtaque: '1d6',
    texto: 'Vem de falhar em Fortitude contra um ataque com o efeito Sangrar. Leva 1d6 de dano a mais em cada ataque recebido e perde 1d4 + mod. Con por turno, sem RD que não seja específica.',
  },
  {
    id: 'hipnotizado', nome: 'Hipnotizado', teste: 'vontade', textoTeste: () => 'contra a CD do oponente, depois de cada comando',
    texto: 'Seu corpo se move e age como o controlador quiser. Depois de cada comando, pode rolar Vontade contra a CD dele para recuperar o controle. Levar dano também devolve o controle.',
  },
  {
    id: 'insanidade', nome: 'Insanidade', contador: 'Grau', minimo: 1, maximo: 4, insano: true,
    texto: '1º grau: −3 em Percepção e Intuição. 2º grau: −5 em Percepção, Intuição, Direção e História e desvantagem em rolagens com Inteligência. 3º grau: antes de agir, precisa tirar mais de 15 num teste puro de Inteligência, e tem desvantagem dupla nas perícias de Sabedoria e Inteligência. 4º grau: perde por completo o controle das ações, e só um ritual complexo limpa a mente. Só sai se toda a Loucura for removida; a CD para remover sobe 2 a cada aumento de grau.',
    efeito: (c, { pericias }) => {
      const g = Math.min(4, num(c.n, 1));
      const mental = (p) => p.atributo === 'int' || (g >= 3 && p.atributo === 'sab');
      return {
        pericias: g === 1 ? cada(['percepcao', 'intuicao'], -3) : cada(['percepcao', 'intuicao', 'direcao', 'historia'], -5),
        desvantagem: g >= 2 ? { ...todas(pericias, g >= 3 ? 2 : 1, mental), 'attr:int': 1 } : {},
        notas: [
          ...(g > 1 ? [`Insanidade: +${2 * (g - 1)} na CD para remover.`] : []),
          ...(g >= 4 ? ['Insanidade no 4º grau: você não controla mais as suas ações.'] : []),
        ],
      };
    },
  },
  {
    id: 'corcunda', nome: 'Corcunda',
    texto: 'Comum com a idade em Humanos e Gigantes. Perde metade do Alcance Físico e diminui o seu nível em todos os testes de Constituição e de Luta.',
    efeito: (c, { nivel, pericias }) => ({ meioAlcance: true, pericias: { ...todas(pericias, -nivel, (p) => p.atributo === 'con'), luta: -nivel } }),
  },
];
const POR_ID = Object.fromEntries(CONDICOES.map((c) => [c.id, c]));
export const condicaoPorId = (id) => POR_ID[id];

// Condições ligadas na ficha, já com a definição do livro: [[entrada, definição]].
export const condicoesDaFicha = (ficha) => (ficha.condicoes || []).map((c) => [c, POR_ID[c.id]]).filter(([, def]) => def);

export function novaCondicao(id) {
  const def = POR_ID[id];
  return { id, ...(def.contador ? { n: def.minimo || 0 } : {}), ...(def.membros ? { bracos: 1, pernas: 0 } : {}) };
}
// Liga uma condição. Desmembrado também deixa Sangrando na hora; Queimado de novo soma 1 dado.
export function ligaCondicao(lista = [], id) {
  const tem = lista.find((c) => c.id === id);
  if (tem) return id === 'queimado' ? lista.map((c) => (c === tem ? { ...c, n: num(c.n, 1) + 1 } : c)) : lista;
  const out = [...lista, novaCondicao(id)];
  return id === 'desmembrado' ? ligaCondicao(out, 'sangrando') : out;
}

// Soma das penalidades. x = { nivel, rd, atencao } com os valores de combate antes das condições.
export function penalidades(ficha, x) {
  const out = { ca: 0, rd: 0, atencao: 0, pericias: {}, desvantagem: {}, desloc: [], meioAlcance: false, notas: [], partes: [] };
  const pericias = ficha.pericias || [];
  let meiaAtencao = false;
  for (const [c, def] of condicoesDaFicha(ficha)) {
    const e = def.efeito?.(c, { nivel: x.nivel, pericias }) || {};
    // A RD não fica negativa por causa do veneno.
    const rd = e.rd ? -Math.min(-e.rd, Math.max(0, x.rd + out.rd)) : 0;
    out.partes.push({ nome: def.nome, ca: e.ca || 0, rd, pericias: e.pericias || {} });
    out.ca += e.ca || 0;
    out.rd += rd;
    for (const k in e.pericias || {}) out.pericias[k] = (out.pericias[k] || 0) + e.pericias[k];
    for (const k in e.desvantagem || {}) out.desvantagem[k] = Math.max(out.desvantagem[k] || 0, e.desvantagem[k]);
    if (e.desloc) out.desloc.push({ nome: def.nome, fn: e.desloc, zerado: e.zerado });
    if (e.meioAlcance) out.meioAlcance = true;
    if (e.meiaAtencao) meiaAtencao = true;
    if (e.notas) out.notas.push(...e.notas);
  }
  if (meiaAtencao) {
    const total = x.atencao + (out.pericias.percepcao || 0);
    out.atencao = -Math.ceil(Math.max(0, total) / 2);
    out.partes.push({ nome: 'Cegueira (metade da Atenção)', atencao: out.atencao, pericias: {} });
  }
  return out;
}

// Dano do turno que cada resistência específica alcança (ex.: Resistência a Fogo contra Queimado).
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const resisteAoDano = (def, resistencia) => (def.tipoDano || []).some((t) => semAcento(resistencia.nome).includes(t));
