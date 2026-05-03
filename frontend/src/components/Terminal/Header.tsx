'use client';
import { SYMBOLS } from '@/lib/constants';
import type { TickerState } from '@/types/market';
import { formatPrice, centsToDisplay } from '@/lib/utils';

interface Props {
  symbol:       string;
  ticker:       TickerState | null;
  connected:    boolean;
  onSymbol:     (s: string) => void;
}

export default function Header({ symbol, ticker, connected, onSymbol }: Props) {
  const priceUp  = ticker ? ticker.price >= ticker.prevPrice : true;
  const changePct = ticker?.changePct ?? 0;

  return (
    <header style={{
      height: 48,
      background: 'var(--color-obsidian)',
      borderBottom: '1px solid var(--color-border-gold, #4a3800)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      gap: 24,
      flexShrink: 0,
    }}>

      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{
          fontFamily: 'var(--font-display)',
          fontSize: 18,
          fontWeight: 700,
          color: 'var(--color-gold)',
          letterSpacing: '0.05em',
        }}>
          TARTARUS
        </span>
        <span style={{
          fontFamily: 'var(--font-label)',
          fontSize: 9,
          color: 'var(--color-text-dim)',
          letterSpacing: '0.25em',
        }}>
          DARK POOL
        </span>
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 24, background: 'var(--color-border)' }} />

      {/* Symbol tabs */}
      <div style={{ display: 'flex', gap: 2 }}>
        {SYMBOLS.map(s => (
          <button
            key={s}
            onClick={() => onSymbol(s)}
            style={{
              padding: '4px 10px',
              background:   s === symbol ? 'rgba(200,150,12,0.12)' : 'transparent',
              border:       `1px solid ${s === symbol ? 'var(--color-gold-dim)' : 'transparent'}`,
              color:        s === symbol ? 'var(--color-gold)' : 'var(--color-text-dim)',
              fontFamily:   'var(--font-mono)',
              fontSize:     11,
              cursor:       'pointer',
              borderRadius: 2,
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Ticker strip */}
      {ticker && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 20,
            fontWeight: 600,
            color: priceUp ? '#2ecc71' : '#e74c3c',
          }}>
            {formatPrice(ticker.price, symbol)}
          </span>
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            color: changePct >= 0 ? '#27ae60' : '#c0392b',
          }}>
            {changePct >= 0 ? '+' : ''}{changePct.toFixed(3)}%
          </span>
          <span style={{ fontFamily: 'var(--font-label)', fontSize: 11, color: 'var(--color-text-dim)' }}>
            B: {formatPrice(ticker.bid, symbol)} · A: {formatPrice(ticker.ask, symbol)}
          </span>
        </div>
      )}

      {/* Connection dot */}
      <div style={{
        width: 7, height: 7,
        borderRadius: '50%',
        background: connected ? '#2ecc71' : '#e74c3c',
        boxShadow: connected ? '0 0 6px #2ecc71' : '0 0 6px #e74c3c',
      }} />
    </header>
  );
}
