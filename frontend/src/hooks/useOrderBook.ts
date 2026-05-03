'use client';
import { useRef, useCallback } from 'react';
import { OrderBook } from '@/lib/orderbook';
import { FrameType, Side } from '@/types/market';
import type { MarketFrame, OrderBookState } from '@/types/market';
import { SYMBOLS, ORDERBOOK_ROWS } from '@/lib/constants';

type Books = Record<string, OrderBook>;

export function useOrderBook() {
  const booksRef = useRef<Books>(
    Object.fromEntries(SYMBOLS.map(s => [s, new OrderBook(s)]))
  );

  const handleFrame = useCallback((frame: MarketFrame) => {
    const books = booksRef.current;

    if (frame.type === FrameType.LobUpdate) {
      const book = books[frame.symbol];
      if (book) {
        book.applyUpdate(frame.side, frame.price, frame.quantity, frame.levelCount, frame.timestamp);
      }
    } else if (frame.type === FrameType.Snapshot) {
      const book = books[frame.symbol];
      if (book) {
        book.applySnapshot(frame.bids, frame.asks);
      }
    }
  }, []);

  const getState = useCallback((symbol: string): OrderBookState => {
    return booksRef.current[symbol]?.getState(ORDERBOOK_ROWS) ?? {
      symbol,
      bids: [],
      asks: [],
      lastUpdate: 0,
    };
  }, []);

  return { handleFrame, getState, booksRef };
}
