import { useEffect, useRef, useState } from 'react';

/**
 * Mapa com tokens. Arrastar o fundo move a visão; pinça (dois dedos) ou roda do mouse dão zoom;
 * arrastar um token move o token (se você tiver permissão).
 */
export default function MapBoard({ mapPath, gridSize = 50, showGrid = true, tokens, canMove, onMove, selectedId, onSelect, snap }) {
  const viewRef = useRef(null);
  const [natural, setNatural] = useState({ w: 2000, h: 1400 });
  const [view, setView] = useState({ x: 0, y: 0, z: 0.5 });
  const viewState = useRef(view);
  viewState.current = view;
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const [drag, setDrag] = useState(null); // { id, x, y }
  const lastEmit = useRef(0);
  const fitted = useRef(false);

  // Tamanho do mapa = tamanho real da imagem
  useEffect(() => {
    fitted.current = false;
    if (!mapPath) {
      setNatural({ w: 2000, h: 1400 });
      return;
    }
    const img = new Image();
    img.onload = () => setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = mapPath;
  }, [mapPath]);

  function fit() {
    const el = viewRef.current;
    if (!el) return;
    const z = Math.min(el.clientWidth / natural.w, el.clientHeight / natural.h) * 0.98;
    setView({ z, x: (el.clientWidth - natural.w * z) / 2, y: (el.clientHeight - natural.h * z) / 2 });
  }

  useEffect(() => {
    if (!fitted.current) {
      fit();
      fitted.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural]);

  const toWorld = (cx, cy) => {
    const r = viewRef.current.getBoundingClientRect();
    const v = viewState.current;
    return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z };
  };

  function zoomAt(cx, cy, factor) {
    const r = viewRef.current.getBoundingClientRect();
    setView((v) => {
      const z = Math.max(0.05, Math.min(6, v.z * factor));
      const px = cx - r.left, py = cy - r.top;
      return { z, x: px - ((px - v.x) / v.z) * z, y: py - ((py - v.y) / v.z) * z };
    });
  }

  // Roda do mouse precisa de listener não-passivo para bloquear o scroll da página
  useEffect(() => {
    const el = viewRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  function onPointerDown(e) {
    viewRef.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const tokenEl = e.target.closest('[data-token]');
    if (pointers.current.size === 1 && tokenEl) {
      const tok = tokens.find((t) => t.id === Number(tokenEl.dataset.token));
      onSelect?.(tok?.id ?? null);
      if (tok && canMove(tok)) {
        const w = toWorld(e.clientX, e.clientY);
        gesture.current = { type: 'token', id: tok.id, dx: w.x - tok.x, dy: w.y - tok.y };
        setDrag({ id: tok.id, x: tok.x, y: tok.y });
        return;
      }
    }
    if (pointers.current.size === 1) {
      if (!tokenEl) onSelect?.(null);
      gesture.current = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setDrag(null);
      gesture.current = {
        type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), z: view.z,
        cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: view.x, vy: view.y,
      };
    }
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.type === 'token') {
      const w = toWorld(e.clientX, e.clientY);
      const x = w.x - g.dx, y = w.y - g.dy;
      setDrag({ id: g.id, x, y });
      const now = performance.now();
      if (now - lastEmit.current > 60) {
        lastEmit.current = now;
        onMove(g.id, x, y, false);
      }
    } else if (g.type === 'pan') {
      setView((v) => ({ ...v, x: g.vx + e.clientX - g.sx, y: g.vy + e.clientY - g.sy }));
    } else if (g.type === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const z = Math.max(0.05, Math.min(6, (g.z * dist) / g.dist));
      const r = viewRef.current.getBoundingClientRect();
      const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
      const wx = (g.cx - r.left - g.vx) / g.z, wy = (g.cy - r.top - g.vy) / g.z;
      setView({ z, x: cx - wx * z, y: cy - wy * z });
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g?.type === 'token' && drag) {
      let { x, y } = drag;
      if (snap) {
        const tok = tokens.find((t) => t.id === g.id);
        const half = ((tok?.size || 1) * gridSize) / 2;
        x = Math.round((x - half) / gridSize) * gridSize + half;
        y = Math.round((y - half) / gridSize) * gridSize + half;
      }
      onMove(g.id, x, y, true);
      setDrag(null);
    }
    gesture.current = null;
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      gesture.current = { type: 'pan', sx: p.x, sy: p.y, vx: viewState.current.x, vy: viewState.current.y };
    }
  }

  const gridStyle = showGrid
    ? {
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,.22) 2px, transparent 2px), linear-gradient(to bottom, rgba(255,255,255,.22) 2px, transparent 1px)',
        backgroundSize: `${gridSize}px ${gridSize}px`,
      }
    : {};

  return (
    <div className="map-wrap">
      <div
        ref={viewRef}
        className="map-view"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="map-world" style={{ width: natural.w, height: natural.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          {mapPath ? <img src={mapPath} alt="Mapa" draggable={false} className="map-img" /> : <div className="map-empty">Sem mapa. O mestre pode enviar uma imagem.</div>}
          <div className="map-grid" style={gridStyle} />
          {tokens.map((t) => {
            const pos = drag?.id === t.id ? drag : t;
            const size = (t.size || 1) * gridSize;
            return (
              <div
                key={t.id}
                data-token={t.id}
                className={'token' + (selectedId === t.id ? ' selected' : '') + (canMove(t) ? ' mine' : '')}
                style={{ left: pos.x - size / 2, top: pos.y - size / 2, width: size, height: size, borderColor: t.color, background: t.image_path ? `url(${t.image_path}) center/cover` : t.color }}
                title={t.label}
              >
                {!t.image_path && <span className="token-initial">{t.label.slice(0, 2)}</span>}
                <span className="token-label">{t.label}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="map-tools">
        <button className="btn small" onClick={() => zoomAt(viewRef.current.getBoundingClientRect().left + viewRef.current.clientWidth / 2, viewRef.current.getBoundingClientRect().top + viewRef.current.clientHeight / 2, 1.25)} aria-label="Aproximar">＋</button>
        <button className="btn small" onClick={() => zoomAt(viewRef.current.getBoundingClientRect().left + viewRef.current.clientWidth / 2, viewRef.current.getBoundingClientRect().top + viewRef.current.clientHeight / 2, 0.8)} aria-label="Afastar">－</button>
        <button className="btn small" onClick={fit}>Ajustar</button>
      </div>
    </div>
  );
}
