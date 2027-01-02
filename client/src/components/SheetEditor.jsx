import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { api, carregaBencaos, getSocket, uploadImage } from '../api';
import { igual, mescla } from '../mescla';
import { Icon, Scenery, TEMAS_RACA, varsDaRaca, SimboloAba } from '../theme';
import { d20Expr, dadosIguais, modoCom } from '../dice';
import {
  ATRIBUTOS, CLASSES, SLOTS_INICIAIS, MAX_ATRIBUTO, MAX_CRIACAO, PONTOS_INICIAIS, RACAS, TIPOS_CARACTERISTICA,
  bonusPericia, temCarac, explicaPericia, bonusRacialSugerido, comparaPoder, custoMaximoMagia, derivados, fmt, limitePericiasTreinadas,
  mod, novaFicha, periciasGratisDaRaca, PERICIAS_BASE, slotsMagia, melhoriasMagia, mudaMelhoria, custoMaximoNovaMagia, ALVO_MAESTRIA, resultadoMaestria, pontosGastos, valorAtributo,
  pendencias, bafosConhecidos, escudoAtivo, escudoQuebrado, problemasEscudo, pvEscudo, tipoEfetivo, peGastoMagia, temDomador, DOMADOR_MAX, DOMADOR_REDUCAO, efeitoDe, calculaDano, ctxEfeitos, BONUS_MAGIA, ESCALAS_CARACTERISTICA, deslocamentoAtual, resistenciasDaFicha, superadaPorEvolucao, alcances, fmtMetros, NIVEL_MAX_INFERIOR, podeEvoluirSuperior,
  blocosDano, exprDano, criticoDaArma, stacksDoBonus, NIVEIS_PROPORCAO, proporcaoPoder, afinidadesOpostas,
} from '../rules';
import { CARACTERISTICAS, ITENS, TIPOS_ITEM, caracteristicasBase, ehBencao, lembreteRevisao, porId, escolhasPendentes } from '../catalogo';
import Transformacoes from './Transformacoes';
import Condicoes from './Condicoes';
import MagiasIntegradas from './MagiasIntegradas';
import { resisteAoDano } from '../condicoes';
import { temMimetismo, formaAtiva, fichaNaForma, trocaForma, deveDestransformar, mudaCarac } from '../formas';
import { rabosDeCavalo, superRegeneracao, rdEscamas } from '../efeitos';

const ACOES = ['Comum', 'Bônus', 'Reação', 'Movimento', 'Livre'];
const PASSOS = [
  { aba: 'inicio', nome: 'Nome, raça e classe' },
  { aba: 'atributos', nome: 'Atributos' },
  { aba: 'pericias', nome: 'Perícias' },
  { aba: 'magias', nome: 'Magias' },
];
const uid = () => Math.random().toString(36).slice(2, 10);

// Mantém em Características as habilidades base da raça (e da cor/classificação do demônio).
const mesmoNome = (a, b) => !!a && !!b && a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
function sincronizaBase(f) {
  const ids = caracteristicasBase(f);
  const atuais = f.caracteristicas || [];
  const manter = atuais.filter((c) => !c.base || ids.includes(c.catalogo));
  const faltam = ids
    // Também não duplica quando a ficha já tem a característica escrita à mão com o mesmo nome.
    .filter((id) => !manter.some((c) => c.catalogo === id || mesmoNome(c.nome, porId(id)?.nome)))
    .map((id) => {
      const x = porId(id);
      // Id fixo: duas telas abertas criam a mesma característica, e não duas iguais.
      return { id: 'base_' + id, catalogo: id, nome: x.nome, tipo: x.tipo, descricao: x.descricao, base: true };
    });
  return [...faltam, ...manter];
}

// Ao trocar raça/cor/classificação: aplica os bônus fixos de atributo, troca as perícias que a raça treina
// (tirando as da raça/cor anterior) e as características base.
function aplicaRaca(prev, f) {
  const antes = periciasGratisDaRaca(prev);
  const gratis = periciasGratisDaRaca(f);
  const virouInferior = f.raca === 'demonio' && (f.classificacao || 'inferior') === 'inferior' && prev.raca !== 'demonio';
  return {
    ...f,
    nivel: virouInferior ? Math.min(Number(f.nivel) || 1, NIVEL_MAX_INFERIOR) : f.nivel,
    bonusRaca: bonusRacialSugerido(f),
    pericias: f.pericias.map((p) => {
      if (gratis.includes(p.id)) return p.treinado ? p : { ...p, treinado: true };
      if (antes.includes(p.id) && p.treinado && !p.mestre) return { ...p, treinado: false };
      return p;
    }),
    caracteristicas: sincronizaBase(f),
  };
}

// Perícias que alguma cor de demônio treina.
const GRATIS_CORES = [...new Set(Object.values(RACAS.demonio.subtipos).flatMap((s) => s.periciaGratis || []))];

// Usos de bafo até o descanso curto (livro): 1 + mod. do maior atributo mental (Sab/Int); com Sintonização Híbrida
// o Mesclado Dracônico pode trocar o eixo para Constituição ou Força.
function usosBafo(ficha) {
  const podeTrocar = (ficha.caracteristicas || []).some((c) => c.catalogo === 'sintonizacao-hibrida');
  const eixo = podeTrocar ? ficha.bafoEixo || 'mental' : 'mental';
  const m = (a) => mod(valorAtributo(ficha, a));
  const valor = eixo === 'mental' ? Math.max(m('sab'), m('int')) : m(eixo);
  // Dragão Original: +3 usos de bafo.
  const extra = (ficha.caracteristicas || []).some((c) => c.catalogo === 'dragao-original') ? 3 : 0;
  return { max: 1 + Math.max(0, valor) + extra, usados: Math.max(0, Number(ficha.bafosUsados) || 0), podeTrocar, eixo };
}
// Alcance manual: escolhido no seletor, ou fichas antigas que já tinham um valor digitado.
const alcanceManual = (f, k) => f[k + 'Manual'] ?? !!f[k];

// Características mágicas (Tipos) que podem ser ligadas à inata: o efeito base passa para as magias.
const TIPOS_MAGIA = {
  'tipo-destruicao': 'A magia ganha propriedades destrutivas (trovão, chama ou uma força sombria).',
  'tipo-mudanca': 'A magia pode mudar a sua Afinidade Mágica (ex.: Bola de Fogo vira Bola de Gelo) e as propriedades da matéria (peso, dureza, água em gelo...).',
  'tipo-encantamento': 'A magia pode ser imbuída em punhos ou armas, fortalecendo-os ou dando a eles as propriedades dela.',
  'tipo-oraculo': 'A magia pode prever o tempo ou eventos futuros.',
  'tipo-heroi': 'A força da magia aumenta quando usada em prol do povo.',
};
const AFINIDADES = ['Fogo', 'Gelo', 'Raio', 'Vento', 'Água', 'Terra', 'Luz', 'Trevas', 'Natureza'];
const semAcentoNome = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const ID_TIPO_POR_NOME = Object.fromEntries(Object.keys(TIPOS_MAGIA).map((id) => [semAcentoNome(porId(id).nome), id]));
// Tipos mágicos que a ficha tem (do catálogo ou escritos com o mesmo nome).
const tiposMagiaDaFicha = (ficha) =>
  (ficha.caracteristicas || []).map((c) => (TIPOS_MAGIA[c.catalogo] ? c.catalogo : ID_TIPO_POR_NOME[semAcentoNome(c.nome)])).filter((id, i, l) => id && l.indexOf(id) === i);
// Livro: no máximo 2 Características Mágicas na ficha e só 1 ligada à inata por vez.
const MAX_MAGICAS = 2;
const magicasDaFicha = (ficha) => (ficha.caracteristicas || []).filter((c) => tipoEfetivo(c) === 'magica' || TIPOS_MAGIA[c.catalogo]);
const tiposLigados = (ficha) => tiposMagiaDaFicha(ficha).filter((id) => (ficha.inata?.tipos || []).includes(id)).slice(0, 1);

// Bafos do Dragônico: só a capacidade "Bafos" é característica; cada bafo com elemento é uma magia da raça.
const ehBafoEspecifico = (c) => !c.base && c.catalogo !== 'bafos' && /^bafo\s+\S/i.test((c.nome || '').trim());
const ELEMENTOS_BAFO = {
  Fogo: 'O alvo faz Fortitude contra sua CD; se falhar, leva 1d4 de dano de fogo em todos os turnos dele.',
  Gelo: 'O alvo faz Fortitude quando tentar se mexer; se falhar, uma parte do corpo congela e ele perde metade do alcance e do deslocamento.',
  Raio: 'O alvo faz Fortitude contra sua CD; se falhar, fica atordoado (−2 em todos os testes) até você atacá-lo de novo.',
  Vento: 'Perfura a defesa: o alvo ignora RD igual ao seu nível + Sab/Int.',
  'Água': 'Sai como um jato d’água e destrói a proteção do oponente: +1d6 de dano.',
};

// Garante que fichas antigas tenham todos os campos novos.
function normaliza(data) {
  const base = novaFicha();
  const f = {
    ...base,
    ...data,
    criacaoCompleta: data.criacaoCompleta ?? Number(data.nivel) > 1,
    classificacao: data.classificacao === 'supremo' ? 'superior' : data.classificacao || 'inferior',
    itens: data.itens || [],
    atributos: { ...base.atributos, ...(data.atributos || {}) },
    bonusRaca: { ...base.bonusRaca, ...(data.bonusRaca || {}) },
    ajustes: { ...base.ajustes, ...(data.ajustes || {}) },
    manual: { ...base.manual, ...(data.manual || {}) },
    // Perícias base: garante as opções de atributo atuais do livro.
    pericias: (data.pericias?.length ? data.pericias : base.pericias).map((p) => {
      const ref = PERICIAS_BASE.find((b) => b.id === p.id);
      if (!ref || p.custom) return p;
      return { ...p, opcoes: ref.opcoes, atributo: ref.opcoes.includes(p.atributo) ? p.atributo : ref.opcoes[0] };
    }),
  };
  // Fichas antigas de demônio: tira treinos que vieram de outras cores.
  if (f.raca === 'demonio' && !data.coresCorrigidas) {
    const gratis = periciasGratisDaRaca(f);
    f.pericias = f.pericias.map((p) => (GRATIS_CORES.includes(p.id) && !gratis.includes(p.id) && p.treinado && !p.mestre ? { ...p, treinado: false } : p));
    f.coresCorrigidas = true;
  }
  if (!data.baseAplicada) {
    f.caracteristicas = sincronizaBase(f);
    f.baseAplicada = true;
  }
  // Habilidades da Maré Dracônica e do Guerreiro Arcano contam como Habilidade (+0); só a base conta como De Raça.
  f.caracteristicas = (f.caracteristicas || []).map((c) => {
    const x = c.catalogo && porId(c.catalogo);
    return x && (x.categoria === 'Dragônico: Mesclado (Maré Dracônica)' || x.categoria === 'Deusa: Guerreiro Arcano') && !x.baseClasse && c.tipo === 'raca' ? { ...c, tipo: 'habilidade' } : c;
  });
  // Habilidade de Classe Base nova (ex.: Mesclado Dracônico) em fichas antigas.
  if (!data.baseClasseAplicada) {
    f.caracteristicas = sincronizaBase(f);
    f.baseClasseAplicada = true;
  }
  // Bênção da Luz Eterna virou habilidade de classe (catálogo aberto): fichas antigas pegam o tipo novo.
  f.caracteristicas = (f.caracteristicas || []).map((c) => (c.catalogo === 'bencao-luz-eterna' && c.tipo !== 'habilidade' ? { ...c, tipo: porId('bencao-luz-eterna').tipo } : c));
  // Textos do livro que mudaram em 02/01/2027: troca só a descrição antiga do catálogo, nunca a que a pessoa reescreveu.
  const ANTIGOS = { bafos: /aprende outro a cada 5 níveis/, formas: /metade do nível em Fortitude e Luta; mais fácil/, 'asas-ascensao': /^Pré-requisito: 20 de Constituição\. /, 'aventureiro-ceus': /^Pré-requisito: Agilidade Divina e 20 de Destreza\. /, 'arcano-batalha': /^Pré-requisito: Corpo Divino e Usuário da Luz\. /, 'julgamento-celestial': /em um único alvo\.$/ };
  f.caracteristicas = f.caracteristicas.map((c) => (ANTIGOS[c.catalogo]?.test(c.descricao || '') ? { ...c, descricao: porId(c.catalogo).descricao } : c));
  // Evoluções da raça (vX) entram sozinhas em fichas antigas.
  if (!data.evolucoesAplicadas) {
    f.caracteristicas = sincronizaBase(f);
    f.evolucoesAplicadas = true;
  }
  // Bafos de um elemento (ex.: "Bafo de Fogo") escritos como característica vão para as Magias.
  const bafos = (f.caracteristicas || []).filter(ehBafoEspecifico);
  if (bafos.length) {
    f.caracteristicas = f.caracteristicas.filter((c) => !ehBafoEspecifico(c));
    f.magias = [...(f.magias || []), ...bafos.map((c) => ({ id: 'bafo_' + (c.id || semAcentoNome(c.nome)), nome: c.nome.trim(), custo: 1, acao: 'Comum', dano: '1d12', descricao: c.descricao || '', racial: true, bafo: true, extra: false }))];
  }
  return f;
}

/**
 * Editor completo da ficha. `onRoll(label, expr)` é chamado nas rolagens;
 * na página da mesa ele manda a rolagem para todos, fora dela rola localmente.
 */
// Catálogo do livro + Bênçãos (só para quem o administrador autorizou).
function useCatalogo(chave) {
  const [extra, setExtra] = useState([]);
  useEffect(() => {
    let vivo = true;
    carregaBencaos().then((l) => vivo && setExtra((Array.isArray(l) ? l : []).map((x) => ({ ...x, restrita: true }))));
    return () => {
      vivo = false;
    };
  }, [chave]);
  return useMemo(() => [...CARACTERISTICAS, ...extra], [extra]);
}

