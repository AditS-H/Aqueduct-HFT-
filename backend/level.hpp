#pragma once
#include "types.hpp"
#include <deque>
#include <numeric>

// ─────────────────────────────────────────────────────────────
//  PriceLevel — all orders queued at a single price (FIFO)
//  Mirrors engine/src/orderbook/level.rs
// ─────────────────────────────────────────────────────────────

struct PriceLevel {
    Price              price{0};
    std::deque<Order>  orders;
    Quantity           total_quantity{0};

    explicit PriceLevel(Price p = 0) : price(p) {}

    void add_order(Order order) {
        total_quantity += order.remaining();
        orders.push_back(std::move(order));
    }

    bool empty() const { return orders.empty(); }
    size_t size() const { return orders.size(); }
};