'use client';
import { useRef, useEffect, useCallback } from 'react';
import { renderOrderBook } from './renderer';
import { useAnimationFrame } from '@/hooks/useThrottle';
import type { OrderBookState } from '@/types/market';

interface Props {
  symbol:   string;
  getState: (symbol: string) => OrderBookState;
}

export default function OrderBook({ symbol, getState }: Props) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const stateRef   = useRef<OrderBookState | null>(null);

  // Pull fresh state every frame
  useAnimationFrame(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr   = window.devicePixelRatio || 1;
    const rect  = canvas.getBoundingClientRect();
    const w     = rect.width;
    const h     = rect.height;

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
    }

    const state = getState(symbol);
    renderOrderBook(ctx, w, h, state, symbol);
  });

  return (
    <div className="panel flex flex-col" style={{ height: '100%' }}>
      <div className="panel-header">
        <span className="panel-title">ORDER BOOK</span>
        <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--color-text-dim)' }}>
          {symbol}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ flex: 1, display: 'block', width: '100%' }}
      />
    </div>
  );
}
