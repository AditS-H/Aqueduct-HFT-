'use client';
import { useState, useCallback } from 'react';
import { SYMBOLS } from '@/lib/constants';
import type { OrderEntryParams } from '@/types/market';

interface Props {
  symbol:   string;
  onSubmit: (params: OrderEntryParams) => Promise<void>;
}

export default function OrderEntry({ symbol, onSubmit }: Props) {
  const [side,     setSide]    = useState<'buy' | 'sell'>('buy');
  const [type,     setType]    = useState<'limit' | 'market'>('limit');
  const [price,    setPrice]   = useState('');
  const [quantity, setQty]     = useState('');
  const [status,   setStatus]  = useState<'idle' | 'sending' | 'ok' | 'err'>('idle');
  const [errMsg,   setErrMsg]  = useState('');

  const handleSubmit = useCallback(async () => {
    const qty = parseFloat(quantity);
    if (!qty || qty <= 0) { setErrMsg('Invalid quantity'); setStatus('err'); return; }
    const priceCents = type === 'limit' ? Math.round(parseFloat(price) * 100) : undefined;
    if (type === 'limit' && (!priceCents || priceCents <= 0)) {
      setErrMsg('Invalid price'); setStatus('err'); return;
    }

    setStatus('sending');
    try {
      await onSubmit({ symbol, side, type, price: priceCents, quantity: qty });
      setStatus('ok');
      setTimeout(() => setStatus('idle'), 2000);
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : 'Error');
      setStatus('err');
      setTimeout(() => setStatus('idle'), 3000);
    }
  }, [symbol, side, type, price, quantity, onSubmit]);

  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'var(--color-obsidian)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-mono)',
    fontSize: 12,
    padding: '6px 8px',
    outline: 'none',
  };

  const btnBase: React.CSSProperties = {
    flex: 1,
    padding: '8px 0',
    fontFamily: 'var(--font-label)',
    fontSize: 13,
    letterSpacing: '0.1em',
    border: 'none',
    cursor: 'pointer',
    transition: 'opacity 0.1s',
  };

  return (
    <div className="panel flex flex-col" style={{ height: '100%' }}>
      <div className="panel-header">
        <span className="panel-title">ORDER ENTRY</span>
        <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--color-text-dim)' }}>
          {symbol}
        </span>
      </div>

      <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>

        {/* Side toggle */}
        <div style={{ display: 'flex', gap: 4 }}>
          {(['buy', 'sell'] as const).map(s => (
            <button
              key={s}
              onClick={() => setSide(s)}
              style={{
                ...btnBase,
                background: side === s
                  ? (s === 'buy' ? 'var(--color-bid-mid)' : 'var(--color-ask-mid)')
                  : 'var(--color-obsidian)',
                color: side === s
                  ? (s === 'buy' ? 'var(--color-bid-bright)' : 'var(--color-ask-bright)')
                  : 'var(--color-text-dim)',
                border: `1px solid ${side === s
                  ? (s === 'buy' ? 'var(--color-bid)' : 'var(--color-ask)')
                  : 'var(--color-border)'}`,
              }}
            >
              {s.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Order type */}
        <div style={{ display: 'flex', gap: 4 }}>
          {(['limit', 'market'] as const).map(t => (
            <button
              key={t}
              onClick={() => setType(t)}
              style={{
                ...btnBase,
                background: type === t ? 'var(--color-gold-faint)' : 'var(--color-obsidian)',
                color: type === t ? 'var(--color-gold)' : 'var(--color-text-dim)',
                border: `1px solid ${type === t ? 'var(--color-gold-dim)' : 'var(--color-border)'}`,
                fontSize: 11,
              }}
            >
              {t.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Price (limit only) */}
        {type === 'limit' && (
          <div>
            <div style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--color-text-dim)', marginBottom: 4, letterSpacing: '0.1em' }}>
              PRICE (USD)
            </div>
            <input
              type="number"
              value={price}
              onChange={e => setPrice(e.target.value)}
              placeholder="0.00"
              step="0.01"
              style={inputStyle}
            />
          </div>
        )}

        {/* Quantity */}
        <div>
          <div style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--color-text-dim)', marginBottom: 4, letterSpacing: '0.1em' }}>
            QUANTITY
          </div>
          <input
            type="number"
            value={quantity}
            onChange={e => setQty(e.target.value)}
            placeholder="0"
            step="1"
            style={inputStyle}
          />
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={status === 'sending'}
          style={{
            ...btnBase,
            flex: 'none',
            background: status === 'ok'
              ? 'var(--color-bid-mid)'
              : status === 'err'
                ? 'var(--color-ask-mid)'
                : side === 'buy'
                  ? 'var(--color-bid)'
                  : 'var(--color-ask)',
            color: '#fff',
            opacity: status === 'sending' ? 0.6 : 1,
          }}
        >
          {status === 'sending' ? 'SENDING…' :
           status === 'ok'      ? 'ACCEPTED ✓' :
           status === 'err'     ? `ERROR: ${errMsg}` :
           `SUBMIT ${side.toUpperCase()} ${type.toUpperCase()}`}
        </button>

      </div>
    </div>
  );
}
