/**
 * Futuristic SVG interactive Data-Lineage Graph reflecting the handwritten architecture:
 * User -> Main Gateway -> Main DB -> Log Gateway -> Log DB -> Runtime Copies -> Provider DB
 */
export function LineageGraph({ graph }) {
  if (!graph?.nodes?.length) return null;
  const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));

  const layout = [
    { id: 'user', x: 75, y: 120, color: '#22D3EE', sub: 'Subject Key' },
    { id: 'main_gw', x: 245, y: 120, color: '#818CF8', sub: 'Auth + Consent' },
    { id: 'main_db', x: 430, y: 70, color: '#38BDF8', sub: 'Primary DB' },
    { id: 'log_gw', x: 430, y: 185, color: '#A78BFA', sub: 'Log Gateway' },
    { id: 'log_db', x: 645, y: 70, color: '#10B981', sub: 'Logs & Audit DB' },
    { id: 'files', x: 645, y: 185, color: '#14B8A6', sub: 'JSON / Logs' },
    { id: 'provider_db', x: 840, y: 125, color: '#F59E0B', sub: 'Isolated Token DB' },
  ];

  const pos = Object.fromEntries(layout.map((p) => [p.id, p]));
  const edges = [
    { from: 'user', to: 'main_gw', color: '#22D3EE', label: 'JWT' },
    { from: 'main_gw', to: 'main_db', color: '#818CF8', label: 'Orders / PII' },
    { from: 'main_gw', to: 'log_gw', color: '#A78BFA', label: 'Events' },
    { from: 'main_db', to: 'log_db', color: '#10B981', label: 'Sync / Audit' },
    { from: 'log_gw', to: 'log_db', color: '#10B981', label: '' },
    { from: 'log_db', to: 'files', color: '#14B8A6', label: 'Copies' },
    { from: 'log_gw', to: 'provider_db', color: '#F59E0B', label: 'Token Only' },
  ];

  return (
    <div className="relative overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
      <svg viewBox="0 0 925 250" className="h-[250px] w-full min-w-[760px]">
        <defs>
          <filter id="glowNode" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.08" />
          </filter>
        </defs>

        {edges.map((e, i) => {
          const a = pos[e.from];
          const b = pos[e.to];
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.color} strokeOpacity="0.28" strokeWidth="2.5" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.color} strokeWidth="2" className="animate-flow-dash" />
              {e.label && (
                <text x={mx} y={my - 8} textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace" fontWeight="600">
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
                x="-66"
                y="-30"
                width="132"
                height="60"
                rx="14"
                fill="#FFFFFF"
                stroke={l.color}
                strokeWidth="2"
                filter="url(#glowNode)"
              />
              <text x="0" y="-8" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">
                {node.label.length > 18 ? `${node.label.slice(0, 17)}…` : node.label}
              </text>
              <text x="0" y="7" textAnchor="middle" fill="#64748B" fontSize="9.5">
                {l.sub}
              </text>
              <rect x="-24" y="13" width="48" height="14" rx="7" fill={l.color} fillOpacity="0.16" />
              <text x="0" y="23" textAnchor="middle" fill="#0F172A" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                {node.count} rec
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
