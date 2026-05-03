#pragma once
#include "../orderbook/types.hpp"
#include <vector>
#include <cstdint>
#include <cstring>

// ─────────────────────────────────────────────────────────────
//  Binary Frame Encoder
//  Mirrors engine/src/protocol/encoder.rs
//
//  ALL multi-byte integers are BIG ENDIAN (network byte order).
//  TypeScript DataView.getUint32(offset, false) = big-endian.
// ─────────────────────────────────────────────────────────────

constexpr uint8_t FRAME_TRADE      = 0x01;
constexpr uint8_t FRAME_LOB_UPDATE = 0x02;
constexpr uint8_t FRAME_TICKER     = 0x03;
constexpr uint8_t FRAME_SNAPSHOT   = 0x04;
constexpr uint8_t FRAME_HEARTBEAT  = 0x05;
constexpr uint8_t FRAME_METRICS    = 0x06;

using Frame = std::vector<uint8_t>;

// ── Little helpers ─────────────────────────────────────────
static inline void push_u8(Frame& f, uint8_t v) {
    f.push_back(v);
}

static inline void push_u16_be(Frame& f, uint16_t v) {
    f.push_back((v >> 8) & 0xFF);
    f.push_back((v     ) & 0xFF);
}

static inline void push_u32_be(Frame& f, uint32_t v) {
    f.push_back((v >> 24) & 0xFF);
    f.push_back((v >> 16) & 0xFF);
    f.push_back((v >>  8) & 0xFF);
    f.push_back((v      ) & 0xFF);
}

static inline void push_u64_be(Frame& f, uint64_t v) {
    f.push_back((v >> 56) & 0xFF);
    f.push_back((v >> 48) & 0xFF);
    f.push_back((v >> 40) & 0xFF);
    f.push_back((v >> 32) & 0xFF);
    f.push_back((v >> 24) & 0xFF);
    f.push_back((v >> 16) & 0xFF);
    f.push_back((v >>  8) & 0xFF);
    f.push_back((v      ) & 0xFF);
}

static inline void push_symbol(Frame& f, const SymbolBytes& sym) {
    f.insert(f.end(), sym.begin(), sym.end());
}

// ── FRAME 0x01 — Trade execution (48 bytes) ─────────────────
// [0x01][symbol:6][buy_id:8][sell_id:8][price:8][qty:8][ts:8][side:1]
inline Frame encode_trade(const Trade& t) {
    Frame f;
    f.reserve(48);
    push_u8(f, FRAME_TRADE);
    push_symbol(f, t.symbol);
    push_u64_be(f, t.buy_order_id);
    push_u64_be(f, t.sell_order_id);
    push_u64_be(f, t.price);
    push_u64_be(f, t.quantity);
    push_u64_be(f, t.timestamp);
    push_u8(f, static_cast<uint8_t>(t.aggressor_side));
    return f;
}

// ── FRAME 0x02 — LOB price level update (36 bytes) ──────────
// [0x02][symbol:6][side:1][price:8][qty:8][count:4][ts:8]
inline Frame encode_lob_update(const PriceLevelUpdate& u) {
    Frame f;
    f.reserve(36);
    push_u8(f, FRAME_LOB_UPDATE);
    push_symbol(f, u.symbol);
    push_u8(f, static_cast<uint8_t>(u.side));
    push_u64_be(f, u.price);
    push_u64_be(f, u.quantity);
    push_u32_be(f, u.level_count);
    push_u64_be(f, u.timestamp);
    return f;
}

// ── FRAME 0x03 — Ticker update (39 bytes) ───────────────────
// [0x03][symbol:6][price:8][bid:8][ask:8][ts:8]
inline Frame encode_ticker(const SymbolBytes& sym,
                             uint64_t price, uint64_t bid, uint64_t ask,
                             uint64_t ts) {
    Frame f;
    f.reserve(39);
    push_u8(f, FRAME_TICKER);
    push_symbol(f, sym);
    push_u64_be(f, price);
    push_u64_be(f, bid);
    push_u64_be(f, ask);
    push_u64_be(f, ts);
    return f;
}

// ── FRAME 0x05 — Heartbeat (25 bytes) ───────────────────────
// [0x05][ts:8][orders_per_sec:8][total_trades:8]
inline Frame encode_heartbeat(uint64_t ts, uint64_t orders_per_sec, uint64_t total_trades) {
    Frame f;
    f.reserve(25);
    push_u8(f, FRAME_HEARTBEAT);
    push_u64_be(f, ts);
    push_u64_be(f, orders_per_sec);
    push_u64_be(f, total_trades);
    return f;
}

// ── FRAME 0x04 — Full book snapshot (variable) ──────────────
// [0x04][symbol:6][bid_count:2][ask_count:2] + N * [side:1][price:8][qty:8]
inline Frame encode_snapshot(
    const SymbolBytes& sym,
    const std::vector<std::tuple<uint64_t,uint64_t,size_t>>& bids,
    const std::vector<std::tuple<uint64_t,uint64_t,size_t>>& asks)
{
    Frame f;
    f.reserve(11 + (bids.size() + asks.size()) * 17);
    push_u8(f, FRAME_SNAPSHOT);
    push_symbol(f, sym);
    push_u16_be(f, static_cast<uint16_t>(bids.size()));
    push_u16_be(f, static_cast<uint16_t>(asks.size()));
    for (auto& [price, qty, _] : bids) {
        push_u8(f, 0);               // Buy
        push_u64_be(f, price);
        push_u64_be(f, qty);
    }
    for (auto& [price, qty, _] : asks) {
        push_u8(f, 1);               // Sell
        push_u64_be(f, price);
        push_u64_be(f, qty);
    }
    return f;
}