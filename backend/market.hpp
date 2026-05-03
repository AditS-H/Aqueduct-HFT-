#pragma once
#include "../orderbook/book.hpp"
#include "../orderbook/matching.hpp"
#include "gbm.hpp"
#include "bots.hpp"
#include <unordered_map>
#include <vector>
#include <string>
#include <random>
#include <tuple>
#include <algorithm>

// ─────────────────────────────────────────────────────────────
//  Market — coordinates multiple symbols
//  Mirrors engine/src/simulator/market.rs
// ─────────────────────────────────────────────────────────────

struct SymbolConfig {
    const char* symbol;
    double      initial_price;
    double      volatility;
    double      drift;
    uint64_t    tick_size;   // cents
    uint64_t    lot_size;
};

inline const SymbolConfig SYMBOL_CONFIGS[] = {
    { "NVDA",  875.00,   0.55,  0.15,   1,  1 },
    { "AAPL",  192.50,   0.28,  0.08,   1,  1 },
    { "TSLA",  245.00,   0.70, -0.05,   1,  1 },
    { "BTC",  67420.00,  0.80,  0.20, 100,  1 },
    { "ETH",   3520.00,  0.75,  0.18,  10,  1 },
    { "SPX",   5340.00,  0.18,  0.07,   5,  1 },
};
inline constexpr int NUM_SYMBOLS = 6;

class Market {
public:
    std::unordered_map<std::string, LimitOrderBook> books;
    std::unordered_map<std::string, GbmSimulator>   simulators;
    std::unordered_map<std::string, uint64_t>        prev_prices;
    std::mt19937_64 rng;

    Market() : rng(std::random_device{}()) {
        for (const auto& cfg : SYMBOL_CONFIGS) {
            books.emplace(cfg.symbol, LimitOrderBook{cfg.symbol});
            simulators.emplace(cfg.symbol,
                GbmSimulator{cfg.initial_price, cfg.drift, cfg.volatility, 0.001});
            prev_prices[cfg.symbol] = static_cast<uint64_t>(cfg.initial_price * 100.0);
        }
    }

    // ── One simulation tick for a symbol ──────────────────
    // Returns { trades, price_level_updates }
    std::pair<std::vector<Trade>, std::vector<PriceLevelUpdate>>
    tick(const std::string& symbol) {
        std::vector<Trade>            all_trades;
        std::vector<PriceLevelUpdate> all_updates;

        auto& sim      = simulators.at(symbol);
        sim.step(rng);
        uint64_t new_price_int  = sim.price_as_int();
        uint64_t prev_price_int = prev_prices.at(symbol);

        // Find config
        const SymbolConfig* cfg = nullptr;
        for (const auto& c : SYMBOL_CONFIGS) {
            if (c.symbol == symbol) { cfg = &c; break; }
        }
        if (!cfg) return {all_trades, all_updates};

        auto& book = books.at(symbol);

        // Generate orders from bots
        std::vector<Order> new_orders;
        auto mm = market_maker_orders(symbol, new_price_int, 3, cfg->tick_size, rng);
        auto mo = momentum_orders(symbol, new_price_int, prev_price_int, rng);
        auto no = noise_orders(symbol, new_price_int, cfg->tick_size, rng);
        auto io = institutional_orders(symbol, new_price_int, rng);

        new_orders.insert(new_orders.end(), mm.begin(), mm.end());
        new_orders.insert(new_orders.end(), mo.begin(), mo.end());
        new_orders.insert(new_orders.end(), no.begin(), no.end());
        new_orders.insert(new_orders.end(), io.begin(), io.end());

        // Random cancellations (keeps book from bloating)
        if (std::bernoulli_distribution{0.1}(rng) && !book.order_map.empty()) {
            std::vector<uint64_t> ids;
            ids.reserve(book.order_map.size());
            for (auto& [id, _] : book.order_map) ids.push_back(id);
            uint64_t cancel_id = ids[std::uniform_int_distribution<size_t>{0, ids.size()-1}(rng)];
            book.cancel_order(cancel_id);
        }

        // Process all orders
        for (auto& order : new_orders) {
            auto result = process_order(book, order);
            all_trades.insert(all_trades.end(), result.trades.begin(), result.trades.end());
        }

        // Build price level updates for top-of-book
        SymbolBytes sym_bytes = make_symbol(symbol);
        Timestamp   ts        = now_ns();

        for (auto& [price, qty, count] : book.top_bids(20)) {
            all_updates.push_back({sym_bytes, Side::Buy, price, qty, static_cast<uint32_t>(count), ts});
        }
        for (auto& [price, qty, count] : book.top_asks(20)) {
            all_updates.push_back({sym_bytes, Side::Sell, price, qty, static_cast<uint32_t>(count), ts});
        }

        prev_prices[symbol] = new_price_int;
        return {all_trades, all_updates};
    }

    std::optional<uint64_t> get_mid_price(const std::string& symbol) const {
        auto it = books.find(symbol);
        if (it == books.end()) return std::nullopt;
        return it->second.mid_price();
    }
};