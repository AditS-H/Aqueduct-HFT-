// ─────────────────────────────────────────────────────────────
//  TARTARUS — Binary Frame Decoder (TypeScript)
//  Mirrors backend/encoder.hpp EXACTLY.
//
//  ALL multi-byte integers are BIG ENDIAN.
//  DataView.getUint32(offset, false) = big-endian (littleEndian=false).
//
//  Frame layouts:
//    0x01 TRADE     [type:1][sym:6][buy_id:8][sell_id:8][price:8][qty:8][ts:8][side:1]  = 48B
//    0x02 LOB_UPD   [type:1][sym:6][side:1][price:8][qty:8][count:4][ts:8]              = 36B
//    0x03 TICKER    [type:1][sym:6][price:8][bid:8][ask:8][ts:8]                        = 39B
//    0x04 SNAPSHOT  [type:1][sym:6][bid_count:2][ask_count:2] + N*[side:1][price:8][qty:8]
//    0x05 HEARTBEAT [type:1][ts:8][ops:8][trades:8]                                    = 25B
// ─────────────────────────────────────────────────────────────

import {
  FrameType, Side,
  TradeFrame, LobUpdateFrame, TickerFrame,
  SnapshotFrame, HeartbeatFrame, MarketFrame,
} from '@/types/market';

// ── Read a 6-byte null-padded symbol string ───────────────────
function readSymbol(view: DataView, offset: number): string {
  let s = '';
  for (let i = 0; i < 6; i++) {
    const c = view.getUint8(offset + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s;
}

// ── Read u64 as JS number (safe for values < 2^53) ────────────
// JS has no native u64; we combine two u32 halves.
function readU64(view: DataView, offset: number): number {
  const hi = view.getUint32(offset,     false);  // big-endian
  const lo = view.getUint32(offset + 4, false);
  return hi * 0x1_0000_0000 + lo;
}

// ── Main decode function ──────────────────────────────────────
export function decodeFrame(buffer: ArrayBuffer): MarketFrame | null {
  if (buffer.byteLength < 1) return null;
  const view   = new DataView(buffer);
  const ftype  = view.getUint8(0) as FrameType;

  switch (ftype) {

    // ── 0x01 TRADE (48 bytes) ─────────────────────────────────
    case FrameType.Trade: {
      if (buffer.byteLength < 48) return null;
      const frame: TradeFrame = {
        type:          FrameType.Trade,
        symbol:        readSymbol(view, 1),
        buyOrderId:    readU64(view,  7),
        sellOrderId:   readU64(view, 15),
        price:         readU64(view, 23),
        quantity:      readU64(view, 31),
        timestamp:     readU64(view, 39),
        aggressorSide: view.getUint8(47) as Side,
      };
      return frame;
    }

    // ── 0x02 LOB UPDATE (36 bytes) ────────────────────────────
    case FrameType.LobUpdate: {
      if (buffer.byteLength < 36) return null;
      const frame: LobUpdateFrame = {
        type:       FrameType.LobUpdate,
        symbol:     readSymbol(view, 1),
        side:       view.getUint8(7) as Side,
        price:      readU64(view,  8),
        quantity:   readU64(view, 16),
        levelCount: view.getUint32(24, false),
        timestamp:  readU64(view, 28),
      };
      return frame;
    }

    // ── 0x03 TICKER (39 bytes) ────────────────────────────────
    case FrameType.Ticker: {
      if (buffer.byteLength < 39) return null;
      const frame: TickerFrame = {
        type:      FrameType.Ticker,
        symbol:    readSymbol(view, 1),
        price:     readU64(view,  7),
        bid:       readU64(view, 15),
        ask:       readU64(view, 23),
        timestamp: readU64(view, 31),
      };
      return frame;
    }

    // ── 0x04 SNAPSHOT (variable) ──────────────────────────────
    case FrameType.Snapshot: {
      if (buffer.byteLength < 11) return null;
      const symbol    = readSymbol(view, 1);
      const bidCount  = view.getUint16(7,  false);
      const askCount  = view.getUint16(9,  false);
      const needed    = 11 + (bidCount + askCount) * 17;
      if (buffer.byteLength < needed) return null;

      let off = 11;
      const bids = [];
      const asks = [];

      for (let i = 0; i < bidCount; i++) {
        const side  = view.getUint8(off) as Side; off += 1;
        const price = readU64(view, off);          off += 8;
        const qty   = readU64(view, off);          off += 8;
        bids.push({ side, price, quantity: qty });
      }
      for (let i = 0; i < askCount; i++) {
        const side  = view.getUint8(off) as Side; off += 1;
        const price = readU64(view, off);          off += 8;
        const qty   = readU64(view, off);          off += 8;
        asks.push({ side, price, quantity: qty });
      }
      const frame: SnapshotFrame = {
        type: FrameType.Snapshot, symbol, bids, asks,
      };
      return frame;
    }

    // ── 0x05 HEARTBEAT (25 bytes) ─────────────────────────────
    case FrameType.Heartbeat: {
      if (buffer.byteLength < 25) return null;
      const frame: HeartbeatFrame = {
        type:         FrameType.Heartbeat,
        timestamp:    readU64(view,  1),
        ordersPerSec: readU64(view,  9),
        totalTrades:  readU64(view, 17),
      };
      return frame;
    }

    default:
      return null;
  }
}
