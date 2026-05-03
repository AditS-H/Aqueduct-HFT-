'use client';
import type { EngineMetrics } from '@/types/market';
import { formatOps, formatLatency } from '@/lib/utils';

interface Props {
  metrics: EngineMetrics;
  connected: boolean;
}

export default function Metrics({ metrics, connected }: Props) {
  const row = (label: string, value: string) => (
    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 12px', borderBottom: '1px solid var(--color-border)' }}>
      <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--color-text-dim)' }}>
        {label}
      </span>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--color-text-primary)' }}>
        {value}
      </span>
    </div>
  );

  return (
    <div className="panel" style={{ height: '100%', overflow: 'hidden' }}>
      <div className="panel-header">
        <span className="panel-title">ENGINE METRICS</span>
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 9,
          padding: '2px 6px',
          borderRadius: 2,
          background: connected ? 'rgba(46,204,113,0.15)' : 'rgba(231,76,60,0.15)',
          color: connected ? '#2ecc71' : '#e74c3c',
          letterSpacing: '0.1em',
        }}>
          {connected ? '● LIVE' : '○ OFFLINE'}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {row('ORDERS/SEC',   formatOps(metrics.ordersPerSec))}
        {row('TOTAL TRADES', metrics.totalTrades.toLocaleString())}
        {row('WS LATENCY',   formatLatency(metrics.latencyMs))}
        {row('SESSION',      formatSessionAge(metrics.connectedAt))}
      </div>
    </div>
  );
}

function formatSessionAge(connectedAt: number): string {
  if (!connectedAt) return '--';
  const sec = Math.floor((Date.now() - connectedAt) / 1000);
  const h   = Math.floor(sec / 3600);
  const m   = Math.floor((sec % 3600) / 60);
  const s   = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
