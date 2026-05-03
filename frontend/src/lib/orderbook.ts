// ─────────────────────────────────────────────────────────────
//  TARTARUS — OrderBook (TypeScript)
//  Maintains best bid/ask levels from LOB updates + snapshots.
//  Uses a Map<price, {qty, count}> for O(1) updates.
// ─────────────────────────────────────────────────────────────

import { Side, PriceLevel, OrderBookState } from '@/types/market';

export class OrderBook {
  readonly symbol: string;
  private bids = new Map<number, { quantity: number; count: number }>();
  private asks = new Map<number, { quantity: number; count: number }>();
  lastUpdate = 0;

  constructor(symbol: string) {
    this.symbol = symbol;
  }

  // ── Apply a single LOB update ─────────────────────────────
  applyUpdate(side: Side, price: number, quantity: number, levelCount: number, ts: number) {
    const map = side === Side.Buy ? this.bids : this.asks;
    if (quantity === 0) {
      map.delete(price);
    } else {
      map.set(price, { quantity, count: levelCount });
    }
    this.lastUpdate = ts;
  }

  // ── Apply a full snapshot (clears existing levels) ────────
  applySnapshot(
    bids: Array<{ price: number; quantity: number }>,
    asks: Array<{ price: number; quantity: number }>,
  ) {
    this.bids.clear();
    this.asks.clear();
    for (const b of bids) this.bids.set(b.price, { quantity: b.quantity, count: 0 });
    for (const a of asks) this.asks.set(a.price, { quantity: a.quantity, count: 0 });
    this.lastUpdate = Date.now();
  }

  // ── Sorted views ──────────────────────────────────────────
  getBids(limit = 20): PriceLevel[] {
    return Array.from(this.bids.entries())
      .map(([price, { quantity, count }]) => ({ price, quantity, count }))
      .sort((a, b) => b.price - a.price)
      .slice(0, limit);
  }

  getAsks(limit = 20): PriceLevel[] {
    return Array.from(this.asks.entries())
      .map(([price, { quantity, count }]) => ({ price, quantity, count }))
      .sort((a, b) => a.price - b.price)
      .slice(0, limit);
  }

  bestBid(): number | null {
    if (this.bids.size === 0) return null;
    return Math.max(...this.bids.keys());
  }

  bestAsk(): number | null {
    if (this.asks.size === 0) return null;
    return Math.min(...this.asks.keys());
  }

  spread(): number | null {
    const bid = this.bestBid();
    const ask = this.bestAsk();
    if (bid === null || ask === null) return null;
    return ask - bid;
  }

  getState(limit = 14): OrderBookState {
    return {
      symbol:     this.symbol,
      bids:       this.getBids(limit),
      asks:       this.getAsks(limit),
      lastUpdate: this.lastUpdate,
    };
  }
}
