#pragma once
#include <cstdint>
#include <string>
#include <chrono>
#include <array>
#include <atomic>

// ─────────────────────────────────────────────────────────────
//  TARTARUS — Core Type Definitions
//  Mirrors engine/src/orderbook/types.rs exactly.
// ─────────────────────────────────────────────────────────────

using OrderId  = uint64_t;
using Price    = uint64_t;   // in cents  (e.g. $142.57 → 14257)
using Quantity = uint64_t;
using Timestamp = uint64_t;  // nanoseconds since UNIX epoch

// ── Monotonic counters ──────────────────────────────────────
inline std::atomic<uint64_t> g_next_order_id{1};
inline std::atomic<uint64_t> g_next_trade_id{1};

inline OrderId next_order_id() { return g_next_order_id.fetch_add(1, std::memory_order_relaxed); }
inline uint64_t next_trade_id() { return g_next_trade_id.fetch_add(1, std::memory_order_relaxed); }

inline Timestamp now_ns() {
    using namespace std::chrono;
    return static_cast<uint64_t>(
        duration_cast<nanoseconds>(system_clock::now().time_since_epoch()).count()
    );
}

// ── Enums ───────────────────────────────────────────────────
enum class Side : uint8_t {
    Buy  = 0,
    Sell = 1,
};

enum class OrderType : uint8_t {
    Limit  = 0,
    Market = 1,
    Cancel = 2,
};

enum class OrderStatus : uint8_t {
    Open,
    PartiallyFilled,
    Filled,
    Cancelled,
};

// ── Symbol helpers ──────────────────────────────────────────
using SymbolBytes = std::array<uint8_t, 6>;

inline SymbolBytes make_symbol(const std::string& s) {
    SymbolBytes b{};
    for (size_t i = 0; i < std::min(s.size(), size_t{6}); ++i)
        b[i] = static_cast<uint8_t>(s[i]);
    return b;
}

inline std::string symbol_to_string(const SymbolBytes& b) {
    std::string s;
    for (uint8_t c : b) {
        if (c == 0) break;
        s += static_cast<char>(c);
    }
    return s;
}

// ── Order ───────────────────────────────────────────────────
struct Order {
    OrderId    id;
    SymbolBytes symbol;
    Side       side;
    OrderType  order_type;
    Price      price;        // 0 for market orders
    Quantity   quantity;
    Quantity   filled_quantity{0};
    OrderStatus status{OrderStatus::Open};
    Timestamp  timestamp;

    Order() = default;
    Order(OrderId id_, const std::string& sym, Side s, OrderType t, Price p, Quantity q)
        : id(id_), symbol(make_symbol(sym)), side(s), order_type(t)
        , price(p), quantity(q), timestamp(now_ns()) {}

    Quantity remaining() const { return quantity - filled_quantity; }

    std::string symbol_str() const { return symbol_to_string(symbol); }
};

// ── Trade ───────────────────────────────────────────────────
struct Trade {
    uint64_t    id;
    SymbolBytes symbol;
    OrderId     buy_order_id;
    OrderId     sell_order_id;
    Price       price;
    Quantity    quantity;
    Timestamp   timestamp;
    Side        aggressor_side;
};

// ── PriceLevelUpdate (for broadcasting LOB snapshots) ───────
struct PriceLevelUpdate {
    SymbolBytes symbol;
    Side        side;
    Price       price;
    Quantity    quantity;    // 0 = level removed
    uint32_t    level_count;
    Timestamp   timestamp;
};