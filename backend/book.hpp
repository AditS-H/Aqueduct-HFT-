#pragma once
#include "level.hpp"
#include <map>
#include <unordered_map>
#include <optional>
#include <vector>
#include <algorithm>

// ─────────────────────────────────────────────────────────────
//  LimitOrderBook — core LOB data structure
//  Mirrors engine/src/orderbook/book.rs
//
//  bids : std::map<Price, PriceLevel>  — iterate in REVERSE for best bid first
//  asks : std::map<Price, PriceLevel>  — iterate forward for best ask first
//  order_map : unordered_map for O(1) cancellation
// ─────────────────────────────────────────────────────────────

class LimitOrderBook {
public:
    std::string symbol;

    // Buy side: highest price = best bid  → use rbegin()/rend()
    std::map<Price, PriceLevel> bids;
    // Sell side: lowest price = best ask  → use begin()
    std::map<Price, PriceLevel> asks;

    // O(1) cancellation lookup: order_id → (side, price)
    std::unordered_map<OrderId, std::pair<Side, Price>> order_map;

    uint64_t sequence{0};

    explicit LimitOrderBook(std::string sym) : symbol(std::move(sym)) {}

    // ── Best prices ────────────────────────────────────────
    std::optional<Price> best_bid() const {
        if (bids.empty()) return std::nullopt;
        return bids.rbegin()->first;
    }

    std::optional<Price> best_ask() const {
        if (asks.empty()) return std::nullopt;
        return asks.begin()->first;
    }

    std::optional<Price> mid_price() const {
        auto b = best_bid();
        auto a = best_ask();
        if (!b || !a) return std::nullopt;
        return (*b + *a) / 2;
    }

    std::optional<Price> spread() const {
        auto b = best_bid();
        auto a = best_ask();
        if (!b || !a) return std::nullopt;
        if (*a <= *b) return std::nullopt;
        return *a - *b;
    }

    // ── Add a limit order to the book (resting order) ──────
    void add_limit_order(Order order) {
        Price p  = order.price;
        Side  s  = order.side;
        order_map[order.id] = {s, p};

        auto& book_side = (s == Side::Buy) ? bids : asks;
        auto it = book_side.find(p);
        if (it == book_side.end()) {
            book_side.emplace(p, PriceLevel{p});
            it = book_side.find(p);
        }
        it->second.add_order(std::move(order));
    }

    // ── Cancel order by id ─────────────────────────────────
    bool cancel_order(OrderId order_id) {
        auto it = order_map.find(order_id);
        if (it == order_map.end()) return false;

        auto [side, price] = it->second;
        order_map.erase(it);

        auto& book_side = (side == Side::Buy) ? bids : asks;
        auto lvl_it = book_side.find(price);
        if (lvl_it == book_side.end()) return false;

        auto& lvl = lvl_it->second;
        auto& orders = lvl.orders;
        for (auto oi = orders.begin(); oi != orders.end(); ++oi) {
            if (oi->id == order_id) {
                lvl.total_quantity -= oi->remaining();
                orders.erase(oi);
                break;
            }
        }
        if (lvl.empty()) book_side.erase(lvl_it);
        return true;
    }

    // ── Top N bid levels (highest price first) ─────────────
    std::vector<std::tuple<Price, Quantity, size_t>> top_bids(size_t n) const {
        std::vector<std::tuple<Price, Quantity, size_t>> result;
        size_t i = 0;
        for (auto it = bids.rbegin(); it != bids.rend() && i < n; ++it, ++i)
            result.emplace_back(it->first, it->second.total_quantity, it->second.size());
        return result;
    }

    // ── Top N ask levels (lowest price first) ──────────────
    std::vector<std::tuple<Price, Quantity, size_t>> top_asks(size_t n) const {
        std::vector<std::tuple<Price, Quantity, size_t>> result;
        size_t i = 0;
        for (auto it = asks.begin(); it != asks.end() && i < n; ++it, ++i)
            result.emplace_back(it->first, it->second.total_quantity, it->second.size());
        return result;
    }

    size_t order_count() const { return order_map.size(); }
};