'use client';
import { useEffect, useRef, useCallback } from 'react';
import { ENGINE_WS_URL, WS_RECONNECT_DELAY_MS, WS_MAX_RECONNECTS } from '@/lib/constants';
import { decodeFrame } from '@/lib/protocol';
import { MarketFrame } from '@/types/market';

export type FrameHandler = (frame: MarketFrame) => void;

interface UseMarketSocketOptions {
  onFrame:      FrameHandler;
  onConnect?:   () => void;
  onDisconnect?:() => void;
}

export function useMarketSocket({ onFrame, onConnect, onDisconnect }: UseMarketSocketOptions) {
  const wsRef          = useRef<WebSocket | null>(null);
  const retriesRef     = useRef(0);
  const timerRef       = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef   = useRef(false);
  const onFrameRef     = useRef(onFrame);
  const onConnectRef   = useRef(onConnect);
  const onDisconnectRef= useRef(onDisconnect);

  // Keep refs up-to-date without re-running the effect
  onFrameRef.current      = onFrame;
  onConnectRef.current    = onConnect;
  onDisconnectRef.current = onDisconnect;

  const connect = useCallback(() => {
    if (unmountedRef.current) return;
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }

    const ws = new WebSocket(ENGINE_WS_URL);
    ws.binaryType = 'arraybuffer';  // CRITICAL — must be arraybuffer, not Blob
    wsRef.current = ws;

    ws.onopen = () => {
      retriesRef.current = 0;
      onConnectRef.current?.();
    };

    ws.onmessage = (evt: MessageEvent<ArrayBuffer>) => {
      const frame = decodeFrame(evt.data);
      if (frame) onFrameRef.current(frame);
    };

    ws.onerror = () => {
      // onclose will fire after onerror
    };

    ws.onclose = () => {
      onDisconnectRef.current?.();
      if (unmountedRef.current) return;
      if (retriesRef.current >= WS_MAX_RECONNECTS) return;
      retriesRef.current++;
      timerRef.current = setTimeout(connect, WS_RECONNECT_DELAY_MS);
    };
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    connect();
    return () => {
      unmountedRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  const send = useCallback((data: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(data);
    }
  }, []);

  return { send };
}
