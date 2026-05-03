import type { SymbolName } from '@/types/market';

export const ENGINE_WS_URL  = 'ws://localhost:8080/ws';
export const ENGINE_API_URL = 'http://localhost:8080/api';

export const SYMBOLS: SymbolName[] = ['NVDA', 'AAPL', 'TSLA', 'BTC', 'ETH', 'SPX'];

// Canvas render config
export const ORDERBOOK_ROWS    = 14;
export const ORDERBOOK_ROW_H   = 22;
export const TRADE_FEED_ROW_H  = 24;
export const MAX_CANDLES       = 200;
export const CANDLE_PERIOD_MS  = 5_000;
export const MAX_TRADES        = 200;

// Reconnect config
export const WS_RECONNECT_DELAY_MS = 2_000;
export const WS_MAX_RECONNECTS     = 20;
