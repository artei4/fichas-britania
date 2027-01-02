import { useState } from 'react';
import { INTEGRADA_SLOTS, INTEGRADA_UPGRADES, criaIntegrada, melhoriasMagia, tiraIntegrada } from '../rules';

const novoId = () => Math.random().toString(36).slice(2, 10);

// Magias Integradas da Característica Mágica ligada à inata: a base vem de graça e cada nova custa slots ou upgrades.
export default function MagiasIntegradas({ ficha, livres, update }) {
  const [de, setDe] = useState([]);
  const inata = ficha.inata || {};
  const base = inata.integradaBase || {};
  const lista = inata.integradas || [];
  const setInata = (patch) => update((f) => ({ ...f, inata: { ...(f.inata || {}), ...patch(f.inata || {}) } }));
  const muda = (id, patch) => setInata((i) => ({ integradas: (i.integradas || []).map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const comUpgrade = (ficha.magias || []).filter((m) => melhoriasMagia(m) > 0);
  const escolhidos = de.filter((id, i) => melhoriasMagia(comUpgrade.find((m) => m.id === id)) > de.slice(0, i).filter((x) => x === id).length);
  const totalUpgrades = comUpgrade.reduce((t, m) => t + melhoriasMagia(m), 0);
  const cria = (paga) => {
    update((f) => criaIntegrada(f, { id: novoId(), nome: '', efeito: '', paga, de: escolhidos }));
    setDe([]);
  };
  return (
    <div className="integradas">
      <strong className="small">Magias Integradas</strong>
      <p className="tiny muted">O efeito de cada uma vale na inata e em todas as Magias Derivadas, enquanto a característica mágica estiver ligada.</p>
      <div className="integrada">
        <span className="badge accent">Base, sem custo</span>
        <input aria-label="Nome da Magia Integrada Base" placeholder="Nome da Magia Integrada Base" value={base.nome || ''} onChange={(e) => setInata((i) => ({ integradaBase: { ...(i.integradaBase || {}), nome: e.target.value } }))} />
        <textarea rows={2} aria-label="Efeito da Magia Integrada Base" placeholder="Efeito" value={base.efeito || ''} onChange={(e) => setInata((i) => ({ integradaBase: { ...(i.integradaBase || {}), efeito: e.target.value } }))} />
      </div>
      {lista.map((x) => (
        <div key={x.id} className="integrada">
          <span className="badge">{x.paga === 'upgrades' ? `Custou ${INTEGRADA_UPGRADES} upgrades` : `Custou ${INTEGRADA_SLOTS} slots`}</span>
          <input aria-label="Nome da Magia Integrada" placeholder="Nome da Magia Integrada" value={x.nome} onChange={(e) => muda(x.id, { nome: e.target.value })} />
          <textarea rows={2} aria-label="Efeito da Magia Integrada" placeholder="Efeito" value={x.efeito} onChange={(e) => muda(x.id, { efeito: e.target.value })} />
          <button type="button" className="btn ghost small" onClick={() => update((f) => tiraIntegrada(f, x.id))}>Apagar e devolver {x.paga === 'upgrades' ? 'os upgrades' : 'os slots'}</button>
        </div>
      ))}
      <div className="field-row small">
        <button type="button" className="btn small" disabled={livres < INTEGRADA_SLOTS} onClick={() => cria('slots')}>+ Nova por {INTEGRADA_SLOTS} slots livres</button>
        {livres < INTEGRADA_SLOTS && <span className="tiny muted">Você tem {Math.max(0, livres)} slot(s) livre(s).</span>}
      </div>
      {totalUpgrades >= INTEGRADA_UPGRADES && (
        <div className="field-row small">
          <span>Ou sacrifique {INTEGRADA_UPGRADES} upgrades de:</span>
          {comUpgrade.map((m) => {
            const n = escolhidos.filter((id) => id === m.id).length;
            return (
              <span key={m.id} className="field-row">
                <span>{m.nome || 'Magia sem nome'} <b>{n}</b>/{melhoriasMagia(m)}</span>
                <button type="button" className="btn ghost small" disabled={!n} aria-label={`Não sacrificar de ${m.nome || 'magia'}`} onClick={() => setDe(escolhidos.filter((_, i) => i !== escolhidos.indexOf(m.id)))}>−</button>
                <button type="button" className="btn ghost small" disabled={n >= melhoriasMagia(m) || escolhidos.length >= INTEGRADA_UPGRADES} aria-label={`Sacrificar upgrade de ${m.nome || 'magia'}`} onClick={() => setDe([...escolhidos, m.id])}>+</button>
              </span>
            );
          })}
          <button type="button" className="btn small" disabled={escolhidos.length !== INTEGRADA_UPGRADES} onClick={() => cria('upgrades')}>+ Nova por {INTEGRADA_UPGRADES} upgrades</button>
        </div>
      )}
    </div>
  );
}
