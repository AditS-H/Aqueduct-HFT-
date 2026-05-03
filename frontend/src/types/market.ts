// ─────────────────────────────────────────────────────────────
//  TARTARUS — TypeScript Type Definitions
//  Mirrors backend/types.hpp exactly.
//  Prices are in CENTS from the wire; divide by 100 for display.
// ─────────────────────────────────────────────────────────────

export type SymbolName = 'NVDA' | 'AAPL' | 'TSLA' | 'BTC' | 'ETH' | 'SPX';

export const enum Side {
  Buy  = 0,
  Sell = 1,
}

// ── Wire frame types (matches encoder.hpp constants) ─────────
export const enum FrameType {
  Trade     = 0x01,
  LobUpdate = 0x02,
  Ticker    = 0x03,
  Snapshot  = 0x04,
  Heartbeat = 0x05,
  Metrics   = 0x06,
}

// ── Decoded frames ────────────────────────────────────────────
export interface TradeFrame {
  type:           FrameType.Trade;
  symbol:         string;
  buyOrderId:     number;
  sellOrderId:    number;
  price:          number;   // cents
  quantity:       number;
  timestamp:      number;   // ns
  aggressorSide:  Side;
}

export interface LobUpdateFrame {
  type:       FrameType.LobUpdate;
  symbol:     string;
  side:       Side;
  price:      number;   // cents
  quantity:   number;   // 0 = level removed
  levelCount: number;
  timestamp:  number;
}

export interface TickerFrame {
  type:      FrameType.Ticker;
  symbol:    string;
  price:     number;   // cents
  bid:       number;   // cents
  ask:       number;   // cents
  timestamp: number;
}

export interface SnapshotLevel {
  side:     Side;
  price:    number;   // cents
  quantity: number;
}

export interface SnapshotFrame {
  type:   FrameType.Snapshot;
  symbol: string;
  bids:   SnapshotLevel[];
  asks:   SnapshotLevel[];
}

export interface HeartbeatFrame {
  type:          FrameType.Heartbeat;
  timestamp:     number;
  ordersPerSec:  number;
  totalTrades:   number;
}

export type MarketFrame =
  | TradeFrame
  | LobUpdateFrame
  | TickerFrame
  | SnapshotFrame
  | HeartbeatFrame;

// ── Application-level types ───────────────────────────────────
export interface PriceLevel {
  price:    number;   // cents
  quantity: number;
  count:    number;
}

export interface OrderBookState {
  symbol:    string;
  bids:      PriceLevel[];  // sorted desc
  asks:      PriceLevel[];  // sorted asc
  lastUpdate: number;
}

export interface Trade {
  id:            number;
  symbol:        string;
  price:         number;   // cents
  quantity:      number;
  side:          Side;
  timestamp:     number;
}

export interface TickerState {
  symbol:    string;
  price:     number;
  bid:       number;
  ask:       number;
  prevPrice: number;
  change:    number;   // cents delta
  changePct: number;
}

export interface Candle {
  openTime:  number;
  open:      number;
  high:      number;
  low:       number;
  close:     number;
  volume:    number;
}

export interface EngineMetrics {
  ordersPerSec: number;
  totalTrades:  number;
  latencyMs:    number;
  connectedAt:  number;
}

export interface OrderEntryParams {
  symbol:   string;
  side:     'buy' | 'sell';
  type:     'limit' | 'market';
  price?:   number;
  quantity: number;
}