export default function SheetEditor({ charId, onRoll, compact = false, onLoaded, onRaca }) {
  const [ficha, setFicha] = useState(null);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [aba, setAba] = useState('pericias');
  const [escolhasAdiadas, setEscolhasAdiadas] = useState([]);
  const catalogo = useCatalogo(charId);
  const [escala, setEscala] = useState('todas');
  const inferior = ficha?.raca === 'demonio' && (ficha.classificacao || 'inferior') === 'inferior';
  const podeSuperior = !!ficha && podeEvoluirSuperior(ficha);
  const evoluiSuperior = () => {
    if (!podeSuperior) return;
    update((f) => aplicaRaca(f, { ...f, classificacao: 'superior', nivel: Math.max(6, Number(f.nivel) || 1) }));
  };
  const [modoRolagem, setModoRolagem] = useState('normal');
  const [soTreinadas, setSoTreinadas] = useState(false);
  const [comparar, setComparar] = useState('');
  const [poderAlvo, setPoderAlvo] = useState({});
  const [aviso, setAviso] = useState('');
  const [iguais, setIguais] = useState(null); // dados iguais na última rolagem com vantagem
  const [calcAberto, setCalcAberto] = useState(null); // status com o cálculo aberto (seta)
  const [novaPericia, setNovaPericia] = useState({ nome: '', atributo: 'for' });
  const saveTimer = useRef(null);
  const formaTimer = useRef(null);
  // Ficha ao vivo: `atual` é o que está nesta tela, `base` é a última versão que veio do servidor.
  const atual = useRef(null);
  const base = useRef(null);
  const versao = useRef(-1);
  const salvando = useRef(false);

  // Junta a versão do servidor com o que ainda não foi salvo aqui. Devolve se algo mudou nesta tela.
  function recebe(c) {
    // Resposta atrasada, mais velha do que a que já está na tela.
    if (c.versao < versao.current) return false;
    const nova = normaliza(c.data);
    const junta = atual.current ? mescla(base.current, atual.current, nova) : nova;
    const mudou = !!atual.current && !igual(junta, atual.current);
    base.current = nova;
    versao.current = c.versao;
    atual.current = junta;
    setFicha(junta);
    return mudou;
  }

  useEffect(() => {
    let alive = true;
    let limpaStatus;
    let ronda;
    let podeEditar;
    let ultimaAtividade = Date.now();
    const load = () =>
      api('/characters/' + charId)
        .then((c) => {
          if (!alive) return;
          if (recebe(c)) {
            ultimaAtividade = Date.now();
            setStatus('Atualizada agora');
            clearTimeout(limpaStatus);
            limpaStatus = setTimeout(() => setStatus((x) => (x === 'Atualizada agora' ? '' : x)), 4000);
          }
          podeEditar = c.can_edit;
          setMeta(c);
          onLoaded?.(c);
          setError('');
        })
        .catch((e) => {
          // Sem internet por um instante: mantém a ficha na tela. Sem acesso ou ficha apagada: mostra o aviso.
          if (alive && (!atual.current || [401, 403, 404].includes(e.status))) setError(e.message);
        });
    load();
    const s = getSocket();
    // Mudança de permissão vem com a mesma versão, então só ignora aviso mais velho do que a tela.
    const onUpd = ({ id, versao: v }) => id === Number(charId) && !(v < versao.current) && load();
    // Garantia para quando o aviso ao vivo não chega: confere a versão com a aba visível.
    // Para depois de 10 minutos sem ninguém mexer, para não gastar o banco com uma aba esquecida.
    const confere = async () => {
      let espera = 4000;
      if (document.visibilityState === 'visible' && !salvando.current && Date.now() - ultimaAtividade < 600_000) {
        try {
          const r = await api('/characters/' + charId + '/versao');
          espera = r.proxima;
          if (alive && (r.versao > versao.current || r.can_edit !== podeEditar)) await load();
        } catch (e) {
          if (alive && [401, 403, 404].includes(e.status)) await load();
        }
      }
      if (alive) ronda = setTimeout(confere, espera);
    };
    ronda = setTimeout(confere, 4000);
    const onAtividade = () => (ultimaAtividade = Date.now());
    // Ao voltar para a aba ou reconectar, pega o que mudou enquanto estava fora.
    const onVolta = () => {
      if (document.visibilityState !== 'visible') return;
      onAtividade();
      load();
    };
    window.addEventListener('pointerdown', onAtividade);
    window.addEventListener('keydown', onAtividade);
    s.on('character:updated', onUpd);
    s.on('connect', load);
    document.addEventListener('visibilitychange', onVolta);
    return () => {
      alive = false;
      clearTimeout(limpaStatus);
      clearTimeout(ronda);
      window.removeEventListener('pointerdown', onAtividade);
      window.removeEventListener('keydown', onAtividade);
      s.off('character:updated', onUpd);
      s.off('connect', load);
      document.removeEventListener('visibilitychange', onVolta);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charId]);

  // fx: a ficha que vale agora (a da transformação ativa, se houver). A edição é sempre em `ficha`.
  const fx = useMemo(() => (ficha ? fichaNaForma(ficha) : null), [ficha]);
  const d = useMemo(() => (fx ? derivados(fx) : null), [fx]);

  // Retratos antigos (enviados antes da compressão): o dono da ficha reenvia em WebP pequeno uma vez.
  const retratoReduzido = useRef(false);
  useEffect(() => {
    const r = ficha?.retrato;
    if (!r || !meta?.is_owner || retratoReduzido.current || /\.webp$/i.test(r) || !/^\/(api\/img\/)?uploads\//.test(r)) return;
    retratoReduzido.current = true;
    (async () => {
      try {
        const blob = await (await fetch(r, { credentials: 'same-origin' })).blob();
        if (blob.size < 150 * 1024) return;
        const file = new File([blob], 'retrato.' + (blob.type.split('/')[1] || 'png'), { type: blob.type });
        const { path } = await uploadImage(file, 512);
        if (/\.webp$/i.test(path)) update({ retrato: path });
      } catch {
        /* fica o retrato antigo */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficha?.retrato, meta?.is_owner]);
  useEffect(() => {
    if (ficha?.raca) onRaca?.(ficha.raca);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficha?.raca]);

  const somenteLeitura = !!meta && meta.can_edit === false;
  function update(patch) {
    // Ficha compartilhada: quem recebeu só vê, nada muda nem é salvo.
    if (somenteLeitura) return;
    const f = atual.current;
    atual.current = typeof patch === 'function' ? patch(f) : { ...f, ...patch };
    setFicha(atual.current);
    if (atual.current.formaAtiva && atual.current.pvAtual !== f.pvAtual) confereForma();
    setStatus('Salvando…');
    agendaSalvar(400);
  }

  // Mimetismo: com menos de 20% da vida a transformação acaba sozinha. Espera um instante para não agir no meio da digitação.
  function confereForma() {
    clearTimeout(formaTimer.current);
    formaTimer.current = setTimeout(() => {
      if (!deveDestransformar(atual.current)) return;
      update((f) => trocaForma(f, null));
      setAviso('Menos de 20% da vida: você voltou à forma original.');
    }, 1200);
  }

  function agendaSalvar(ms) {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(salvar, ms);
  }

  // Um salvamento por vez. Se outra pessoa salvou antes, junta as duas mudanças e tenta de novo.
  async function salvar() {
    if (salvando.current) return agendaSalvar(150);
    salvando.current = true;
    try {
      for (let i = 0; i < 10 && !igual(atual.current, base.current); i++) {
        const enviada = atual.current;
        try {
          const c = await api('/characters/' + charId, { method: 'PUT', body: { data: enviada, versao: versao.current } });
          // O que foi enviado agora é a base; o que a pessoa mudou durante o envio continua pendente.
          // (Se uma versão ainda mais nova já chegou, ela já é a base.)
          if (c.versao > versao.current) base.current = enviada;
          recebe(c);
          break;
        } catch (e) {
          if (e.status !== 409 || !e.data?.atual) throw e;
          recebe(e.data.atual);
        }
      }
      if (igual(atual.current, base.current)) setStatus('Salvo');
      else agendaSalvar(150);
    } catch (e) {
      setStatus('Erro ao salvar: ' + e.message);
      // Sem conexão ou servidor fora: a mudança continua na tela e tenta de novo.
      if (!e.status || e.status >= 500) agendaSalvar(5000);
    } finally {
      salvando.current = false;
    }
  }

  if (error) return <div className="error">{error}</div>;
  if (!ficha || !d) return <div className="loading">Carregando ficha…</div>;

  const raca = RACAS[ficha.raca];
  const tema = TEMAS_RACA[ficha.raca];
  const slots = slotsMagia(ficha);
  // Um nome por upgrade, na ordem em que os quadradinhos aparecem.
  const nomesMelhorias = slots.melhoradas.flatMap((m) => Array(melhoriasMagia(m)).fill(m.nome || 'Magia sem nome'));
  const predestinado = temCarac(fx, 'predestinado-sangue');
  const gastos = pontosGastos(ficha);
  const limite = limitePericiasTreinadas(ficha);
  const gratis = periciasGratisDaRaca(ficha);
  const treinadasEscolhidas = ficha.pericias.filter((p) => (p.treinado || p.mestre) && !gratis.includes(p.id)).length;
  const sugestao = bonusRacialSugerido(ficha);
  const escolha = raca?.subtipos?.[ficha.subtipo]?.escolha || raca?.escolha;
  const criando = !ficha.criacaoCompleta;
  const escalaAtual = ESCALAS_CARACTERISTICA.find((e) => e.id === escala);
  const ordemTipo = (c) => TIPOS_CARACTERISTICA[tipoEfetivo(c)]?.bonus ?? 0;
  const caracOrdenadas = ficha.caracteristicas
    .filter((c) => !escalaAtual || escalaAtual.tipos.includes(tipoEfetivo(c)))
    .map((c, i) => [c, i])
    .sort((x, y) => (!x[0].nome ? 1 : 0) - (!y[0].nome ? 1 : 0) || ordemTipo(x[0]) - ordemTipo(y[0]) || x[1] - y[1])
    .map(([c]) => c);
  const pendEscolhas = somenteLeitura ? [] : escolhasPendentes(ficha);
  const pend = [...pendEscolhas.map((c) => ({ texto: `Escolha a opção de ${c.nome}.`, aba: 'escolha' })), ...pendencias(ficha, { nivel1: criando })];
  const escolhaAberta = pendEscolhas.find((c) => !escolhasAdiadas.includes(c.id));
  // Escolha de uma característica (Treino Focado, Vampiro Superior...): grava e atualiza as características da raça.
  const escolher = (c, opcao) => update((f) => {
    const f2 = { ...f, caracteristicas: f.caracteristicas.map((x) => (x.id === c.id ? { ...x, opcao } : x)) };
    return { ...f2, caracteristicas: sincronizaBase(f2) };
  });
  const irPara = (a) => (a === 'escolha' ? setEscolhasAdiadas([]) : a !== 'inicio' && setAba(a));

  const setAttr = (a, v) => update((f) => ({ ...f, atributos: { ...f.atributos, [a]: Math.max(1, Math.min(Number(f.limiteAtributo) || MAX_ATRIBUTO, v)) } }));
  const setPericia = (id, patch) => update((f) => ({ ...f, pericias: f.pericias.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  // Testes de 1d20: juntam a vantagem escolhida com a desvantagem das condições (`quem` = id da perícia ou attr:int).
  async function roll(label, bonus, quem) {
    setIguais(null);
    const r = await onRoll(label, d20Expr(bonus, modoCom(modoRolagem, d.combate.desvantagem[quem])));
    const par = dadosIguais(r?.detail);
    if (par) setIguais({ label, bonus, ...par });
  }
  // Dados Iguais: rola 1 dos dois de novo; o outro dado continua valendo.
  async function rolaIgual() {
    const { label, bonus, fica } = iguais;
    setIguais(null);
    await onRoll(`${label} (dado igual de novo)`, `1d20min${fica}${bonus ? fmt(bonus) : ''}`);
  }
  const rolaPericia = (id, rotulo) => {
    const p = fx.pericias.find((x) => x.id === id);
    if (p) roll(`${rotulo}: ${p.nome}`, bonusPericia(fx, p) + (d.combate.pericias[id] || 0), id);
  };
  // Dano do turno de uma condição: ignora a RD; só contam as resistências específicas daquele dano.
  async function danoCondicao(def, entrada, expr) {
    const r = await onRoll(`${def.nome}: dano do turno`, expr);
    if (typeof r?.total !== 'number') return;
    const resist = resistenciasDaFicha(fx).filter((c) => resisteAoDano(def, c)).map((c) => c.id);
    const { final } = calculaDano(fx, d, r.total, 'fisico', { semRd: true, resistenciaIds: resist });
    const curou = aplicarDano(final);
    if (def.passa) update((f) => ({ ...f, condicoes: (f.condicoes || []).map((c) => (c.id === entrada.id ? { ...c, n: (Number(c.n) || 0) + 1 } : c)) }));
    setAviso(`${def.nome}: −${final} PV${final !== Math.max(0, r.total) ? ` (de ${r.total}, pela sua resistência)` : ''}.${curou ? ` ${curou}` : ''}`);
  }

  async function testeMaestria(p) {
    const alvo = p.alvoMaestria || ALVO_MAESTRIA;
    const r = await onRoll(`Teste de maestria: ${p.nome} (precisa ${alvo}+)`, '1d20');
    if (!r || typeof r.total !== 'number') return;
    const res = resultadoMaestria(r.total, alvo);
    if (res.sucesso) setPericia(p.id, { mestre: true, nivelMestre: d.nivel, alvoMaestria: null, notaMaestria: `${r.total}: ${res.texto}` });
    else if (res.noCaminho) setPericia(p.id, { alvoMaestria: 17 });
    setAviso(`${p.nome}: tirou ${r.total}. ${res.texto}`);
  }

  async function trocarRetrato(e) {
    const file = e.target.files?.[0];
    if (!file || somenteLeitura) return;
    try {
      const { path } = await uploadImage(file);
      update({ retrato: path });
    } catch (err) {
      setError(err.message);
    }
  }

  function addPericia(e) {
    e.preventDefault();
    if (!novaPericia.nome.trim()) return;
    update((f) => ({
      ...f,
      pericias: [...f.pericias, { id: 'c_' + uid(), nome: novaPericia.nome.trim(), atributo: novaPericia.atributo, treinado: false, treinos: 0, mestre: false, nivelMestre: null, outros: 0, custom: true }],
    }));
    setNovaPericia({ nome: '', atributo: novaPericia.atributo });
  }

  const pericias = soTreinadas ? ficha.pericias.filter((p) => p.treinado || p.mestre) : ficha.pericias;
  const cb = d.combate;
  const pvPct = Math.max(0, Math.min(100, ((ficha.pvAtual ?? cb.pvMax) / (cb.pvMax || 1)) * 100));
  const pePct = Math.max(0, Math.min(100, ((ficha.peAtual ?? cb.peMax) / (cb.peMax || 1)) * 100));
  const ativaveis = fx.caracteristicas.map((c) => [c, efeitoDe(c)]).filter(([c, e]) => !c.bloqueada && (e?.ativavel || e?.acoes || e?.duelos || e?.escamas) && !superadaPorEvolucao(fx, c));
  const setCarac = (id, patch) => update((f) => mudaCarac(f, (c) => (c.id === id ? { ...c, ...patch } : c)));
  // Liga/desliga um efeito. Os que dão vida temporária rolam o dado ao ligar e somam nos PV atuais.
  // Botões de cura/recuperação das características (ex.: Sede de Sangue, Filhos da Noite).
  // Tira o dano do calculador. Super Regeneração: ao cair para metade dos PV ou menos, cura Nível × Con na hora.
  function aplicarDano(v, ataque, escudo) {
    const antes = ficha.pvAtual ?? cb.pvMax;
    let depois = antes - v;
    const metadePv = cb.pvMax / 2;
    let texto = '';
    if (antes > metadePv && depois <= metadePv && temCarac(fx, 'super-regeneracao')) {
      const cura = superRegeneracao(ctxEfeitos(fx));
      depois = Math.min(cb.pvMax, depois + cura);
      texto = `Super Regeneração: +${cura} PV.`;
      setAviso(texto);
    }
    update((f) => ({
      // Escamas de Réptil: conta mais uma vez o ataque recebido.
      ...(ataque ? mudaCarac(f, (c) => (c.ataques ? { ...c, ataques: c.ataques.map((a) => (a.id === ataque ? { ...a, vezes: (Number(a.vezes) || 0) + 1 } : a)) } : c)) : f),
      ...(escudo?.perde ? { itens: (f.itens || []).map((it) => (it.id === escudo.id ? { ...it, pvAtual: pvEscudo(it) - escudo.perde, ...(escudo.quebra ? { completa: false } : {}) } : it)) } : {}),
      pvAtual: depois,
    }));
    if (escudo?.quebra) setAviso(`${escudo.nome} quebrou! ${texto}`.trim());
    return texto;
  }

  async function usarAcao(c, acao, extra) {
    const ctx = { ...ctxEfeitos(fx), valor: c.valor, opcao: c.opcao };
    let v;
    if (acao.rolar) v = Number((await onRoll(`${c.nome}: ${acao.rotulo}`, acao.rolar(ctx)))?.total) || 0;
    else v = acao.valor(ctx, extra);
    if (!acao.cura) return; // só rola (ex.: dano da Carapaça Espinhosa)
    if (acao.cura === 'pe') update((f) => ({ ...f, peAtual: Math.min(cb.peMax, (f.peAtual ?? cb.peMax) + v) }));
    else update((f) => ({ ...f, pvAtual: Math.min(cb.pvMax, (f.pvAtual ?? cb.pvMax) + v) }));
    setAviso(`${c.nome}: +${v} ${acao.cura === 'pe' ? 'PE' : 'PV'}.`);
  }

  async function alternaEfeito(c, e, patch) {
    const a = e.ativavel;
    // Efeitos que custam PE para ligar (ex.: Sede de Sangue): desconta ao ativar.
    if (a?.custoPe && patch.ativo === true && !c.ativo) {
      const atual = ficha.peAtual ?? cb.peMax;
      if (atual < a.custoPe) return setAviso(`PE insuficiente para ${c.nome} (precisa de ${a.custoPe}).`);
      update((f) => ({
        ...mudaCarac(f, (x) => (x.id === c.id ? { ...x, ...patch } : x)),
        peAtual: (f.peAtual ?? cb.peMax) - a.custoPe,
      }));
      setAviso(`${c.nome}: −${a.custoPe} PE.`);
      return;
    }
    // Transformações com vida temporária só em uma das formas (ex.: Forma Bestial): trocar de forma já ligada conta como ligar de novo.
    if (a?.rolar && a.escolha) {
      const novo = { ...c, ...patch };
      const antiga = c.ativo ? Number(c.valor) || 0 : 0;
      const expr = novo.ativo ? a.rolar({ ...ctxEfeitos(fx), opcao: novo.opcao || a.padraoEscolha }) : null;
      const v = expr ? Number((await onRoll(`${c.nome}: vida temporária`, expr))?.total) || 0 : 0;
      update((f) => ({
        ...mudaCarac(f, (x) => (x.id === c.id ? { ...x, ...patch, valor: v } : x)),
        ...(v || antiga ? { pvAtual: Math.max(0, Math.min(f.pvAtual ?? cb.pvMax, cb.pvMax - antiga) + v) } : {}),
      }));
      return;
    }
    if ((a?.rolar || a?.vidaTemp) && 'ativo' in patch) {
      if (patch.ativo) {
        // Vida temporária: rolada (Gigantificação...) ou fixa (Forma Original).
        const v = a.rolar
          ? Number((await onRoll(`${c.nome}: vida temporária`, a.rolar(ctxEfeitos(fx))))?.total) || 0
          : Math.max(0, a.vidaTemp(ctxEfeitos(fx)));
        if (!a.rolar) setAviso(`${c.nome}: +${v} de vida temporária.`);
        update((f) => ({
          ...mudaCarac(f, (x) => (x.id === c.id ? { ...x, ativo: true, valor: v } : x)),
          pvAtual: (f.pvAtual ?? cb.pvMax) + v,
        }));
      } else {
        const v = Number(c.valor) || 0;
        update((f) => ({
          ...mudaCarac(f, (x) => (x.id === c.id ? { ...x, ativo: false, valor: 0 } : x)),
          pvAtual: Math.max(0, Math.min((f.pvAtual ?? cb.pvMax) , cb.pvMax - v)),
        }));
      }
      return;
    }
    if (c.id) setCarac(c.id, patch);
  }

  return (
    <div className={'sheet' + (compact ? ' compact' : '') + (somenteLeitura ? ' readonly' : '')} style={varsDaRaca(ficha.raca)}>
      {/* Cabeçalho com o cenário da raça */}
      <section className="sheet-hero">
        {!compact && <Scenery motif={tema?.motif} />}
        <div className="hero-top">
          <span className="eyebrow">FICHA DE PERSONAGEM</span>
          <span className="pill">{status || (meta?.is_owner ? 'Sua ficha' : somenteLeitura ? `Ficha de ${meta.owner_name} · só para ver` : 'Ficha do jogador')}</span>
        </div>
        <div className="sheet-head">
        <div className="portrait-wrap">
          <label className="portrait" title="Trocar retrato">
            {ficha.retrato ? <img src={ficha.retrato} alt="Retrato" width="192" height="192" fetchpriority="high" decoding="async" /> : <span className="portrait-ph"><Icon name="person" className="big" /><span>Seu personagem</span></span>}
            <span className="portrait-cam"><Icon name="camera" className="sm" /></span>
            <input type="file" accept="image/*" onChange={trocarRetrato} hidden />
          </label>
          <span className="level-badge">NV. {d.nivel}</span>
        </div>
        <div className="head-fields">
          <input className="name-input" value={ficha.nome} placeholder="Nome do personagem" onChange={(e) => update({ nome: e.target.value })} aria-label="Nome do personagem" />
          <p className="hero-sub">{tema?.title || ''} · {RACAS[ficha.raca]?.nome}{raca?.subtipos?.[ficha.subtipo] ? ` (${raca.subtipos[ficha.subtipo].nome})` : ''} · {CLASSES[ficha.classe]?.nome}{formaAtiva(ficha) ? ` · Transformado: ${formaAtiva(ficha).nome || 'forma sem nome'}` : ''}</p>
          <div className="field-row">
            <label>
              Raça
              <select value={ficha.raca} onChange={(e) => update((f) => aplicaRaca(f, { ...f, raca: e.target.value, subtipo: Object.keys(RACAS[e.target.value].subtipos || {})[0] || '', classificacao: 'inferior' }))}>
                {Object.entries(RACAS).map(([k, r]) => <option key={k} value={k}>{r.nome}</option>)}
              </select>
            </label>
            {raca?.subtipos && (
              <label>
                {ficha.raca === 'demonio' ? 'Cor' : 'Tipo'}
                <select value={ficha.subtipo} onChange={(e) => update((f) => aplicaRaca(f, { ...f, subtipo: e.target.value }))}>
                  {Object.entries(raca.subtipos).map(([k, s]) => <option key={k} value={k}>{s.nome}</option>)}
                </select>
              </label>
            )}
            {raca?.classificacoes && (
              <label>
                Classificação
                <select value={ficha.classificacao || 'inferior'} title={inferior && !podeSuperior ? 'Cumpra os pré-requisitos abaixo para virar Superior' : undefined} onChange={(e) => e.target.value === 'superior' && evoluiSuperior()}>
                  {Object.entries(raca.classificacoes).map(([k, s]) => (
                    <option key={k} value={k} disabled={k === 'superior' ? !podeSuperior && inferior : !inferior}>{s.nome}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Classe
              <select value={ficha.classe} onChange={(e) => update((f) => ({ ...f, classe: e.target.value, caracteristicas: sincronizaBase({ ...f, classe: e.target.value }) }))}>
                {Object.entries(CLASSES).map(([k, c]) => <option key={k} value={k}>{c.nome}</option>)}
              </select>
            </label>
            <label className="narrow">
              Nível
              <input type="number" min={1} max={inferior ? NIVEL_MAX_INFERIOR : 30} value={ficha.nivel} disabled={criando}
                title={criando ? 'Termine o nível 1 para subir de nível' : inferior ? `Demônio Inferior vai no máximo até o nível ${NIVEL_MAX_INFERIOR}` : undefined}
                onChange={(e) => { const nivel = Math.min(inferior ? NIVEL_MAX_INFERIOR : 30, Math.max(1, Number(e.target.value) || 1)); update((f) => ({ ...f, nivel, caracteristicas: sincronizaBase({ ...f, nivel }) })); }} />
            </label>
            <label className="narrow">
              Desloc.
              <input value={ficha.deslocamento} onChange={(e) => update({ deslocamento: e.target.value })} />
            </label>
            {(() => {
              const alc = alcances(fx);
              // Cada alcance pode ser automático (conta do site) ou manual (a pessoa digita).
              const campo = (k, rotulo, calc) => {
                const manual = alcanceManual(ficha, k);
                return (
                  <label className="narrow alcance-campo">
                    {rotulo}
                    <span className="alcance-linha">
                    <input value={manual ? ficha[k] || '' : fmtMetros(calc)} readOnly={!manual} placeholder={fmtMetros(calc)}
                      title={manual ? 'Valor digitado por você' : 'Calculado pelo site'} onChange={(e) => update({ [k]: e.target.value })} />
                    <select className="mini" aria-label={'Modo do ' + rotulo} value={manual ? 'manual' : 'auto'}
                      onChange={(e) => update((f) => ({ ...f, [k + 'Manual']: e.target.value === 'manual', [k]: e.target.value === 'manual' ? f[k] || fmtMetros(calc) : '' }))}>
                      <option value="auto">Automático</option>
                      <option value="manual">Manual</option>
                    </select>
                    </span>
                  </label>
                );
              };
              const ini = d.iniciativa;
              return (
                <>
                  <label className="narrow">
                    Altura (m)
                    <input inputMode="decimal" placeholder="Ex.: 1,70" value={ficha.altura || ''} onChange={(e) => update({ altura: e.target.value })} />
                  </label>
                  {campo('alcanceFisico', 'Alc. físico', alc.fisico)}
                  {campo('alcanceMagico', 'Alc. mágico', alc.magico)}
                  <label className="narrow alcance-campo">
                    Iniciativa
                    <span className="alcance-linha">
                    <input type="number" value={ini.manual ? ficha.iniciativa ?? '' : ini.auto} readOnly={!ini.manual} placeholder={fmt(ini.auto)}
                      title={ini.manual ? 'Bônus digitado por você' : 'Calculado pelo site (mod. de Destreza)'} onChange={(e) => update({ iniciativa: e.target.value === '' ? '' : Number(e.target.value) })} />
                    <select className="mini" aria-label="Modo da Iniciativa" value={ini.manual ? 'manual' : 'auto'}
                      onChange={(e) => update((f) => ({ ...f, iniciativaManual: e.target.value === 'manual', iniciativa: e.target.value === 'manual' ? (f.iniciativa ?? ini.auto) : f.iniciativa }))}>
                      <option value="auto">Automático</option>
                      <option value="manual">Manual</option>
                    </select>
                    </span>
                  </label>
                </>
              );
            })()}
          </div>
          {(() => {
            const alc = alcances(fx);
            const desloc = deslocamentoAtual(fx);
            return (
              <p className="tiny muted">
                Alcance físico {alcanceManual(ficha, 'alcanceFisico') ? `${ficha.alcanceFisico || '—'} (manual)` : fmtMetros(alc.fisico) + (alc.arma ? ` (${fmtMetros(alc.base)} + ${fmtMetros(alc.arma.valor)} da ${alc.arma.nome})` : '') + (alc.patas ? ` (inclui +${fmtMetros(alc.patas)} das 8 Patas)` : '')}
                {' '}e mágico {alcanceManual(ficha, 'alcanceMagico') ? `${ficha.alcanceMagico || '—'} (manual)` : `${fmtMetros(alc.magico)} (pela classe${alc.arma ? ' e arma' : ''})`}.
                {!alcanceManual(ficha, 'alcanceFisico') && (alc.altura ? ` O físico vem da altura (${fmtMetros(Math.round(alc.altura * 100) / 100)}): metade para a frente e metade para trás.` : ' Digite a altura para calcular o alcance físico pelo livro; sem ela, vale o valor antigo da raça.')}
                {alc.pesado && !alcanceManual(ficha, 'alcanceFisico') && ` ${alc.pesado}: metade do alcance físico por falta de Constituição.`}
                {alc.corcunda && !alcanceManual(ficha, 'alcanceFisico') && ' Corcunda: metade do alcance físico.'}
                {desloc && ` Deslocamento agora: ${fmtMetros(desloc.valor)} (${desloc.motivos.join(', ')}).${desloc.zerado ? ` ${desloc.zerado}` : ''}`}
              </p>
            );
          })()}
          {inferior && (
            <div className="slots-box evolucao-demonio">
              <strong>Virar Demônio Superior</strong>
              <p className="tiny muted">O Inferior vai no máximo até o nível {NIVEL_MAX_INFERIOR}. Ao virar Superior, vai direto para o nível 6.</p>
              <ul className="todo small">
                <li className={ficha.nivel >= NIVEL_MAX_INFERIOR ? 'feito' : ''}>{ficha.nivel >= NIVEL_MAX_INFERIOR ? '✓' : '○'} Chegar ao nível {NIVEL_MAX_INFERIOR} (agora: {ficha.nivel})</li>
                <li>
                  <label className="check">
                    <input type="checkbox" checked={!!ficha.preSuperior} onChange={(e) => update({ preSuperior: e.target.checked })} />{' '}
                    {ficha.subtipo === 'branco'
                      ? 'Ficou com menos de 10% do PV total por 4 descansos longos, sem se recuperar nenhuma vez'
                      : 'Passou 2 descansos longos sem perder metade do PV total'}
                  </label>
                </li>
              </ul>
              <button type="button" className="btn primary" disabled={!podeSuperior} onClick={evoluiSuperior}>Evoluir para Superior</button>
            </div>
          )}
          {ficha.classe === 'desbravador' && (
            <div className="field-row small">
              <span className="muted">Atributos principais do Desbravador:</span>
              {[['desbravadorDes', 'Destreza'], ['desbravadorInt', 'Inteligência'], ['desbravadorCar', 'Carisma']].map(([k, n]) => (
                <label key={k} className="check">
                  <input type="checkbox" checked={!!ficha[k]} onChange={(e) => update({ [k]: e.target.checked })} /> {n}
                </label>
              ))}
            </div>
          )}
          {meta && !meta.is_owner && <div className="small muted">{somenteLeitura ? `Ficha de ${meta.owner_name}, compartilhada com você (só para ver).` : `Ficha de ${meta.owner_name} (você pode editar).`}</div>}
        </div>
        </div>
      </section>

      <div className="sheet-body">
      <div className="sheet-main">
      {somenteLeitura ? null : criando ? (
        <section className="card creation">
          <div className="section-head">
            <div><span className="eyebrow">CRIAÇÃO DO PERSONAGEM</span><h3>Primeiro, monte o nível 1 inteiro</h3></div>
            <span className="badge">{PASSOS.filter((p) => !pend.some((x) => x.aba === p.aba)).length} de {PASSOS.length}</span>
          </div>
          <ol className="steps">
            {PASSOS.map((p, i) => {
              const ok = !pend.some((x) => x.aba === p.aba);
              return (
                <li key={p.aba} className={(ok ? 'done' : '') + (aba === p.aba ? ' current' : '')}>
                  <button type="button" onClick={() => irPara(p.aba)}>
                    <span className="step-n">{ok ? '✓' : i + 1}</span>{p.nome}
                  </button>
                </li>
              );
            })}
          </ol>
          {pend.length > 0 ? (
            <ul className="todo small">
              {pend.map((x) => <li key={x.texto}><button type="button" className="link-btn" onClick={() => irPara(x.aba)}>{x.texto}</button></li>)}
            </ul>
          ) : (
            <p className="small">Tudo pronto no nível 1.</p>
          )}
          <div className="field-row">
            <button className="btn primary" disabled={pend.length > 0} onClick={() => update({ criacaoCompleta: true })}>Concluir nível 1</button>
            <span className="tiny muted">Depois disso você pode subir de nível.</span>
          </div>
        </section>
      ) : (
        pend.length > 0 && (
          <section className="card upgrades" role="status">
            <div className="card-title"><Icon name="star" className="accent" /><h3>Você possui upgrades para fazer</h3></div>
            <ul className="todo small">
              {pend.map((x) => <li key={x.texto}><button type="button" className="link-btn" onClick={() => irPara(x.aba)}>{x.texto}</button></li>)}
            </ul>
          </section>
        )
      )}

      {escolhaAberta && (
        <div className="escolha-overlay" role="dialog" aria-modal="true" aria-labelledby="escolha-titulo">
          <div className="escolha-box">
            <span className="eyebrow">ESCOLHA DA RAÇA</span>
            <h3 id="escolha-titulo">{escolhaAberta.nome}</h3>
            <p className="small muted">Clique em uma opção para escolher. Dá para trocar depois na aba Características.</p>
            <div className="escolha-opcoes">
              {porId(escolhaAberta.catalogo).escolhas.map((o) => (
                <button key={o.id} type="button" className="escolha-opcao" onClick={() => escolher(escolhaAberta, o.id)}>
                  <strong>{o.nome}</strong>
                  <span className="small">{o.descricao}</span>
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost small" onClick={() => setEscolhasAdiadas((l) => [...l, escolhaAberta.id])}>Escolher depois</button>
          </div>
        </div>
      )}

      {/* Status de combate */}
      <section className="card">
        <div className="bars">
          <Recurso nome="PV" cor="hp" atual={ficha.pvAtual ?? cb.pvMax} max={cb.pvMax} pct={pvPct} onChange={(v) => update({ pvAtual: v })}
            seta={<SetaCalculo id="pv" nome="PV" aberto={calcAberto} setAberto={setCalcAberto} />} />
          <Recurso nome="PE" cor="pe" atual={ficha.peAtual ?? cb.peMax} max={cb.peMax} pct={pePct} onChange={(v) => update({ peAtual: v })}
            seta={<SetaCalculo id="pe" nome="PE" aberto={calcAberto} setAberto={setCalcAberto} />} />
        </div>
        {(calcAberto === 'pv' || calcAberto === 'pe') && <CalculoStatus nome={calcAberto === 'pv' ? 'PV máximo' : 'PE máximo'} e={d.explica[calcAberto]} onFechar={() => setCalcAberto(null)} />}
        <div className="stat-grid">
          {[['ca', 'CA', cb.ca, d.ca], ['rd', 'RD', cb.rd, d.rd], ['cd', 'CD', cb.cd, d.cd], ['atencao', 'Atenção', cb.atencao, d.atencao], [null, 'Custo máx. magia', custoMaximoMagia(d.nivel)]].map(([id, k, v, base]) => (
            <div key={k} className={'stat' + (base !== undefined && v !== base ? ' buffed' : '') + (id && calcAberto === id ? ' calc-on' : '')}>
              <span className="stat-label">{k}</span><span className="stat-val">{v}</span>
              {base !== undefined && v !== base && <span className="tiny muted">base {base}</span>}
              {id && <SetaCalculo id={id} nome={k} aberto={calcAberto} setAberto={setCalcAberto} />}
            </div>
          ))}
          <div className={'stat' + (calcAberto === 'iniciativa' ? ' calc-on' : '')}>
            <span className="stat-label">Iniciativa{d.iniciativa.manual ? ' (manual)' : ''}</span>
            <button type="button" className="stat-val stat-roll" title="Rolar Iniciativa" onClick={() => roll('Iniciativa', d.iniciativa.valor)}>🎲 {fmt(d.iniciativa.valor)}</button>
            <SetaCalculo id="iniciativa" nome="Iniciativa" aberto={calcAberto} setAberto={setCalcAberto} />
          </div>
        </div>
        {calcAberto && !['pv', 'pe'].includes(calcAberto) && (
          <CalculoStatus nome={{ ca: 'CA', rd: 'RD', cd: 'CD', atencao: 'Atenção', iniciativa: 'Bônus de Iniciativa' }[calcAberto]} e={d.explica[calcAberto]} onFechar={() => setCalcAberto(null)} />
        )}
        {(ativaveis.length > 0 || cb.notas.length > 0 || ficha.magias.some((m) => m.ativa && (m.bonus || []).length > 1) || cb.acerto || cb.dano || cb.dados || cb.danoFisico || cb.danoParcial || cb.danoMagico || cb.margemCritica || cb.multCritico) && (
          <div className="effects">
            {ativaveis.length > 0 && (
              <div className="effect-toggles">
                {ativaveis.map(([c, e]) => (
                  <ToggleEfeito key={c.id} c={c} e={e} d={d} ficha={fx} onAcao={usarAcao} onChange={(patch) => alternaEfeito(c, e, patch)} />
                ))}
              </div>
            )}
            {ficha.magias.filter((m) => m.ativa && (m.bonus || []).length > 1).map((m) => (
              <div key={'b' + m.id} className="effect-toggle on magia-bonus-chips">
                <strong className="small">{m.nome || 'Magia'}</strong>
                <div className="chips">
                  {m.bonus.map((b, i) => (
                    <button key={i} type="button" className={'chip' + (b.ligado === false ? '' : ' on')} aria-pressed={b.ligado !== false}
                      title={b.ligado === false ? 'Desligado: clique para somar' : 'Ligado: clique para tirar'}
                      onClick={() => update((f) => ({ ...f, magias: f.magias.map((x) => (x.id === m.id ? { ...x, bonus: x.bonus.map((y, j) => (j === i ? { ...y, ligado: y.ligado === false } : y)) } : x)) }))}>
                      {fmt((Number(b.valor) || 0) * stacksDoBonus(m, b))} {b.alvo?.startsWith('per:') ? (ficha.pericias.find((p) => p.id === b.alvo.slice(4))?.nome || b.alvo.slice(4)) : BONUS_MAGIA[b.alvo]}{b.quando ? ` · ${b.quando}` : ''}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {ficha.magias.filter((m) => m.ativa && m.acumula).map((m) => (
              <div key={m.id} className="effect-toggle on">
                <strong className="small">{m.nome || 'Magia'}</strong>
                <div className="stepper">
                  <button type="button" onClick={() => update((f) => ({ ...f, magias: f.magias.map((x) => (x.id === m.id ? { ...x, stacks: Math.max(1, (Number(x.stacks) || 1) - 1) } : x)) }))} aria-label="Menos stacks">−</button>
                  <span>{Math.max(1, Number(m.stacks) || 1)} stack(s)</span>
                  <button type="button" onClick={() => update((f) => ({ ...f, magias: f.magias.map((x) => (x.id === m.id ? { ...x, stacks: (Number(x.stacks) || 1) + 1 } : x)) }))} aria-label="Mais stacks">+</button>
                </div>
              </div>
            ))}
            {(cb.acerto || cb.dano || cb.dados || cb.danoFisico || cb.danoParcial || cb.danoMagico || cb.margemCritica || cb.multCritico) ? (
              <div className="effect-sums small">
                {cb.acerto ? <span className="badge">Luta (acerto) {fmt(cb.acerto)}</span> : null}
                {cb.dano ? <span className="badge">Dano {fmt(cb.dano)}</span> : null}
                {cb.dados ? <span className="badge">+{cb.dados} dado(s) de dano</span> : null}
                {cb.danoFisico ? <span className="badge">Dano físico {fmt(cb.danoFisico)}</span> : null}
                {cb.danoParcial ? <span className="badge">Dano parc. mágico {fmt(cb.danoParcial)}</span> : null}
                {cb.danoMagico ? <span className="badge">Dano mágico {fmt(cb.danoMagico)}</span> : null}
                {cb.margemCritica ? <span className="badge">Margem de crítico −{cb.margemCritica}</span> : null}
                {cb.multCritico ? <span className="badge">Multiplicador {fmt(cb.multCritico)}</span> : null}
              </div>
            ) : null}
            {cb.notas.length > 0 && <ul className="effect-notes tiny">{cb.notas.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          </div>
        )}
        <Condicoes ficha={fx} update={update} onDano={danoCondicao} onTeste={rolaPericia} onRoll={onRoll} somenteLeitura={somenteLeitura} />
        <CalculadoraDano ficha={fx} d={d} onAplicar={aplicarDano} />
      </section>

      {aviso && <div className="info" role="status" onClick={() => setAviso('')}>{aviso}</div>}
      {iguais && (
        <div className="info dados-iguais" role="status">
          <span>Dados iguais ({iguais.igual} e {iguais.igual}) em {iguais.label}: você pode rolar 1 deles de novo.</span>
          <button type="button" className="btn small" onClick={rolaIgual}>Rolar de novo</button>
          <button type="button" className="btn ghost small" onClick={() => setIguais(null)}>Manter</button>
        </div>
      )}
      {/* Abas */}
      <section className="card tabs-card">
      <div className="tabs sheet-tabs" role="tablist">
        {[['pericias', 'Perícias'], ['atributos', 'Atributos'], ['caracteristicas', 'Características'], ...(temMimetismo(ficha) ? [['transformacoes', 'Transformações']] : []), ['magias', 'Magias'], ['itens', 'Itens'], ['ajustes', 'Ajustes'], ['notas', 'Notas']].map(([k, n]) => (
          <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'tab active' : 'tab'} onClick={() => setAba(k)}><SimboloAba aba={k} />{n}</button>
        ))}
      </div>

      {aba === 'atributos' && (
        <div className="tab-pane">
          {formaAtiva(ficha) && <p className="small muted">Estes são os atributos da forma original. Os da transformação ficam na aba Transformações.</p>}
          <div className="section-head">
            <h3>Atributos</h3>
            {criando && <span className={gastos > PONTOS_INICIAIS ? 'badge warn' : 'badge'}>{gastos} / {PONTOS_INICIAIS} pontos</span>}
          </div>
          <p className="small muted">Todos começam em 10. Na criação, no máximo {MAX_CRIACAO} em cada atributo; limite geral {MAX_ATRIBUTO}.</p>
          <label className="check small">
            Limite de atributo
            <input className="mini num" type="number" min={MAX_ATRIBUTO} value={ficha.limiteAtributo ?? MAX_ATRIBUTO} onChange={(e) => update({ limiteAtributo: Math.max(MAX_ATRIBUTO, Number(e.target.value) || MAX_ATRIBUTO) })} />
            <span className="muted tiny">aumente se uma característica permitir passar de {MAX_ATRIBUTO}</span>
          </label>
          <div className="attr-grid">
            {ATRIBUTOS.map((a) => {
              const total = valorAtributo(ficha, a.id);
              return (
                <div key={a.id} className="attr">
                  <div className="attr-name">{a.nome}</div>
                  <button className="attr-mod" onClick={() => roll(`Teste de ${a.nome}`, mod(total), 'attr:' + a.id)} title="Rolar teste">
                    {fmt(mod(total))}
                  </button>
                  <div className="attr-total">{total}</div>
                  <div className="stepper">
                    <button onClick={() => setAttr(a.id, ficha.atributos[a.id] - 1)} aria-label={'Diminuir ' + a.nome}>−</button>
                    <span>{ficha.atributos[a.id]}</span>
                    <button onClick={() => setAttr(a.id, ficha.atributos[a.id] + 1)} aria-label={'Aumentar ' + a.nome}>+</button>
                  </div>
                  <label className="tiny">
                    Raça
                    <input type="number" value={ficha.bonusRaca[a.id]} onChange={(e) => update((f) => ({ ...f, bonusRaca: { ...f.bonusRaca, [a.id]: Number(e.target.value) || 0 } }))} />
                  </label>
                  {ficha.atributos[a.id] > MAX_CRIACAO && d.nivel === 1 && <div className="tiny warn-text">acima de {MAX_CRIACAO}</div>}
                </div>
              );
            })}
          </div>
          <div className="field-row">
            <button className="btn small" onClick={() => update((f) => aplicaRaca(f, f))}>Aplicar bônus fixo da raça</button>
            {escolha && <span className="small muted">A escolher: {escolha}</span>}
          </div>
          {raca?.notas && <p className="small muted">{raca.notas}</p>}
          <BlocosDano ficha={fx} d={d} update={update} onRoll={onRoll} />
        </div>
      )}

      {aba === 'pericias' && (
        <div className="tab-pane">
          <div className="section-head">
            <h3>Perícias</h3>
            <span className={treinadasEscolhidas > limite ? 'badge warn' : 'badge'} title="Perícias treinadas escolhidas pela classe e raça">
              {treinadasEscolhidas} / {limite} da classe
            </span>
          </div>
          <div className="field-row small">
            <label className="check"><input type="checkbox" checked={soTreinadas} onChange={(e) => setSoTreinadas(e.target.checked)} /> Só treinadas</label>
            <label>
              Rolagem
              <select value={modoRolagem} onChange={(e) => setModoRolagem(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="vantagem">Vantagem</option>
                <option value="dupla">Dupla vantagem</option>
                <option value="desvantagem">Desvantagem</option>
                <option value="duplaDes">Dupla desvantagem</option>
              </select>
            </label>
          </div>
          {gratis.length > 0 && <p className="tiny muted">A raça dá treino em: {gratis.map((g) => ficha.pericias.find((p) => p.id === g)?.nome || g).join(', ')} (não conta no limite da classe).</p>}
          <div className="skills">
            {pericias.map((p) => {
              const pf = fx.pericias.find((x) => x.id === p.id) || p;
              const b = bonusPericia(fx, pf) + (d.combate.pericias[p.id] || 0);
              // Predestinado pelo Sangue: nas perícias, a Destreza vira Força (somando o dobro do modificador).
              const rotuloAtr = (a) => (a === 'des' && predestinado ? 'FOR ×2' : a.toUpperCase());
              const idCalc = 'per:' + p.id;
              return (
                <Fragment key={p.id}>
                <div className={'skill' + (p.mestre ? ' master' : p.treinado ? ' trained' : '')}>
                  <button className="skill-roll" onClick={() => roll(p.nome + (p.especializacao ? ` (${p.especializacao})` : ''), b, p.id)} aria-label={'Rolar ' + p.nome}>
                    <span className="skill-bonus">{fmt(b)}</span>
                    <span className="skill-name">
                      {p.nome}
                      {p.id === 'oficio' && <>({p.especializacao || '__'})</>}
                      {d.combate.desvantagem[p.id] ? <span className="tiny warn-text"> {d.combate.desvantagem[p.id] > 1 ? 'desvantagem dupla' : 'desvantagem'}</span> : null}
                    </span>
                  </button>
                  <SetaCalculo id={idCalc} nome={p.nome} aberto={calcAberto} setAberto={setCalcAberto} />
                  <div className="skill-ctrl">
                    {p.id === 'oficio' && (
                      <input className="mini" placeholder="qual?" value={p.especializacao || ''} onChange={(e) => setPericia(p.id, { especializacao: e.target.value })} />
                    )}
                    {p.opcoes?.length === 1 ? (
                      <span className="badge" title={p.atributo === 'des' && predestinado ? 'Predestinado pelo Sangue: usa a Força no lugar da Destreza, com o dobro do modificador' : undefined}>{rotuloAtr(p.atributo)}</span>
                    ) : (
                      <select className="mini" value={p.atributo} onChange={(e) => setPericia(p.id, { atributo: e.target.value })} aria-label={'Atributo de ' + p.nome}>
                        {(p.opcoes || ATRIBUTOS.map((a) => a.id)).map((a) => <option key={a} value={a}>{rotuloAtr(a)}</option>)}
                      </select>
                    )}
                    <select
                      aria-label={'Treino em ' + p.nome}
                      className="mini grade"
                      value={p.mestre ? 'mestre' : p.treinado ? 'treinado' : 'nenhum'}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPericia(p.id, { treinado: v !== 'nenhum', mestre: v === 'mestre', nivelMestre: v === 'mestre' ? p.nivelMestre ?? d.nivel : null });
                      }}
                      aria-label="Grau"
                    >
                      <option value="nenhum">—</option>
                      <option value="treinado">Treinado</option>
                      <option value="mestre">Mestre</option>
                    </select>
                    {p.treinado && !p.mestre && (
                      <span className="treinos" title="Treinos para virar mestre (3 + sucesso em 1d20 ou vencer um mestre)">
                        {[0, 1, 2].map((i) => (
                          <button key={i} className={'pip' + (i < (p.treinos || 0) ? ' on' : '')} onClick={() => setPericia(p.id, { treinos: i < (p.treinos || 0) ? i : i + 1 })} aria-label={`Treino ${i + 1}`} />
                        ))}
                        {(p.treinos || 0) >= 3 && (
                          <>
                            <button className="btn tiny-btn primary" onClick={() => testeMaestria(p)}>
                              Teste de maestria ({p.alvoMaestria || ALVO_MAESTRIA}+)
                            </button>
                            <button className="btn tiny-btn" title="Vencer alguém que já é mestre nesta perícia também dá a maestria" onClick={() => {
                              setPericia(p.id, { mestre: true, nivelMestre: d.nivel, alvoMaestria: null, notaMaestria: 'Venceu um mestre' });
                              setAviso(`${p.nome}: venceu um mestre. Agora é mestre.`);
                            }}>
                              Venci um mestre
                            </button>
                          </>
                        )}
                      </span>
                    )}
                    {p.mestre && (
                      <label className="tiny inline" title="Nível em que virou mestre">
                        desde Nv
                        <input className="mini num" type="number" value={p.nivelMestre ?? d.nivel} onChange={(e) => setPericia(p.id, { nivelMestre: Number(e.target.value) || 1 })} />
                      </label>
                    )}
                    <label className="tiny inline" title="Outros bônus (itens, características…)">
                      +
                      <input className="mini num" type="number" value={p.outros || 0} onChange={(e) => setPericia(p.id, { outros: Number(e.target.value) || 0 })} />
                    </label>
                    {p.custom && (
                      <button className="icon-btn" onClick={() => update((f) => ({ ...f, pericias: f.pericias.filter((x) => x.id !== p.id) }))} aria-label="Remover perícia">✕</button>
                    )}
                  </div>
                </div>
                {calcAberto === idCalc && <CalculoStatus nome={p.nome} e={explicaPericia(fx, pf, d)} onFechar={() => setCalcAberto(null)} />}
                </Fragment>
              );
            })}
          </div>
          <form className="field-row add-row" onSubmit={addPericia}>
            <input placeholder="Nova perícia exclusiva" aria-label="Nome da nova perícia" value={novaPericia.nome} onChange={(e) => setNovaPericia({ ...novaPericia, nome: e.target.value })} />
            <select aria-label="Atributo da nova perícia" value={novaPericia.atributo} onChange={(e) => setNovaPericia({ ...novaPericia, atributo: e.target.value })}>
              {ATRIBUTOS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
            <button className="btn small">Criar perícia</button>
          </form>
          <p className="tiny muted">
            Sem treino: mod. do atributo. Treinado: +5. Mestre (3 treinos + 18 ou mais em 1d20; 17 deixa “no caminho” e o próximo teste precisa de 17+; ou vencer alguém que já é mestre na perícia): +8, dobro do mod. e + nível desde que virou mestre.
          </p>
        </div>
      )}

      {aba === 'caracteristicas' && (
        <div className="tab-pane">
          <div className="section-head">
            <h3>Características</h3>
            <span className="badge">+{d.poder.bonusCarac} Espírito</span>
          </div>
          <p className="small muted">
            As da sua raça já vêm prontas. Escolha outras do livro ou escreva a sua.{ficha.raca === 'dragonico' && ' Cada bafo com elemento (ex.: Bafo de Fogo) fica na aba Magias.'}{' '}
            Evoluções com o mesmo nome (v3, v6) contam uma vez só.
          </p>
          {magicasDaFicha(ficha).length > MAX_MAGICAS && (
            <p className="small warn-text">Esta ficha tem {magicasDaFicha(ficha).length} Características Mágicas, e o máximo é {MAX_MAGICAS}. Apague as que passam do limite.</p>
          )}
          {afinidadesOpostas(ficha).length > 0 && (
            <p className="small warn-text">Afinidades opostas na ficha: {afinidadesOpostas(ficha).join(' e ')}. Em situações normais, Luz, Trevas e Natureza não podem ficar na mesma pessoa. Confira com o mestre.</p>
          )}
          <CatalogoPicker ficha={ficha} catalogo={catalogo} onAdd={(x) => update((f) => ({
            ...f,
            // Características que substituem outra (ex.: Aura de Rei no lugar de O Escolhido) tiram a antiga da ficha.
            // Características que deixam uma perícia em mestre (ex.: Predestinado pelo Sangue → Reflexo).
            // Ou só treinada (ex.: Fuga Esguio → Reflexo e Furtividade).
            pericias: (f.pericias || []).map((p) => ((x.mestreEm || []).includes(p.id) && !p.mestre ? { ...p, treinado: true, mestre: true, nivelMestre: Math.max(1, Number(f.nivel) || 1) }
              : (x.treinoEm || []).includes(p.id) && !p.treinado ? { ...p, treinado: true } : p)),
            caracteristicas: [...f.caracteristicas.filter((c) => !x.substitui || c.catalogo !== x.substitui), { id: uid(), catalogo: x.id, nome: x.nome, tipo: x.tipo, descricao: x.descricao, deClasse: !!x.deClasse, nivelPego: Math.max(1, Number(f.nivel) || 1) }],
          }))} />
          <div className="tabs-escala" role="tablist" aria-label="Escala das características">
            {[{ id: 'todas', nome: 'Todas', tipos: null }, ...ESCALAS_CARACTERISTICA].map((e) => {
              const n = e.tipos ? ficha.caracteristicas.filter((c) => e.tipos.includes(tipoEfetivo(c))).length : ficha.caracteristicas.length;
              const bonus = e.tipos ? TIPOS_CARACTERISTICA[e.tipos[0]].bonus : null;
              return (
                <button key={e.id} type="button" role="tab" aria-selected={escala === e.id} className={'chip' + (escala === e.id ? ' on' : '')} onClick={() => setEscala(e.id)}>
                  {e.nome}{bonus !== null ? ` (+${bonus})` : ''} <span className="tiny">{n}</span>
                </button>
              );
            })}
          </div>
          <ListaEditavel
            itens={caracOrdenadas}
            onChange={(nova) => update((f) => {
              // Junta a lista mostrada (filtrada/ordenada) com o resto da ficha, sem perder nada.
              const mostradas = new Set(caracOrdenadas.map((c) => c.id));
              return { ...f, caracteristicas: [...f.caracteristicas.filter((c) => !mostradas.has(c.id)), ...nova] };
            })}
            novo={() => ({ id: uid(), nome: '', tipo: escalaAtual?.tipos?.[0] || 'unica', descricao: '' })}
            render={(c, set) => {
              const bencao = ehBencao(c.nome);
              return (
                <>
                  <div className="field-row">
                    <input placeholder="Nome" aria-label="Nome da característica" value={c.nome} list="lista-caracteristicas" onChange={(e) => {
                      const nome = e.target.value;
                      const x = catalogo.find((k) => k.nome.toLowerCase() === nome.trim().toLowerCase());
                      set(x && !c.descricao ? { nome, catalogo: x.id, tipo: x.tipo, descricao: x.descricao } : { nome });
                    }} />
                    <select aria-label="Tipo da característica" value={tipoEfetivo(c)} disabled={bencao} title={bencao ? 'Bênçãos sempre contam como Especial' : undefined} onChange={(e) => set({ tipo: e.target.value })}>
                      {Object.entries(TIPOS_CARACTERISTICA).map(([k, t]) => <option key={k} value={k} disabled={k === 'magica' && c.tipo !== 'magica' && magicasDaFicha(ficha).filter((x) => x.id !== c.id).length >= MAX_MAGICAS}>{t.nome} (+{t.bonus})</option>)}
                    </select>
                    {c.base && <span className="badge">Da raça</span>}
                    {efeitoDe(c) && <span className="badge accent" title="Os números desta característica entram sozinhos na ficha">Efeito automático</span>}
                  </div>
                  {(() => {
                    const escolhas = c.catalogo && porId(c.catalogo)?.escolhas;
                    const ops = escolhas ? escolhas.map((o) => [o.id, o.nome]) : efeitoDe(c)?.opcoes && Object.entries(efeitoDe(c).opcoes);
                    if (!ops) return null;
                    const sel = escolhas?.find((o) => o.id === c.opcao);
                    return (
                      <>
                        <label className="tiny">
                          Escolha
                          <select value={c.opcao || ''} onChange={(e) => escolher(c, e.target.value)}>
                            <option value="">—</option>
                            {ops.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                          </select>
                        </label>
                        {sel && <p className="tiny muted">{sel.nome}: {sel.descricao}</p>}
                      </>
                    );
                  })()}
                  {(efeitoDe(c)?.ativavel || /^estilo\b/i.test(c.nome || '')) && superadaPorEvolucao(ficha, c) && <p className="tiny muted">Substituída pela evolução que você já tem: só a maior versão vale e conta no nível de poder.</p>}
                  {(efeitoDe(c)?.ativavel || efeitoDe(c)?.duelos || efeitoDe(c)?.escamas || efeitoDe(c)?.musculacao) && !superadaPorEvolucao(ficha, c) && <ToggleEfeito c={c} e={efeitoDe(c)} d={d} ficha={ficha} onChange={(patch) => (efeitoDe(c).ativavel?.rolar || efeitoDe(c).ativavel?.vidaTemp || efeitoDe(c).ativavel?.custoPe ? alternaEfeito(c, efeitoDe(c), patch) : set(patch))} />}
                  {lembreteRevisao(c.catalogo && porId(c.catalogo)) && <p className="tiny warn-text">{lembreteRevisao(porId(c.catalogo))}</p>}
                  <textarea rows={2} aria-label="Descrição da característica" placeholder="Descrição / efeito" value={c.descricao} onChange={(e) => set({ descricao: e.target.value })} />
                  <label className="check tiny">
                    <input type="checkbox" checked={!!c.deClasse} onChange={(e) => set({ deClasse: e.target.checked })} /> Habilidade de Classe / Poder Geral (uma por nível a partir do 3)
                  </label>
                </>
              );
            }}
            textoAdd="+ Escrever característica"
          />
          <datalist id="lista-caracteristicas">
            {catalogo.map((x) => <option key={x.id} value={x.nome} />)}
          </datalist>
        </div>
      )}

      {aba === 'transformacoes' && temMimetismo(ficha) && (
        <Transformacoes ficha={ficha} update={update} setAviso={setAviso} peMax={cb.peMax} somenteLeitura={somenteLeitura} comBase={sincronizaBase}
          picker={(fichaForma, onAdd) => <CatalogoPicker ficha={fichaForma} catalogo={catalogo} onAdd={onAdd} />} />
      )}

      {aba === 'itens' && (
        <div className="tab-pane">
          <div className="section-head">
            <h3>Itens</h3>
            {d.caItens > 0 && <span className="badge">+{d.caItens} CA equipada</span>}
          </div>
          <p className="small muted">Armas, armaduras, escudos e equipamentos. Armaduras e escudos equipados somam na CA, e os bônus de qualquer item equipado entram na ficha. CA, RD e CD dadas por itens não contam no Nível de Poder.</p>
          <div className="field-row">
            <select value="" onChange={(e) => {
              const x = ITENS[Number(e.target.value)];
              if (x) update((f) => ({ ...f, itens: [...(f.itens || []), { id: uid(), ...x, qtd: 1, equipado: false }] }));
            }} aria-label="Adicionar item do livro">
              <option value="">Adicionar item do livro…</option>
              {Object.entries(TIPOS_ITEM).map(([t, nome]) => {
                const lista = ITENS.map((x, i) => [x, i]).filter(([x]) => x.tipo === t);
                return lista.length ? <optgroup key={t} label={nome}>{lista.map(([x, i]) => <option key={i} value={i}>{x.nome}</option>)}</optgroup> : null;
              })}
            </select>
          </div>
          <ListaEditavel
            itens={ficha.itens || []}
            onChange={(itens) => update({ itens })}
            novo={() => ({ id: uid(), nome: '', tipo: 'arma', dano: '', alcance: '', ca: 0, qtd: 1, equipado: false, notas: '' })}
            render={(x, set) => (
              <>
                <div className="field-row">
                  <input placeholder="Nome do item" aria-label="Nome do item" value={x.nome} onChange={(e) => set({ nome: e.target.value })} />
                  <select aria-label="Tipo do item" value={x.tipo} onChange={(e) => set({ tipo: e.target.value })}>
                    {Object.entries(TIPOS_ITEM).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                  <label className="tiny">Qtd.<input className="mini num" type="number" min={0} value={x.qtd ?? 1} onChange={(e) => set({ qtd: Number(e.target.value) || 0 })} /></label>
                </div>
                <div className="field-row">
                  {x.tipo === 'arma' && <label className="tiny">Dano<input value={x.dano || ''} onChange={(e) => set({ dano: e.target.value })} placeholder="1d10+Mod.For" /></label>}
                  {x.tipo === 'arma' && <label className="tiny">Alcance<input value={x.alcance || ''} onChange={(e) => set({ alcance: e.target.value })} /></label>}
                  {x.tipo === 'arma' && (() => {
                    // Os campos mostram o valor final (com bônus de magias, itens e características);
                    // ao editar, guarda a base sem os bônus.
                    const c = criticoDaArma(x, cb);
                    const bm = cb.margemCritica || 0;
                    const bx = cb.multCritico || 0;
                    return (
                      <>
                        <label className="tiny" title={bm ? `Base ${c.margemBase}, ${bm > 0 ? '−' : '+'}${Math.abs(bm)} de bônus` : 'Menor número do d20 que já é crítico (20 = só no 20; 19 = 19 e 20)'}>
                          Margem crítica{bm ? <span className="buff-tag">{c.margemBase} → {c.margem}</span> : null}
                          <input className={'mini num' + (bm ? ' buffed' : '')} type="number" min={2} max={20} value={c.margem} onChange={(e) => set({ margemCritica: Math.min(20, Math.max(2, (Number(e.target.value) || 20) + bm)) })} />
                        </label>
                        <label className="tiny" title={bx ? `Base ×${c.multBase}, ${bx > 0 ? '+' : ''}${bx} de bônus` : 'Quantas vezes o dano é multiplicado no crítico'}>
                          Multiplicador{bx ? <span className="buff-tag">×{c.multBase} → ×{c.mult}</span> : null}
                          <input className={'mini num' + (bx ? ' buffed' : '')} type="number" min={1} value={c.mult} onChange={(e) => set({ multCritico: Math.max(1, (Number(e.target.value) || 2) - bx) })} />
                        </label>
                      </>
                    );
                  })()}
                  <label className="check tiny"><input type="checkbox" checked={!!x.equipado} onChange={(e) => set({ equipado: e.target.checked })} /> {x.tipo === 'arma' || x.tipo === 'armadura' || x.tipo === 'escudo' ? 'Equipado' : 'Em uso'}</label>
                </div>
                <textarea rows={2} aria-label="Efeitos do item" placeholder="Efeitos, pré-requisitos, aprimoramentos" value={x.notas || ''} onChange={(e) => set({ notas: e.target.value })} />
                {x.tipo === 'escudo' && (
                  <div className="stack">
                    <div className="field-row small">
                      <label className="tiny">PV do escudo<input className="mini num" type="number" min={0} max={Number(x.pvMax) || undefined} value={x.pvMax ? pvEscudo(x) : ''} disabled={!x.pvMax} onChange={(e) => set({ pvAtual: Math.max(0, Math.min(Number(x.pvMax) || 0, Number(e.target.value) || 0)) })} /></label>
                      <label className="tiny">PV máx.<input className="mini num" type="number" min={0} value={x.pvMax || ''} onChange={(e) => set({ pvMax: Math.max(0, Number(e.target.value) || 0) })} /></label>
                      <label className="tiny">RD do escudo<input className="mini num" type="number" min={0} value={x.rdEscudo ?? ''} onChange={(e) => set({ rdEscudo: Math.max(0, Number(e.target.value) || 0) })} /></label>
                      {pvEscudo(x) < (Number(x.pvMax) || 0) && <button type="button" className="btn small" onClick={() => set({ pvAtual: Number(x.pvMax) })}>Reparar na forja</button>}
                    </div>
                    <div className="field-row small">
                      {x.pedeProf && <label className="check tiny"><input type="checkbox" checked={!!x.proficiente} onChange={(e) => set({ proficiente: e.target.checked })} /> Tenho proficiência (o Estilo Defensivo já conta)</label>}
                      {x.equipado && !escudoQuebrado(x) && <label className="check tiny"><input type="checkbox" checked={!!x.completa} onChange={(e) => set({ completa: e.target.checked })} /> Defesa Completa (ação comum + movimento)</label>}
                      {escudoQuebrado(x) && <span className="badge warn">Quebrado</span>}
                    </div>
                    {problemasEscudo(ficha, x).semMagia && <p className="tiny warn-text">Sem proficiência: você não consegue usar magias com este escudo na mão.</p>}
                    {problemasEscudo(ficha, x).metade && <p className="tiny warn-text">Constituição abaixo de {x.conMin}: metade do deslocamento e do alcance físico.</p>}
                  </div>
                )}
                <BonusItem x={x} ficha={ficha} set={set} />
                {x.especial === 'anel-solidao' && x.equipado && (
                  <div className="field-row small">
                    <label className="check"><input type="checkbox" checked={!!x.sozinho} onChange={(e) => set({ sozinho: e.target.checked })} /> Estou sozinho (Afinidade Superior das Trevas)</label>
                    <label className="check">
                      <input type="checkbox" checked={!!x.luaCheia} onChange={(e) => {
                        const liga = e.target.checked;
                        // Ligando: metade do PE máximo do momento. Desligando: tira o que a lua cheia tinha dado.
                        const v = liga ? Math.floor(cb.peMax / 2) : cb.luaCheia;
                        update((f) => ({
                          ...f,
                          peAtual: liga ? (f.peAtual ?? cb.peMax) + v : Math.max(0, Math.min(f.peAtual ?? cb.peMax, cb.peMax - v)),
                          itens: f.itens.map((y) => (y.id === x.id ? { ...y, luaCheia: liga } : y)),
                        }));
                      }} /> Lua cheia
                    </label>
                  </div>
                )}
              </>
            )}
            textoAdd="+ Escrever item"
          />
        </div>
      )}

      {aba === 'magias' && (
        <div className="tab-pane">
          <div className="section-head">
            <div><span className="eyebrow">SEU GRIMÓRIO</span><h3>Magias &amp; encantamentos</h3></div>
            <span className={slots.livres < 0 ? 'badge warn' : 'badge'}>{slots.usados} de {slots.total} slots ocupados</span>
          </div>
          <div className="slots-box inata-box">
            <strong>Sua inata</strong>
            <label>
              Nome da inata
              <input placeholder="Ex.: Chamas Eternas" value={ficha.inata?.nome || ''} onChange={(e) => update((f) => ({ ...f, inata: { ...(f.inata || {}), nome: e.target.value } }))} />
            </label>
            <label>
              Efeito base
              <textarea rows={3} placeholder="O que a sua inata faz, antes das magias derivadas" value={ficha.inata?.efeito || ''} onChange={(e) => update((f) => ({ ...f, inata: { ...(f.inata || {}), efeito: e.target.value } }))} />
            </label>
            <div className="tipos-inata">
              <strong className="small">Características mágicas ligadas à inata</strong>
              {tiposMagiaDaFicha(ficha).length === 0 ? (
                <p className="tiny muted">Quando a ficha tiver Tipo Destruição, Tipo de Mudança, Tipo Encantamento, Tipo Oráculo ou Tipo Herói, ela aparece aqui para ligar à inata.</p>
              ) : (
                <>
                  <p className="tiny muted">Ligada, a característica passa o efeito base dela para todas as suas magias. Só uma fica ligada por vez: ligar outra desliga a atual.</p>
                  {tiposMagiaDaFicha(ficha).map((id) => {
                    const ligado = tiposLigados(ficha).includes(id);
                    return (
                      <label key={id} className={'tipo-inata' + (ligado ? ' on' : '')}>
                        <span className="check small">
                          <input type="checkbox" checked={ligado} onChange={(e) => update((f) => ({ ...f, inata: { ...(f.inata || {}), tipos: e.target.checked ? [id] : [] } }))} />
                          <strong>{porId(id).nome}</strong>
                        </span>
                        <span className="tiny muted">{TIPOS_MAGIA[id]}</span>
                      </label>
                    );
                  })}
                </>
              )}
            </div>
            {tiposLigados(ficha).length > 0 && <MagiasIntegradas ficha={ficha} livres={slots.livres} update={update} />}
            {tiposLigados(ficha).length === 0 && slots.integradas > 0 && <p className="tiny muted">Suas Magias Integradas estão guardadas, sem efeito, até você ligar uma característica mágica. Os slots delas continuam gastos.</p>}
          </div>
          {ficha.raca === 'dragonico' && (() => {
            const meus = ficha.magias.filter((m) => m.bafo);
            const limite = bafosConhecidos(d.nivel);
            const bonus = Math.max(mod(valorAtributo(ficha, 'sab')), mod(valorAtributo(ficha, 'int')));
            const faltam = Object.keys(ELEMENTOS_BAFO).filter((el) => !meus.some((m) => (m.nome || '').toLowerCase().includes(el.toLowerCase())));
            return (
              <div className="slots-box bafos-box">
                <div className="slots-head">
                  <strong>Bafos</strong>
                  <span className={meus.length > limite ? 'badge warn' : 'badge'}>{meus.length} de {limite}</span>
                </div>
                <p className="tiny muted">Cada bafo é uma magia da raça: não ocupa slot, mas o PE dele soma no Nível de Magia. Começa com 1 e aprende outro a cada 3 níveis (4, 7, 10...). Dano 1d12 + Sab/Int. A cada 2 níveis com um bafo, ele recebe uma melhora.</p>
                {(() => {
                  const u = usosBafo(ficha);
                  return (
                    <div className="field-row small">
                      <span className={u.usados >= u.max ? 'badge warn' : 'badge'}>Usos: {u.max - u.usados} de {u.max} até o descanso curto</span>
                      {u.podeTrocar ? (
                        <label className="tiny">Eixo (Sintonização Híbrida)
                          <select value={ficha.bafoEixo || 'mental'} onChange={(e) => update({ bafoEixo: e.target.value })}>
                            <option value="mental">Mental (Sab/Int)</option>
                            <option value="con">Constituição</option>
                            <option value="for">Força</option>
                          </select>
                        </label>
                      ) : <span className="tiny muted">Limite = 1 + mod. de Sab/Int (o maior)</span>}
                      <button type="button" className="btn small" disabled={!u.usados} onClick={() => { update({ bafosUsados: 0 }); setAviso('Descanso curto: usos de bafo recuperados.'); }}>Descanso curto</button>
                    </div>
                  );
                })()}
                {meus.length < limite && !faltam.length && (
                  <div className="field-row small">
                    <span className="tiny muted">Você já tem os cinco elementos: melhore um bafo ou crie uma variação combinada com o mestre.</span>
                    <button type="button" className="btn small" onClick={() => update((f) => ({ ...f, magias: [...f.magias, { id: uid(), nome: 'Bafo (variação)', custo: 1, acao: 'Comum', dano: `1d12${bonus ? fmt(bonus) : ''}`, descricao: '', racial: true, bafo: true, extra: false }] }))}>+ Variação de bafo</button>
                  </div>
                )}
                {meus.length < limite && faltam.length > 0 && (
                  <div className="actions">
                    {faltam.map((el) => (
                      <button key={el} type="button" className="btn small" onClick={() => update((f) => ({ ...f, magias: [...f.magias, { id: uid(), nome: `Bafo de ${el}`, custo: 1, acao: 'Comum', dano: `1d12${bonus ? fmt(bonus) : ''}`, descricao: ELEMENTOS_BAFO[el], racial: true, bafo: true, extra: false }] }))}>+ Bafo de {el}</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
          <div className="slots-box">
            <div className="slots-head">
              <strong>Espaços de magia</strong>
              <span className="small muted">{Math.max(0, slots.livres)} disponíveis</span>
            </div>
            <div className="slots">
              {Array.from({ length: Math.max(slots.total, slots.usados) }, (_, i) => {
                const magia = ficha.magias.filter((m) => !m.racial)[i];
                const melhoria = !magia && i < slots.usados;
                const integrada = melhoria && i >= slots.magias + slots.melhorias;
                const melhorada = melhoria && nomesMelhorias[i - slots.magias];
                const excesso = i >= slots.total;
                return (
                  <span key={i} title={magia ? magia.nome || 'Magia' : integrada ? 'Magia Integrada' : melhoria ? (melhorada ? `Upgrade de ${melhorada}` : 'Upgrade sem magia marcada') : 'Slot disponível'}
                    className={'slot' + (magia ? ' on' : '') + (melhoria ? ' up' : '') + (excesso ? ' over' : '')}>
                    <Icon name={magia ? 'star' : melhoria ? 'arrow' : 'plus'} className="sm" />
                  </span>
                );
              })}
            </div>
            <p className="tiny muted">
              {slots.branco ? 'Demônio Branco: no máximo 1 Magia Derivada.' : `${SLOTS_INICIAIS} iniciais + ${slots.porNivel} por nível par${slots.racial ? ` + ${slots.racial} da raça` : ''}${slots.slotsCarac ? ` + ${slots.slotsCarac} de características` : ''}${slots.ajuste ? ` ${fmt(slots.ajuste)} de ajuste` : ''}`}
              {' · '}No nível {slots.proximoNivel} você ganha {slots.ganhoProximo === 2 ? 'mais 2 slots' : 'mais 1 slot'}.
            </p>
            <div className="melhoradas small">
              <strong>Magias com upgrade</strong>
              {slots.melhoradas.length > 0 ? (
                <div className="field-row">
                  {slots.melhoradas.map((m) => <SeloMelhoria key={m.id} n={melhoriasMagia(m)} texto={m.nome || 'Magia sem nome'} />)}
                </div>
              ) : <span className="muted">Nenhuma ainda. Cada upgrade gasta 1 slot: marque em “Upgrades”, na própria magia.</span>}
              {slots.semMagia > 0 && (
                <div className="field-row upgrades-sem-magia">
                  <span className="warn-text">{slots.semMagia === 1 ? '1 upgrade já feito está' : `${slots.semMagia} upgrades já feitos estão`} sem magia marcada. Aperte + em “Upgrades” na magia que recebeu; não gasta outro slot.</span>
                  <button type="button" className="btn ghost small" onClick={() => update((f) => ({ ...f, slotsMelhoria: Math.max(0, (Number(f.slotsMelhoria) || 0) - 1) }))}>Tirar 1</button>
                </div>
              )}
            </div>
            {slots.livres < 0 && <p className="small warn-text">Há {-slots.livres} slot(s) a mais do que o permitido. Nada foi apagado.</p>}
          </div>
          <p className="tiny muted">
            Custo máximo agora: <b>{custoMaximoMagia(d.nivel)}</b> ({custoMaximoMagia(d.nivel) * 2} PE). Magia nova num slot: até custo <b>{custoMaximoNovaMagia(ficha)}</b>
            {ficha.classe === 'mago' ? ' (Magos já criam no máximo)' : ' (máximo − 1)'}. Dá para passar do máximo usando mais de uma ação ou colocando uma restrição.
          </p>
          <ListaEditavel
            itens={ficha.magias}
            onChange={(magias) => update({ magias })}
            novo={() => ({ id: uid(), nome: '', custo: 1, acao: 'Comum', dano: '', descricao: '', racial: false, extra: false })}
            render={(m, set) => {
              const max = custoMaximoMagia(d.nivel);
              const acima = (Number(m.custo) || 0) > max && !m.extra;
              const peCheio = (Number(m.custo) || 0) * 2;
              const peGasto = peGastoMagia(ficha, m);
              const domadorUsados = (ficha.magias || []).filter((x) => x.domador).length;
              return (
                <>
                  <div className="field-row">
                    <input placeholder="Nome da magia" value={m.nome} onChange={(e) => set({ nome: e.target.value })} />
                    <label className="narrow">
                      Custo
                      <input type="number" min={0} value={m.custo} onChange={(e) => set({ custo: Number(e.target.value) || 0 })} />
                    </label>
                    <label>
                      Ação
                      <select value={m.acao} onChange={(e) => set({ acao: e.target.value })}>
                        {ACOES.map((a) => <option key={a}>{a}</option>)}
                      </select>
                    </label>
                    <label>
                      Dano/efeito
                      <input placeholder="ex: 2d8+3" value={m.dano || ''} onChange={(e) => set({ dano: e.target.value })} />
                    </label>
                  </div>
                  <textarea rows={2} placeholder="Descrição" value={m.descricao} onChange={(e) => set({ descricao: e.target.value })} />
                  <div className="field-row small upgrades-magia">
                    <span className="rotulo">Upgrades</span>
                    <div className="stepper">
                      <button type="button" disabled={!melhoriasMagia(m)} onClick={() => update((f) => mudaMelhoria(f, m.id, -1))} aria-label={`Tirar upgrade de ${m.nome || 'magia'}`}>−</button>
                      <span>{melhoriasMagia(m)}</span>
                      <button type="button" onClick={() => update((f) => mudaMelhoria(f, m.id, 1))} aria-label={`Marcar upgrade em ${m.nome || 'magia'}`}>+</button>
                    </div>
                    {melhoriasMagia(m) > 0 && <SeloMelhoria n={melhoriasMagia(m)} texto="Com upgrade" />}
                  </div>
                  <div className="field-row small">
                    <label className="check"><input type="checkbox" checked={!!m.racial} onChange={(e) => set({ racial: e.target.checked })} /> Magia de raça (não ocupa slot)</label>
                    <label className="check"><input type="checkbox" checked={!!m.extra} onChange={(e) => set({ extra: e.target.checked })} /> Acima do máximo por ação extra/restrição</label>
                  </div>
                  {m.extra && (
                    <div className="field-row small acoes-extras">
                      <span>Ações: <b>{[m.acao, ...(m.acoesExtras || [])].join(' + ')}</b></span>
                      {(m.acoesExtras || []).map((a, j) => (
                        <span key={j} className="field-row">
                          <select aria-label={'Ação extra ' + (j + 1)} value={a} onChange={(e) => set({ acoesExtras: (m.acoesExtras || []).map((x, k) => (k === j ? e.target.value : x)) })}>
                            {ACOES.map((x) => <option key={x}>{x}</option>)}
                          </select>
                          <button type="button" className="btn ghost small" aria-label="Tirar esta ação" onClick={() => set({ acoesExtras: (m.acoesExtras || []).filter((_, k) => k !== j) })}>✕</button>
                        </span>
                      ))}
                      <button type="button" className="btn small" onClick={() => set({ acoesExtras: [...(m.acoesExtras || []), 'Bônus'] })}>+1 ação</button>
                      <span className="tiny muted">Cada ação a mais deixa a magia mais forte.</span>
                    </div>
                  )}
                  {acima && <p className="small warn-text">Custo {m.custo} passa do máximo atual ({max}). Marque a opção acima se for por ação extra ou restrição.</p>}
                  <BonusMagia m={m} ficha={ficha} set={set} />
                  {!m.bafo && tiposLigados(ficha).length > 0 && (
                    <div className="tipos-magia small">
                      <span className="tiny muted">Da inata{ficha.inata?.nome ? ` (${ficha.inata.nome})` : ''}:</span>
                      {tiposLigados(ficha).map((id) => (
                        <span key={id} className="badge accent" title={TIPOS_MAGIA[id]}>{porId(id).nome}</span>
                      ))}
                      {tiposLigados(ficha).includes('tipo-mudanca') && (
                        <label className="tiny">Mudar afinidade para
                          <select value={m.afinidadeMudada || ''} onChange={(e) => set({ afinidadeMudada: e.target.value })}>
                            <option value="">Original</option>
                            {AFINIDADES.map((a) => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </label>
                      )}
                      {m.afinidadeMudada && tiposLigados(ficha).includes('tipo-mudanca') && (
                        <span className="tiny">{m.nome || 'A magia'} agora usa a Afinidade {m.afinidadeMudada === 'Água' ? 'da Água' : `de ${m.afinidadeMudada}`} (Tipo de Mudança).</span>
                      )}
                      <ul className="tiny muted">
                        {tiposLigados(ficha).map((id) => <li key={id}>{porId(id).nome}: {TIPOS_MAGIA[id]}</li>)}
                        {[ficha.inata?.integradaBase, ...(ficha.inata?.integradas || [])].filter((x) => x?.nome || x?.efeito).map((x, i) => <li key={'i' + i}>{x.nome || 'Magia Integrada'}{x.efeito ? `: ${x.efeito}` : ''}</li>)}
                      </ul>
                    </div>
                  )}
                  {temDomador(ficha) && (
                    <label className={'check small bloco-domador' + (m.domador ? ' on' : '')}>
                      <input type="checkbox" checked={!!m.domador} disabled={!m.domador && domadorUsados >= DOMADOR_MAX}
                        onChange={(e) => set({ domador: e.target.checked })} />{' '}
                      Domador de Magia: gasta {DOMADOR_REDUCAO} PE a menos ({domadorUsados} de {DOMADOR_MAX} magias com o bloco)
                      <span className="tiny muted">O Nível de Custo e o Cálculo de Magia continuam contando {peCheio} PE.</span>
                    </label>
                  )}
                  <div className="field-row">
                    <span className="small muted">{peGasto !== peCheio ? <><s>{peCheio} PE</s> {peGasto} PE (Domador)</> : `${peCheio} PE`}</span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        const custo = peGasto;
                        const atual = ficha.peAtual ?? cb.peMax;
                        if (atual < custo) return setAviso(`PE insuficiente para ${m.nome || 'esta magia'} (precisa de ${custo}).`);
                        if (m.bafo) {
                          const u = usosBafo(ficha);
                          if (u.usados >= u.max) return setAviso(`Sem usos de bafo (${u.max} de ${u.max}). Faça um descanso curto para recuperar.`);
                          update((f) => ({ ...f, peAtual: atual - custo, bafosUsados: (Number(f.bafosUsados) || 0) + 1 }));
                        } else update({ peAtual: atual - custo });
                        if (m.dano) onRoll(m.nome || 'Magia', m.dano);
                      }}
                    >
                      <Icon name="star" className="sm" />Usar (−{peGasto} PE{m.dano ? ' e rola' : ''})
                    </button>
                  </div>
                </>
              );
            }}
            textoAdd={slots.livres > 0 ? '+ Magia' : '+ Magia (sem slots livres)'}
          />
        </div>
      )}

      {aba === 'ajustes' && (
        <div className="tab-pane">
          <h3>Ajustes dos status</h3>
          <p className="small muted">
            O site calcula cada valor pela classe e raça. Use “bônus” para somar algo (RD de raça ou classe, itens,
            características, Treino Focado) ou “fixo” para substituir o valor.
          </p>
          <div className="field-row">
            <span className="small">CD base = 10 + 2×Nível + mod.</span>
            {[0, 1].map((i) => (
              <select key={i} className="mini" value={(ficha.cdAtributos || ['des', 'for'])[i]} aria-label={'Atributo da CD ' + (i + 1)}
                onChange={(e) => update((f) => { const a = [...(f.cdAtributos || ['des', 'for'])]; a[i] = e.target.value; return { ...f, cdAtributos: a }; })}>
                {ATRIBUTOS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
            ))}
            <span className="tiny muted">troque se a sua classe substitui algum modificador</span>
          </div>
          <div className="adjust-grid">
            {[['pv', 'PV máx.'], ['pe', 'PE máx.'], ['ca', 'CA base'], ['rd', 'RD base'], ['cd', 'CD base']].map(([k, n]) => (
              <div key={k} className="adjust">
                <strong>{n}</strong>
                <span className="small muted">sugerido {d.sugerido[k]}</span>
                <label className="tiny">
                  bônus
                  <input type="number" value={ficha.ajustes[k] || 0} onChange={(e) => update((f) => ({ ...f, ajustes: { ...f.ajustes, [k]: Number(e.target.value) || 0 } }))} />
                </label>
                <label className="tiny">
                  fixo
                  <input type="number" placeholder="auto" value={ficha.manual[k] ?? ''} onChange={(e) => update((f) => ({ ...f, manual: { ...f.manual, [k]: e.target.value === '' ? null : Number(e.target.value) } }))} />
                </label>
              </div>
            ))}
          </div>
          <SomasCd ficha={ficha} d={d} update={update} />
          <AjustesPoder ficha={ficha} d={d} update={update} />
        </div>
      )}

      {aba === 'notas' && (
        <div className="tab-pane">
          <h3>Notas e história</h3>
          <textarea rows={10} value={ficha.notas} onChange={(e) => update({ notas: e.target.value })} />
        </div>
      )}
      </section>
      </div>
      <aside className="sheet-aside">
      {/* Poder */}
      <section className="card power">
        <div className="card-title"><Icon name="star" className="accent" /><h3>Níveis de poder</h3></div>
        <div className="power-list">
          {[['Nível de poder total', d.poder.total, 'star'], ['Nível de força', d.poder.forca, 'shield'], ['Nível de magia', d.poder.magia, 'book'], ['Nível de espírito', d.poder.espirito, 'leaf']].map(([n, v, ic], i) => (
            <div key={n} className={'power-row' + (i === 0 ? ' total' : '')}>
              <span className="power-ic"><Icon name={ic} className="sm" /></span>
              <div><span className="power-name">{n}:</span><strong>{v.toLocaleString('pt-BR')}</strong></div>
            </div>
          ))}
        </div>
        <details>
          <summary>Como foi calculado</summary>
          <ul className="small">
            <li>Força = (PV {d.calc.pvMax} + Con {valorAtributo(fx, 'con')} + For {valorAtributo(fx, 'for')} + CA {d.calc.ca} + Fortitude {fmt(bonusPericia(fx, fx.pericias.find((p) => p.id === 'fortitude') || { atributo: 'con' }) + (d.calc.periciasExtra.fortitude || 0))}{d.poder.extra.forca.dentro ? ` + ajustes ${d.poder.extra.forca.dentro}` : ''}) × Nv {d.nivel}{d.poder.extra.forca.fora ? ` + ajustes ${d.poder.extra.forca.fora}` : ''}</li>
            <li>Magia = (PE {d.calc.peMax} + Int {valorAtributo(fx, 'int')} + Sab {valorAtributo(fx, 'sab')} + PE das magias {d.poder.custoMagias} + Feitiçaria {fmt(bonusPericia(fx, fx.pericias.find((p) => p.id === 'feiticaria') || { atributo: 'int' }) + (d.calc.periciasExtra.feiticaria || 0))}{d.poder.extra.magia.dentro ? ` + ajustes ${d.poder.extra.magia.dentro}` : ''}) × Nv {d.nivel}{d.poder.extra.magia.fora ? ` + ajustes ${d.poder.extra.magia.fora}` : ''}</li>
            <li>Espírito = {d.poder.cdDentro ? '' : `CD ${d.calc.cd} + `}(Des {valorAtributo(fx, 'des')} + Car {valorAtributo(fx, 'car')} + perícias treinadas {d.poder.treinadas} + RD {d.calc.rd} + Vontade {fmt(bonusPericia(fx, fx.pericias.find((p) => p.id === 'vontade') || { atributo: 'sab' }) + (d.calc.periciasExtra.vontade || 0))}{d.poder.cdDentro ? ` + CD ${d.calc.cd}` : ''}{d.poder.extra.espirito.dentro ? ` + ajustes ${d.poder.extra.espirito.dentro}` : ''}) × Nv {d.nivel} + características {d.poder.bonusCarac}{d.poder.extra.espirito.fora ? ` + ajustes ${d.poder.extra.espirito.fora}` : ''}</li>
            <li>Ser mestre numa perícia conta como duas treinadas.</li>
          </ul>
        </details>
        <div className="compare">
          <label>
            Comparar com o poder de um oponente
            <input type="number" inputMode="numeric" value={comparar} onChange={(e) => setComparar(e.target.value)} placeholder="Poder total do oponente" />
          </label>
          {comparar && <div className="small">{comparaPoder(d.poder.total, Number(comparar))}</div>}
          <details>
            <summary>Proporção de Poder (magias com teste contra CD)</summary>
            <p className="tiny muted">Digite o nível do alvo ligado ao atributo do teste.</p>
            {NIVEIS_PROPORCAO.map((n) => (
              <label key={n.id}>{n.nome} do alvo ({n.atributos})
                <input type="number" inputMode="numeric" value={poderAlvo[n.id] || ''} onChange={(e) => setPoderAlvo({ ...poderAlvo, [n.id]: e.target.value })} />
                {Number(poderAlvo[n.id]) > 0 && <span className="small">{n.nome}: {proporcaoPoder(d.poder[n.id], Number(poderAlvo[n.id]))}</span>}
              </label>
            ))}
          </details>
        </div>
      </section>

        {!compact && (
          <section className="card evolution">
            <div className="card-title"><h3>Sua próxima evolução</h3></div>
            <p className="small">No nível <b>{slots.proximoNivel}</b>, sua inata{ficha.inata?.nome ? ` (${ficha.inata.nome})` : ''} ganha {slots.ganhoProximo === 2 ? 'mais dois espaços' : 'mais um espaço'} de magia{custoMaximoMagia(slots.proximoNivel) > custoMaximoMagia(d.nivel) ? ` e o custo máximo sobe para ${custoMaximoMagia(slots.proximoNivel)}` : ''}.</p>
            <div className="bar"><div style={{ width: (d.nivel % 2 === 0 ? 0 : 50) + '%', background: 'var(--accent)' }} /></div>
          </section>
        )}
        {tema && (
          <section className="card race-card">
            <span className="eyebrow">RAÇA</span>
            <h3>{tema.nome}</h3>
            <p className="small">{tema.desc}</p>
            {raca?.notas && <p className="tiny">{raca.notas}</p>}
          </section>
        )}
      </aside>
      </div>
    </div>
  );
}

// Seta que abre e fecha o cálculo de um status.
function SetaCalculo({ id, nome, aberto, setAberto }) {
  const on = aberto === id;
  return (
    <button type="button" className={'seta-calc' + (on ? ' on' : '')} aria-expanded={on} title={on ? 'Esconder o cálculo' : 'Ver como é calculado'}
      aria-label={(on ? 'Esconder o cálculo de ' : 'Ver o cálculo de ') + nome} onClick={() => setAberto(on ? null : id)}>
      <span aria-hidden="true">▾</span>
    </button>
  );
}

// Linhas do cálculo de um status: o que soma, de onde vem, e o que muda em combate.
function CalculoStatus({ nome, e, onFechar }) {
  if (!e) return null;
  const somaBase = e.base.reduce((s, l) => s + l.valor, 0);
  const linha = (l, i) => (
    <li key={i}><span>{l.texto}</span><b>{fmt(l.valor)}</b></li>
  );
  return (
    <div className="calc-status" role="region" aria-label={'Cálculo de ' + nome}>
      <div className="calc-status-top">
        <strong>Como é calculado: {nome}</strong>
        <button type="button" className="btn ghost small" onClick={onFechar} aria-label="Fechar o cálculo">✕</button>
      </div>
      <ul>
        {e.base.map(linha)}
        {e.manual !== null && (
          <li className="calc-manual">
            <span>Valor digitado à mão{e.base.length ? ` (a conta daria ${somaBase})` : ''}</span><b>{e.manual}</b>
          </li>
        )}
        {e.combate.length > 0 && (
          <>
            <li className="calc-sep"><span>Subtotal da ficha</span><b>{e.manual ?? e.sugerido}</b></li>
            <li className="calc-grupo">Itens equipados e efeitos ligados</li>
            {e.combate.map(linha)}
          </>
        )}
        <li className="calc-total"><span>Total</span><b>{e.total}</b></li>
      </ul>
    </div>
  );
}

function Recurso({ nome, cor, atual, max, pct, onChange, seta }) {
  const [delta, setDelta] = useState('');
  const aplica = (sinal) => {
    const n = Number(delta) || 1;
    onChange(atual + sinal * n);
    setDelta('');
  };
  return (
    <div className="resource">
      <div className="resource-top">
        <strong>{nome}{seta}</strong>
        <span>
          <input className="mini num" type="number" value={atual} onChange={(e) => onChange(Number(e.target.value) || 0)} aria-label={nome + ' atual'} /> / {max}
        </span>
      </div>
      <div className={'bar ' + cor}><div style={{ width: pct + '%' }} /></div>
      <div className="resource-ctrl">
        <button className="btn small" onClick={() => aplica(-1)}>−</button>
        <input className="mini num" type="number" inputMode="numeric" placeholder="1" value={delta} onChange={(e) => setDelta(e.target.value)} aria-label={'Quantidade de ' + nome} />
        <button className="btn small" onClick={() => aplica(1)}>+</button>
        <button className="btn ghost small" onClick={() => onChange(max)}>Cheio</button>
      </div>
    </div>
  );
}

// Selo de magia que já recebeu upgrade.
function SeloMelhoria({ n, texto }) {
  return <span className="badge selo-melhoria"><Icon name="arrow" className="sm" />{texto}{n > 1 ? ` ×${n}` : ''}</span>;
}

function ListaEditavel({ itens, onChange, novo, render, textoAdd }) {
  return (
    <div className="stack">
      {itens.map((it, i) => (
        <div key={it.id || i} className="list-item">
          {render(it, (patch) => onChange(itens.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
          <button className="icon-btn remove" onClick={() => onChange(itens.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
        </div>
      ))}
      <button className="btn" onClick={() => onChange([...itens, novo()])}>{textoAdd}</button>
    </div>
  );
}

// Busca no catálogo de características do livro (as da raça da ficha aparecem primeiro).
function CatalogoPicker({ ficha, catalogo, onAdd }) {
  const [busca, setBusca] = useState('');
  const [todas, setTodas] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [tipos, setTipos] = useState({});
  const tem = new Set((ficha.caracteristicas || []).map((c) => c.catalogo).filter(Boolean));
  const q = busca.trim().toLowerCase();
  // Substituídas (ex.: O Escolhido depois de pegar a Aura de Rei) não voltam a aparecer.
  const substituidas = new Set(catalogo.filter((k) => k.substitui && tem.has(k.id)).map((k) => k.substitui));
  const nivelBaixo = (x) => Number(x.nivelMin) > (Number(ficha.nivel) || 1);
  // Pré-requisitos do catálogo restrito (ex.: Aura de Rei pede todas as outras de Rei Herói na ficha).
  const faltam = (x) => (x.requer || []).filter((id) => !tem.has(id)).map((id) => catalogo.find((k) => k.id === id)?.nome || id);
  const lista = catalogo.filter((x) => {
    if (tem.has(x.id) && !x.repetivel) return false;
    if (substituidas.has(x.id)) return false;
    // Variações elementais (Maré Dracônica): pegou uma, as outras só depois do nível 8.
    if (x.grupo && Number(ficha.nivel) < 8 && catalogo.some((k) => k.grupo === x.grupo && k.id !== x.id && tem.has(k.id))) return false;
    if (q) return (x.nome + ' ' + x.categoria + ' ' + x.descricao).toLowerCase().includes(q);
    // As restritas (Bênçãos, Únicas...) aparecem sempre para quem tem acesso, de qualquer raça ou classe.
    if (todas || x.restrita) return true;
    if (x.classe && x.classe !== ficha.classe) return false;
    if (x.raca) return x.raca === ficha.raca && (!x.subtipo || x.subtipo === ficha.subtipo);
    return true;
  });
  if (!aberto) return <button className="btn" onClick={() => setAberto(true)}>Escolher do livro</button>;
  return (
    <div className="catalog">
      <div className="field-row">
        <input placeholder="Buscar característica (ex.: Afinidade, Estilo)" value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
        <label className="check tiny"><input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Mostrar de todas as raças</label>
        <button className="btn ghost small" onClick={() => setAberto(false)}>Fechar</button>
      </div>
      {(() => {
        const restritas = catalogo.filter((x) => x.restrita);
        if (!restritas.length) return null;
        const naFicha = restritas.filter((x) => tem.has(x.id) && !x.repetivel).length;
        return <p className="tiny muted">Catálogo restrito: {restritas.length} característica(s) liberada(s) para você{naFicha ? `, ${naFicha} já na ficha (não aparece de novo)` : ''}.</p>;
      })()}
      <div className="catalog-list">
        {lista.length === 0 && <p className="small muted">Nada encontrado. Você pode escrever a sua logo abaixo.</p>}
        {lista.map((x) => (
          <div key={x.id} className="catalog-item">
            <div>
              <strong>{x.nome}</strong> <span className="tiny muted">{x.categoria} · {TIPOS_CARACTERISTICA[ehBencao(x.nome) ? 'especial' : x.tipo]?.nome}</span>{x.restrita && <span className="badge"> Restrita</span>}
              <p className="tiny">{x.descricao}</p>
              {lembreteRevisao(x) && <p className="tiny warn-text">{lembreteRevisao(x)}</p>}
            </div>
            {x.pedeTipo ? (
              <form className="field-row" onSubmit={(e) => {
                e.preventDefault();
                const t = (tipos[x.id] || '').trim();
                if (!t) return;
                onAdd({ ...x, nome: x.entreParenteses ? `${x.nome} (${t})` : `${x.nome} a ${t}` });
                setTipos({ ...tipos, [x.id]: '' });
              }}>
                <input style={{ width: x.exemplo ? 260 : 150 }} aria-label={x.pedeTipo} placeholder={`${x.pedeTipo} (ex.: ${x.exemplo || 'Fogo'})`} value={tipos[x.id] || ''} onChange={(e) => setTipos({ ...tipos, [x.id]: e.target.value })} />
                <button className="btn small" disabled={!(tipos[x.id] || '').trim()}>Adicionar</button>
              </form>
            ) : x.tipo === 'magica' && magicasDaFicha(ficha).length >= MAX_MAGICAS ? (
              <span className="tiny muted"><button className="btn small" disabled>Adicionar</button><br />Você já tem {MAX_MAGICAS} Características Mágicas, o máximo.</span>
            ) : nivelBaixo(x) ? (
              <span className="tiny muted"><button className="btn small" disabled>Adicionar</button><br />A partir do nível {x.nivelMin}.</span>
            ) : faltam(x).length ? (
              <span className="tiny muted" style={{ maxWidth: 220 }}>
                <button className="btn small" disabled title="Pegue as características que faltam primeiro">Adicionar</button>
                <br />Falta na ficha: {faltam(x).join(', ')}.
              </span>
            ) : (
              <button className="btn small" onClick={() => onAdd(x)}>Adicionar</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Liga/desliga um efeito ativável (e o valor dele, como PE reduzidos ou acertos acumulados).
// Raças (e tipos com PE próprio) para escolher a do inimigo, com o bônus de PE de cada uma.
// [id, nome, PE fixo, PE por nível] (por nível usa o nível do inimigo).
const OPCOES_RACA_PE = [
  ['', 'Inimigo sem raça / outra', 0, 0],
  ...Object.entries(RACAS).flatMap(([k, r]) => {
    if (r.classificacoes) {
      // Demônio: PE por nível depende da classificação.
      return Object.entries(r.classificacoes).map(([ck, cl]) => [k + ':' + ck, `${r.nome} ${cl.nome}`, Number(r.pe) || 0, Number(cl.pePorNivel) || 0]);
    }
    const subs = Object.entries(r.subtipos || {});
    if (subs.some(([, sb]) => Number(sb.pe))) return subs.map(([sk, sb]) => [k + ':' + sk, `${r.nome} (${sb.nome})`, (Number(r.pe) || 0) + (Number(sb.pe) || 0), Number(r.pePorNivel) || 0]);
    return [[k, r.nome, Number(r.pe) || 0, Number(r.pePorNivel) || 0]];
  }),
];
const textoPeRaca = ([, , fixo, porNivel]) => [fixo ? `+${fixo} PE` : '', porNivel ? `+${porNivel} PE/nível` : ''].filter(Boolean).join(' ') || '+0 PE';
function ToggleEfeito({ c, e, d, onChange, onAcao, ficha }) {
  const [racaInimigo, setRacaInimigo] = useState('');
  const [nivelInimigo, setNivelInimigo] = useState(1);
  const base = { pvMax: d.pvMax, peMax: d.peMax, ca: d.ca, rd: d.rd, cd: d.cd };
  const a = e.ativavel || {};
  const max = a.max?.(base, ficha ? ctxEfeitos(ficha) : undefined);
  const valor = c.valor ?? a.padrao?.(base) ?? 0;
  return (
    <div className={'effect-toggle' + (c.ativo ? ' on' : '')}>
      {e.ativavel ? (
        <label className="check small">
          <input type="checkbox" checked={!!c.ativo} onChange={(ev) => onChange({ ativo: ev.target.checked })} />
          <strong>{c.nome}</strong> <span className="tiny muted">{a.rotulo}</span>
        </label>
      ) : <strong className="small">{c.nome}</strong>}
      {e.duelos && (() => {
        // Honra Gordrak: +1 rabo de cavalo a cada 2 vitórias um contra um; −1 a cada derrota.
        const rabos = rabosDeCavalo(c.valor);
        const vitorias = Number(c.vitorias) || 0;
        return (
          <span className="field-row small">
            <span>Rabos de cavalo: <b>{rabos}</b> <span className="tiny muted">({vitorias} de 2 vitórias para o próximo)</span></span>
            <button type="button" className="btn small" onClick={() => onChange(vitorias ? { valor: rabos + 1, vitorias: 0 } : { valor: rabos, vitorias: 1 })}>Venci um contra um</button>
            <button type="button" className="btn ghost small" disabled={!rabos} onClick={() => onChange({ valor: Math.max(0, rabos - 1), vitorias })}>Perdi um contra um</button>
          </span>
        );
      })()}
      {e.musculacao && (() => {
        const nivel = Math.max(1, Number(ficha.nivel) || 1);
        const t = { trocasFor: Number(c.trocasFor) || 0, trocasCon: Number(c.trocasCon) || 0 };
        const livres = nivel - t.trocasFor - t.trocasCon;
        return (
          <span className="field-row small">
            {[['trocasFor', 'Força'], ['trocasCon', 'Constituição']].map(([k, n]) => (
              <span key={k}>{n} <b>+{2 * t[k]}</b>{' '}
                <button type="button" className="btn ghost small" aria-label={'Desfazer troca em ' + n} disabled={!t[k]} onClick={() => onChange({ [k]: t[k] - 1 })}>−</button>{' '}
                <button type="button" className="btn small" aria-label={'Trocar 5 PE por ' + n} disabled={livres <= 0} onClick={() => onChange({ [k]: t[k] + 1 })}>+</button>
              </span>
            ))}
            <span className="tiny muted">−{5 * (t.trocasFor + t.trocasCon)} PE máx. · {Math.max(0, livres)} troca(s) restante(s)</span>
          </span>
        );
      })()}
      {e.escamas && <ListaEscamas ataques={c.ataques || []} onChange={(ataques) => onChange({ ataques })} />}
      {a.escolha && (
        <select aria-label={'Escolha de ' + c.nome} value={c.opcao || a.padraoEscolha} onChange={(ev) => onChange({ opcao: ev.target.value })}>
          {Object.entries(a.escolha).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      )}
      {a.valor && (
        <label className="tiny">
          {a.valor}{max !== undefined ? ` (máx. ${max})` : ''}
          <input className="mini num" type="number" min={0} max={max} value={valor} onChange={(ev) => onChange({ valor: Math.max(0, Math.min(max ?? 999, Number(ev.target.value) || 0)) })} />
        </label>
      )}
      {onAcao && ficha && (e.acoes || []).filter((x) => (!x.soAtivo || c.ativo) && (!x.se || x.se({ opcao: c.opcao || a.padraoEscolha }))).map((x) => {
        const ctx = { ...ctxEfeitos(ficha), valor: c.valor };
        const op = OPCOES_RACA_PE.find(([k]) => k === racaInimigo) || OPCOES_RACA_PE[0];
        const extra = { racaPe: op[2] + op[3] * Math.max(1, Number(nivelInimigo) || 1) };
        const quanto = x.rolar ? x.rolar(ctx) : x.valor(ctx, extra);
        return (
          <span key={x.rotulo} className="field-row small">
            {x.escolheRaca && (
              <select aria-label="Raça do inimigo" title="O PE da raça do inimigo morto soma na recuperação" value={racaInimigo} onChange={(ev) => setRacaInimigo(ev.target.value)}>
                {OPCOES_RACA_PE.map((o) => <option key={o[0]} value={o[0]}>{o[1]} ({textoPeRaca(o)})</option>)}
              </select>
            )}
            {x.escolheRaca && op[3] > 0 && (
              <label className="tiny">Nível do inimigo<input className="mini num" type="number" min={1} value={nivelInimigo} onChange={(ev) => setNivelInimigo(Math.max(1, Number(ev.target.value) || 1))} /></label>
            )}
            <button type="button" className="btn small" onClick={() => onAcao(c, x, extra)}>
              {x.cura ? `${x.rotulo}: +${quanto} ${x.cura === 'pe' ? 'PE' : 'PV'}` : `🎲 ${x.rotulo}: ${quanto}`}
            </button>
          </span>
        );
      })}
    </div>
  );
}

// Escamas de Réptil: ataques já recebidos e quantas vezes.
function ListaEscamas({ ataques, onChange }) {
  const [nome, setNome] = useState('');
  return (
    <div className="stack">
      {ataques.map((a) => {
        const muda = (n) => onChange(ataques.map((x) => (x.id === a.id ? { ...x, vezes: Math.max(0, (Number(x.vezes) || 0) + n) } : x)));
        return (
          <span key={a.id} className="field-row small">
            <span>{a.nome}: recebido {a.vezes}× <b>(+{rdEscamas(a)} RD)</b></span>
            <button type="button" className="btn ghost small" aria-label={`Menos uma vez: ${a.nome}`} onClick={() => muda(-1)}>−</button>
            <button type="button" className="btn small" aria-label={`Mais uma vez: ${a.nome}`} onClick={() => muda(1)}>+</button>
            <button type="button" className="btn ghost small" aria-label={`Tirar ${a.nome}`} onClick={() => onChange(ataques.filter((x) => x.id !== a.id))}>✕</button>
          </span>
        );
      })}
      <form className="field-row small" onSubmit={(ev) => { ev.preventDefault(); if (!nome.trim()) return; onChange([...ataques, { id: uid(), nome: nome.trim(), vezes: 1 }]); setNome(''); }}>
        <input aria-label="Ataque recebido" placeholder="Ataque recebido (ex.: Bola de fogo)" value={nome} onChange={(ev) => setNome(ev.target.value)} />
        <button className="btn small" disabled={!nome.trim()}>Anotar</button>
        {ataques.length > 0 && <button type="button" className="btn ghost small" onClick={() => onChange([])}>Zerar tudo</button>}
      </form>
    </div>
  );
}

// Bloco para digitar o dano recebido e ver quanto sobra depois das reduções.
function CalculadoraDano({ ficha, d, onAplicar }) {
  const [aberto, setAberto] = useState(false);
  const [dano, setDano] = useState('');
  const [tipo, setTipo] = useState('fisico');
  const [rdNegada, setRdNegada] = useState('');
  const [extra, setExtra] = useState('');
  const [defensivo, setDefensivo] = useState(false);
  const [resistencia, setResistencia] = useState(false);
  const [semRd, setSemRd] = useState(false);
  const [resistenciaIds, setResistenciaIds] = useState(['']);
  const [ataqueId, setAtaqueId] = useState('');
  const [contato, setContato] = useState(true);
  const escudo = escudoAtivo(ficha);
  const noEscudo = !!escudo && contato && (escudo.completa || tipo !== 'magico');
  const ataques = ficha.caracteristicas.filter((c) => efeitoDe(c)?.escamas).flatMap((c) => c.ataques || []);
  const ataque = ataques.find((a) => a.id === ataqueId);
  const resistencias = resistenciasDaFicha(ficha);
  const temDefensivo = ficha.caracteristicas.some((c) => efeitoDe(c)?.dobraRd);
  const temResist = ficha.caracteristicas.some((c) => efeitoDe(c)?.resistencia);
  const r = calculaDano(ficha, d, dano, tipo, { rdNegada, extra, defensivo, escudo: noEscudo, resistencia, semRd, resistenciaIds, rdEscamas: ataque ? rdEscamas(ataque) : 0 });
  if (!aberto) return <button className="btn ghost small calc-open" onClick={() => setAberto(true)}>Calcular dano recebido</button>;
  return (
    <div className="dmg-calc">
      <div className="section-head">
        <strong>Dano recebido</strong>
        <button className="btn ghost small" onClick={() => setAberto(false)}>Fechar</button>
      </div>
      <div className="field-row">
        <label className="tiny">Dano<input className="num" type="number" inputMode="numeric" min={0} value={dano} onChange={(e) => setDano(e.target.value)} placeholder="0" autoFocus /></label>
        <label className="tiny">Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="fisico">Físico</option>
            <option value="parcial">Parcialmente mágico</option>
            <option value="magico">Totalmente mágico</option>
          </select>
        </label>
        {resistencias.length > 0 && resistenciaIds.map((rid, i) => (
          <label key={i} className="tiny">{i ? `Resistência ${i + 1}` : 'Resistência'}
            <span className="resist-row">
              <select value={rid} onChange={(e) => setResistenciaIds((l) => l.map((x, j) => (j === i ? e.target.value : x)))}>
                <option value="">Nenhuma</option>
                {resistencias.map((c) => <option key={c.id} value={c.id} disabled={c.id !== rid && resistenciaIds.includes(c.id)}>{c.nome || 'Resistência'}</option>)}
              </select>
              {i > 0 && <button type="button" className="btn ghost small" aria-label="Tirar esta resistência" onClick={() => setResistenciaIds((l) => l.filter((_, j) => j !== i))}>✕</button>}
            </span>
          </label>
        ))}
        {resistencias.length > resistenciaIds.length && (
          <button type="button" className="btn ghost small" onClick={() => setResistenciaIds((l) => [...l, ''])}>+ outra resistência</button>
        )}
        {ataques.length > 0 && (
          <label className="tiny">Ataque já recebido (Escamas)
            <select value={ataque ? ataqueId : ''} onChange={(e) => setAtaqueId(e.target.value)}>
              <option value="">Nenhum</option>
              {ataques.map((a) => <option key={a.id} value={a.id}>{a.nome} (+{rdEscamas(a)} RD)</option>)}
            </select>
          </label>
        )}
        <label className="tiny">RD negada<input className="mini num" type="number" min={0} value={rdNegada} onChange={(e) => setRdNegada(e.target.value)} placeholder="0" /></label>
        <label className="tiny">Outras reduções<input className="mini num" type="number" min={0} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="0" /></label>
      </div>
      {resistencias.length > 1 && (
        <p className="tiny resist-aviso">Só some outra resistência no mesmo dano se alguma característica sua permitir ou se o mestre tiver combinado isso com você.</p>
      )}
      <div className="field-row">
        <label className="check tiny"><input type="checkbox" checked={semRd} onChange={(e) => setSemRd(e.target.checked)} /> O ataque ignora RD (ex.: queimadura)</label>
        {escudo && (escudo.completa || tipo !== 'magico') && <label className="check tiny"><input type="checkbox" checked={contato} onChange={(e) => setContato(e.target.checked)} /> {escudo.completa ? `${escudo.nome} leva o golpe (Defesa Completa)` : `Ataque de contato (20% vai para ${escudo.nome})`}</label>}
        {temDefensivo && <label className="check tiny"><input type="checkbox" checked={defensivo} onChange={(e) => setDefensivo(e.target.checked)} /> Dano do tipo do Estilo Defensivo</label>}
        {temResist && <label className="check tiny"><input type="checkbox" checked={resistencia} onChange={(e) => setResistencia(e.target.checked)} /> Dano da afinidade que você resiste</label>}
      </div>
      <ul className="tiny dmg-steps">
        <li>Dano: {Math.max(0, Number(dano) || 0)}</li>
        {r.passos.map((p, i) => <li key={i}>− {p.valor} ({p.texto})</li>)}
        {r.escudo && <li>{r.escudo.nome}: −{r.escudo.perde} PV do escudo{r.escudo.quebra ? ' (quebra; o resto não passa para você)' : ''}</li>}
      </ul>
      <div className="dmg-final">
        <span>Dano final: <b>{r.final}</b></span>
        <button className="btn primary small" disabled={!r.final && !r.escudo?.perde} onClick={() => { onAplicar(r.final, ataque?.id, r.escudo); setDano(''); }}>Tirar {r.final} dos PV{r.escudo?.perde ? ` e ${r.escudo.perde} do escudo` : ''}</button>
      </div>
    </div>
  );
}

// Ajustes pessoais do cálculo do Nível de Poder (para características caseiras do mestre).
const NIVEIS_PODER = { forca: 'Força', magia: 'Magia', espirito: 'Espírito' };
function AjustesPoder({ ficha, d, update }) {
  const pc = ficha.poderCustom || {};
  const extras = pc.extras || [];
  const setPc = (patch) => update((f) => ({ ...f, poderCustom: { ...(f.poderCustom || {}), ...patch } }));
  const setExtras = (lista) => setPc({ extras: lista });
  const fontes = [
    ['pv', 'PV máx.'], ['pe', 'PE máx.'], ['ca', 'CA base'], ['rd', 'RD'], ['cd', 'CD'], ['nivel', 'Nível'],
    ...ATRIBUTOS.map((a) => ['attr:' + a.id, 'Pontos de ' + a.nome]),
    ...ficha.pericias.map((p) => ['per:' + p.id, 'Perícia ' + p.nome]),
    ['fixo', 'Valor fixo'],
  ];
  return (
    <div className="power-custom">
      <h3>Ajustes do Nível de Poder</h3>
      <p className="small muted">Para características que mudam a conta do poder (por exemplo, uma criada pelo seu mestre). “Dentro” é multiplicado pelo nível; “fora” soma direto.</p>
      <label className="check small">
        <input type="checkbox" checked={!!pc.cdDentro} onChange={(e) => setPc({ cdDentro: e.target.checked })} /> Somar a CD dentro do multiplicador do Nível de Espírito
      </label>
      <div className="stack">
        {extras.map((x, i) => {
          const set = (patch) => setExtras(extras.map((y, j) => (j === i ? { ...y, ...patch } : y)));
          return (
            <div key={i} className="list-item">
              <div className="field-row">
                <label className="tiny">Somar
                  <select value={x.fonte} onChange={(e) => set({ fonte: e.target.value })}>
                    {fontes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                </label>
                {x.fonte === 'fixo' ? (
                  <label className="tiny">Valor<input className="mini num" type="number" value={x.valor ?? 0} onChange={(e) => set({ valor: Number(e.target.value) || 0 })} /></label>
                ) : (
                  <label className="tiny">Vezes<input className="mini num" type="number" value={x.vezes ?? 1} onChange={(e) => set({ vezes: Number(e.target.value) || 1 })} /></label>
                )}
                <label className="tiny">no Nível de
                  <select value={x.nivel} onChange={(e) => set({ nivel: e.target.value })}>
                    {Object.entries(NIVEIS_PODER).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                </label>
                <label className="tiny">
                  <select value={x.dentro ? 'dentro' : 'fora'} onChange={(e) => set({ dentro: e.target.value === 'dentro' })}>
                    <option value="dentro">dentro do multiplicador</option>
                    <option value="fora">fora do multiplicador</option>
                  </select>
                </label>
              </div>
              <input placeholder="Motivo (ex.: característica do mestre)" value={x.motivo || ''} onChange={(e) => set({ motivo: e.target.value })} />
              <button className="icon-btn remove" onClick={() => setExtras(extras.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
            </div>
          );
        })}
        <button className="btn" onClick={() => setExtras([...extras, { fonte: 'per:vontade', vezes: 1, nivel: 'espirito', dentro: true, motivo: '' }])}>+ Somar algo no poder</button>
      </div>
      <p className="tiny muted">Poder agora: Força {d.poder.forca} · Magia {d.poder.magia} · Espírito {d.poder.espirito} · Total {d.poder.total}</p>
    </div>
  );
}

// Coisas extras que somam na CD (perícias, modificadores, bônus do mestre).
function SomasCd({ ficha, d, update }) {
  const lista = ficha.cdExtras || [];
  const setLista = (l) => update((f) => ({ ...f, cdExtras: l }));
  const fontes = [
    ...ficha.pericias.map((p) => ['per:' + p.id, 'Perícia ' + p.nome]),
    ...ATRIBUTOS.map((a) => ['mod:' + a.id, 'Mod. de ' + a.nome]),
    ['nivel', 'Nível'],
    ['fixo', 'Valor fixo'],
  ];
  return (
    <div className="power-custom">
      <h3>Somar na CD</h3>
      <p className="small muted">Para bônus do mestre, perícias ou outras coisas que somam na CD. Entra na CD e no Nível de Espírito.</p>
      <div className="stack">
        {lista.map((x, i) => {
          const set = (patch) => setLista(lista.map((y, j) => (j === i ? { ...y, ...patch } : y)));
          return (
            <div key={i} className="list-item">
              <div className="field-row">
                <label className="tiny">Somar
                  <select value={x.fonte} onChange={(e) => set({ fonte: e.target.value })}>
                    {fontes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                </label>
                {x.fonte === 'fixo' ? (
                  <label className="tiny">Valor<input className="mini num" type="number" value={x.valor ?? 0} onChange={(e) => set({ valor: Number(e.target.value) || 0 })} /></label>
                ) : (
                  <label className="tiny">Vezes<input className="mini num" type="number" value={x.vezes ?? 1} onChange={(e) => set({ vezes: Number(e.target.value) || 1 })} /></label>
                )}
                <span className="badge">{fmt(d.cdExtras?.[i]?.total ?? 0)} na CD</span>
              </div>
              <input placeholder="Motivo (ex.: bônus do mestre)" value={x.motivo || ''} onChange={(e) => set({ motivo: e.target.value })} />
              <button className="icon-btn remove" onClick={() => setLista(lista.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
            </div>
          );
        })}
        <button className="btn" onClick={() => setLista([...lista, { fonte: 'per:feiticaria', vezes: 1, motivo: '' }])}>+ Somar algo na CD</button>
      </div>
    </div>
  );
}

// O que a magia soma na ficha enquanto está ativa (Luta, RD, CA, PV, perícias...).
const opcoesBonus = (ficha, comSlots) => [
  ...Object.entries(BONUS_MAGIA),
  ...(comSlots ? [['slots', 'Slots de magia']] : []),
  ...ficha.pericias.filter((p) => p.id !== 'luta').map((p) => ['per:' + p.id, 'Perícia ' + p.nome]),
];
// Bônus de um item (valem enquanto ele está equipado).
function BonusItem({ x, ficha, set }) {
  const lista = x.bonus || [];
  const setLista = (l) => set({ bonus: l });
  const opcoes = opcoesBonus(ficha, true);
  return (
    <div className="spell-bonus">
      <div className="field-row small">
        <span className="tiny muted">{lista.length ? 'Bônus que o item dá enquanto equipado:' : 'O item dá algum bônus?'}</span>
        <button type="button" className="btn ghost small" onClick={() => setLista([...lista, { alvo: 'ca', valor: 1 }])}>+ Bônus do item</button>
      </div>
      {lista.map((b, i) => (
        <div key={i} className="field-row small">
          <select aria-label="O que o item soma" value={b.alvo} onChange={(e) => setLista(lista.map((y, j) => (j === i ? { ...y, alvo: e.target.value } : y)))}>
            {opcoes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
          <input className="mini num" type="number" aria-label="Quanto o item soma" value={b.valor} onChange={(e) => setLista(lista.map((y, j) => (j === i ? { ...y, valor: Number(e.target.value) || 0 } : y)))} />
          <button type="button" className="icon-btn" aria-label="Tirar bônus" onClick={() => setLista(lista.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
    </div>
  );
}

function BonusMagia({ m, ficha, set }) {
  const lista = m.bonus || [];
  const setLista = (l) => set({ bonus: l });
  const opcoes = opcoesBonus(ficha, false);
  return (
    <div className="spell-bonus">
      <div className="field-row small">
        <label className="check">
          <input type="checkbox" checked={!!m.ativa} disabled={!lista.length} onChange={(e) => set({ ativa: e.target.checked })} /> Magia ativa (soma os bônus na ficha)
        </label>
        <button type="button" className="btn ghost small" onClick={() => setLista([...lista, { alvo: 'acerto', valor: 1 }])}>+ Bônus da magia</button>
      </div>
      {lista.length > 0 && (
        <div className="field-row small">
          <label className="check"><input type="checkbox" checked={!!m.acumula} onChange={(e) => set({ acumula: e.target.checked, stacks: m.stacks || 1 })} /> Acumula (stacks)</label>
          {m.acumula && (
            <div className="stepper" title="Cada stack soma o bônus de novo">
              <button type="button" onClick={() => set({ stacks: Math.max(1, (Number(m.stacks) || 1) - 1) })} aria-label="Menos stacks">−</button>
              <span>{Math.max(1, Number(m.stacks) || 1)} stack(s)</span>
              <button type="button" onClick={() => set({ stacks: (Number(m.stacks) || 1) + 1 })} aria-label="Mais stacks">+</button>
            </div>
          )}
          {m.acumula && <span className="tiny muted">bônus que acumulam × {Math.max(1, Number(m.stacks) || 1)}; marque “Fixo” nos que somam uma vez só</span>}
        </div>
      )}
      {lista.length > 1 && <span className="tiny muted">Desligue os bônus que não valem do jeito que você usou a magia. Só os ligados somam na ficha.</span>}
      {lista.map((b, i) => (
        <div key={i} className={'field-row small bonus-linha' + (b.ligado === false ? ' desligado' : '')}>
          <label className="switch" title={b.ligado === false ? 'Desligado: não soma' : 'Ligado: soma quando a magia está ativa'}>
            <input type="checkbox" checked={b.ligado !== false} aria-label="Bônus ligado" onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, ligado: e.target.checked } : x)))} />
            <span>{b.ligado === false ? 'Desligado' : 'Ligado'}</span>
          </label>
          {m.acumula && (
            <label className="switch" title={b.acumula === false ? 'Fixo: soma uma vez só, não multiplica pelos stacks' : 'Acumula: multiplica pelo número de stacks'}>
              <input type="checkbox" checked={b.acumula !== false} aria-label="Bônus acumula com os stacks" onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, acumula: e.target.checked } : x)))} />
              <span>{b.acumula === false ? 'Fixo' : 'Acumula'}</span>
            </label>
          )}
          <select aria-label="O que a magia soma" value={b.alvo} onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, alvo: e.target.value } : x)))}>
            {opcoes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
          <input className="mini num" type="number" aria-label="Quanto soma" value={b.valor} onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, valor: Number(e.target.value) || 0 } : x)))} />
          <input className="bonus-quando" aria-label="Quando vale" placeholder="Quando vale (ex.: forma de escudo)" value={b.quando || ''} onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, quando: e.target.value } : x)))} />
          <button type="button" className="icon-btn" aria-label="Tirar bônus" onClick={() => setLista(lista.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
    </div>
  );
}

// Blocos de dano: físico, parcialmente mágico e mágico (cada um com o atributo escolhido) e os dados somados.
function BlocosDano({ ficha, d, update, onRoll }) {
  const b = blocosDano(ficha, d);
  const setTipo = (id, patch) => update((f) => ({ ...f, danos: { ...(f.danos || {}), [id]: { ...(f.danos?.[id] || {}), ...patch } } }));
  const extras = b.dados.total;
  return (
    <div className="danos">
      <div className="section-head"><h3>Dano</h3></div>
      <p className="small muted">Escolha o atributo que soma o modificador em cada tipo de dano. Bônus de magias ativas, itens equipados e características aparecem aqui sozinhos.</p>
      <div className="dano-grid">
        {b.tipos.map((t) => {
          const expr = exprDano(t.dado, extras, t.total);
          return (
            <div key={t.id} className="attr dano-bloco">
              <div className="attr-name">{t.nome}</div>
              <div className="attr-mod" aria-label={`Bônus de ${t.nome}`}>{fmt(t.total)}</div>
              <label className="tiny">
                Atributo
                <select className="mini" value={t.atributo} aria-label={'Atributo do ' + t.nome} onChange={(e) => setTipo(t.id, { atributo: e.target.value })}>
                  {ATRIBUTOS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
              </label>
              <ul className="dano-conta tiny">
                <li>Mod. {t.atributo.toUpperCase()} {fmt(t.mod)}</li>
                {t.fontes.map((f, i) => <li key={i}>{f.nome} {fmt(f.valor)}</li>)}
                {t.outros ? <li>Outros {fmt(t.outros)}</li> : null}
              </ul>
              <label className="tiny">Outros<input type="number" value={t.outros || 0} onChange={(e) => setTipo(t.id, { outros: Number(e.target.value) || 0 })} /></label>
              <label className="tiny">Dado<input value={t.dado} placeholder="1d10" onChange={(e) => setTipo(t.id, { dado: e.target.value })} /></label>
              {t.dado && (
                <button type="button" className="btn small" onClick={() => onRoll(t.nome, expr)}>🎲 {expr}</button>
              )}
            </div>
          );
        })}
        <div className="attr dano-bloco">
          <div className="attr-name">Dados somados</div>
          <div className="attr-mod" aria-label="Dados de dano somados">+{extras}</div>
          <span className="tiny muted">dado(s) a mais no dano</span>
          <ul className="dano-conta tiny">
            {b.dados.fontes.map((f, i) => <li key={i}>{f.nome} +{f.valor}</li>)}
            {b.dados.outros ? <li>Outros {fmt(b.dados.outros)}</li> : null}
            {!b.dados.fontes.length && !b.dados.outros && <li className="muted">Nenhum bônus agora</li>}
          </ul>
          <label className="tiny">Outros<input type="number" value={b.dados.outros || 0} onChange={(e) => update((f) => ({ ...f, danos: { ...(f.danos || {}), dadosOutros: Number(e.target.value) || 0 } }))} /></label>
          <span className="tiny muted">Somam no dado de cada tipo (1d10 com +2 vira 3d10).</span>
        </div>
      </div>
    </div>
  );
}
