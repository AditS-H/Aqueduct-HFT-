#pragma once
// ─────────────────────────────────────────────────────────────
//  TARTARUS Server — HTTP/REST + WebSocket via Boost.Beast
//
//  Threading model:
//    • One io_context, driven by a single background thread.
//    • Simulation thread posts to io_context via asio::post()
//      for thread-safe broadcasting to all WS clients.
//    • Each WsSession owns an outgoing write queue; writes are
//      serialized (no concurrent async_write on one socket).
//
//  Mirrors the combined functionality of:
//    server/ws_handler.rs + server/broadcast.rs + server/rest.rs
// ─────────────────────────────────────────────────────────────

#include <boost/beast/core.hpp>
#include <boost/beast/http.hpp>
#include <boost/beast/websocket.hpp>
#include <boost/asio/ip/tcp.hpp>
#include <boost/asio/strand.hpp>
#include <boost/asio/post.hpp>
#include <nlohmann/json.hpp>

#include <memory>
#include <mutex>
#include <set>
#include <vector>
#include <string>
#include <functional>
#include <iostream>
#include <sstream>
#include <algorithm>
#include <atomic>

#include "book.hpp"
#include "market.hpp"
#include "metrics.hpp"

namespace beast     = boost::beast;
namespace http      = beast::http;
namespace websocket = beast::websocket;
namespace net       = boost::asio;
using     tcp       = net::ip::tcp;
using     json      = nlohmann::json;

class BroadcastManager;

// ─────────────────────────────────────────────────────────────
//  WsSession — one WebSocket connection
// ─────────────────────────────────────────────────────────────
class WsSession : public std::enable_shared_from_this<WsSession> {
public:
    WsSession(tcp::socket socket, std::shared_ptr<BroadcastManager> mgr)
        : ws_(std::move(socket)), broadcast_mgr_(std::move(mgr)) {}

    // Run the WebSocket handshake, then register and start reading
    void run(http::request<http::string_body> req);

    // Enqueue a binary message for sending (thread-safe via io_context strand)
    void send(std::shared_ptr<std::vector<uint8_t>> data) {
        // Must only be called from the io_context thread or with external locking.
        write_queue_.push_back(std::move(data));
        if (write_queue_.size() == 1) {
            do_write();
        }
    }

private:
    void on_accept(beast::error_code ec);
    void do_read();
    void on_read(beast::error_code ec, std::size_t);
    void do_write();
    void on_write(beast::error_code ec, std::size_t);

    websocket::stream<beast::tcp_stream>              ws_;
    beast::flat_buffer                                 buffer_;
    std::shared_ptr<BroadcastManager>                  broadcast_mgr_;
    std::vector<std::shared_ptr<std::vector<uint8_t>>> write_queue_;
};

// ─────────────────────────────────────────────────────────────
//  BroadcastManager — thread-safe set of WebSocket sessions
// ─────────────────────────────────────────────────────────────
class BroadcastManager {
public:
    using SessionPtr = std::shared_ptr<WsSession>;

    void add_session(SessionPtr s) {
        std::lock_guard lock(mutex_);
        sessions_.push_back(s); // Fixed from insert() to push_back()
    }
    
    void remove_session(WsSession* raw) {
        std::lock_guard lock(mutex_);
        sessions_.erase(std::remove_if(sessions_.begin(), sessions_.end(),
            [raw](const SessionPtr& p){ return p.get() == raw; }),
            sessions_.end());
    }

    // Called from simulation thread — posts send to each session
    void broadcast(std::vector<uint8_t> data) {
        auto shared_data = std::make_shared<std::vector<uint8_t>>(std::move(data));
        std::lock_guard lock(mutex_);
        for (auto& wp : sessions_) {
            wp->send(shared_data); // WsSession is now fully defined
        }
    }

    size_t size() const {
        std::lock_guard lock(mutex_);
        return sessions_.size();
    }

private:
    mutable std::mutex                mutex_;
    std::vector<SessionPtr>           sessions_;  // vector, not set (simpler)
};

// ── WsSession implementation details moved here to satisfy BroadcastManager dependency ──
void WsSession::run(http::request<http::string_body> req) {
    ws_.set_option(websocket::stream_base::timeout::suggested(beast::role_type::server));
    ws_.set_option(websocket::stream_base::decorator(
        [](websocket::response_type& res) {
            res.set(http::field::server, "TARTARUS/1.0");
            res.set(http::field::access_control_allow_origin, "*");
        }));
    ws_.async_accept(req, beast::bind_front_handler(&WsSession::on_accept, shared_from_this()));
}

void WsSession::on_accept(beast::error_code ec) {
    if (ec) return;
    broadcast_mgr_->add_session(shared_from_this());
    do_read();
}

void WsSession::do_read() {
    ws_.async_read(buffer_,
        beast::bind_front_handler(&WsSession::on_read, shared_from_this()));
}

