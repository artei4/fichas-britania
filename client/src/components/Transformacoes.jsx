import { useState } from 'react';
import { ATRIBUTOS, CLASSES, RACAS, TIPOS_CARACTERISTICA, derivados, efeitoDe, fmt, tipoEfetivo } from '../rules';
import { porId } from '../catalogo';
import { PE_MIMETIZAR, capacidade, deveDestransformar, ehPassiva, fichaNaForma, formaAtiva, novaForma, podeMimetizar, trocaForma } from '../formas';

const uid = () => Math.random().toString(36).slice(2, 10);

function Resumo({ d }) {
  const c = d.combate;
  return (
    <p className="small">
      Nível de Poder <b>{d.poder.total.toLocaleString('pt-BR')}</b> · PV {c.pvMax} · PE {c.peMax} · CA {c.ca} · RD {c.rd} · CD {c.cd}
    </p>
  );
}

// Aba Transformações: só aparece para quem tem Mimetismo.
// `picker(fichaDaForma, onAdd)` desenha o "Escolher do livro"; `comBase(ficha)` devolve as características com as da raça.
export default function Transformacoes({ ficha, update, setAviso, peMax, picker, comBase, somenteLeitura }) {
  const formas = ficha.transformacoes || [];
  const ativa = formaAtiva(ficha);
  const setForma = (id, patch) => update((f) => ({ ...f, transformacoes: (f.transformacoes || []).map((t) => (t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t)) }));
  const transformar = (id) => {
    if (id && deveDestransformar(trocaForma(ficha, id))) return setAviso('Com menos de 20% da vida não dá para se transformar.');
    update((f) => trocaForma(f, id));
    setAviso(id ? `Transformado em ${formas.find((t) => t.id === id)?.nome || 'nova forma'}.` : 'Voltou à forma original.');
  };
  const originais = ficha.caracteristicas.filter((c) => c.nome?.trim());
  const ativasOriginais = originais.filter((c) => !ehPassiva(c));
  const ligadas = ativa?.mimetizadas || [];
  const cap = capacidade(ficha, ligadas.length);
  const pe = ficha.peAtual ?? peMax;
  const mimetizar = (c) => {
    if (ligadas.includes(c.id)) return setForma(ativa.id, { mimetizadas: ligadas.filter((x) => x !== c.id) });
    if (pe < PE_MIMETIZAR) return setAviso(`PE insuficiente: mimetizar custa ${PE_MIMETIZAR} PE.`);
    update((f) => ({
      ...f, peAtual: pe - PE_MIMETIZAR,
      transformacoes: f.transformacoes.map((t) => (t.id === ativa.id ? { ...t, mimetizadas: [...(t.mimetizadas || []), c.id] } : t)),
    }));
    setAviso(`${c.nome} mimetizada: −${PE_MIMETIZAR} PE e uma Ação.`);
  };
  const pagar = () => {
    if (pe < cap.custo) return setAviso(`PE insuficiente para manter: precisa de ${cap.custo}.`);
    update({ peAtual: pe - cap.custo });
    setAviso(`Características acima do limite: −${cap.custo} PE.`);
  };

  return (
    <fieldset className="tab-pane transformacoes" disabled={somenteLeitura}>
      <div className="section-head">
        <h3>Transformações</h3>
        <span className="badge accent">{ativa ? ativa.nome || 'Forma sem nome' : 'Forma original'}</span>
      </div>
      <p className="small muted">
        Ao trocar de forma, PV e PE mantêm a proporção e o que a classe soma entra depois. Com menos de 20% da vida, você volta sozinho à forma original.
        Nível, perícias, magias e itens são os mesmos em todas as formas.
      </p>

      <div className={'list-item' + (ativa ? '' : ' forma-ativa')}>
        <div className="section-head">
          <strong>Forma original</strong>
          {ativa ? <button type="button" className="btn primary small" onClick={() => transformar(null)}>Destransformar</button> : <span className="badge">Ativa</span>}
        </div>
        <Resumo d={derivados(fichaNaForma(ficha, null))} />
        <p className="tiny muted">Usa também as Habilidades de Classe de todas as outras formas.</p>
      </div>

      {ativa && (
        <div className="slots-box">
          <strong>Características da forma original nesta transformação</strong>
          <p className="tiny muted">As passivas continuam valendo. Usar uma ativa custa {PE_MIMETIZAR} PE e uma Ação. Únicas e Especiais ativas não podem ser usadas.</p>
          {ativasOriginais.length === 0 && <p className="small muted">Nenhuma característica ativa na forma original.</p>}
          {ativasOriginais.map((c) => (
            <label key={c.id} className="check small">
              <input type="checkbox" checked={ligadas.includes(c.id)} disabled={!podeMimetizar(c)} onChange={() => mimetizar(c)} />
              {c.nome} <span className="tiny muted">{TIPOS_CARACTERISTICA[tipoEfetivo(c)]?.nome}{podeMimetizar(c) ? '' : ' (não pode)'}</span>
            </label>
          ))}
          <p className="small">
            Capacidade: <b>{cap.n} de {cap.limite}</b>
            {cap.n > cap.livre && ` (passou de ${cap.livre}, então o limite caiu para ${cap.limite})`}
          </p>
          {cap.custo > 0 && <button type="button" className="btn small" onClick={pagar}>Pagar para manter ligadas: −{cap.custo} PE</button>}
        </div>
      )}

      {formas.map((t) => (
        <Forma key={t.id} t={t} ficha={ficha} ativa={ativa?.id === t.id} set={(patch) => setForma(t.id, patch)} picker={picker} comBase={comBase}
          onTransformar={() => transformar(t.id)}
          onApagar={() => window.confirm(`Apagar a forma “${t.nome || 'sem nome'}”?`) && update((f) => {
            const g = f.formaAtiva === t.id ? trocaForma(f, null) : f;
            return { ...g, transformacoes: g.transformacoes.filter((x) => x.id !== t.id) };
          })} />
      ))}
      <button type="button" className="btn" onClick={() => update((f) => ({ ...f, transformacoes: [...(f.transformacoes || []), novaForma(uid())] }))}>+ Nova transformação</button>

      <details>
        <summary className="small">Quais características da forma original são passivas</summary>
        <div className="stack">
          {originais.map((c) => (
            <label key={c.id} className="field-row small">
              <span style={{ flex: 1 }}>{c.nome}</span>
              <select value={ehPassiva(c) ? 'passiva' : 'ativa'} onChange={(e) => update((f) => ({ ...f, caracteristicas: f.caracteristicas.map((x) => (x.id === c.id ? { ...x, modo: e.target.value } : x)) }))}>
                <option value="passiva">Passiva (vale sempre)</option>
                <option value="ativa">Ativa (precisa mimetizar)</option>
              </select>
            </label>
          ))}
        </div>
      </details>
    </fieldset>
  );
}

