import { useEffect, useState } from 'react';
import { TEMAS_RACA } from '../theme';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import SheetEditor from '../components/SheetEditor';
import { rollLocal } from '../dice';

export default function Sheet() {
  const { id } = useParams();
  const nav = useNavigate();
  const [log, setLog] = useState([]);
  const [owner, setOwner] = useState(false);
  const [raca, setRaca] = useState(null);
  const [compartilhar, setCompartilhar] = useState(false);
  // O fundo da página acompanha a raça do personagem.
  useEffect(() => {
    const t = TEMAS_RACA[raca];
    document.body.style.setProperty('--canvas', t ? t.canvas : '');
    return () => document.body.style.removeProperty('--canvas');
  }, [raca]);

  function onRoll(label, expr) {
    const r = rollLocal(expr);
    setLog((l) => [{ id: Date.now() + Math.random(), label, ...r }, ...l].slice(0, 8));
    return r;
  }

  async function apagar() {
    if (!window.confirm('Apagar esta ficha para sempre?')) return;
    await api('/characters/' + id, { method: 'DELETE' });
    nav('/');
  }

  return (
    <div className="sheet-page">
      <div className="section-head">
        <Link to="/" className="crumb">← Minhas fichas</Link>
        {owner && (
          <div className="actions">
            <button className="btn small" onClick={() => setCompartilhar(!compartilhar)}>Compartilhar</button>
            <button className="btn ghost small danger" onClick={apagar}>Apagar ficha</button>
          </div>
        )}
      </div>
      {owner && compartilhar && <Compartilhar id={id} onClose={() => setCompartilhar(false)} />}
      <SheetEditor key={id} charId={id} onRoll={onRoll} onLoaded={(c) => setOwner(c.is_owner)} onRaca={setRaca} />
      {log.length > 0 && (
        <div className="roll-toast" aria-live="polite">
          {log.slice(0, 3).map((r, i) => (
            <div key={r.id} className={'roll-item' + (i === 0 ? ' fresh' : '')}>
              <span className="roll-label">{r.label}</span>
              <span className="roll-total">{r.total}</span>
              <span className="roll-detail">{r.detail}</span>
            </div>
          ))}
          <button className="icon-btn" onClick={() => setLog([])} aria-label="Fechar">✕</button>
        </div>
      )}
    </div>
  );
}

// Compartilhar a ficha com o mestre ou outros jogadores: eles podem ver, mas não editar.
function Compartilhar({ id, onClose }) {
  const [lista, setLista] = useState(null);
  const [nome, setNome] = useState('');
  const [podeEditar, setPodeEditar] = useState(false);
  const [sugestoes, setSugestoes] = useState([]);
  useEffect(() => {
    const q = nome.trim();
    if (q.length < 2) return setSugestoes([]);
    const h = setTimeout(() => api('/users/search?q=' + encodeURIComponent(q)).then(setSugestoes).catch(() => setSugestoes([])), 200);
    return () => clearTimeout(h);
  }, [nome]);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);
  const carrega = () => api(`/characters/${id}/shares`).then(setLista).catch((e) => setError(e.message));
  useEffect(() => {
    carrega();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function adicionar(e) {
    e.preventDefault();
    setError('');
    try {
      await api(`/characters/${id}/shares`, { method: 'POST', body: { username: nome.trim(), podeEditar } });
      setNome('');
      setPodeEditar(false);
      carrega();
    } catch (err) {
      setError(err.message);
    }
  }
  async function mudaEdicao(u, valor) {
    await api(`/characters/${id}/shares`, { method: 'POST', body: { username: u.username, podeEditar: valor } });
    carrega();
  }
  async function tirar(u) {
    await api(`/characters/${id}/shares/${u.id}`, { method: 'DELETE' });
    carrega();
  }
  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/ficha/' + id);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <section className="card stack share-card">
      <div className="section-head">
        <h3>Compartilhar ficha</h3>
        <button className="btn ghost small" onClick={onClose}>Fechar</button>
      </div>
      <p className="small muted">Digite o nome de usuário do mestre ou de outro jogador. A pessoa vê a ficha em “Compartilhadas comigo”. Marque “Pode editar” se ela também puder mudar a ficha.</p>
      <form className="field-row" onSubmit={adicionar}>
        <input aria-label="Nome de usuário" placeholder="Nome de usuário" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        <label className="check small"><input type="checkbox" checked={podeEditar} onChange={(e) => setPodeEditar(e.target.checked)} /> Pode editar</label>
        <button className="btn primary small" disabled={!nome.trim()}>Compartilhar</button>
      </form>
      {(() => {
        const opcoes = sugestoes.filter((u) => u.username.toLowerCase() !== nome.trim().toLowerCase() && !(lista || []).some((x) => x.id === u.id));
        return opcoes.length > 0 && (
          <div className="user-suggest" role="listbox" aria-label="Contas encontradas">
            {opcoes.map((u) => (
              <button key={u.id} type="button" role="option" className="btn ghost small" onClick={() => setNome(u.username)}>{u.username}</button>
            ))}
          </div>
        );
      })()}
      {error && <div className="error">{error}</div>}
      {lista && lista.length > 0 && (
        <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {lista.map((u) => (
            <li key={u.id} className="field-row" style={{ justifyContent: 'space-between' }}>
              <strong>{u.username}</strong>
              <label className="check small"><input type="checkbox" checked={!!Number(u.pode_editar)} onChange={(e) => mudaEdicao(u, e.target.checked)} /> Pode editar</label>
              <button type="button" className="btn ghost small" onClick={() => tirar(u)}>Parar de compartilhar</button>
            </li>
          ))}
        </ul>
      )}
      {lista && lista.length > 0 && (
        <div className="field-row small">
          <button type="button" className="btn ghost small" onClick={copiar}>Copiar link da ficha</button>
          {copiado && <span className="muted">Link copiado. Só abre para quem você compartilhou.</span>}
        </div>
      )}
    </section>
  );
}