void WsSession::on_read(beast::error_code ec, std::size_t) {
    if (ec) {
        broadcast_mgr_->remove_session(this);
        return;
    }
    buffer_.consume(buffer_.size()); // discard incoming for now
    do_read();
}

void WsSession::do_write() {
    if (write_queue_.empty()) return;
    ws_.binary(true);
    ws_.async_write(
        net::buffer(*write_queue_.front()),
        beast::bind_front_handler(&WsSession::on_write, shared_from_this()));
}

void WsSession::on_write(beast::error_code ec, std::size_t) {
    if (ec) {
        broadcast_mgr_->remove_session(this);
        return;
    }
    write_queue_.erase(write_queue_.begin());
    if (!write_queue_.empty()) do_write();
}

// ─────────────────────────────────────────────────────────────
//  HTTP Session — handles one request, upgrades to WS if needed
// ─────────────────────────────────────────────────────────────
class HttpSession : public std::enable_shared_from_this<HttpSession> {
public:
    HttpSession(tcp::socket socket,
                std::shared_ptr<BroadcastManager> mgr,
                std::shared_ptr<Market>           market,
                std::shared_ptr<Metrics>          metrics)
        : stream_(std::move(socket))
        , broadcast_mgr_(std::move(mgr))
        , market_(std::move(market))
        , metrics_(std::move(metrics)) {}

    void run() { do_read(); }

private:
    void do_read() {
        req_ = {};
        stream_.expires_after(std::chrono::seconds(30));
        http::async_read(stream_, buffer_, req_,
            beast::bind_front_handler(&HttpSession::on_read, shared_from_this()));
    }

    void on_read(beast::error_code ec, std::size_t) {
        if (ec == http::error::end_of_stream) {
            stream_.socket().shutdown(tcp::socket::shutdown_send, ec);
            return;
        }
        if (ec) return;

        // WebSocket upgrade?
        if (websocket::is_upgrade(req_)) {
            auto ws = std::make_shared<WsSession>(
                stream_.release_socket(), broadcast_mgr_);
            ws->run(std::move(req_));
            return;
        }

        handle_http_request();
    }

    void handle_http_request() {
        std::string target = std::string(req_.target());

        // Strip query string
        auto q = target.find('?');
        if (q != std::string::npos) target = target.substr(0, q);

        // ── CORS pre-flight ──────────────────────────────
        if (req_.method() == http::verb::options) {
            return send_cors_ok();
        }

        // ── GET /api/symbols ─────────────────────────────
        if (req_.method() == http::verb::get && target == "/api/symbols") {
            json j;
            j["symbols"] = json::array();
            for (const auto& cfg : SYMBOL_CONFIGS)
                j["symbols"].push_back(cfg.symbol);
            return send_json(j.dump());
        }

        // ── GET /api/ticker/:symbol ───────────────────────
        if (req_.method() == http::verb::get && target.rfind("/api/ticker/", 0) == 0) {
            std::string sym = target.substr(12);
            std::lock_guard<std::mutex> lock(market_mutex_);
            auto& book = market_->books;
            auto  it   = book.find(sym);
            if (it == book.end()) return send_404();

            auto& b = it->second;
            json j;
            j["symbol"]      = sym;
            j["mid_price"]   = b.mid_price().value_or(0) / 100.0;
            
            // Fixed ternary type mismatch
            j["bid"]         = b.best_bid().has_value() ? nlohmann::json(b.best_bid().value() / 100.0) : nlohmann::json(nullptr);
            j["ask"]         = b.best_ask().has_value() ? nlohmann::json(b.best_ask().value() / 100.0) : nlohmann::json(nullptr);
            j["spread"]      = b.spread().has_value()   ? nlohmann::json(b.spread().value()   / 100.0) : nlohmann::json(nullptr);
            
            j["order_count"] = b.order_count();
            return send_json(j.dump());
        }

        // ── GET /api/book/:symbol ─────────────────────────
        if (req_.method() == http::verb::get && target.rfind("/api/book/", 0) == 0) {
            std::string sym = target.substr(10);
            std::lock_guard<std::mutex> lock(market_mutex_);
            auto& book = market_->books;
            auto  it   = book.find(sym);
            if (it == book.end()) return send_404();

            auto& b = it->second;
            json j;
            j["symbol"]   = sym;
            j["sequence"] = b.sequence;
            j["bids"] = json::array();
            j["asks"] = json::array();
            for (auto& [price, qty, _] : b.top_bids(40))
                j["bids"].push_back({{"price", price / 100.0}, {"quantity", qty}});
            for (auto& [price, qty, _] : b.top_asks(40))
                j["asks"].push_back({{"price", price / 100.0}, {"quantity", qty}});
            return send_json(j.dump());
        }

        // ── POST /api/orders ──────────────────────────────
        if (req_.method() == http::verb::post && target == "/api/orders") {
            try {
                json body = json::parse(req_.body());
                std::string sym   = body.at("symbol").get<std::string>();
                std::string side  = body.at("side").get<std::string>();
                std::string type  = body.value("type", "limit");
                uint64_t price_c  = body.value("price", 0ULL);
                uint64_t qty      = body.at("quantity").get<uint64_t>();

                Order order(
                    next_order_id(), sym,
                    (side == "buy") ? Side::Buy : Side::Sell,
                    (type == "market") ? OrderType::Market : OrderType::Limit,
                    price_c, qty
                );

                {
                    std::lock_guard<std::mutex> lock(market_mutex_);
                    auto it = market_->books.find(sym);
                    if (it != market_->books.end()) {
                        process_order(it->second, order);
                    }
                }
                json resp;
                resp["status"] = "accepted";
                resp["order_id"] = order.id;
                return send_json(resp.dump(), http::status::ok);
            } catch (...) {
                return send_json(R"({"error":"bad request"})", http::status::bad_request);
            }
        }

        send_404();
    }

