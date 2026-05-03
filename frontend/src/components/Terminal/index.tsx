'use client';
import { useState, useRef, useCallback, useEffect } from 'react';
import Header      from './Header';
import StatusBar   from './StatusBar';
import OrderBook   from '@/components/OrderBook';
import CandleChart from '@/components/Chart';
import TradeFeed   from '@/components/TradeFeed';
import DepthChart  from '@/components/DepthChart';
import OrderEntry  from '@/components/OrderEntry';
import Metrics     from '@/components/Metrics';

import { useMarketSocket }  from '@/hooks/useMarketSocket';
import { useOrderBook }     from '@/hooks/useOrderBook';
import { useTradeHistory }  from '@/hooks/useTradeHistory';
import { useChartData }     from '@/components/Chart/useChartData';

import { FrameType }        from '@/types/market';
import type {
  MarketFrame, TickerState, EngineMetrics, OrderEntryParams,
} from '@/types/market';
import { ENGINE_API_URL, SYMBOLS } from '@/lib/constants';

const DEFAULT_SYMBOL = SYMBOLS[0];

const INITIAL_METRICS: EngineMetrics = {
  ordersPerSec: 0,
  totalTrades:  0,
  latencyMs:    0,
  connectedAt:  0,
};

export default function Terminal() {
  const [symbol,    setSymbol]    = useState(DEFAULT_SYMBOL);
  const [connected, setConnected] = useState(false);
  const [ticker,    setTicker]    = useState<TickerState | null>(null);
  const [metrics,   setMetrics]   = useState<EngineMetrics>(INITIAL_METRICS);

  // Ref maps for ticker state (keyed by symbol)
  const tickerMap  = useRef<Record<string, TickerState>>({});
  const sendPingAt = useRef<number>(0);

  const { handleFrame: obFrame, getState }     = useOrderBook();
  const { handleFrame: tradeFrame, getTrades } = useTradeHistory();
  const { handleFrame: chartFrame, getCandles} = useChartData();

  const onFrame = useCallback((frame: MarketFrame) => {
    obFrame(frame);
    tradeFrame(frame);
    chartFrame(frame);

    if (frame.type === FrameType.Ticker) {
      const sym  = frame.symbol;
      const prev = tickerMap.current[sym]?.price ?? frame.price;
      const s: TickerState = {
        symbol:    sym,
        price:     frame.price,
        bid:       frame.bid,
        ask:       frame.ask,
        prevPrice: prev,
        change:    frame.price - prev,
        changePct: prev > 0 ? ((frame.price - prev) / prev) * 100 : 0,
      };
      tickerMap.current[sym] = s;
      if (sym === symbol) setTicker(s);
    }

    if (frame.type === FrameType.Heartbeat) {
      const now    = Date.now();
      const latMs  = sendPingAt.current > 0 ? now - sendPingAt.current : 0;
      setMetrics(prev => ({
        ...prev,
        ordersPerSec: frame.ordersPerSec,
        totalTrades:  frame.totalTrades,
        latencyMs:    latMs || prev.latencyMs,
      }));
      sendPingAt.current = now;
    }
  }, [symbol, obFrame, tradeFrame, chartFrame]);

  const onConnect = useCallback(() => {
    setConnected(true);
    setMetrics(prev => ({ ...prev, connectedAt: Date.now() }));
  }, []);

  const onDisconnect = useCallback(() => {
    setConnected(false);
  }, []);

  const { send } = useMarketSocket({ onFrame, onConnect, onDisconnect });

  // Switch ticker when symbol changes
  useEffect(() => {
    setTicker(tickerMap.current[symbol] ?? null);
  }, [symbol]);

  // Order submission via REST proxy
  const onOrderSubmit = useCallback(async (params: OrderEntryParams) => {
    const res = await fetch('/api/orders', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(params),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
  }, []);

  const panelStyle: React.CSSProperties = {
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <Header
        symbol={symbol}
        ticker={ticker}
        connected={connected}
        onSymbol={setSymbol}
      />

      {/* ── Main grid ─────────────────────────────────────── */}
      <div style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: '280px 1fr 220px',
        gridTemplateRows: '1fr 180px',
        gap: 1,
        background: 'var(--color-border)',
        overflow: 'hidden',
      }}>

        {/* Col 1 Row 1 — Order Book */}
        <div style={{ ...panelStyle, gridRow: '1', gridColumn: '1' }}>
          <OrderBook symbol={symbol} getState={getState} />
        </div>

        {/* Col 2 Row 1 — Candle Chart */}
        <div style={{ ...panelStyle, gridRow: '1', gridColumn: '2' }}>
          <CandleChart symbol={symbol} getCandles={getCandles} />
        </div>

        {/* Col 3 Row 1 — Trade Feed + Metrics stacked */}
        <div style={{ ...panelStyle, gridRow: '1', gridColumn: '3', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <div style={{ flex: 1, minHeight: 0 }}>
            <TradeFeed symbol={symbol} getTrades={getTrades} />
          </div>
          <div style={{ height: 130, flexShrink: 0 }}>
            <Metrics metrics={metrics} connected={connected} />
          </div>
        </div>

        {/* Col 1 Row 2 — Order Entry */}
        <div style={{ ...panelStyle, gridRow: '2', gridColumn: '1' }}>
          <OrderEntry symbol={symbol} onSubmit={onOrderSubmit} />
        </div>

        {/* Col 2–3 Row 2 — Depth Chart */}
        <div style={{ ...panelStyle, gridRow: '2', gridColumn: '2 / 4' }}>
          <DepthChart symbol={symbol} getState={getState} />
        </div>
      </div>

      <StatusBar metrics={metrics} connected={connected} />
    </div>
  );
}
