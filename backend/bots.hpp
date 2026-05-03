#pragma once
#include "../orderbook/types.hpp"
#include <vector>
#include <random>
#include <algorithm>

// ─────────────────────────────────────────────────────────────
//  Synthetic trading bots
//  Mirrors engine/src/simulator/bots.rs
// ─────────────────────────────────────────────────────────────

// ── Market Maker: posts bids and asks around mid ────────────
inline std::vector<Order> market_maker_orders(
    const std::string& symbol,
    uint64_t mid_price,
    uint64_t spread_ticks,
    uint64_t tick_size,
    std::mt19937_64& rng)
{
    std::vector<Order> orders;

    uint64_t half_spread = spread_ticks * tick_size / 2;
    int num_levels = std::uniform_int_distribution<int>{3, 7}(rng);

    for (int i = 0; i < num_levels; ++i) {
        uint64_t offset    = (static_cast<uint64_t>(i) + 1) * tick_size;
        uint64_t bid_price = (mid_price > half_spread + offset)
                             ? mid_price - half_spread - offset : 0;
        uint64_t ask_price = mid_price + half_spread + offset;

        uint64_t qty_base   = std::uniform_int_distribution<uint64_t>{100, 499}(rng);
        uint64_t qty_factor = static_cast<uint64_t>(num_levels - i);
        uint64_t qty        = (qty_base * qty_factor) / static_cast<uint64_t>(num_levels);

        if (bid_price > 0) {
            orders.emplace_back(next_order_id(), symbol, Side::Buy,  OrderType::Limit, bid_price, qty);
        }
        orders.emplace_back(next_order_id(), symbol, Side::Sell, OrderType::Limit, ask_price, qty);
    }
    return orders;
}

// ── Momentum Trader: chases large moves ─────────────────────
inline std::vector<Order> momentum_orders(
    const std::string& symbol,
    uint64_t price,
    uint64_t price_prev,
    std::mt19937_64& rng)
{
    std::vector<Order> orders;

    if (price == 0 || price_prev == 0) return orders;

    uint64_t diff = (price > price_prev) ? (price - price_prev) : (price_prev - price);
    uint64_t move_bps = (diff * 10000) / price_prev;

    if (move_bps < 5 || std::bernoulli_distribution{0.7}(rng)) return orders;

    Side     side = (price > price_prev) ? Side::Buy : Side::Sell;
    uint64_t qty  = std::uniform_int_distribution<uint64_t>{50, 299}(rng);

    orders.emplace_back(next_order_id(), symbol, side, OrderType::Market, 0, qty);
    return orders;
}

// ── Noise Trader: random limit orders ───────────────────────
inline std::vector<Order> noise_orders(
    const std::string& symbol,
    uint64_t mid_price,
    uint64_t tick_size,
    std::mt19937_64& rng)
{
    std::vector<Order> orders;
    if (!std::bernoulli_distribution{0.3}(rng)) return orders;

    Side side = std::bernoulli_distribution{0.5}(rng) ? Side::Buy : Side::Sell;
    uint64_t price_offset = std::uniform_int_distribution<uint64_t>{0, 19}(rng) * tick_size;
    uint64_t price = (side == Side::Buy)
                     ? (mid_price > price_offset ? mid_price - price_offset : 0)
                     : mid_price + price_offset;
    if (price == 0) return orders;

    uint64_t qty = std::uniform_int_distribution<uint64_t>{10, 199}(rng);
    orders.emplace_back(next_order_id(), symbol, side, OrderType::Limit, price, qty);
    return orders;
}

// ── Institutional: rare large block orders ──────────────────
inline std::vector<Order> institutional_orders(
    const std::string& symbol,
    uint64_t mid_price,
    std::mt19937_64& rng)
{
    std::vector<Order> orders;
    if (!std::bernoulli_distribution{0.02}(rng)) return orders;

    Side     side = std::bernoulli_distribution{0.5}(rng) ? Side::Buy : Side::Sell;
    uint64_t qty  = std::uniform_int_distribution<uint64_t>{1000, 9999}(rng);
    // Aggressive limit (acts like market)
    uint64_t price = (side == Side::Buy)
                     ? mid_price + 500
                     : (mid_price > 500 ? mid_price - 500 : mid_price);

    orders.emplace_back(next_order_id(), symbol, side, OrderType::Limit, price, qty);
    return orders;
}