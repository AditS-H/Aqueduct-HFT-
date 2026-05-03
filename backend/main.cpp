// ██████████████████████████████████████████████████████████
// PROJECT TARTARUS — C++ Matching Engine
// High-Frequency Dark Pool Simulator
// ██████████████████████████████████████████████████████████

#include "server.hpp"
#include "market.hpp"
#include "encoder.hpp"
#include "metrics.hpp"
#include "types.hpp"
#include "book.hpp"
#include "bots.hpp"


#include <boost/asio/io_context.hpp>
#include <boost/asio/post.hpp>

#include <thread>
#include <chrono>
#include <atomic>
#include <iostream>
#include <string>
#include <vector>
#include <cstdint>
#include <memory>
#include <mutex>
#include <sstream>

using namespace std::chrono_literals;

// ── Shared market mutex (server.hpp accesses market too) ────
// Defined extern to match the one in server.hpp HttpSession
// We actually use the static in HttpSession; simulation acquires a different mutex.
static std::mutex g_sim_market_mutex;

// ── Global running flag ─────────────────────────────────────
static std::atomic<bool> g_running{true};

// ── Helper: pretty banner ────────────────────────────────────
static void print_banner() {
    std::cout << "\n";
    std::cout << "╔══════════════════════════════════════════╗\n";
    std::cout << "║      PROJECT TARTARUS — C++ ENGINE       ║\n";
    std::cout << "║    Dark Pool Matching Engine v1.0        ║\n";
    std::cout << "║                                          ║\n";
    std::cout << "║  \"Aut viam inveniam aut faciam.\"         ║\n";
    std::cout << "║          — Hannibal Barca                ║\n";
    std::cout << "╚══════════════════════════════════════════╝\n\n";
}

// ── Simulation thread function ───────────────────────────────
// Runs the GBM + bot order flow + matching at ~5ms intervals.
// Encodes results as binary frames and posts them to the
// io_context for thread-safe broadcasting.
static void simulation_loop(
    net::io_context&                   ioc,
    std::shared_ptr<Market>            market,
    std::shared_ptr<BroadcastManager>  broadcaster,
    std::shared_ptr<Metrics>           metrics)
{
    // Symbol names as strings
    const std::vector<std::string> symbols = {
        "NVDA", "AAPL", "TSLA", "BTC", "ETH", "SPX"
    };

    // ── Pre-warm the order books ─────────────────────────
    std::cout << "[SIM] Pre-warming order books with 50 initial ticks per symbol...\n";
    for (const auto& sym : symbols) {
        for (int i = 0; i < 50; ++i) {
            std::lock_guard lock(g_sim_market_mutex);
            market->tick(sym);
        }
    }
    std::cout << "[SIM] Order books initialized. Simulation starting.\n";

    uint64_t tick_counter   = 0;
    uint64_t last_heartbeat = now_ns();

    while (g_running.load(std::memory_order_relaxed)) {
        auto tick_start = std::chrono::steady_clock::now();

        {
            std::lock_guard lock(g_sim_market_mutex);

            for (const auto& sym : symbols) {
                auto [trades, updates] = market->tick(sym);

                // Record metrics
                metrics->record_orders(updates.size());
                metrics->record_trades(trades.size());

                // Encode and broadcast trades
                for (const auto& trade : trades) {
                    auto frame = std::make_shared<std::vector<uint8_t>>(encode_trade(trade));
                    net::post(ioc, [broadcaster, frame]() {
                        broadcaster->broadcast(*frame);
                    });
                }

                // Broadcast top 20 LOB updates (batched)
                size_t update_count = std::min(updates.size(), size_t{20});
                for (size_t i = 0; i < update_count; ++i) {
                    auto frame = std::make_shared<std::vector<uint8_t>>(encode_lob_update(updates[i]));
                    net::post(ioc, [broadcaster, frame]() {
                        broadcaster->broadcast(*frame);
                    });
                }

                // Ticker update
                auto& book      = market->books.at(sym);
                auto  mid       = book.mid_price();
                auto  best_bid  = book.best_bid();
                auto  best_ask  = book.best_ask();

                if (mid.has_value()) {
                    SymbolBytes sym_bytes = make_symbol(sym);
                    auto frame = std::make_shared<std::vector<uint8_t>>(
                        encode_ticker(sym_bytes,
                            *mid,
                            best_bid.value_or(0),
                            best_ask.value_or(0),
                            now_ns()));
                    net::post(ioc, [broadcaster, frame]() {
                        broadcaster->broadcast(*frame);
                    });
                }
            }
        }

        ++tick_counter;

        // ── Heartbeat every ~1 second (200 ticks × 5ms) ─
        if (tick_counter % 200 == 0) {
            uint64_t ops          = metrics->get_and_reset_ops();
            uint64_t total_trades = metrics->total_trades();
            uint64_t ts           = now_ns();
            uint64_t ops_per_sec  = ops * 5;   // 200 ticks / 5ms = per 1s

            auto frame = std::make_shared<std::vector<uint8_t>>(
                encode_heartbeat(ts, ops_per_sec, total_trades));
            net::post(ioc, [broadcaster, frame]() {
                broadcaster->broadcast(*frame);
            });

            std::cout << "[SIM] tick=" << tick_counter
                      << "  orders/sec=" << ops_per_sec
                      << "  total_trades=" << total_trades
                      << "  ws_clients=" << broadcaster->size()
                      << "\n";
        }

        // ── Sleep to target 5ms per tick ─────────────────
        auto elapsed = std::chrono::steady_clock::now() - tick_start;
        auto sleep_for = 5ms - elapsed;
        if (sleep_for > std::chrono::microseconds{0})
            std::this_thread::sleep_for(sleep_for);
    }

    std::cout << "[SIM] Simulation stopped.\n";
}

// ── main ─────────────────────────────────────────────────────
int main() {
    print_banner();

    // Shared state
    auto market      = std::make_shared<Market>();
    auto broadcaster = std::make_shared<BroadcastManager>();
    auto metrics     = std::make_shared<Metrics>();

    // io_context — single thread for networking
    net::io_context ioc{1};

    // TCP listener on port 8080
    const uint16_t PORT = 8080;
    try {
        auto listener = std::make_shared<Listener>(
            ioc,
            tcp::endpoint(tcp::v4(), PORT),
            broadcaster,
            market,
            metrics);
        listener->run();
    } catch (const std::exception& e) {
        std::cerr << "[ERROR] Failed to start listener: " << e.what() << "\n";
        return 1;
    }

    std::cout << "🏛️  TARTARUS engine listening on http://0.0.0.0:" << PORT << "\n";
    std::cout << "📡  WebSocket feed at  ws://localhost:" << PORT << "/ws\n";
    std::cout << "🔌  REST API at        http://localhost:" << PORT << "/api/\n\n";

    // Simulation thread
    std::thread sim_thread(simulation_loop,
        std::ref(ioc), market, broadcaster, metrics);

    // Run io_context on main thread (blocks)
    std::cout << "[NET] IO context running. Press Ctrl+C to stop.\n";
    try {
        ioc.run();
    } catch (const std::exception& e) {
        std::cerr << "[ERROR] io_context: " << e.what() << "\n";
    }

    g_running.store(false);
    sim_thread.join();
    return 0;
}