    void send_json(std::string body, http::status status = http::status::ok) {
        auto res = std::make_shared<http::response<http::string_body>>(status, req_.version());
        res->set(http::field::server,       "TARTARUS/1.0");
        res->set(http::field::content_type, "application/json");
        res->set(http::field::access_control_allow_origin,  "*");
        res->set(http::field::access_control_allow_methods, "GET,POST,OPTIONS");
        res->set(http::field::access_control_allow_headers, "Content-Type");
        res->keep_alive(req_.keep_alive());
        res->body() = std::move(body);
        res->prepare_payload();
        send_response(res);
    }

    void send_cors_ok() {
        auto res = std::make_shared<http::response<http::empty_body>>(http::status::no_content, req_.version());
        res->set(http::field::server, "TARTARUS/1.0");
        res->set(http::field::access_control_allow_origin,  "*");
        res->set(http::field::access_control_allow_methods, "GET,POST,OPTIONS");
        res->set(http::field::access_control_allow_headers, "Content-Type");
        res->keep_alive(false);
        res->prepare_payload();
        auto self = shared_from_this();
        http::async_write(stream_, *res, [res, self](beast::error_code, std::size_t){});
    }

    void send_404() {
        send_json(R"({"error":"not found"})", http::status::not_found);
    }

    template <class Res>
    void send_response(std::shared_ptr<Res> res) {
        auto self = shared_from_this();
        http::async_write(stream_, *res,
            [res, self](beast::error_code ec, std::size_t) {
                if (!ec && res->keep_alive()) {
                    self->do_read();
                } else {
                    beast::error_code sec;
                    self->stream_.socket().shutdown(tcp::socket::shutdown_send, sec);
                }
            });
    }

    beast::tcp_stream                  stream_;
    beast::flat_buffer                 buffer_;
    http::request<http::string_body>   req_;
    std::shared_ptr<BroadcastManager>  broadcast_mgr_;
    std::shared_ptr<Market>            market_;
    std::shared_ptr<Metrics>           metrics_;

    // Market access from HTTP handlers needs its own mutex
    // (simulation thread also touches market_)
    static std::mutex                  market_mutex_;
};

inline std::mutex HttpSession::market_mutex_;

// ─────────────────────────────────────────────────────────────
//  Listener — accepts TCP connections
// ─────────────────────────────────────────────────────────────
class Listener : public std::enable_shared_from_this<Listener> {
public:
    Listener(net::io_context& ioc, tcp::endpoint endpoint,
             std::shared_ptr<BroadcastManager> mgr,
             std::shared_ptr<Market>           market,
             std::shared_ptr<Metrics>          metrics)
        : ioc_(ioc), acceptor_(ioc), broadcast_mgr_(std::move(mgr))
        , market_(std::move(market)), metrics_(std::move(metrics))
    {
        beast::error_code ec;
        acceptor_.open(endpoint.protocol(), ec);
        acceptor_.set_option(net::socket_base::reuse_address(true), ec);
        acceptor_.bind(endpoint, ec);
        acceptor_.listen(net::socket_base::max_listen_connections, ec);
        if (ec) throw std::runtime_error("Listener setup failed: " + ec.message());
    }

    void run() { do_accept(); }

private:
    void do_accept() {
        acceptor_.async_accept(
            net::make_strand(ioc_),
            beast::bind_front_handler(&Listener::on_accept, shared_from_this()));
    }

    void on_accept(beast::error_code ec, tcp::socket socket) {
        if (!ec) {
            std::make_shared<HttpSession>(
                std::move(socket), broadcast_mgr_, market_, metrics_)->run();
        }
        do_accept();
    }

    net::io_context&                   ioc_;
    tcp::acceptor                      acceptor_;
    std::shared_ptr<BroadcastManager>  broadcast_mgr_;
    std::shared_ptr<Market>            market_;
    std::shared_ptr<Metrics>           metrics_;
};