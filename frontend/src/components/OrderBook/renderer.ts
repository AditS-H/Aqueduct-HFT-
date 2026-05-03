// ─────────────────────────────────────────────────────────────
//  TARTARUS — Order Book Canvas Renderer
//  All drawing logic lives here, zero React.
//  Called from a requestAnimationFrame loop.
// ─────────────────────────────────────────────────────────────

import type { OrderBookState } from '@/types/market';
import { formatPrice, formatQty } from '@/lib/utils';
import { ORDERBOOK_ROWS, ORDERBOOK_ROW_H } from '@/lib/constants';

const FONT_MONO    = '12px "JetBrains Mono", monospace';
const FONT_LABEL   = '10px "Cormorant Garamond", serif';
const COL_PRICE    = 0.42;   // fraction of width for price column start
const COL_SIZE     = 0.72;   // fraction for size column start

export function renderOrderBook(
  ctx:    CanvasRenderingContext2D,
  width:  number,
  height: number,
  state:  OrderBookState,
  symbol: string,
) {
  const dpr = window.devicePixelRatio || 1;
  ctx.clearRect(0, 0, width, height);

  // ── Compute max qty for depth bars ────────────────────────
  const allQtys = [...state.bids, ...state.asks].map(l => l.quantity);
  const maxQty  = allQtys.length ? Math.max(...allQtys) : 1;

  // ── Ask rows (top half, reversed so best ask closest to mid) ─
  const askRows = state.asks.slice(0, ORDERBOOK_ROWS).reverse();
  const bidRows = state.bids.slice(0, ORDERBOOK_ROWS);

  const midY    = height / 2;
  const rowH    = ORDERBOOK_ROW_H;
  const pricePx = width * COL_PRICE;
  const sizePx  = width * COL_SIZE;

  // ── Draw rows ─────────────────────────────────────────────
  function drawRow(
    row:    { price: number; quantity: number },
    y:      number,
    isBid:  boolean,
  ) {
    const depthFrac = row.quantity / maxQty;
    const barW      = (width * 0.38) * depthFrac;  // bars in qty column

    // Background depth bar
    ctx.fillStyle = isBid
      ? `rgba(26,102,64,${0.15 + depthFrac * 0.25})`
      : `rgba(107,26,26,${0.15 + depthFrac * 0.25})`;
    ctx.fillRect(isBid ? (width - barW - 4) : 4, y + 1, barW, rowH - 2);

    // Price
    ctx.font      = FONT_MONO;
    ctx.fillStyle = isBid ? '#2ecc71' : '#e74c3c';
    ctx.textAlign = 'right';
    ctx.fillText(formatPrice(row.price, symbol), pricePx - 6, y + rowH - 6);

    // Quantity
    ctx.fillStyle = '#8a8575';
    ctx.textAlign = 'left';
    ctx.fillText(formatQty(row.quantity), sizePx + 4, y + rowH - 6);
  }

  // ── Ask rows ──────────────────────────────────────────────
  askRows.forEach((row, i) => {
    const y = midY - (i + 1) * rowH;
    if (y + rowH < 0) return;
    drawRow(row, y, false);
  });

  // ── Bid rows ──────────────────────────────────────────────
  bidRows.forEach((row, i) => {
    const y = midY + i * rowH;
    if (y > height) return;
    drawRow(row, y, true);
  });

  // ── Spread band ───────────────────────────────────────────
  const bestBid = state.bids[0];
  const bestAsk = state.asks[0];

  ctx.fillStyle = '#13131f';
  ctx.fillRect(0, midY - 1, width, 2);

  if (bestBid && bestAsk) {
    const spread     = (bestAsk.price - bestBid.price) / 100;
    const spreadPct  = ((bestAsk.price - bestBid.price) / bestBid.price) * 100;
    const midPrice   = (bestBid.price + bestAsk.price) / 2;

    ctx.font      = FONT_MONO;
    ctx.fillStyle = '#c8960c';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${formatPrice(midPrice, symbol)}  ·  $${spread.toFixed(2)}  (${spreadPct.toFixed(3)}%)`,
      width / 2,
      midY + 14,
    );
  }

  // ── Column headers ────────────────────────────────────────
  ctx.font      = FONT_LABEL;
  ctx.fillStyle = '#4a4840';
  ctx.textAlign = 'right';
  ctx.fillText('PRICE', pricePx - 6, 12);
  ctx.textAlign = 'left';
  ctx.fillText('SIZE', sizePx + 4, 12);
}
