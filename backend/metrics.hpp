#pragma once
#include <atomic>
#include <cstdint>
#include <memory>

// ─────────────────────────────────────────────────────────────
//  Engine Metrics — atomic counters, thread-safe
//  Mirrors engine/src/metrics.rs
// ─────────────────────────────────────────────────────────────

struct Metrics {
    std::atomic<uint64_t> total_orders_processed{0};
    std::atomic<uint64_t> total_trades_executed{0};
    std::atomic<uint64_t> orders_this_window{0};   // count since last reset

    void record_orders(uint64_t count) {
        total_orders_processed.fetch_add(count, std::memory_order_relaxed);
        orders_this_window.fetch_add(count, std::memory_order_relaxed);
    }

    void record_trades(uint64_t count) {
        total_trades_executed.fetch_add(count, std::memory_order_relaxed);
    }

    uint64_t get_and_reset_ops() {
        return orders_this_window.exchange(0, std::memory_order_relaxed);
    }

    uint64_t total_trades() const {
        return total_trades_executed.load(std::memory_order_relaxed);
    }
};