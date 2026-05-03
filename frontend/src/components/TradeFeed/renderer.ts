// ─────────────────────────────────────────────────────────────
//  TARTARUS — Trade Feed Renderer
//  Scrolling tape of recent trades, canvas-rendered.
// ─────────────────────────────────────────────────────────────

import type { Trade } from '@/types/market';
import { Side } from '@/types/market';
import { formatPrice, formatQty, formatTimestamp } from '@/lib/utils';
import { TRADE_FEED_ROW_H } from '@/lib/constants';

const FONT_MONO  = '11px "JetBrains Mono", monospace';
const FONT_LABEL = '10px "Cormorant Garamond", serif';

export function renderTradeFeed(
  ctx:    CanvasRenderingContext2D,
  width:  number,
  height: number,
  trades: Trade[],
  symbol: string,
) {
  ctx.clearRect(0, 0, width, height);

  if (trades.length === 0) {
    ctx.font      = FONT_LABEL;
    ctx.fillStyle = '#4a4840';
    ctx.textAlign = 'center';
    ctx.fillText('Waiting for trades…', width / 2, height / 2);
    return;
  }

  const maxRows  = Math.floor(height / TRADE_FEED_ROW_H);
  const visible  = trades.slice(0, maxRows);

  for (let i = 0; i < visible.length; i++) {
    const t   = visible[i];
    const y   = i * TRADE_FEED_ROW_H;
    const isBuy = t.side === Side.Buy;

    // Row bg (subtle alternating)
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(26,26,47,0.3)';
      ctx.fillRect(0, y, width, TRADE_FEED_ROW_H);
    }

    // Side indicator bar
    ctx.fillStyle = isBuy ? '#1a6640' : '#6b1a1a';
    ctx.fillRect(0, y + 2, 3, TRADE_FEED_ROW_H - 4);

    // Time
    ctx.font      = FONT_MONO;
    ctx.fillStyle = '#4a4840';
    ctx.textAlign = 'left';
    ctx.fillText(formatTimestamp(t.timestamp).slice(0, 12), 8, y + TRADE_FEED_ROW_H - 6);

    // Price
    ctx.fillStyle = isBuy ? '#2ecc71' : '#e74c3c';
    ctx.textAlign = 'center';
    ctx.fillText(formatPrice(t.price, symbol), width * 0.58, y + TRADE_FEED_ROW_H - 6);

    // Qty
    ctx.fillStyle = '#d4cfc4';
    ctx.textAlign = 'right';
    ctx.fillText(formatQty(t.quantity), width - 6, y + TRADE_FEED_ROW_H - 6);
  }
}
