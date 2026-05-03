'use client';
import { useRef } from 'react';
import { renderDepthChart } from './renderer';
import { useAnimationFrame } from '@/hooks/useThrottle';
import type { OrderBookState } from '@/types/market';

interface Props {
  symbol:   string;
  getState: (symbol: string) => OrderBookState;
}

export default function DepthChart({ symbol, getState }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useAnimationFrame(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr  = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w    = rect.width;
    const h    = rect.height;

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
    }

    renderDepthChart(ctx, w, h, getState(symbol), symbol);
  });

  return (
    <div className="panel flex flex-col" style={{ height: '100%' }}>
      <div className="panel-header">
        <span className="panel-title">MARKET DEPTH</span>
        <span style={{ fontFamily: 'var(--font-label)', fontSize: 10, color: 'var(--color-text-dim)' }}>
          CUM. BID / ASK
        </span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ flex: 1, display: 'block', width: '100%' }}
      />
    </div>
  );
}
