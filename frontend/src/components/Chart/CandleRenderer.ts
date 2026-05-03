// ─────────────────────────────────────────────────────────────
//  TARTARUS — Candlestick Renderer
//  Renders OHLCV data onto a Canvas 2D context.
// ─────────────────────────────────────────────────────────────

import type { Candle } from '@/types/market';
import { formatPrice } from '@/lib/utils';

const FONT_MONO  = '11px "JetBrains Mono", monospace';
const FONT_LABEL = '10px "Cormorant Garamond", serif';
const PAD_L = 64, PAD_R = 12, PAD_T = 24, PAD_B = 28;

export function renderCandleChart(
  ctx:    CanvasRenderingContext2D,
  width:  number,
  height: number,
  candles: Candle[],
  symbol: string,
) {
  ctx.clearRect(0, 0, width, height);
  if (candles.length < 2) {
    ctx.font      = FONT_LABEL;
    ctx.fillStyle = '#4a4840';
    ctx.textAlign = 'center';
    ctx.fillText('Waiting for data…', width / 2, height / 2);
    return;
  }

  const chartW = width  - PAD_L - PAD_R;
  const chartH = height - PAD_T - PAD_B;

  // ── Price range ───────────────────────────────────────────
  let minPrice = Infinity, maxPrice = -Infinity;
  for (const c of candles) {
    if (c.low  < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
  }
  const pRange = maxPrice - minPrice || 1;
  const padP   = pRange * 0.05;
  const lo     = minPrice - padP;
  const hi     = maxPrice + padP;

  function priceToY(p: number) {
    return PAD_T + chartH * (1 - (p - lo) / (hi - lo));
  }
  function idxToX(i: number) {
    return PAD_L + (i / (candles.length - 1)) * chartW;
  }

  // ── Grid lines ────────────────────────────────────────────
  ctx.strokeStyle = '#1a1a2e';
  ctx.lineWidth   = 1;
  const gridLines = 5;
  for (let i = 0; i <= gridLines; i++) {
    const p = lo + (i / gridLines) * (hi - lo);
    const y = priceToY(p);
    ctx.beginPath();
    ctx.moveTo(PAD_L, y);
    ctx.lineTo(PAD_L + chartW, y);
    ctx.stroke();

    ctx.font      = FONT_MONO;
    ctx.fillStyle = '#4a4840';
    ctx.textAlign = 'right';
    ctx.fillText(formatPrice(p, symbol), PAD_L - 4, y + 4);
  }

  // ── Candle width ──────────────────────────────────────────
  const candleW = Math.max(2, Math.min(10, chartW / candles.length - 1));

  // ── Draw candles ──────────────────────────────────────────
  for (let i = 0; i < candles.length; i++) {
    const c     = candles[i];
    const x     = idxToX(i);
    const isUp  = c.close >= c.open;
    const color = isUp ? '#27ae60' : '#e74c3c';

    const yOpen  = priceToY(c.open);
    const yClose = priceToY(c.close);
    const yHigh  = priceToY(c.high);
    const yLow   = priceToY(c.low);

    // Wick
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(x, yHigh);
    ctx.lineTo(x, yLow);
    ctx.stroke();

    // Body
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH   = Math.max(1, Math.abs(yClose - yOpen));
    ctx.fillStyle = color;
    ctx.fillRect(x - candleW / 2, bodyTop, candleW, bodyH);
  }

  // ── Last price label ──────────────────────────────────────
  const last    = candles[candles.length - 1];
  const lastY   = priceToY(last.close);
  const isUp    = last.close >= last.open;

  ctx.strokeStyle = isUp ? '#27ae60' : '#e74c3c';
  ctx.lineWidth   = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(PAD_L, lastY);
  ctx.lineTo(PAD_L + chartW, lastY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = isUp ? '#27ae60' : '#e74c3c';
  ctx.font      = FONT_MONO;
  ctx.textAlign = 'right';
  ctx.fillText(formatPrice(last.close, symbol), PAD_L - 4, lastY + 4);
}
