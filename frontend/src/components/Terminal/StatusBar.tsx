'use client';
import { useState, useEffect } from 'react';
import type { EngineMetrics } from '@/types/market';
import { formatOps, formatLatency } from '@/lib/utils';

interface Props {
  metrics:   EngineMetrics;
  connected: boolean;
}

export default function StatusBar({ metrics, connected }: Props) {
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const hh  = now.getHours().toString().padStart(2, '0');
      const mm  = now.getMinutes().toString().padStart(2, '0');
      const ss  = now.getSeconds().toString().padStart(2, '0');
      setClock(`${hh}:${mm}:${ss} UTC+${-now.getTimezoneOffset() / 60}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const item = (label: string, value: string) => (
    <span key={label} style={{ display: 'flex', gap: 5 }}>
      <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, color: 'var(--color-text-dim)', letterSpacing: '0.15em' }}>
        {label}
      </span>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-secondary)' }}>
        {value}
      </span>
    </span>
  );

  return (
    <footer style={{
      height: 28,
      background: 'var(--color-obsidian)',
      borderTop: '1px solid var(--color-border)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      gap: 20,
      flexShrink: 0,
    }}>
      <span style={{
        fontFamily: 'var(--font-label)',
        fontSize: 9,
        letterSpacing: '0.2em',
        color: connected ? 'rgba(46,204,113,0.7)' : 'rgba(231,76,60,0.7)',
      }}>
        {connected ? '● CONNECTED' : '○ RECONNECTING'}
      </span>

      <div style={{ width: 1, height: 14, background: 'var(--color-border)' }} />

      {item('OPS', formatOps(metrics.ordersPerSec))}
      {item('TRADES', metrics.totalTrades.toLocaleString())}
      {item('LAT', formatLatency(metrics.latencyMs))}

      <div style={{ flex: 1 }} />

      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-dim)' }}>
        {clock}
      </span>

      <span style={{ fontFamily: 'var(--font-label)', fontSize: 9, color: 'var(--color-text-dim)', letterSpacing: '0.15em' }}>
        PROJECT TARTARUS · C++ ENGINE
      </span>
    </footer>
  );
}
