import { fichaNaForma } from '../formas';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getSocket } from '../api';
import { CLASSES, RACAS, derivados, novaFicha, pendencias } from '../rules';
import { Icon, varsDaRaca } from '../theme';

export default function Home() {
  const nav = useNavigate();
  const [chars, setChars] = useState([]);
  const [tables, setTables] = useState([]);
  const [compartilhadas, setCompartilhadas] = useState([]);
  const [error, setError] = useState('');
  const [pick, setPick] = useState({}); // tableId -> characterId escolhido
  const [novaMesa, setNovaMesa] = useState({ name: '', description: '', mode: 'livre' });
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, t, sh] = await Promise.all([api('/characters'), api('/tables'), api('/characters/shared').catch(() => [])]);
      setChars(c);
      setTables(t);
      setCompartilhadas(sh);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const s = getSocket();
    s.on('lobby:changed', load);
    s.on('table:membership', load);
    // Fichas mudando ao vivo: espera um instante para não buscar a lista a cada tecla.
    let espera;
    const onFicha = () => {
      clearTimeout(espera);
      espera = setTimeout(load, 500);
    };
    s.on('character:updated', onFicha);
    return () => {
      s.off('lobby:changed', load);
      s.off('table:membership', load);
      s.off('character:updated', onFicha);
      clearTimeout(espera);
    };
  }, [load]);

  async function criarFicha() {
    const c = await api('/characters', { method: 'POST', body: { data: { ...novaFicha(), nome: 'Novo personagem' } } });
    nav('/ficha/' + c.id + '?nova=1');
  }

  async function criarMesa(e) {
    e.preventDefault();
    try {
      const t = await api('/tables', { method: 'POST', body: novaMesa });
      nav('/mesa/' + t.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function join(t) {
    setError('');
    try {
      const r = await api(`/tables/${t.id}/join`, { method: 'POST', body: { characterId: pick[t.id] || chars[0]?.id || null } });
      if (r.status === 'member') nav('/mesa/' + t.id);
      else load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function decline(t) {
    await api(`/tables/${t.id}/decline`, { method: 'POST' });
    load();
  }

  const mestre = tables.filter((t) => t.is_master);
  const convites = tables.filter((t) => t.my_status === 'invited');
  const participo = tables.filter((t) => t.my_status === 'member');
  const outras = tables.filter((t) => !t.is_master && t.my_status !== 'member' && t.my_status !== 'invited');

  const charSelect = (t) =>
    chars.length > 0 && (
      <select value={pick[t.id] || chars[0].id} onChange={(e) => setPick({ ...pick, [t.id]: Number(e.target.value) })} aria-label="Personagem">
        {chars.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
    );

  return (
    <div className="stack-lg">
      {error && <div className="error">{error}</div>}

      {convites.length > 0 && (
        <section className="card highlight">
          <h2>Convites para mesas</h2>
          {convites.map((t) => (
            <div key={t.id} className="row-item">
              <div>
                <strong>{t.name}</strong> <span className="muted">mestre {t.master_name}</span>
              </div>
              <div className="actions">
                {charSelect(t)}
                <button className="btn primary small" onClick={() => join(t)}>Aceitar</button>
                <button className="btn ghost small" onClick={() => decline(t)}>Recusar</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section>
        <div className="section-head">
          <div><span className="eyebrow">SUAS LENDAS</span><h2>Meus personagens</h2></div>
          <button className="btn primary" onClick={criarFicha}><Icon name="plus" className="sm" />Nova ficha</button>
        </div>
        {chars.length === 0 && <p className="muted">Você ainda não tem fichas. Crie a primeira!</p>}
        <div className="grid-cards">
          {chars.map((c) => {
            const d = derivados(fichaNaForma(c.data));
            const sub = RACAS[c.data.raca]?.subtipos?.[c.data.subtipo]?.nome;
            const criando = !(c.data.criacaoCompleta ?? Number(c.data.nivel) > 1);
            const pend = pendencias({ ...novaFicha(), ...c.data }, { nivel1: criando });
            return (
              <Link key={c.id} to={'/ficha/' + c.id} className="card char-card" style={varsDaRaca(c.data.raca)}>
                {c.data.retrato ? <img src={c.data.retrato} alt="" className="avatar" /> : <div className="avatar ph"><Icon name="person" /></div>}
                <div>
                  <strong>{c.name}</strong>
                  <div className="muted small">
                    {RACAS[c.data.raca]?.nome}{sub ? ` (${sub})` : ''} · {CLASSES[c.data.classe]?.nome} · Nv {d.nivel}
                  </div>
                  <div className="small">Poder total <strong>{d.poder.total.toLocaleString('pt-BR')}</strong></div>
                  {criando ? <span className="badge warn">Criação do nível 1 em andamento</span> : pend.length > 0 && <span className="badge warn">Você possui upgrades para fazer</span>}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {compartilhadas.length > 0 && (
        <section>
          <div className="section-head">
            <div><span className="eyebrow">DE OUTROS JOGADORES</span><h2>Compartilhadas comigo</h2></div>
          </div>
          <div className="grid-cards">
            {compartilhadas.map((c) => {
              const d = derivados(fichaNaForma(c.data));
              return (
                <Link key={c.id} to={'/ficha/' + c.id} className="card char-card" style={varsDaRaca(c.data.raca)}>
                  {c.data.retrato ? <img src={c.data.retrato} alt="" className="avatar" /> : <div className="avatar ph"><Icon name="person" /></div>}
                  <div>
                    <strong>{c.name}</strong>
                    <div className="muted small">de {c.owner_name} · {RACAS[c.data.raca]?.nome} · {CLASSES[c.data.classe]?.nome} · Nv {d.nivel}</div>
                    <div className="small">Poder total <strong>{d.poder.total.toLocaleString('pt-BR')}</strong></div>
                    <span className="badge">{c.pode_editar ? 'Você pode editar' : 'Só para ver'}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="section-head">
          <div><span className="eyebrow">COMO MESTRE</span><h2>Mesas que eu mestro</h2></div>
          <button className="btn" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancelar' : '+ Criar mesa'}</button>
        </div>
        {showForm && (
          <form className="card stack" onSubmit={criarMesa}>
            <label>
              Nome da mesa
              <input value={novaMesa.name} onChange={(e) => setNovaMesa({ ...novaMesa, name: e.target.value })} required />
            </label>
            <label>
              Descrição (opcional)
              <textarea rows={2} value={novaMesa.description} onChange={(e) => setNovaMesa({ ...novaMesa, description: e.target.value })} />
            </label>
            <div className="radio-row">
              <label className="radio">
                <input type="radio" checked={novaMesa.mode === 'livre'} onChange={() => setNovaMesa({ ...novaMesa, mode: 'livre' })} />
                <span><strong>Mesa livre</strong><br /><span className="muted small">Qualquer pessoa pode entrar.</span></span>
              </label>
              <label className="radio">
                <input type="radio" checked={novaMesa.mode === 'fechada'} onChange={() => setNovaMesa({ ...novaMesa, mode: 'fechada' })} />
                <span><strong>Mesa fechada</strong><br /><span className="muted small">Você convida pelo nome do personagem, ou aprova pedidos.</span></span>
              </label>
            </div>
            <button className="btn primary">Criar mesa</button>
          </form>
        )}
        {mestre.length === 0 && !showForm && <p className="muted">Nenhuma mesa criada.</p>}
        <div className="list">
          {mestre.map((t) => (
            <Link key={t.id} to={'/mesa/' + t.id} className="card row-item">
              <div>
                <strong>{t.name}</strong> <span className={'badge ' + t.mode}>{t.mode}</span>
                <div className="muted small">{t.players} jogador(es)</div>
              </div>
              {t.pending > 0 && <span className="badge warn">{t.pending} pedido(s)</span>}
            </Link>
          ))}
        </div>
      </section>

      {participo.length > 0 && (
        <section>
          <span className="eyebrow">COMO JOGADOR</span>
          <h2>Mesas em que jogo</h2>
          <div className="list">
            {participo.map((t) => (
              <Link key={t.id} to={'/mesa/' + t.id} className="card row-item">
                <div>
                  <strong>{t.name}</strong> <span className="muted small">mestre {t.master_name}</span>
                </div>
                <span className="btn small">Abrir</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <span className="eyebrow">AVENTURAS ABERTAS</span>
        <h2>Encontrar mesas</h2>
        {outras.length === 0 && <p className="muted">Nenhuma outra mesa por enquanto.</p>}
        <div className="list">
          {outras.map((t) => (
            <div key={t.id} className="card row-item">
              <div>
                <strong>{t.name}</strong> <span className={'badge ' + t.mode}>{t.mode}</span>
                <div className="muted small">
                  mestre {t.master_name} {t.master_online && <span className="dot on" title="online" />} · {t.players} jogador(es)
                </div>
                {t.description && <div className="small">{t.description}</div>}
              </div>
              <div className="actions">
                {t.my_status === 'pending' ? (
                  <span className="badge warn">Aguardando o mestre</span>
                ) : (
                  <>
                    {charSelect(t)}
                    <button className="btn primary small" onClick={() => join(t)}>
                      {t.mode === 'livre' ? 'Entrar' : 'Pedir entrada'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
