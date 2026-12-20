/**
 * Interactive SVG Data-Lineage Graph reflecting the dual-gateway architecture:
 * User -> Main Gateway -> Main DB -> Log Gateway -> Log DB -> Runtime Copies -> Provider DB
 */
export function LineageGraph({ graph }) {
  if (!graph?.nodes?.length) return null;
  const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));

  const layout = [
    { id: 'user', x: 75, y: 120, color: '#0284C7', bg: '#F0F9FF', sub: 'Subject Key' },
    { id: 'main_gw', x: 245, y: 120, color: '#4F46E5', bg: '#EEF2FF', sub: 'Auth + Consent' },
    { id: 'main_db', x: 430, y: 68, color: '#0EA5E9', bg: '#F0F9FF', sub: 'Primary DB' },
    { id: 'log_gw', x: 430, y: 185, color: '#7C3AED', bg: '#F5F3FF', sub: 'Log Gateway' },
    { id: 'log_db', x: 645, y: 68, color: '#059669', bg: '#ECFDF5', sub: 'Logs & Audit DB' },
    { id: 'files', x: 645, y: 185, color: '#0D9488', bg: '#F0FDFA', sub: 'JSON / Logs' },
    { id: 'provider_db', x: 840, y: 125, color: '#D97706', bg: '#FFFBEB', sub: 'Isolated Token DB' },
  ];

  const pos = Object.fromEntries(layout.map((p) => [p.id, p]));
  const edges = [
    { from: 'user', to: 'main_gw', color: '#0284C7', label: 'JWT' },
    { from: 'main_gw', to: 'main_db', color: '#4F46E5', label: 'Orders / PII' },
    { from: 'main_gw', to: 'log_gw', color: '#7C3AED', label: 'Events' },
    { from: 'main_db', to: 'log_db', color: '#059669', label: 'Sync / Audit' },
    { from: 'log_gw', to: 'log_db', color: '#059669', label: '' },
    { from: 'log_db', to: 'files', color: '#0D9488', label: 'Copies' },
    { from: 'log_gw', to: 'provider_db', color: '#D97706', label: 'Token Only' },
  ];

  return (
    <div className="bento-dot-bg relative overflow-x-auto rounded-2xl border border-slate-200/80 p-5">
      <svg viewBox="0 0 925 250" className="h-[250px] w-full min-w-[760px]">
        <defs>
          <filter id="bentoNodeShadow" x="-25%" y="-25%" width="150%" height="160%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.06" />
          </filter>
        </defs>

        {edges.map((e, i) => {
          const a = pos[e.from];
          const b = pos[e.to];
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.color} strokeOpacity="0.2" strokeWidth="2.5" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.color} strokeWidth="2" className="animate-flow-dash" />
              {e.label && (
                <text x={mx} y={my - 9} textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="500">
                  {e.label}
                </text>
              )}
            </g>
          );
        })}

        {layout.map((l) => {
          const node = byId[l.id];
          if (!node) return null;
          return (
            <g key={l.id} transform={`translate(${l.x}, ${l.y})`}>
              <rect
                x="-68"
                y="-31"
                width="136"
                height="62"
                rx="16"
                fill="#FFFFFF"
                stroke="#E2E8F0"
                strokeWidth="1.2"
                filter="url(#bentoNodeShadow)"
              />
              <rect x="-68" y="-31" width="136" height="4" rx="2" fill={l.color} opacity="0.85" />
              <text x="0" y="-7" textAnchor="middle" fill="#0F172A" fontSize="11" fontFamily="Plus Jakarta Sans, Inter, sans-serif" fontWeight="700">
                {node.label.length > 18 ? `${node.label.slice(0, 17)}…` : node.label}
              </text>
              <text x="0" y="7" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="Inter, sans-serif">
                {l.sub}
              </text>
              <rect x="-25" y="13" width="50" height="14" rx="7" fill={l.bg} stroke={l.color} strokeOpacity="0.25" strokeWidth="0.75" />
              <text x="0" y="23" textAnchor="middle" fill={l.color} fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                {node.count} rec
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
