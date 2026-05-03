// ─────────────────────────────────────────────────────────────
//  TARTARUS — Depth Chart Renderer
//  Cumulative bid/ask area chart.
// ─────────────────────────────────────────────────────────────

import type { OrderBookState } from '@/types/market';
import { formatPrice } from '@/lib/utils';

const FONT_MONO = '10px "JetBrains Mono", monospace';
const PAD = 6;

export function renderDepthChart(
  ctx:    CanvasRenderingContext2D,
  width:  number,
  height: number,
  state:  OrderBookState,
  symbol: string,
) {
  ctx.clearRect(0, 0, width, height);

  const bids = [...state.bids].sort((a, b) => b.price - a.price);
  const asks = [...state.asks].sort((a, b) => a.price - b.price);

  if (bids.length === 0 && asks.length === 0) return;

  // Build cumulative arrays
  const cumBids: { price: number; cumQty: number }[] = [];
  const cumAsks: { price: number; cumQty: number }[] = [];
  let sum = 0;
  for (const b of bids) { sum += b.quantity; cumBids.push({ price: b.price, cumQty: sum }); }
  sum = 0;
  for (const a of asks) { sum += a.quantity; cumAsks.push({ price: a.price, cumQty: sum }); }

  if (!cumBids.length || !cumAsks.length) return;

  const minPrice = cumBids[cumBids.length - 1].price;
  const maxPrice = cumAsks[cumAsks.length - 1].price;
  const maxQty   = Math.max(cumBids[0]?.cumQty ?? 0, cumAsks[cumAsks.length - 1]?.cumQty ?? 0) || 1;
  const priceRange = maxPrice - minPrice || 1;

  function px(price: number) { return PAD + ((price - minPrice) / priceRange) * (width - 2 * PAD); }
  function py(qty: number)   { return height - PAD - (qty / maxQty) * (height - 2 * PAD); }
  const midX = px((cumBids[0].price + cumAsks[0].price) / 2);

  // ── Bid area ──────────────────────────────────────────────
  ctx.beginPath();
  ctx.moveTo(px(cumBids[0].price), height - PAD);
  for (const { price, cumQty } of cumBids) {
    ctx.lineTo(px(price), py(cumQty));
  }
  ctx.lineTo(px(cumBids[cumBids.length - 1].price), height - PAD);
  ctx.closePath();
  ctx.fillStyle = 'rgba(26,102,64,0.35)';
  ctx.fill();
  ctx.strokeStyle = '#2ecc71';
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  for (let i = 0; i < cumBids.length; i++) {
    const { price, cumQty } = cumBids[i];
    i === 0 ? ctx.moveTo(px(price), py(cumQty)) : ctx.lineTo(px(price), py(cumQty));
  }
  ctx.stroke();

  // ── Ask area ──────────────────────────────────────────────
  ctx.beginPath();
  ctx.moveTo(px(cumAsks[0].price), height - PAD);
  for (const { price, cumQty } of cumAsks) {
    ctx.lineTo(px(price), py(cumQty));
  }
  ctx.lineTo(px(cumAsks[cumAsks.length - 1].price), height - PAD);
  ctx.closePath();
  ctx.fillStyle = 'rgba(107,26,26,0.35)';
  ctx.fill();
  ctx.strokeStyle = '#e74c3c';
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  for (let i = 0; i < cumAsks.length; i++) {
    const { price, cumQty } = cumAsks[i];
    i === 0 ? ctx.moveTo(px(price), py(cumQty)) : ctx.lineTo(px(price), py(cumQty));
  }
  ctx.stroke();

  // ── Mid line ──────────────────────────────────────────────
  ctx.strokeStyle = 'rgba(200,150,12,0.5)';
  ctx.lineWidth   = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(midX, 0);
  ctx.lineTo(midX, height);
  ctx.stroke();
  ctx.setLineDash([]);

  // ── Price labels ──────────────────────────────────────────
  ctx.font      = FONT_MONO;
  ctx.fillStyle = '#4a4840';
  ctx.textAlign = 'left';
  ctx.fillText(formatPrice(minPrice, symbol), PAD + 2, height - 2);
  ctx.textAlign = 'right';
  ctx.fillText(formatPrice(maxPrice, symbol), width - PAD - 2, height - 2);
}
