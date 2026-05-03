#pragma once
#include "book.hpp"
#include <vector>
#include <optional>

// ─────────────────────────────────────────────────────────────
//  Matching Engine
//  Mirrors engine/src/orderbook/matching.rs
//
//  Algorithm:
//  1. CANCEL   → cancel the referenced order
//  2. MARKET   → fill aggressively, no resting
//  3. LIMIT    → cross the book; remainder rests
//
//  Execution priority: PRICE → TIME (FIFO within a level)
// ─────────────────────────────────────────────────────────────

struct MatchResult {
    std::vector<Trade>    trades;
    std::optional<Order>  remaining_order;   // resting limit remainder
    bool                  cancelled{false};
};

inline MatchResult process_order(LimitOrderBook& book, Order order) {
    MatchResult result;

    // ── CANCEL ────────────────────────────────────────────
    if (order.order_type == OrderType::Cancel) {
        result.cancelled = book.cancel_order(order.id);
        return result;
    }

    const bool is_buy = (order.side == Side::Buy);

    // ── MATCHING LOOP ─────────────────────────────────────
    while (order.remaining() > 0) {

        // Best opposing price
        std::optional<Price> best_opposing;
        if (is_buy && !book.asks.empty())
            best_opposing = book.asks.begin()->first;
        else if (!is_buy && !book.bids.empty())
            best_opposing = book.bids.rbegin()->first;

        if (!best_opposing.has_value()) break;      // book is empty on that side
        Price opp_price = *best_opposing;

        // Price crossing check (limit orders only)
        if (order.order_type == OrderType::Limit) {
            bool crosses = is_buy
                ? (order.price >= opp_price)          // buyer pays at least best ask
                : (order.price <= opp_price);         // seller accepts at most best bid
            if (!crosses) break;
        }

        // Execute against this level
        auto& opp_book = is_buy ? book.asks : book.bids;
        auto  lvl_it   = opp_book.find(opp_price);
        if (lvl_it == opp_book.end()) break;

        auto& level = lvl_it->second;

        while (!level.orders.empty() && order.remaining() > 0) {
            Order& passive = level.orders.front();

            Quantity fill_qty   = std::min(order.remaining(), passive.remaining());
            Price    fill_price = passive.price;   // passive order's price

            order.filled_quantity   += fill_qty;
            passive.filled_quantity += fill_qty;
            level.total_quantity    -= fill_qty;

            Trade trade;
            trade.id             = next_trade_id();
            trade.symbol         = order.symbol;
            trade.buy_order_id   = is_buy ? order.id : passive.id;
            trade.sell_order_id  = is_buy ? passive.id : order.id;
            trade.price          = fill_price;
            trade.quantity       = fill_qty;
            trade.timestamp      = now_ns();
            trade.aggressor_side = order.side;
            result.trades.push_back(trade);

            // Remove fully-filled passive order
            if (passive.remaining() == 0) {
                book.order_map.erase(passive.id);
                level.orders.pop_front();
            }
        }

        // Clean up empty price level
        if (level.empty()) {
            opp_book.erase(lvl_it);
        }
    }

    // ── REST REMAINDER ON BOOK ────────────────────────────
    if (order.remaining() > 0 && order.order_type == OrderType::Limit) {
        book.add_limit_order(order);
        result.remaining_order = order;
    }

    book.sequence++;
    return result;
}