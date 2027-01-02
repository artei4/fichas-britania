import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getSocket, reduzImagem } from '../api';
import { useAuth } from '../App';
import MapBoard from '../components/MapBoard';
import SheetEditor from '../components/SheetEditor';

export default function Table() {
  const { id } = useParams();
  const tableId = Number(id);
  const { user } = useAuth();
  const nav = useNavigate();
  const [t, setT] = useState(null);
  const [error, setError] = useState('');
  const [aba, setAba] = useState('rolagens');
  const [rolls, setRolls] = useState([]);
  const [myChars, setMyChars] = useState([]);
  const [selected, setSelected] = useState(null);
  const [snap, setSnap] = useState(true);
  const [fichaAberta, setFichaAberta] = useState(null);
  const logRef = useRef(null);
  const [ultima, setUltima] = useState(null);
  const toastTimer = useRef(null);
  const [limpando, setLimpando] = useState(false);

  async function limparRolagens() {
    try {
      await api('/tables/' + tableId + '/rolls', { method: 'DELETE' });
      setRolls([]);
    } catch (e) {
      setError(e.message);
    } finally {
      setLimpando(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const data = await api('/tables/' + tableId);
      setT(data);
      setRolls((old) => {
        const secretas = old.filter((r) => r.secret);
        return [...data.rolls, ...secretas].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      });
    } catch (e) {
      setError(e.message);
    }
  }, [tableId]);

  useEffect(() => {
    load();
    api('/characters').then(setMyChars).catch(() => {});
  }, [load]);

  const isMember = t && (t.is_master || t.my_status === 'member');

  // Tempo real
  useEffect(() => {
    if (!isMember) return;
    const s = getSocket();
    const join = () => s.emit('table:join', tableId);
    join();
    const onMoved = ({ id: tid, x, y }) => setT((old) => old && { ...old, tokens: old.tokens.map((k) => (k.id === tid ? { ...k, x, y } : k)) });
    const onRoll = (r) => r.table_id === tableId && setRolls((l) => [...l, r].slice(-100));
    const onDeleted = () => nav('/');
    const onCleared = ({ table_id }) => table_id === tableId && setRolls([]);
    // Nome, PV e PE da lista de jogadores acompanham as fichas.
    let espera;
    const onFicha = () => {
      clearTimeout(espera);
      espera = setTimeout(load, 500);
    };
    s.on('character:updated', onFicha);
    s.on('connect', join);
    s.on('table:changed', load);
    s.on('token:moved', onMoved);
    s.on('roll', onRoll);
    s.on('table:deleted', onDeleted);
    s.on('rolls:cleared', onCleared);
    s.on('table:membership', load);
    return () => {
      s.off('character:updated', onFicha);
      clearTimeout(espera);
      s.off('connect', join);
      s.off('table:changed', load);
      s.off('token:moved', onMoved);
      s.off('roll', onRoll);
      s.off('table:deleted', onDeleted);
      s.off('rolls:cleared', onCleared);
      s.off('table:membership', load);
    };
  }, [isMember, tableId, load, nav]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [rolls, aba]);

  if (error) return <div className="error">{error} <Link to="/">Voltar</Link></div>;
  if (!t) return <div className="loading">Carregando mesa…</div>;

  const me = t.members.find((m) => m.user_id === user.id);
  const myCharId = me?.character_id;
  const myCharName = myChars.find((c) => c.id === myCharId)?.name;

  if (!isMember) return <JoinScreen t={t} myChars={myChars} reload={load} />;

  const canMove = (tok) => t.is_master || tok.owner_id === user.id;
  function moveToken(tid, x, y, final) {
    getSocket().emit('token:move', { id: tid, x, y });
    if (final) setT((old) => ({ ...old, tokens: old.tokens.map((k) => (k.id === tid ? { ...k, x: Math.round(x), y: Math.round(y) } : k)) }));
  }

  function roll(label, expr, secret = false) {
    return new Promise((resolve) => {
      getSocket().emit('roll', { tableId, label, expr, who: t.is_master ? 'Mestre' : myCharName || user.username, secret }, (r) => {
        if (r?.error) setError(r.error);
        else if (r && aba !== 'rolagens') {
          setUltima({ label, ...r });
          clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setUltima(null), 5000);
        }
        resolve(r);
      });
    });
  }

  const selectedToken = t.tokens.find((k) => k.id === selected);
  const abas = [
    ['rolagens', 'Rolagens'],
    ['ficha', 'Ficha'],
    ['tokens', 'Tokens'],
    ['jogadores', 'Jogadores'],
    ...(t.is_master ? [['mestre', 'Mestre' + (t.members.some((m) => m.status === 'pending') ? ' •' : '')]] : []),
  ];

  return (
    <div className="table-page">
      <div className="table-head">
        <Link to="/" className="btn ghost small">←</Link>
        <h2>{t.name}</h2>
        <span className={'badge ' + t.mode}>{t.mode}</span>
        <span className="muted small">mestre {t.master_name}</span>
      </div>
      <div className="table-layout">
        <div className="table-map">
          <MapBoard
            mapPath={t.map_path}
            gridSize={t.grid_size}
            showGrid={!!t.show_grid}
            tokens={t.tokens}
            canMove={canMove}
            onMove={moveToken}
            selectedId={selected}
            onSelect={setSelected}
            snap={snap}
          />
          {selectedToken && canMove(selectedToken) && (
            <TokenEditor tok={selectedToken} onClose={() => setSelected(null)} />
          )}
        </div>
        <aside className="table-side">
          <div className="tabs" role="tablist">
            {abas.map(([k, n]) => (
              <button key={k} className={aba === k ? 'tab active' : 'tab'} onClick={() => setAba(k)}>{n}</button>
            ))}
          </div>

          {aba === 'rolagens' && (
            <div className="side-panel">
              {t.is_master && rolls.length > 0 && (
                <div className="roll-tools">
                  {limpando ? (
                    <>
                      <span className="small">Apagar todas as rolagens da mesa?</span>
                      <button className="btn small danger" onClick={limparRolagens}>Sim, limpar</button>
                      <button className="btn ghost small" onClick={() => setLimpando(false)}>Cancelar</button>
                    </>
                  ) : (
                    <button className="btn ghost small" onClick={() => setLimpando(true)}>Limpar rolagens</button>
                  )}
                </div>
              )}
              <div className="roll-log" ref={logRef}>
                {rolls.length === 0 && <p className="muted small">Nenhuma rolagem ainda.</p>}
                {rolls.map((r) => (
                  <div key={r.id} className={'roll-item' + (r.secret ? ' secret' : '')}>
                    <span className="roll-who">{r.who}{r.secret ? ' (secreta)' : ''}</span>
                    <span className="roll-label">{r.label}</span>
                    <span className="roll-total">{r.total}</span>
                    <span className="roll-detail">{r.detail}</span>
                  </div>
                ))}
              </div>
              <DiceBox onRoll={roll} isMaster={t.is_master} />
            </div>
          )}

          {aba === 'ficha' && (
            <div className="side-panel scroll">
              {t.is_master ? (
                <div className="field-row">
                  <select value={fichaAberta || ''} onChange={(e) => setFichaAberta(Number(e.target.value) || null)}>
                    <option value="">Escolha uma ficha…</option>
                    <optgroup label="Jogadores">
                      {t.members.filter((m) => m.status === 'member' && m.character_id).map((m) => (
                        <option key={m.user_id} value={m.character_id}>{m.character_name} ({m.username})</option>
                      ))}
                    </optgroup>
                    <optgroup label="Minhas fichas (NPCs)">
                      {myChars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </optgroup>
                  </select>
                </div>
              ) : !myCharId ? (
                <ChooseCharacter tableId={tableId} myChars={myChars} reload={load} />
              ) : null}
              {(t.is_master ? fichaAberta : myCharId) && (
                <SheetEditor key={t.is_master ? fichaAberta : myCharId} charId={t.is_master ? fichaAberta : myCharId} onRoll={roll} compact />
              )}
              {!t.is_master && myCharId && (
                <details className="small"><summary>Trocar personagem nesta mesa</summary><ChooseCharacter tableId={tableId} myChars={myChars} reload={load} current={myCharId} /></details>
              )}
            </div>
          )}

          {aba === 'tokens' && (
            <TokensPanel t={t} user={user} myChars={myChars} myCharId={myCharId} snap={snap} setSnap={setSnap} onSelect={setSelected} canMove={canMove} />
          )}

          {aba === 'jogadores' && (
            <div className="side-panel scroll">
              <div className="member">
                <span className={'dot' + (t.master_online ? ' on' : '')} />
                <strong>{t.master_name}</strong> <span className="badge">mestre</span>
              </div>
              {t.members.filter((m) => m.status === 'member').map((m) => (
                <div key={m.user_id} className="member">
                  <span className={'dot' + (m.online ? ' on' : '')} />
                  {m.resumo?.retrato && <img className="avatar tiny-av" src={m.resumo.retrato} alt="" />}
                  <div>
                    <strong>{m.character_name || 'sem personagem'}</strong> <span className="muted small">{m.username}</span>
                    {m.resumo && (
                      <div className="tiny muted">
                        Nv {m.resumo.nivel} · PV {m.resumo.pvAtual ?? '—'} · PE {m.resumo.peAtual ?? '—'}
                      </div>
                    )}
                  </div>
                  {t.is_master && m.character_id && (
                    <button className="btn tiny-btn" onClick={() => { setFichaAberta(m.character_id); setAba('ficha'); }}>Ficha</button>
                  )}
                </div>
              ))}
              {me && !t.is_master && (
                <button className="btn ghost small danger" onClick={async () => { await api(`/tables/${tableId}/leave`, { method: 'POST' }); nav('/'); }}>
                  Sair da mesa
                </button>
              )}
            </div>
          )}

          {aba === 'mestre' && t.is_master && <MasterPanel t={t} reload={load} />}
        </aside>
      </div>
      {ultima && (
        <div className="roll-toast" aria-live="polite" onClick={() => setUltima(null)}>
          <div className="roll-item fresh">
            <span className="roll-label">{ultima.label}</span>
            <span className="roll-total">{ultima.total}</span>
            <span className="roll-detail">{ultima.detail}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function JoinScreen({ t, myChars, reload }) {
  const [cid, setCid] = useState(myChars[0]?.id || '');
  const [err, setErr] = useState('');
  useEffect(() => { if (!cid && myChars[0]) setCid(myChars[0].id); }, [myChars, cid]);
  async function join() {
    try {
      await api(`/tables/${t.id}/join`, { method: 'POST', body: { characterId: cid || null } });
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <div className="card stack narrow-card">
      <h2>{t.name}</h2>
      <p>
        <span className={'badge ' + t.mode}>{t.mode}</span> mestre {t.master_name}
      </p>
      {t.description && <p>{t.description}</p>}
      {t.my_status === 'pending' ? (
        <p className="badge warn">Pedido enviado. Aguardando o mestre aprovar.</p>
      ) : (
        <>
          {myChars.length > 0 ? (
            <label>
              Entrar com
              <select value={cid} onChange={(e) => setCid(Number(e.target.value))}>
                {myChars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          ) : (
            <p className="muted small">Você ainda não tem personagem. Pode entrar e escolher depois.</p>
          )}
          <button className="btn primary" onClick={join}>
            {t.my_status === 'invited' ? 'Aceitar convite' : t.mode === 'livre' ? 'Entrar na mesa' : 'Pedir para entrar'}
          </button>
        </>
      )}
      {err && <div className="error">{err}</div>}
      <Link to="/" className="btn ghost">Voltar</Link>
    </div>
  );
}

function ChooseCharacter({ tableId, myChars, reload, current }) {
  if (myChars.length === 0) return <p className="muted small">Crie uma ficha na página inicial para usá-la aqui.</p>;
  return (
    <div className="field-row">
      <select
        defaultValue={current || ''}
        onChange={async (e) => {
          await api(`/tables/${tableId}/character`, { method: 'POST', body: { characterId: Number(e.target.value) || null } });
          reload();
        }}
      >
        <option value="">Escolha seu personagem…</option>
        {myChars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </div>
  );
}

function DiceBox({ onRoll, isMaster }) {
  const [expr, setExpr] = useState('');
  const [secret, setSecret] = useState(false);
  return (
    <div className="dice-box">
      <div className="quick-dice">
        {[4, 6, 8, 10, 12, 15, 20, 100].map((n) => (
          <button key={n} className="btn small" onClick={() => onRoll('d' + n, '1d' + n, secret)}>d{n}</button>
        ))}
      </div>
      <form
        className="field-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (expr.trim()) onRoll(expr.trim(), expr.trim(), secret);
          setExpr('');
        }}
      >
        <input placeholder="ex: 2d6+3 ou 2d20kh1+5" value={expr} onChange={(e) => setExpr(e.target.value)} aria-label="Expressão de dados" />
        <button className="btn primary small">Rolar</button>
      </form>
      <label className="check small">
        <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> {isMaster ? 'Rolagem secreta (só você vê)' : 'Rolagem secreta (só você e o mestre veem)'}
      </label>
    </div>
  );
}

function TokensPanel({ t, user, myChars, myCharId, snap, setSnap, onSelect, canMove }) {
  const myChar = myChars.find((c) => c.id === myCharId);
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#c0392b');
  const [file, setFile] = useState(null);
  const [size, setSize] = useState(1);
  const [err, setErr] = useState('');

  async function add(fromChar) {
    setErr('');
    const form = new FormData();
    if (fromChar) {
      form.append('label', myChar.name);
      form.append('characterId', myChar.id);
      if (myChar.data.retrato) form.append('imagePath', myChar.data.retrato);
      form.append('color', color);
    } else {
      form.append('label', label || 'Token');
      form.append('color', color);
      form.append('size', size);
      if (file) form.append('image', await reduzImagem(file, 256));
    }
    try {
      await api(`/tables/${t.id}/tokens`, { method: 'POST', form });
      setLabel('');
      setFile(null);
    } catch (e) {
      setErr(e.message);
    }
  }

  const meus = t.tokens.filter(canMove);
  return (
    <div className="side-panel scroll stack">
      <label className="check small">
        <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Encaixar tokens na grade
      </label>
      {myChar && !t.tokens.some((k) => k.character_id === myChar.id && k.owner_id === user.id) && (
        <button className="btn primary" onClick={() => add(true)}>Colocar {myChar.name} no mapa</button>
      )}
      <details open={t.is_master}>
        <summary>{t.is_master ? 'Novo token (NPC, monstro…)' : 'Token personalizado'}</summary>
        <div className="stack">
          <input placeholder="Nome do token" value={label} onChange={(e) => setLabel(e.target.value)} />
          <div className="field-row">
            <label>Cor <input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
            <label className="narrow">Tamanho <input type="number" min={0.5} max={6} step={0.5} value={size} onChange={(e) => setSize(e.target.value)} /></label>
          </div>
          <label>Imagem (opcional) <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
          <button className="btn" onClick={() => add(false)}>Adicionar token</button>
        </div>
      </details>
      {err && <div className="error">{err}</div>}
      <h4>{t.is_master ? 'Tokens no mapa' : 'Meus tokens'}</h4>
      {meus.length === 0 && <p className="muted small">Nenhum.</p>}
      {meus.map((k) => (
        <button key={k.id} className="token-row" onClick={() => onSelect(k.id)}>
          <span className="token-dot" style={{ background: k.image_path ? `url(${k.image_path}) center/cover` : k.color }} />
          {k.label}
        </button>
      ))}
      <p className="tiny muted">Toque num token para editar. Arraste para mover. No mapa, arraste o fundo para navegar e use dois dedos (ou a roda do mouse) para zoom.</p>
    </div>
  );
}

function TokenEditor({ tok, onClose }) {
  const [label, setLabel] = useState(tok.label);
  useEffect(() => setLabel(tok.label), [tok.id, tok.label]);
  const patch = (body) => api('/tokens/' + tok.id, { method: 'PATCH', body });
  return (
    <div className="token-editor card">
      <input value={label} onChange={(e) => setLabel(e.target.value)} onBlur={() => label !== tok.label && patch({ label })} aria-label="Nome do token" />
      <input type="color" value={tok.color} onChange={(e) => patch({ color: e.target.value })} aria-label="Cor" />
      <button className="btn small" onClick={() => patch({ size: Math.max(0.5, tok.size - 0.5) })} aria-label="Diminuir">−</button>
      <span className="small">{tok.size}×</span>
      <button className="btn small" onClick={() => patch({ size: Math.min(6, tok.size + 0.5) })} aria-label="Aumentar">+</button>
      <button className="btn small danger" onClick={async () => { await api('/tokens/' + tok.id, { method: 'DELETE' }); onClose(); }}>Remover</button>
      <button className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
    </div>
  );
}

function MasterPanel({ t, reload }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [msg, setMsg] = useState('');
  const [grid, setGrid] = useState(t.grid_size);

  useEffect(() => setGrid(t.grid_size), [t.grid_size]);
  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    const h = setTimeout(() => api('/characters/search?q=' + encodeURIComponent(q.trim())).then(setResults).catch(() => {}), 250);
    return () => clearTimeout(h);
  }, [q]);

  const patch = (body) => api('/tables/' + t.id, { method: 'PATCH', body }).then(reload);
  async function invite(c) {
    try {
      const r = await api(`/tables/${t.id}/invite`, { method: 'POST', body: { characterId: c.id } });
      setMsg(r.status === 'member' ? `${c.name} entrou na mesa.` : `Convite enviado para ${c.name} (${c.username}).`);
      setQ('');
    } catch (e) {
      setMsg(e.message);
    }
  }
  async function act(uid, action) {
    await api(`/tables/${t.id}/members/${uid}/${action}`, { method: 'POST' });
    reload();
  }
  async function uploadMap(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const form = new FormData();
    form.append('image', await reduzImagem(f, 2400, 0.9));
    try {
      await api(`/tables/${t.id}/map`, { method: 'POST', form });
      setMsg('Mapa atualizado.');
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function limpar(mapa, tokens) {
    const oque = mapa && tokens ? 'o mapa e todos os tokens' : mapa ? 'o mapa' : 'todos os tokens';
    if (!window.confirm(`Retirar ${oque} da mesa? Todos os jogadores verão a mudança na hora.`)) return;
    try {
      await api(`/tables/${t.id}/clear`, { method: 'POST', body: { mapa, tokens } });
      setMsg(mapa && tokens ? 'Mesa limpa.' : mapa ? 'Mapa retirado.' : 'Tokens retirados.');
    } catch (err) {
      setMsg(err.message);
    }
  }

  const pendentes = t.members.filter((m) => m.status === 'pending');
  const convidados = t.members.filter((m) => m.status === 'invited');

  return (
    <div className="side-panel scroll stack">
      {msg && <div className="info">{msg}</div>}
      {pendentes.length > 0 && (
        <div className="card highlight">
          <h4>Pedidos de entrada</h4>
          {pendentes.map((m) => (
            <div key={m.user_id} className="member">
              <div><strong>{m.character_name || '—'}</strong> <span className="muted small">{m.username}</span></div>
              <button className="btn primary tiny-btn" onClick={() => act(m.user_id, 'approve')}>Aceitar</button>
              <button className="btn ghost tiny-btn" onClick={() => act(m.user_id, 'remove')}>Recusar</button>
            </div>
          ))}
        </div>
      )}

      <h4>Convidar pelo nome do personagem</h4>
      <input placeholder="Digite o nome do personagem" value={q} onChange={(e) => setQ(e.target.value)} />
      {results.map((c) => (
        <div key={c.id} className="member">
          <span className={'dot' + (c.online ? ' on' : '')} title={c.online ? 'online' : 'offline'} />
          <div><strong>{c.name}</strong> <span className="muted small">{c.username}</span></div>
          <button className="btn tiny-btn" onClick={() => invite(c)}>Convidar</button>
        </div>
      ))}
      {convidados.length > 0 && (
        <div className="small muted">
          Convites pendentes: {convidados.map((m) => m.character_name || m.username).join(', ')}
        </div>
      )}

      <h4>Jogadores</h4>
      {t.members.filter((m) => m.status === 'member').map((m) => (
        <div key={m.user_id} className="member">
          <div><strong>{m.character_name || '—'}</strong> <span className="muted small">{m.username}</span></div>
          <button className="btn ghost tiny-btn danger" onClick={() => act(m.user_id, 'remove')}>Remover</button>
        </div>
      ))}

      <h4>Mapa</h4>
      <label className="btn">
        Enviar imagem do mapa
        <input type="file" accept="image/*" onChange={uploadMap} hidden />
      </label>
      <div className="field-row">
        <button className="btn ghost small danger" disabled={!t.map_path} onClick={() => limpar(true, false)}>Retirar mapa</button>
        <button className="btn ghost small danger" disabled={!t.tokens.length} onClick={() => limpar(false, true)}>Retirar tokens</button>
        <button className="btn ghost small danger" disabled={!t.map_path && !t.tokens.length} onClick={() => limpar(true, true)}>Limpar tudo</button>
      </div>
      <div className="field-row">
        <label className="check"><input type="checkbox" checked={!!t.show_grid} onChange={(e) => patch({ show_grid: e.target.checked })} /> Mostrar grade</label>
        <label className="narrow">
          Quadrado (px)
          <input type="number" min={10} max={400} value={grid} onChange={(e) => setGrid(e.target.value)} onBlur={() => patch({ grid_size: Number(grid) })} />
        </label>
      </div>

      <h4>Mesa</h4>
      <div className="radio-row">
        <label className="radio"><input type="radio" checked={t.mode === 'livre'} onChange={() => patch({ mode: 'livre' })} /> Livre</label>
        <label className="radio"><input type="radio" checked={t.mode === 'fechada'} onChange={() => patch({ mode: 'fechada' })} /> Fechada</label>
      </div>
      <button
        className="btn ghost danger"
        onClick={async () => {
          if (!window.confirm('Apagar a mesa, o mapa e os tokens?')) return;
          await api('/tables/' + t.id, { method: 'DELETE' });
          nav('/');
        }}
      >
        Apagar mesa
      </button>
    </div>
  );
}