function Forma({ t, ficha, ativa, set, picker, comBase, onTransformar, onApagar }) {
  const [nova] = useState(!t.nome); // forma recém-criada já abre para editar
  const r = RACAS[t.raca];
  const fx = fichaNaForma(ficha, t);
  // Trocar a raça (ou a cor/classificação) troca também as características que vêm com ela.
  const setRaca = (patch) => set((x) => { const n = { ...x, ...patch }; return { ...patch, caracteristicas: comBase({ ...n, nivel: ficha.nivel }) }; });
  const setCarac = (id, patch) => set((x) => ({ caracteristicas: x.caracteristicas.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const num = (v) => Number(v) || 0;
  return (
    <div className={'list-item' + (ativa ? ' forma-ativa' : '')}>
      <div className="section-head">
        <strong>{t.nome || 'Forma sem nome'}</strong>
        {ativa ? <span className="badge">Ativa</span> : <button type="button" className="btn primary small" onClick={onTransformar}>Transformar</button>}
      </div>
      <Resumo d={derivados(fx)} />
      <button type="button" className="icon-btn remove" aria-label={'Apagar a forma ' + (t.nome || 'sem nome')} onClick={onApagar}>✕</button>
      <details open={nova || undefined}>
        <summary className="small">Editar forma</summary>
        <div className="stack">
          <div className="field-row">
            <label className="tiny">Nome da forma<input value={t.nome} placeholder="Ex.: Aranha" onChange={(e) => set({ nome: e.target.value })} /></label>
            <label className="tiny">Raça
              <select value={t.raca} onChange={(e) => setRaca({ raca: e.target.value, subtipo: Object.keys(RACAS[e.target.value]?.subtipos || {})[0] || '', classificacao: 'inferior' })}>
                <option value="">Outra criatura</option>
                {Object.entries(RACAS).map(([k, x]) => <option key={k} value={k}>{x.nome}</option>)}
              </select>
            </label>
            {r?.subtipos && (
              <label className="tiny">Tipo
                <select value={t.subtipo} onChange={(e) => setRaca({ subtipo: e.target.value })}>
                  {Object.entries(r.subtipos).map(([k, x]) => <option key={k} value={k}>{x.nome}</option>)}
                </select>
              </label>
            )}
            {r?.classificacoes && (
              <label className="tiny">Classificação
                <select value={t.classificacao} onChange={(e) => setRaca({ classificacao: e.target.value })}>
                  {Object.entries(r.classificacoes).map(([k, x]) => <option key={k} value={k}>{x.nome}</option>)}
                </select>
              </label>
            )}
            <label className="tiny">Classe
              <select value={t.classe} onChange={(e) => set({ classe: e.target.value })}>
                <option value="nenhuma">Sem classe</option>
                {Object.entries(CLASSES).map(([k, x]) => <option key={k} value={k}>{x.nome}</option>)}
              </select>
            </label>
            {t.classe === 'nenhuma' && (
              <label className="tiny">Somar o nível em
                <select value={t.nivelEm} onChange={(e) => set({ nivelEm: e.target.value })}><option value="ca">CA</option><option value="rd">RD</option></select>
              </label>
            )}
            <label className="tiny">Deslocamento<input className="num" value={t.deslocamento} onChange={(e) => set({ deslocamento: e.target.value })} /></label>
            <label className="tiny">Altura (m)<input className="num" inputMode="decimal" placeholder="1,70" value={t.altura || ''} onChange={(e) => set({ altura: e.target.value })} /></label>
          </div>
          <span className="tiny muted">Atributos (valor final, já com o bônus da raça)</span>
          <div className="field-row">
            {ATRIBUTOS.map((a) => (
              <label key={a.id} className="tiny">{a.nome}<input className="mini num" type="number" min={1} value={t.atributos[a.id]} onChange={(e) => set((x) => ({ atributos: { ...x.atributos, [a.id]: num(e.target.value) } }))} /></label>
            ))}
          </div>
          <span className="tiny muted">Somar à mão (para criaturas com números próprios)</span>
          <div className="field-row">
            {['pv', 'pe', 'ca', 'rd', 'cd'].map((k) => (
              <label key={k} className="tiny">{k.toUpperCase()}<input className="mini num" type="number" value={t.ajustes[k]} onChange={(e) => set((x) => ({ ajustes: { ...x.ajustes, [k]: num(e.target.value) } }))} /></label>
            ))}
          </div>
          <strong className="small">Características da forma</strong>
          {picker({ ...t, nivel: ficha.nivel }, (x) => set((y) => ({
            caracteristicas: [...y.caracteristicas.filter((c) => !x.substitui || c.catalogo !== x.substitui), {
              id: uid(), catalogo: x.id, nome: x.nome, tipo: x.tipo, descricao: x.descricao, deClasse: !!x.deClasse, nivelPego: Math.max(1, num(ficha.nivel)),
              treinoEm: x.treinoEm, mestreEm: x.mestreEm,
            }],
          })))}
          {t.caracteristicas.map((c) => {
            const escolhas = (c.catalogo && porId(c.catalogo)?.escolhas?.map((o) => [o.id, o.nome])) || (efeitoDe(c)?.opcoes && Object.entries(efeitoDe(c).opcoes));
            return (
              <div key={c.id} className="list-item">
                <div className="field-row">
                  <input placeholder="Nome" aria-label="Nome da característica da forma" value={c.nome} onChange={(e) => setCarac(c.id, { nome: e.target.value })} />
                  <select aria-label="Tipo da característica da forma" value={tipoEfetivo(c)} onChange={(e) => setCarac(c.id, { tipo: e.target.value })}>
                    {Object.entries(TIPOS_CARACTERISTICA).map(([k, x]) => <option key={k} value={k}>{x.nome} ({fmt(x.bonus)})</option>)}
                  </select>
                  {escolhas && (
                    <select aria-label={'Escolha de ' + c.nome} value={c.opcao || ''} onChange={(e) => setCarac(c.id, { opcao: e.target.value })}>
                      <option value="">Escolha…</option>
                      {escolhas.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                    </select>
                  )}
                </div>
                <textarea rows={2} aria-label="Descrição da característica da forma" value={c.descricao} onChange={(e) => setCarac(c.id, { descricao: e.target.value })} />
                <label className="check tiny"><input type="checkbox" checked={!!c.deClasse} onChange={(e) => setCarac(c.id, { deClasse: e.target.checked })} /> Habilidade de Classe (a forma original também usa)</label>
                <button type="button" className="icon-btn remove" aria-label="Remover característica da forma" onClick={() => set((x) => ({ caracteristicas: x.caracteristicas.filter((y) => y.id !== c.id) }))}>✕</button>
              </div>
            );
          })}
          <button type="button" className="btn small" onClick={() => set((x) => ({ caracteristicas: [...x.caracteristicas, { id: uid(), nome: '', tipo: 'raca', descricao: '' }] }))}>+ Escrever característica</button>
        </div>
      </details>
    </div>
  );
}
