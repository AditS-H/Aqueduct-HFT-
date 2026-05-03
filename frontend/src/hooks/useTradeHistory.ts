'use client';
import { useRef, useCallback } from 'react';
import type { MarketFrame, Trade } from '@/types/market';
import { FrameType } from '@/types/market';
import { MAX_TRADES } from '@/lib/constants';

let tradeSeq = 0;

export function useTradeHistory() {
  const tradesRef = useRef<Trade[]>([]);

  const handleFrame = useCallback((frame: MarketFrame) => {
    if (frame.type !== FrameType.Trade) return;

    const trade: Trade = {
      id:        ++tradeSeq,
      symbol:    frame.symbol,
      price:     frame.price,
      quantity:  frame.quantity,
      side:      frame.aggressorSide,
      timestamp: frame.timestamp,
    };

    tradesRef.current = [trade, ...tradesRef.current].slice(0, MAX_TRADES);
  }, []);

  const getTrades = useCallback((symbol: string): Trade[] => {
    return tradesRef.current.filter(t => t.symbol === symbol);
  }, []);

  return { handleFrame, getTrades, tradesRef };
}
