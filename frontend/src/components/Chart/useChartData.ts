'use client';
import { useRef, useCallback } from 'react';
import type { MarketFrame, Candle, TickerFrame } from '@/types/market';
import { FrameType } from '@/types/market';
import { MAX_CANDLES, CANDLE_PERIOD_MS, SYMBOLS } from '@/lib/constants';

type CandleMap = Record<string, Candle[]>;

export function useChartData() {
  const candlesRef    = useRef<CandleMap>(
    Object.fromEntries(SYMBOLS.map(s => [s, []]))
  );
  const openCandleRef = useRef<Record<string, Candle | null>>(
    Object.fromEntries(SYMBOLS.map(s => [s, null]))
  );

  const handleFrame = useCallback((frame: MarketFrame) => {
    if (frame.type !== FrameType.Ticker) return;

    const { symbol, price } = frame as TickerFrame;
    const nowMs = Date.now();
    const periodStart = Math.floor(nowMs / CANDLE_PERIOD_MS) * CANDLE_PERIOD_MS;

    let open = openCandleRef.current[symbol];

    if (!open || open.openTime !== periodStart) {
      // Close previous candle
      if (open) {
        const candles = candlesRef.current[symbol];
        candles.push(open);
        if (candles.length > MAX_CANDLES) candles.shift();
      }
      // Open new candle
      open = {
        openTime: periodStart,
        open:  price,
        high:  price,
        low:   price,
        close: price,
        volume: 0,
      };
      openCandleRef.current[symbol] = open;
    } else {
      if (price > open.high) open.high  = price;
      if (price < open.low)  open.low   = price;
      open.close = price;
    }
  }, []);

  const getCandles = useCallback((symbol: string): Candle[] => {
    const closed = candlesRef.current[symbol] ?? [];
    const open   = openCandleRef.current[symbol];
    if (open) return [...closed, open];
    return closed;
  }, []);

  return { handleFrame, getCandles };
}
