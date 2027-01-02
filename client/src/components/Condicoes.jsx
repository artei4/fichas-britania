import { useState } from 'react';
import { CONDICOES, condicoesDaFicha, ligaCondicao } from '../condicoes';
import { fmt, mod, valorAtributo } from '../rules';

// Condições e penalidades no quadro de combate: ligar, contar turnos, rolar o dano do turno e os testes para sair.
// onDano(def, entrada, expr) rola e tira dos PV; onTeste(periciaId, rótulo) rola a perícia.
export default function Condicoes({ ficha, update, onDano, onTeste, onRoll, somenteLeitura }) {
  const [ordem, setOrdem] = useState('');
  const ligadas = condicoesDaFicha(ficha);
  const setLista = (fn) => update((f) => ({ ...f, condicoes: fn(f.condicoes || []) }));
  const muda = (id, patch) => setLista((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const M = (a) => mod(valorAtributo(ficha, a));
  const d20 = (b) => '1d20' + (b ? fmt(b) : '');
  if (somenteLeitura && !ligadas.length) return null;
  return (
    <div className="condicoes">
      {!somenteLeitura && (
        <label className="condicao-add small">
          Condições
          <select value="" onChange={(e) => e.target.value && setLista((l) => ligaCondicao(l, e.target.value))}>
            <option value="">+ Adicionar condição…</option>
            {CONDICOES.map((c) => {
              const tem = ligadas.some(([x]) => x.id === c.id);
              return <option key={c.id} value={c.id} disabled={tem && c.id !== 'queimado'}>{c.nome}{tem && c.id === 'queimado' ? ' (+1 dado)' : ''}</option>;
            })}
          </select>
        </label>
      )}
      {ligadas.map(([c, def]) => {
        const min = def.minimo || 0;
        const n = Math.max(min, Number(c.n) || 0);
        const expr = def.turno?.(c, { con: M('con') });
        return (
          <div key={c.id} className="condicao">
            <div className="condicao-topo">
              <strong>{def.nome}</strong>
              {def.contador && (
                <span className="field-row small">
                  <span className="muted">{def.contador}: <b>{n}</b></span>
                  <button type="button" className="btn ghost small" disabled={n <= min} aria-label={`Menos: ${def.contador}`} onClick={() => muda(c.id, { n: n - 1 })}>−</button>
                  <button type="button" className="btn ghost small" disabled={def.maximo && n >= def.maximo} aria-label={`Mais: ${def.contador}`} onClick={() => muda(c.id, { n: n + 1 })}>+</button>
                </span>
              )}
              <button type="button" className="btn ghost small condicao-tirar" onClick={() => setLista((l) => l.filter((x) => x.id !== c.id))}>Tirar</button>
            </div>
            <div className="field-row small">
              {def.soContra && (
                <label className="check"><input type="checkbox" checked={!c.semAlvo} onChange={(e) => muda(c.id, { semAlvo: !e.target.checked })} /> Contra quem me amedrontou</label>
              )}
              {def.membros && [['bracos', 'Braços perdidos'], ['pernas', 'Pernas perdidas']].map(([k, nome]) => (
                <label key={k}>{nome}
                  <select className="mini" value={Number(c[k]) || 0} onChange={(e) => muda(c.id, { [k]: Number(e.target.value) })}>
                    {[0, 1, 2].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
              ))}
              {expr && <button type="button" className="btn small" onClick={() => onDano(def, c, expr)}>Começo do turno: {expr} de dano</button>}
              {def.porAtaque && <button type="button" className="btn small" onClick={() => onRoll(`${def.nome}: a mais no ataque recebido`, def.porAtaque)}>Fui atacado: +{def.porAtaque}</button>}
              {def.teste && <button type="button" className="btn small" onClick={() => onTeste(def.teste, `Sair de ${def.nome}`)}>Tentar sair: {def.teste === 'vontade' ? 'Vontade' : 'Fortitude'}</button>}
              {def.teste && <span className="tiny muted">{def.textoTeste(c)}</span>}
              {def.confuso && (
                <>
                  <button type="button" className="btn small" onClick={() => onRoll('Confuso: deslocar (precisa 15+)', d20(M('int')))}>Deslocar: {d20(M('int'))} (15+)</button>
                  <label>Outros na iniciativa<input className="mini num" type="number" min={1} value={ordem} onChange={(e) => setOrdem(e.target.value)} /></label>
                  <button type="button" className="btn small" disabled={!(Number(ordem) >= 2)} onClick={() => onRoll('Confuso: quem recebe a magia', `1d${Math.floor(Number(ordem))}`)}>Alvo da magia{Number(ordem) >= 2 ? `: 1d${Math.floor(Number(ordem))}` : ''}</button>
                </>
              )}
              {def.insano && n === 3 && <button type="button" className="btn small" onClick={() => onRoll('Insanidade: agir (precisa passar de 15)', d20(M('int')))}>Agir: {d20(M('int'))} (mais de 15)</button>}
            </div>
            <details className="tiny"><summary>O que faz</summary><p>{def.texto}</p></details>
          </div>
        );
      })}
    </div>
  );
}
