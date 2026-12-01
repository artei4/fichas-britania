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
        {owner && <button className="btn ghost small danger" onClick={apagar}>Apagar ficha</button>}
      </div>
      <SheetEditor charId={id} onRoll={onRoll} onLoaded={(c) => setOwner(c.is_owner)} onRaca={setRaca} />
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
